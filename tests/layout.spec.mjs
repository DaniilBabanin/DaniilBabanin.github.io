// Everything on the card can be read and clicked at small and large window sizes.
import { test, expect } from '@playwright/test';
import {
  expectClickable, expectOnlyView, languageSelect, open, pages, particleToggle, settle, textOverflow,
} from './helpers.mjs';

const windowSizes = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];

const box = locator => locator.evaluate(element => element.getBoundingClientRect().toJSON());

async function expectTopReachable(locator) {
  await locator.evaluate(element => {
    for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) ancestor.scrollTop = 0;
  });
  expect((await box(locator)).top).toBeGreaterThanOrEqual(0);
}

async function expectNoSidewaysScroll(page) {
  expect(await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

for (const viewport of windowSizes) {
  for (const locale of ['en-US', 'de-DE']) {
    test.describe(`${viewport.width}x${viewport.height} ${locale}`, () => {
      test.use({ viewport, locale });

      test('contact links lie inside the card and can be clicked', async ({ page }) => {
        await open(page, pages.homepage);
        await settle(page); // entry animations move the links
        const card = await box(page.locator('.frame'));
        const links = page.locator('#contact-options a');
        await expect(links).toHaveCount(4);
        for (const link of await links.all()) {
          const linkBox = await box(link);
          expect(linkBox.top).toBeGreaterThanOrEqual(card.top);
          expect(linkBox.bottom).toBeLessThanOrEqual(card.bottom);
          expect(linkBox.left).toBeGreaterThanOrEqual(card.left);
          expect(linkBox.right).toBeLessThanOrEqual(card.right);
        }
        for (const link of await links.all()) await expectClickable(link);
        expect(await textOverflow(page.locator('.frame'))).toBeLessThanOrEqual(0);
        await expectNoSidewaysScroll(page);
        await expectTopReachable(page.locator('#name'));
      });

      test('open Skills are readable and leave the controls free', async ({ page }) => {
        await open(page, pages.homepage);
        await page.locator('#skills-link').click();
        await expectOnlyView(page, 'skills');
        // Headless Firefox has no WebGL, which hides the toggle. Its place matters here.
        await particleToggle(page).evaluate(toggle => { toggle.hidden = false; });
        await settle(page);
        expect(await textOverflow(page.locator('#skills-content'))).toBeLessThanOrEqual(0);
        await expectNoSidewaysScroll(page);
        for (const control of [languageSelect(page), page.locator('#imprint-link'), particleToggle(page)]) {
          await expectClickable(control);
        }
        await expectClickable(page.locator('#cv-contact a'));
        await expectTopReachable(page.locator('#skills-title'));
      });

      test('imprint is readable from top to bottom', async ({ page }) => {
        await open(page, pages.imprint);
        expect(await textOverflow(page.locator('.container'))).toBeLessThanOrEqual(0);
        await expectNoSidewaysScroll(page);
        await expectClickable(page.locator('#imprint-back'));
        await expectClickable(languageSelect(page));
        await expectTopReachable(page.locator('h1'));
      });
    });
  }
}

test.describe('touch scrolling', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Touch gestures need the Chromium protocol');
  test.use({ hasTouch: true });

  async function swipeUntilInViewport(page, locator) {
    const session = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    const { height } = page.viewportSize();
    for (let swipe = 0; swipe < 40; swipe++) {
      const bounds = await box(locator);
      if (bounds.top >= 0 && bounds.bottom <= height) return;
      const finger = share => [{ x: 200, y: Math.round(height * share) }];
      await touch('touchStart', finger(0.75));
      for (let share = 0.7; share >= 0.25; share -= 0.05) await touch('touchMove', finger(share));
      await touch('touchEnd', []);
      await page.waitForTimeout(100);
    }
    throw new Error('Element was not reached by swiping');
  }

  test('reaches the contact links', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await open(page, pages.homepage);
    await settle(page);
    await swipeUntilInViewport(page, page.locator('#contact-options a').last());
  });

  test('reaches the CV contact link in Skills', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, pages.homepage);
    await page.locator('#skills-link').click();
    await page.waitForTimeout(1000);
    await swipeUntilInViewport(page, page.locator('#cv-contact a'));
  });
});
