/**
 * i18n Library
 * Handles language detection and translation
 */

class I18n {
  constructor() {
    this.translations = {}; // the loaded language only
    this.currentLanguage = 'en'; // the HTML is English until a dictionary is loaded
    this.defaultLanguage = 'en';
    this.supportedLanguages = ['en', 'de'];
    this.latestRequest = 0;
  }

  async init() {
    await this.loadLanguage(this.detectLanguage());
  }

  detectLanguage() {
    // Check if we already have a language preference in localStorage
    let savedLanguage = null;
    try {
      savedLanguage = localStorage.getItem('language');
    } catch (error) {
      // Storage denied: fall through to the browser language
    }
    if (this.supportedLanguages.includes(savedLanguage)) {
      return savedLanguage;
    }

    // If German is detected, use German, otherwise default to English
    const browserLanguage = navigator.language || 'en';
    return browserLanguage.startsWith('de') ? 'de' : this.defaultLanguage;
  }

  // Load a dictionary and make its language active. Returns false, with nothing
  // changed, when loading fails or a later request has replaced this one.
  async loadLanguage(language) {
    const request = ++this.latestRequest;
    try {
      const translationsModule = language === 'de'
        ? await import('./translations-de.min.js')
        : await import('./translations-en.min.js');
      if (request !== this.latestRequest) return false;
      this.translations = translationsModule.translations[language];
      this.currentLanguage = language;
      return true;
    } catch (error) {
      console.error(`Failed to load translations for ${language}:`, error);
      return false;
    }
  }

  async setLanguage(language) {
    if (!this.supportedLanguages.includes(language)) return false;
    if (!(await this.loadLanguage(language))) return false;
    try {
      localStorage.setItem('language', language);
    } catch (error) {
      // Storage denied: the choice lasts until the page is closed
    }
    return true;
  }

  // Returns undefined for a missing key, so that callers can keep the existing text
  t(key) {
    return this.translations[key];
  }

  getCurrentLanguage() {
    return this.currentLanguage;
  }

  getSupportedLanguages() {
    return this.supportedLanguages;
  }
}

// Create a singleton instance
const i18n = new I18n();

// Create a promise that resolves when initialization is complete
i18n.initialized = i18n.init();

// Export the instance
if (typeof window !== 'undefined') {
  window.i18n = i18n;
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = i18n;
}

// Also export as default for ES6 module imports
export default i18n;
