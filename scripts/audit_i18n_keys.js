const fs = require('fs');
const path = require('path');

const base = 'src/locales';
const langs = ['en', 'vi'];

function walk(obj, prefix = '', out = new Set()) {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const k of Object.keys(obj)) {
      walk(obj[k], prefix ? prefix + '.' + k : k, out);
    }
  } else {
    out.add(prefix);
  }
  return out;
}

function flatKeys(obj) { return walk(obj); }

const nsSet = new Set();
for (const l of langs) {
  const dir = path.join(base, l);
  for (const f of fs.readdirSync(dir)) {
    if (f.endsWith('.json')) nsSet.add(f.replace('.json', ''));
  }
}

let totalIssues = 0;
for (const ns of [...nsSet].sort()) {
  const en = JSON.parse(fs.readFileSync(path.join(base, 'en', ns + '.json')));
  const vi = JSON.parse(fs.readFileSync(path.join(base, 'vi', ns + '.json')));
  const enKeys = flatKeys(en);
  const viKeys = flatKeys(vi);
  const onlyEn = [...enKeys].filter(k => !viKeys.has(k));
  const onlyVi = [...viKeys].filter(k => !enKeys.has(k));
  if (onlyEn.length || onlyVi.length) {
    totalIssues++;
    console.log(`\n[${ns}] enKeys=${enKeys.size} viKeys=${viKeys.size}`);
    if (onlyEn.length) console.log('  only in en:', onlyEn.slice(0, 40).join(', '));
    if (onlyVi.length) console.log('  only in vi:', onlyVi.slice(0, 40).join(', '));
  }
}
console.log('\nNamespaces with key parity issues:', totalIssues);
console.log('Total namespaces:', nsSet.size);
