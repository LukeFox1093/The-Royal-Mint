#!/usr/bin/env node
// Renders screenshots of each workshop station for visual review.
// Usage: node tools/shots.js [outDir] [viewName ...]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = process.argv[2] || 'shots';
const only = process.argv.slice(3);
// camera views: [name, x, z, yaw, pitch]  (yaw 0 looks toward -Z)
const VIEWS = [
  ['overview', 1.5, 3.2, 0.35, -0.12],
  ['furnace', -2.2, -1.2, 0.25, -0.3],
  ['pour', 0.4, -1.9, 0.1, -0.5],
  ['prep', 1.6, -2.0, -0.1, -0.5],
  ['anvil', 2.4, -1.3, -1.45, -0.42],
  ['press', 2.6, 0.6, -1.6, -0.35],
  ['west', 1.0, 0.5, 1.6, -0.15],
  ['door', -0.8, 1.6, 3.14, -0.05],
  ['anvilClose', 3.05, -1.25, -1.45, -0.75],
  ['rack', 3.75, -1.0, -1.5, -0.05],
  ['stand', -1.0, -2.3, 0.35, -0.6],
  ['vise', 1.85, -2.75, 0.0, -0.85],
  ['desk', -3.3, 1.35, 1.5708, -0.55],
  ['doorIn', -1.0, 1.9, 3.14159, 0.0],
  ['northWall', 1.5, 2.2, 3.14159, 0.05],
  ['fire', -2.6, -1.95, 0.0, -0.35],
];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('console.' + m.type(), m.text().slice(0, 300)); });
  await page.addInitScript(() => localStorage.setItem('rms_settings', JSON.stringify({ gfx: 'high', hands: 'auto' })));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForFunction(() => window.RMS_TEST && document.getElementById('loading').style.display === 'none', null, { timeout: 180000 });
  await page.evaluate(() => { const R = window.RMS_TEST.RMS; R.start('sandbox'); R.UI.close(true); });
  for (const [name, x, z, yaw, pitch] of VIEWS) {
    if (only.length && !only.includes(name)) continue;
    await page.evaluate(([x, z, yaw, pitch, name]) => { const R = window.RMS_TEST.RMS; R.UI.close(true); Object.assign(R.player, { x, z, yaw, pitch }); if (name === 'fire' && R.G && R.G.furnace) Object.assign(R.G.furnace, { lit: true, temp: 1150, fuel: 80 }); }, [x, z, yaw, pitch, name]);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(out, name + '.png') });
    console.log('shot', name);
  }
  await browser.close();
})();
