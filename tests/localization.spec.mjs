// Both languages are complete, and switching updates everything a visitor or screen reader gets.
import { test, expect } from '@playwright/test';
import { languageSelect, loadDictionary, needsWebGL, open, pages, particleToggle } from './helpers.mjs';

// Attribute that names a dictionary key -> what the key translates.
const translatedAttributes = {
  'data-i18n': null, // text
  'data-i18n-content': 'content',
  'data-i18n-aria-label': 'aria-label',
};

function readTranslated(page) {
  return page.evaluate(attributes => Object.entries(attributes).flatMap(([marker, attribute]) =>
    [...document.querySelectorAll(`[${marker}]`)].map(element => ({
      key: element.getAttribute(marker),
      value: (attribute ? element.getAttribute(attribute) : element.textContent).replace(/\s+/g, ' ').trim(),
    }))), translatedAttributes);
}

const inDictionary = (entries, dictionary) => entries.map(({ key }) => ({ key, value: dictionary[key] }));

test('both dictionaries have the same keys', async () => {
  const english = Object.keys(await loadDictionary('en')).sort();
  const german = Object.keys(await loadDictionary('de')).sort();
  expect(english.length).toBeGreaterThan(100);
  expect(german).toEqual(english);
});

for (const [name, path] of Object.entries(pages)) {
  test.describe(name, () => {
    test.describe('without JavaScript', () => {
      test.use({ javaScriptEnabled: false });
      test('the English HTML matches the English dictionary', async ({ page }) => {
        await open(page, path);
        const entries = await readTranslated(page);
        expect(entries.length).toBeGreaterThan(40);
        expect(entries).toEqual(inDictionary(entries, await loadDictionary('en')));
      });
    });

    test('EN, DE, EN and reload update text, language and description', async ({ page }) => {
      const description = page.locator('meta[name="description"]');
      const dictionaries = { en: await loadDictionary('en'), de: await loadDictionary('de') };
      const descriptionKey = name === 'homepage' ? 'meta_description' : 'imprint_meta_description';

      const expectLanguage = async language => {
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        await expect(description).toHaveAttribute('content', dictionaries[language][descriptionKey]);
        const entries = await readTranslated(page);
        expect(entries).toEqual(inDictionary(entries, dictionaries[language]));
      };

      await open(page, path);
      await expectLanguage('en');
      await languageSelect(page).focus();
      await languageSelect(page).selectOption('de');
      await expectLanguage('de');
      await expect(languageSelect(page)).toBeFocused();
      await expect(languageSelect(page)).toHaveAccessibleName('Sprache wählen');
      await page.reload({ waitUntil: 'networkidle' });
      await expectLanguage('de');
      await languageSelect(page).selectOption('en');
      await expectLanguage('en');
      await expect(languageSelect(page)).toHaveAccessibleName('Select language');
      await page.reload({ waitUntil: 'networkidle' });
      await expectLanguage('en');
    });
  });
}

test('switching keeps the same links and their focus', async ({ page }) => {
  await open(page, pages.homepage);
  const skillsLink = await page.locator('#skills-link').elementHandle();
  await skillsLink.focus();
  await languageSelect(page).evaluate(select => {
    select.value = 'de';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#tagline')).toHaveText(/^Ich mache/);
  expect(await skillsLink.evaluate(link => link.isConnected && document.activeElement === link)).toBe(true);
});

test.describe('particle button', () => {
  needsWebGL(test);
  test('is announced with its visible label', async ({ page }) => {
    await open(page, pages.homepage);
    await expect(particleToggle(page)).toHaveAccessibleName('Disable Particles');
    await particleToggle(page).click();
    await expect(particleToggle(page)).toHaveAccessibleName('Enable Particles');
    await languageSelect(page).selectOption('de');
    await expect(particleToggle(page)).toHaveAccessibleName('Partikel aktivieren');
    await particleToggle(page).click();
    await expect(particleToggle(page)).toHaveAccessibleName('Partikel deaktivieren');
  });
});

test('contact icons have visible labels in both languages', async ({ page }) => {
  await open(page, pages.homepage);
  const links = page.locator('#contact-options a');
  const labels = () => links.evaluateAll(all => all.map(link => link.innerText.trim()));
  expect(await labels()).toEqual(['Message', 'Email', 'GitHub', 'Video call']);
  await languageSelect(page).selectOption('de');
  await expect.poll(labels).toEqual(['Nachricht', 'E-Mail', 'GitHub', 'Videoanruf']);
  for (const link of await links.all()) {
    await expect(link).toHaveAccessibleName((await link.innerText()).trim());
  }
});
