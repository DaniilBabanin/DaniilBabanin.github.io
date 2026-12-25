// Shared i18n initialization code to avoid duplication between pages
export async function initializeI18n() {
  try {
    const i18nModule = await import('./i18n.min.js');
    const i18n = i18nModule.default;
    
    // Wait for i18n to be initialized
    await i18n.initialized;
    
    return i18n;
  } catch (error) {
    console.error('Failed to initialize i18n:', error);
    return null;
  }
}

// Function to dynamically load translations for a specific language
export async function loadLanguageTranslations(language) {
  try {
    let translationsModule;
    if (language === 'de') {
      translationsModule = await import('./translations-de.min.js');
    } else {
      // Default to English
      translationsModule = await import('./translations-en.min.js');
    }
    
    return translationsModule.translations;
  } catch (error) {
    console.error(`Failed to load translations for ${language}:`, error);
    return null;
  }
}

// Replace text and attributes with translations. Missing keys leave them unchanged.
export function translatePage(i18n) {
  document.documentElement.lang = i18n.getCurrentLanguage();

  document.querySelectorAll('[data-i18n]').forEach(element => {
    const translation = i18n.t(element.getAttribute('data-i18n'));
    if (translation !== undefined) element.textContent = translation;
  });

  for (const attribute of ['aria-label', 'content', 'placeholder', 'title']) {
    document.querySelectorAll(`[data-i18n-${attribute}]`).forEach(element => {
      const translation = i18n.t(element.getAttribute(`data-i18n-${attribute}`));
      if (translation !== undefined) element.setAttribute(attribute, translation);
    });
  }
}

// Translate the page and connect the language selector. When anything fails to
// load, the page keeps the text it has.
export async function setupLanguage() {
  const i18n = await initializeI18n();
  if (!i18n) return;
  translatePage(i18n);

  const languageSwitcher = document.getElementById('language-switcher');
  languageSwitcher.value = i18n.getCurrentLanguage();
  languageSwitcher.addEventListener('change', async () => {
    if (await i18n.setLanguage(languageSwitcher.value)) translatePage(i18n);
    languageSwitcher.value = i18n.getCurrentLanguage();
  });
}
