const fs = require('fs');
const path = require('path');

const target = path.resolve('src/component/hrm/common/LibrarySelect.js');

function walk(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(p, out);
        else if (/\.(js|jsx)$/.test(entry.name)) out.push(p);
    }
    return out;
}

const files = walk(path.resolve('src/component')).filter((f) => f !== target);
let changed = 0;

for (const file of files) {
    let src = fs.readFileSync(file, 'utf8');
    // only convert real JSX selects (opening/closing tags)
    if (!/<select[\s>]/.test(src)) continue;

    src = src.replace(/<select\b/g, '<LibrarySelect');
    src = src.replace(/<\/select>/g, '</LibrarySelect>');

    if (!src.includes('LibrarySelect')) continue;

    // add import if not already importing it
    if (!/import\s+LibrarySelect\s+from/.test(src)) {
        let rel = path.relative(path.dirname(file), target).replace(/\\/g, '/');
        if (!rel.startsWith('.')) rel = `./${rel}`;
        const imp = `import LibrarySelect from '${rel}';\n`;
        // insert after the last top-level import line
        const lines = src.split('\n');
        let lastImport = -1;
        for (let i = 0; i < lines.length; i += 1) {
            if (/^import\s/.test(lines[i])) lastImport = i;
        }
        lines.splice(lastImport + 1, 0, imp.trimEnd());
        src = lines.join('\n');
    }

    fs.writeFileSync(file, src, 'utf8');
    changed += 1;
    console.log(path.relative(process.cwd(), file));
}
console.log(`\nConverted ${changed} files`);
