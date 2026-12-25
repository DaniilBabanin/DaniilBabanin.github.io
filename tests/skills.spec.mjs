// Opening, closing and tabbing through the Skills view.
import { test, expect } from '@playwright/test';
import { expectOnlyView, languageSelect, open, pages, settle } from './helpers.mjs';

const opener = page => page.locator('#skills-link');
const back = page => page.locator('#skills-back');
const title = page => page.locator('#skills-title');

test.beforeEach(async ({ page }) => {
  await open(page, pages.homepage);
  await settle(page); // the card fades in after loading
});

async function openWithEnter(page) {
  await opener(page).focus();
  await page.keyboard.press('Enter');
}

const closers = {
  Back: page => back(page).press('Enter', { timeout: 2000 }),
  Escape: page => page.keyboard.press('Escape'),
};

test('opener and Back are labelled in both languages', async ({ page }) => {
  await expect(opener(page)).toHaveAccessibleName('View skills');
  await opener(page).click();
  await expect(back(page)).toBeVisible();
  await expect(back(page)).toHaveAccessibleName(/Back/);
  await languageSelect(page).selectOption('de');
  await expect(back(page)).toHaveAccessibleName(/Zurück/);
  await back(page).click();
  await expect(opener(page)).toHaveAccessibleName('Fähigkeiten ansehen');
});

for (const [name, close] of Object.entries(closers)) {
  for (const [moment, wait] of [['immediately', 0], ['after the animation', 1000]]) {
    test(`Enter opens and ${name} closes ${moment}`, async ({ page }) => {
      await openWithEnter(page);
      await page.waitForTimeout(wait);
      await expect(title(page)).toBeFocused();
      await close(page);
      await expect(opener(page)).toBeFocused();
      await expectOnlyView(page, 'profile');
    });
  }
}

test('rapid repeats end in one consistent view', async ({ page }) => {
  await opener(page).focus();
  for (let round = 0; round < 10; round++) {
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
  }
  await page.waitForTimeout(800);
  await expectOnlyView(page, 'profile');
  await expect(opener(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expectOnlyView(page, 'skills');
  await expect(title(page)).toBeFocused();
});

for (const view of ['profile', 'skills']) {
  for (const key of ['Tab', 'Shift+Tab']) {
    test(`${key} through ${view} only reaches what is on screen`, async ({ page }) => {
      if (view === 'skills') {
        await openWithEnter(page);
        await page.waitForTimeout(1000);
      }
      const hiddenView = view === 'skills' ? '#initial-content' : '#skills-content';
      const visited = [];
      for (let step = 0; step < 14; step++) {
        await page.keyboard.press(key);
        visited.push(await page.evaluate(hidden => {
          const element = document.activeElement;
          if (element === document.body || element === document.documentElement) return 'page';
          const bounds = element.getBoundingClientRect();
          const onScreen = bounds.bottom > 0 && bounds.top < window.innerHeight;
          const shown = element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
          const label = element.id || element.getAttribute('href');
          return element.closest(hidden) || !shown || !onScreen ? `NOT VISIBLE: ${label}` : label;
        }, hiddenView));
      }
      expect(visited.filter(label => label.startsWith('NOT VISIBLE'))).toEqual([]);
      expect(visited).toContain('language-switcher');
      expect(visited).toContain('imprint-link');
    });
  }
}

test('changing the language keeps Skills open', async ({ page }) => {
  await opener(page).click();
  await expectOnlyView(page, 'skills');
  await languageSelect(page).dispatchEvent('click');
  await languageSelect(page).selectOption('de');
  await expect(title(page)).toHaveText('Professionelle Fähigkeiten');
  await page.waitForTimeout(700);
  await expectOnlyView(page, 'skills');
});

test('a click beside the card closes Skills', async ({ page }) => {
  await opener(page).click();
  await expectOnlyView(page, 'skills');
  await page.waitForTimeout(700);
  await page.mouse.click(5, 300);
  await expectOnlyView(page, 'profile');
});
