import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import translationEN from '../locales/en/translation.json';
import translationVI from '../locales/vi/translation.json';
import LanguageDetector from 'i18next-browser-languagedetector';

export const SUPPORTED_LANGUAGES = ['vi', 'en'];
export const DEFAULT_LANGUAGE = 'vi';

/**
 * Collapses a detector/i18next value ("en-US", "vi-VN", undefined, ...) to one
 * of the languages the app actually ships. Without this, `i18n.language` can
 * be "en-US" while the <select> only offers "en", which makes the selector
 * render blank after login and makes re-selecting English a no-op.
 */
export function normalizeLanguage(language) {
  const base = String(language || '').trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGUAGES.includes(base) ? base : DEFAULT_LANGUAGE;
}

// Both the login screen and the shell have historically written the plain
// "language" key, while the detector defaults to "i18nextLng". Migrate the
// legacy key on every boot: it wins if it holds a supported language (this is
// also how a hand-edited value is honoured), then it is removed so that
// "language" stays the single source of truth.
try {
  const legacyLanguage = localStorage.getItem('i18nextLng');
  if (legacyLanguage) {
    localStorage.removeItem('i18nextLng');
    const normalized = normalizeLanguage(legacyLanguage);
    if (String(legacyLanguage).trim().toLowerCase().split(/[-_]/)[0] === normalized) {
      localStorage.setItem('language', normalized);
    }
  }
} catch (error) {
  // localStorage can be unavailable (private mode / SSR); detection will
  // simply fall back to the navigator.
}

/**
 * Loads every JSON under `src/locales/<language>/<namespace>.json` and builds
 * i18next resources. New pages only need to drop a pair of JSON files in the
 * right folder — no import list to maintain here.
 */
function loadLocaleResources() {
  const resources = {};
  try {
    const context = require.context('../locales', true, /\.json$/);
    context.keys().forEach((path) => {
      const match = path.match(/^\.\/([^/]+)\/(.+)\.json$/);
      if (!match) return;
      const [, language, namespace] = match;
      resources[language] = resources[language] || {};
      resources[language][namespace] = context(path);
    });
  } catch (error) {
    // require.context is a webpack feature; fall back to the static imports
    // below when it is unavailable (e.g. unit tests run outside webpack).
  }
  return resources;
}

const loadedResources = loadLocaleResources();
const resources = {
  ...loadedResources,
  en: { ...loadedResources.en, translation: translationEN },
  vi: { ...loadedResources.vi, translation: translationVI },
};

i18next
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    debug: false,
    resources,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      // Single source of truth: both selectors persist here and the detector
      // reads it back on the next visit.
      lookupLocalStorage: 'language',
      convertDetectedLanguage: normalizeLanguage,
    },
    interpolation: {
      escapeValue: false
    }
  });

export default i18next;
