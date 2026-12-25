// Initialize i18n for imprint page
document.addEventListener('DOMContentLoaded', async function() {
  try {
    const { setupLanguage } = await import('./i18n/shared.min.js');
    await setupLanguage();
  } catch (error) {
    console.error('Translations unavailable, keeping the English page:', error);
  }
  document.documentElement.classList.remove('german-pending');
});
