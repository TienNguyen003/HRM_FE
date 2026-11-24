/* Reproduce the app's i18next init with a fake browser environment. */
const store = { language: process.env.STORED_LANG || 'vi' };

global.window = {
    localStorage: {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => { store[k] = v; },
        removeItem: (k) => { delete store[k]; },
    },
};
global.document = { documentElement: { getAttribute: () => null }, cookie: '' };
global.navigator = { languages: ['en-US', 'en'], language: 'en-US' };

const i18next = require('i18next');
const LanguageDetector = require('i18next-browser-languagedetector');
const translationEN = require('../src/locales/en/translation.json');
const translationVI = require('../src/locales/vi/translation.json');

const SUPPORTED_LANGUAGES = ['vi', 'en'];
const DEFAULT_LANGUAGE = 'vi';
function normalizeLanguage(language) {
    const base = String(language || '').trim().toLowerCase().split(/[-_]/)[0];
    return SUPPORTED_LANGUAGES.includes(base) ? base : DEFAULT_LANGUAGE;
}

// Same migration block as config_translation.js
const legacyLanguage = global.window.localStorage.getItem('i18nextLng');
if (legacyLanguage && !global.window.localStorage.getItem('language')) {
    global.window.localStorage.setItem('language', normalizeLanguage(legacyLanguage));
}

i18next
    .use(LanguageDetector)
    .use(require('react-i18next').initReactI18next)
    .init({
        debug: false,
        resources: {
            en: { translation: translationEN },
            vi: { translation: translationVI },
        },
        fallbackLng: DEFAULT_LANGUAGE,
        supportedLngs: SUPPORTED_LANGUAGES,
        nonExplicitSupportedLngs: true,
        load: 'languageOnly',
        detection: {
            order: ['localStorage', 'navigator'],
            caches: ['localStorage'],
            lookupLocalStorage: 'language',
            convertDetectedLanguage: normalizeLanguage,
        },
        interpolation: { escapeValue: false },
    })
    .then(() => {
        console.log('stored keys      :', JSON.stringify(store));
        console.log('i18n.language    :', i18next.language);
        console.log('resolvedLanguage :', i18next.resolvedLanguage);
        console.log("t('common.hrm')  :", i18next.t('common.hrm'));
        console.log("t('common.Search'): ", i18next.t('common.Search'));

        console.log('--- now switching to vi via changeLanguage ---');
        return i18next.changeLanguage('vi').then(() => {
            console.log('stored keys      :', JSON.stringify(store));
            console.log('i18n.language    :', i18next.language);
            console.log("t('common.hrm')  :", i18next.t('common.hrm'));
        });
    })
    .catch((e) => {
        console.error('FAILED:', e);
        process.exit(1);
    });
