// The particle animation follows the visitor's choice and cleans up after itself.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import vm from 'node:vm';
import { test, expect } from '@playwright/test';
import { collectPageErrors, expectOnlyView, needsWebGL, open, pages, particleToggle } from './helpers.mjs';
import { siteRoot } from './site.mjs';

const canvases = page => page.locator('#particles-js canvas');

async function countAnimationFrames(page, milliseconds) {
  return page.evaluate(async duration => {
    const before = window.animationFrames;
    await new Promise(resolve => setTimeout(resolve, duration));
    return window.animationFrames - before;
  }, milliseconds);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.animationFrames = 0;
    const original = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => original(time => {
      window.animationFrames++;
      callback(time);
    });
  });
});

test.describe('toggle', () => {
  needsWebGL(test);

  test('runs by default, and the toggle stops and restarts it', async ({ page }) => {
    await open(page, pages.homepage);
    await expect(canvases(page)).toHaveCount(1);
    await expect(particleToggle(page)).toHaveText('Disable Particles', { useInnerText: true });
    await particleToggle(page).click();
    await expect(canvases(page)).toHaveCount(0);
    expect(await countAnimationFrames(page, 300)).toBe(0);
    await particleToggle(page).click();
    await expect(canvases(page)).toHaveCount(1);
  });

  test('clicking stops adding particles at twice the starting count', async ({ page }) => {
    await open(page, pages.homepage);
    await expect(canvases(page)).toHaveCount(1);
    const counts = await page.evaluate(() => {
      const canvas = document.querySelector('#particles-js canvas');
      const before = window.webglParticles.particles.length;
      canvas.dispatchEvent(new MouseEvent('click'));
      const afterOne = window.webglParticles.particles.length;
      for (let click = 0; click < 500; click++) canvas.dispatchEvent(new MouseEvent('click'));
      return { before, afterOne, afterMany: window.webglParticles.particles.length };
    });
    expect(counts.afterOne).toBeGreaterThan(counts.before);
    expect(counts.afterMany).toBe(counts.before * 2);
  });
});

test('reduced motion: CSS does not animate', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await open(page, pages.homepage);
  const moving = await page.evaluate(() => [...document.querySelectorAll('body *')]
    .filter(element => {
      const style = getComputedStyle(element);
      return style.animationName !== 'none' || style.transitionDuration.split(', ').some(part => parseFloat(part) > 0.01);
    })
    .map(element => element.id || element.className || element.tagName));
  expect(moving).toEqual([]);
});

test.describe('reduced motion', () => {
  needsWebGL(test);
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('starts without particles, and they can be enabled', async ({ page }) => {
    await open(page, pages.homepage);
    await expect(canvases(page)).toHaveCount(0);
    await expect(particleToggle(page)).toHaveText('Enable Particles', { useInnerText: true });
    await particleToggle(page).click();
    await expect(canvases(page)).toHaveCount(1);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(canvases(page)).toHaveCount(1);
  });
});

test.describe('with a controlled clock', () => {
  needsWebGL(test);
  const start = new Date('2026-01-01T00:00:00Z');

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.resizeEvents = 0;
      window.addEventListener('resize', () => window.resizeEvents++);
    });
    await page.clock.install({ time: start });
    await open(page, pages.homepage);
    await page.clock.pauseAt(new Date(start.getTime() + 60_000));
    await expect(canvases(page)).toHaveCount(1);
  });

  async function resize(page, width) {
    const before = await page.evaluate(() => window.resizeEvents);
    await page.setViewportSize({ width, height: 700 });
    await expect.poll(() => page.evaluate(() => window.resizeEvents)).toBeGreaterThan(before);
  }

  for (const elapsed of [0, 100, 260, 300]) {
    test(`disabling ${elapsed} ms into a resize leaves nothing running`, async ({ page }) => {
      await resize(page, 900);
      await page.clock.runFor(elapsed);
      await particleToggle(page).click();
      await page.clock.runFor(1000);
      await expect(canvases(page)).toHaveCount(0);
      await expect(particleToggle(page)).toHaveText('Enable Particles', { useInnerText: true });
      const before = await page.evaluate(() => window.animationFrames);
      await page.clock.runFor(500);
      expect(await page.evaluate(() => window.animationFrames)).toBe(before);

      await particleToggle(page).click();
      await page.clock.runFor(1000);
      await expect(canvases(page)).toHaveCount(1);
    });

    test(`off and on again ${elapsed} ms into a resize gives one canvas`, async ({ page }) => {
      await resize(page, 900);
      await page.clock.runFor(elapsed);
      await particleToggle(page).click();
      await particleToggle(page).click();
      await page.clock.runFor(1000);
      await expect(canvases(page)).toHaveCount(1);
    });
  }
});

test.describe('before the first start', () => {
  needsWebGL(test);
  test('disabling cancels it', async ({ page }) => {
    const start = new Date('2026-01-01T00:00:00Z');
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(start.getTime() + 1000));
    await open(page, pages.homepage);
    await expect(canvases(page)).toHaveCount(0);
    await particleToggle(page).click();
    await page.clock.runFor(1000);
    await expect(canvases(page)).toHaveCount(0);
  });
});

test('without WebGL there is no error, no canvas and no toggle', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open(page, pages.homepage);
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
  await expect(canvases(page)).toHaveCount(0);
  await expect(particleToggle(page)).toBeHidden();
  await page.locator('#skills-link').click();
  await expectOnlyView(page, 'skills');
});

// The engine runs in Node here, so one browser project is enough.
test.describe('quadtree query', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Does not use a browser');

  const settings = {
    particles: {
      number: { value: 300 },
      size: { value: 10, random: true },
      line_linked: { enable: true, distance: 120, color: '#ffffff', opacity: 0.75, width: 0.75 },
      move: { enable: true, speed: 2, direction: 'none', random: true, straight: false, out_mode: 'snake' },
    },
  };

  function seededRandom(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  async function createSimulation(seed, visitEveryNode) {
    const source = await readFile(join(siteRoot, 'particles-webgl.min.js'), 'utf8');
    const context = vm.createContext({ window: {} });
    const { Quadtree, WebGLParticles } = vm.runInContext(`${source}\n;({ Quadtree, WebGLParticles })`, context);
    vm.runInContext('Math', context).random = seededRandom(seed);

    const counter = { rejected: 0 };
    const intersects = Quadtree.prototype.intersects;
    Quadtree.prototype.intersects = function (range) {
      // The old code never rejected a node, so this reproduces its output.
      const result = visitEveryNode || intersects.call(this, range);
      if (!result) counter.rejected++;
      return result;
    };

    const simulation = Object.create(WebGLParticles.prototype);
    Object.assign(simulation, { canvas: { width: 1280, height: 800 }, params: settings, lines: [] });
    simulation.createParticles();
    return { simulation, counter };
  }

  for (const seed of [1, 2]) {
    test(`skips distant quadrants and returns the same lines, seed ${seed}`, async () => {
      const current = await createSimulation(seed, false);
      const reference = await createSimulation(seed, true);
      for (let frame = 1; frame <= 1000; frame++) {
        current.simulation.update();
        reference.simulation.update();
        if ([1, 200, 1000].includes(frame)) {
          expect(reference.simulation.lines.length).toBeGreaterThan(1000);
          expect(JSON.stringify(current.simulation.lines)).toBe(JSON.stringify(reference.simulation.lines));
        }
      }
      expect(current.counter.rejected).toBeGreaterThan(0);
    });
  }
});
