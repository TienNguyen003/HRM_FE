const fs = require('fs');
const path = require('path');

const base = 'src/locales';

function load(ns, lang) {
  try { return JSON.parse(fs.readFileSync(path.join(base, lang, ns + '.json'))); }
  catch { return null; }
}
function get(obj, key) {
  return key.split('.').reduce((o, k) => (o && typeof o === 'object') ? o[k] : undefined, obj);
}

const files = [];
function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (/\.(js|jsx|ts|tsx)$/.test(f.name)) files.push(p);
  }
}
walk('src');

// regex to find useTranslation(['ns1','ns2']) or useTranslation('ns') or useTranslation()
const nsRegex = /useTranslation\(([^)]*)\)/g;
const tRegex = /\bt\(\s*['"`]([^'"`]+)['"`]/g;

let totalMissing = 0;
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const nsMatches = [...src.matchAll(nsRegex)];
  // determine namespaces per file: default ['translation'] if none
  let namespaces = ['translation'];
  if (nsMatches.length) {
    // take first
    const arg = nsMatches[0][1].trim();
    if (arg.startsWith('[')) {
      namespaces = [...arg.matchAll(/['"`]([^'"`]+)['"`]/g)].map(m => m[1]);
    } else if (arg && arg !== '') {
      const m = arg.match(/['"`]([^'"`]+)['"`]/);
      if (m) namespaces = [m[1]];
    }
  }
  // load locale objects for en (fallback) and vi
  const locs = {};
  for (const ns of namespaces) {
    locs[ns] = { en: load(ns, 'en'), vi: load(ns, 'vi') };
  }
  const tCalls = [...src.matchAll(tRegex)];
  const missing = new Set();
  for (const m of tCalls) {
    const key = m[1];
    // if key has namespace prefix like 'ns:key'
    let ns = null, k = key;
    if (key.includes(':')) {
      [ns, k] = key.split(':');
    }
    const candidates = ns ? [ns] : namespaces;
    let found = false;
    for (const c of candidates) {
      if (locs[c] && (get(locs[c].en, k) !== undefined || get(locs[c].vi, k) !== undefined)) { found = true; break; }
    }
    if (!found) missing.add(key);
  }
  if (missing.size) {
    totalMissing++;
    console.log(`\n${file}: namespaces=${namespaces.join(',')}`);
    console.log('  missing keys:', [...missing].slice(0, 60).join(', '));
  }
}
console.log('\nFiles with missing keys:', totalMissing);
