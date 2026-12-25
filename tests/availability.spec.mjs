// Content stays readable when JavaScript, storage or a file is unavailable.
import { test, expect } from '@playwright/test';
import {
  blockFile, collectPageErrors, contactPage, delayFile, denyStorage, expectOnlyView,
  languageSelect, needsWebGL, open, pages, particleToggle,
} from './helpers.mjs';

const headings = {
  en: { homepage: 'Daniil Babanin', imprint: 'Imprint' },
  de: { homepage: 'Daniil Babanin', imprint: 'Impressum' },
};
const firstSentence = {
  en: { homepage: /^I make complex financial applications/, imprint: /^Information according to/ },
  de: { homepage: /^Ich mache komplexe Finanzanwendungen/, imprint: /^Angaben gemäß/ },
};
const firstSentenceElement = { homepage: '#tagline', imprint: '#imprint-info-heading' };

async function expectReadable(page, name, language) {
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.locator('h1').first()).toHaveText(headings[language][name]);
  await expect(page.locator(firstSentenceElement[name])).toHaveText(firstSentence[language][name]);
  // Raw translation keys look like "skills_title".
  expect(await page.locator('body').innerText()).not.toMatch(/\b[a-z0-9]+_[a-z0-9_]+\b/);
}

// The email link on the live site needs JavaScript, so a plain link must exist too.
const expectContactLink = page => expect(page.locator(`a[href="${contactPage}"]`)).toBeVisible();

const failures = {
  'shared module blocked': page => blockFile(page, 'i18n/shared.min.js'),
  'i18n module blocked': page => blockFile(page, 'i18n/i18n.min.js'),
  'both dictionaries blocked': page => blockFile(page, 'i18n/translations-*.min.js'),
  'page script blocked': async page => {
    await blockFile(page, 'app.min.js');
    await blockFile(page, 'imprint.min.js');
  },
};

for (const [name, path] of Object.entries(pages)) {
  test.describe(name, () => {
    test('normal load is readable', async ({ page }) => {
      await open(page, path);
      await expectReadable(page, name, 'en');
    });

    test.describe('without JavaScript', () => {
      test.use({ javaScriptEnabled: false });
      test('is readable', async ({ page }) => {
        await open(page, path);
        await expectReadable(page, name, 'en');
        await expectContactLink(page);
      });
    });

    for (const [failure, inject] of Object.entries(failures)) {
      for (const locale of ['en-US', 'de-DE']) {
        test.describe(`${failure}, ${locale} browser`, () => {
          test.use({ locale });
          test('falls back to English', async ({ page }) => {
            await inject(page);
            await open(page, path);
            await expectReadable(page, name, 'en');
            await expectContactLink(page);
          });
        });
      }
    }

    test('storage denied: readable, and language can still be switched', async ({ page }) => {
      const errors = collectPageErrors(page);
      await denyStorage(page);
      await open(page, path);
      await expectReadable(page, name, 'en');
      await languageSelect(page).selectOption('de');
      await expectReadable(page, name, 'de');
      expect(errors).toEqual([]);
    });

    for (const [from, to] of [['en', 'de'], ['de', 'en']]) {
      test(`failed switch ${from} to ${to} keeps ${from}, also after reload`, async ({ page }) => {
        await open(page, path);
        await page.evaluate(language => localStorage.setItem('language', language), from);
        await page.reload({ waitUntil: 'networkidle' });
        await expectReadable(page, name, from);

        await blockFile(page, `i18n/translations-${to}.min.js`);
        await languageSelect(page).selectOption(to);
        await expect(languageSelect(page)).toHaveValue(from);
        await expectReadable(page, name, from);
        expect(await page.evaluate(() => localStorage.getItem('language'))).toBe(from);

        await page.reload({ waitUntil: 'networkidle' });
        await expectReadable(page, name, from);
      });
    }

    test('successful switch persists through reload', async ({ page }) => {
      await open(page, path);
      await languageSelect(page).selectOption('de');
      await expectReadable(page, name, 'de');
      await page.reload({ waitUntil: 'networkidle' });
      await expectReadable(page, name, 'de');
      await expect(languageSelect(page)).toHaveValue('de');
    });

    test('the last of two quick language choices wins', async ({ page }) => {
      await delayFile(page, 'i18n/translations-de.min.js', 600);
      await open(page, path);
      await languageSelect(page).selectOption('de');
      await languageSelect(page).selectOption('en');
      await page.waitForTimeout(1200);
      await expectReadable(page, name, 'en');
      await expect(languageSelect(page)).toHaveValue('en');
      expect(await page.evaluate(() => localStorage.getItem('language'))).toBe('en');
    });

    for (const reducedMotion of ['no-preference', 'reduce']) {
      test.describe(`German browser, motion ${reducedMotion}`, () => {
        test.use({ locale: 'de-DE', contextOptions: { reducedMotion } });
        test('never shows English while German loads', async ({ page }) => {
          await delayFile(page, 'i18n/translations-de.min.js', 400);
          await page.addInitScript(selector => {
            window.englishFrames = 0;
            requestAnimationFrame(function sample() {
              const element = document.querySelector(selector);
              const visible = element?.checkVisibility({ opacityProperty: true, visibilityProperty: true });
              if (visible && /^(I make|Information)/.test(element.textContent.trim())) window.englishFrames++;
              requestAnimationFrame(sample);
            });
          }, firstSentenceElement[name]);
          await open(page, path);
          await expectReadable(page, name, 'de');
          expect(await page.evaluate(() => window.englishFrames)).toBe(0);
        });
      });
    }
  });
}

test.describe('Skills stay reachable on the homepage', () => {
  for (const [failure, inject] of Object.entries(failures)) {
    test(failure, async ({ page }) => {
      await inject(page);
      await open(page, pages.homepage);
      await page.locator('#skills-link').click();
      await expectOnlyView(page, 'skills');
    });
  }

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('the link leads to the section', async ({ page }) => {
      await open(page, pages.homepage);
      await page.locator('#skills-link').click();
      await expect(page.locator('#skills-title')).toBeVisible();
      await expect(page.locator('#skills-title')).toBeInViewport();
    });
  });
});

test.describe('storage denied', () => {
  needsWebGL(test);
  test('particles can still be switched', async ({ page }) => {
    await denyStorage(page);
    await open(page, pages.homepage);
    await expect(particleToggle(page)).toHaveText('Disable Particles', { useInnerText: true });
    await particleToggle(page).click();
    await expect(page.locator('#particles-js canvas')).toHaveCount(0);
    await expect(particleToggle(page)).toHaveText('Enable Particles', { useInnerText: true });
  });
});
