import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import { siteRoot } from './site.mjs';

export const pages = {
  homepage: '/index.html',
  imprint: '/imprint.html',
};

export const contactPage = 'https://babanin.de/contact/';

// Open a page with every request to another host blocked.
export async function open(page, path) {
  await page.route(url => url.hostname !== '127.0.0.1', route => route.abort());
  await page.goto(path, { waitUntil: 'networkidle' });
}

export function blockFile(page, file) {
  return page.route(`**/${file}`, route => route.abort());
}

export function delayFile(page, file, milliseconds) {
  return page.route(`**/${file}`, async route => {
    await new Promise(resolve => setTimeout(resolve, milliseconds));
    await route.continue();
  });
}

export function denyStorage(page) {
  return page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage denied by test', 'SecurityError'); },
    });
  });
}

export function collectPageErrors(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  return errors;
}

export async function loadDictionary(language) {
  const source = await readFile(join(siteRoot, `i18n/translations-${language}.min.js`), 'utf8');
  const module = await import(`data:text/javascript,${encodeURIComponent(source)}`);
  return module.translations[language];
}

// Headless Firefox offers no WebGL, so it covers the "no WebGL" case for real
// and Chromium covers everything that needs a running animation.
export function needsWebGL(test) {
  test.skip(({ browserName }) => browserName === 'firefox', 'Headless Firefox has no WebGL');
}

export const languageSelect = page => page.locator('#language-switcher');
export const particleToggle = page => page.locator('#toggle-particles');

// Opacity counts here, unlike in Playwright's own visibility check.
export function isShown(locator) {
  return locator.evaluate(element =>
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
}

export async function expectOnlyView(page, view) {
  await expect.poll(async () => ({
    profile: await isShown(page.locator('#name')),
    skills: await isShown(page.locator('#skills-title')),
  })).toEqual({ profile: view === 'profile', skills: view === 'skills' });
}

// Wait until every running CSS animation and transition has ended.
export function settle(page) {
  return page.evaluate(() => Promise.all(
    document.getAnimations().map(animation => animation.finished.catch(() => {}))));
}

// Scroll an element into view and check that a click on its center would reach it.
// For a link that wraps, that is the center of its first line.
export async function expectClickable(locator) {
  await locator.evaluate(element => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
    // Scripts can scroll an "overflow: hidden" page, visitors cannot. Undo that.
    for (const root of [document.documentElement, document.body]) {
      if (getComputedStyle(root).overflowY === 'hidden') root.scrollTop = 0;
    }
  });
  await expect.poll(() => locator.evaluate(element => {
    const box = element.getClientRects()[0];
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return element.contains(hit) ? 'reachable' : `covered by ${hit?.id || hit?.tagName || 'nothing (off screen)'}`;
  })).toBe('reachable');
}

// Pixels by which any text sticks out of the container or the window on the right.
export function textOverflow(locator) {
  return locator.evaluate(container => {
    const limit = Math.min(container.getBoundingClientRect().right, document.documentElement.clientWidth);
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    let overflow = 0;
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      for (const box of range.getClientRects()) {
        if (box.width > 0) overflow = Math.max(overflow, box.right - limit);
      }
    }
    return Math.round(overflow);
  });
}
