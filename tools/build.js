#!/usr/bin/env node
// Builds the single-file game (index.html) from src/, vendor/ and assets/.
// Usage: node tools/build.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// Module order matters: later modules use globals set up by earlier ones.
const MODULES = ['engine', 'render3', 'models', 'props', 'paint', 'handposes', 'audio', 'data', 'world', 'player',
  'interact', 'stations', 'business', 'ui', 'tutorial', 'save', 'main'];

let out = rd('src/shell.html');
out += '<script>\n' + rd('vendor/three.bundle.js') + '\n' + rd('assets/assets.js');
for (const m of MODULES) out += `// ---- ${m}.js ----\n` + rd(`src/${m}.js`);
out += '\n</script></body></html>\n';
fs.writeFileSync(path.join(root, 'index.html'), out);
console.log('index.html', (out.length / 1e6).toFixed(2), 'MB');
