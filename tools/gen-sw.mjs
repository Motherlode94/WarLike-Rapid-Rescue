// Régénère la liste ASSETS de sw.js et aligne le nom du cache sur VERSION.
// Usage : node tools/gen-sw.mjs
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { VERSION } from '../src/core/config.js';
const root = new URL('../', import.meta.url);
const walk = d => readdirSync(new URL(d, root)).sort().flatMap(f => statSync(new URL(`${d}/${f}`, root)).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]);
const files = ['./', 'index.html', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'vendor/three.module.min.js', ...walk('src')];
let sw = readFileSync(new URL('sw.js', root), 'utf8');
sw = sw.replace(/const CACHE = '[^']*';/, `const CACHE = 'rapid-rescue-${VERSION}';`)
       .replace(/const ASSETS = \[[\s\S]*?\];/, `const ASSETS = [\n${files.map(f => `  '${f}'`).join(',\n')}\n];`);
writeFileSync(new URL('sw.js', root), sw);
console.log(`sw.js : ${files.length} fichiers, cache rapid-rescue-${VERSION}`);
