/**
 * i18n key-parity check: compares every locale namespace between `en` and `vi`.
 * Run with `npm run i18n:check`.
 */
const fs = require('fs');
const path = require('path');

const base = path.join(__dirname, 'src', 'locales');
const languages = ['en', 'vi'];

const listNamespaces = (lang) => {
    const dir = path.join(base, lang);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5)).sort();
};

const readKeys = (lang, ns) => {
    const file = path.join(base, lang, `${ns}.json`);
    try {
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        return Object.keys(data).sort();
    } catch {
        return null;
    }
};

const flatten = (obj, prefix = '') => Object.entries(obj || {}).flatMap(([key, value]) => {
    const full = prefix ? `${prefix}.${key}` : key;
    return value && typeof value === 'object' && !Array.isArray(value) ? flatten(value, full) : [full];
});

const enNamespaces = listNamespaces('en');
const viNamespaces = listNamespaces('vi');
const all = Array.from(new Set([...enNamespaces, ...viNamespaces]));
let mismatches = 0;

all.forEach((ns) => {
    const enKeys = readKeys('en', ns);
    const viKeys = readKeys('vi', ns);
    if (!enKeys || !viKeys) {
        console.log(`${ns}: MISSING (en=${Boolean(enKeys)}, vi=${Boolean(viKeys)})`);
        mismatches += 1;
        return;
    }
    const onlyEn = enKeys.filter((key) => !viKeys.includes(key));
    const onlyVi = viKeys.filter((key) => !enKeys.includes(key));
    if (onlyEn.length || onlyVi.length) {
        mismatches += 1;
        console.log(`${ns}: MISMATCH  only-en=[${onlyEn.join(', ')}]  only-vi=[${onlyVi.join(', ')}]`);
    } else {
        console.log(`${ns}: PARITY (${enKeys.length} top-level keys)`);
    }
});

console.log(`\n${all.length} namespaces checked, ${mismatches} mismatch(es).`);
process.exitCode = mismatches ? 1 : 0;
