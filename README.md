# Royal Mint Simulator

A first-person medieval coin-minting workshop game that runs in the browser (three.js, fully offline).

Play it by opening `index.html`. That file is **generated**, so don't edit it by hand.

## Project layout

| Path | What it is |
| --- | --- |
| `src/shell.html` | Page markup and CSS (HUD, menus, loading screen) |
| `src/*.js` | Game modules: engine, renderer, models, props, world layout, stations, UI, save, … |
| `src/props.js` | Detailed workshop equipment (anvil, workbenches, vice, mould, crucible stand, die rack, …) |
| `src/paint.js` | Hand-painted, tileable wood / brick / stone / plaster / floor textures generated at load |
| `vendor/three.bundle.js` | Bundled three.js (MIT) |
| `assets/assets.js` | Embedded Poly Haven models, PBR textures and HDR (CC0) |
| `tools/build.js` | Concatenates everything into `index.html` |
| `tools/fetch_polyhaven.py` | Downloads CC0 models from Poly Haven and embeds them in `assets/assets.js` |
| `tools/shots.js` | Renders screenshots of each station with headless Chromium for visual review |

## Building

```bash
node tools/build.js
```

## Screenshots

Needs Playwright with Chromium:

```bash
node tools/shots.js shots
```
