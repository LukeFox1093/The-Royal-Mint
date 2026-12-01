// ===== RMS Paint: hand-painted, tileable surface textures generated at load =====
// Replaces the photo-scanned room/furniture textures (same keys) with stylised painted ones:
// clean value shapes, drawn grain, bevel highlights along seams and a warm, coherent palette.
// Each surface yields <key>_Diffuse, <key>_nor_gl and <key>_arm canvases.
(function () {
  const RMS = window.RMS;
  const S = 256;
  // ---------- tileable value noise ----------
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y, p, s) => { // period p (cells)
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(((xi % p) + p) % p, ((yi % p) + p) % p, s), b = hash((((xi + 1) % p) + p) % p, ((yi % p) + p) % p, s);
    const c = hash(((xi % p) + p) % p, (((yi + 1) % p) + p) % p, s), d = hash((((xi + 1) % p) + p) % p, (((yi + 1) % p) + p) % p, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, y, p, s, oct = 4) => { let t = 0, amp = 0.5, f = 1; for (let o = 0; o < oct; o++) { t += amp * vnoise(x * f, y * f, p * f, s + o * 17); amp *= 0.5; f *= 2; } return t / 0.9375; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const sat = (t) => Math.max(0, Math.min(1, t));
  const sstep = (a, b, t) => { t = sat((t - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  // a painter fills col (rgb 0..1), h (height 0..1), r (roughness 0..1) for each pixel
  const surface = (fn) => {
    const col = new Float32Array(S * S * 3), h = new Float32Array(S * S), r = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, o = fn(x / S, y / S); col[i * 3] = o.c[0]; col[i * 3 + 1] = o.c[1]; col[i * 3 + 2] = o.c[2]; h[i] = o.h; r[i] = o.r ?? 0.8; }
    return { col, h, r };
  };
  const toCanvases = ({ col, h, r }, bump = 3, aoK = 0.6) => {
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
    const dC = mk(), nC = mk(), aC = mk();
    const dI = dC.getContext('2d').createImageData(S, S), nI = nC.getContext('2d').createImageData(S, S), aI = aC.getContext('2d').createImageData(S, S);
    const H = (x, y) => h[((y + S) % S) * S + ((x + S) % S)];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, o = i * 4;
      // cavity/AO from local height deficit (cheap 5-tap)
      const hh = h[i], avg = (H(x - 3, y) + H(x + 3, y) + H(x, y - 3) + H(x, y + 3)) / 4, ao = sat(1 - Math.max(0, avg - hh) * 4 * aoK);
      // painted edge light: brighten where the surface faces up-left (stylised bevel highlight)
      const dx = (H(x + 1, y) - H(x - 1, y)) * bump, dy = (H(x, y + 1) - H(x, y - 1)) * bump, lit = sat(0.5 + (-dx - dy) * 0.9);
      const k = (0.82 + 0.36 * lit) * (0.7 + 0.3 * ao);
      dI.data[o] = sat(col[i * 3] * k) * 255; dI.data[o + 1] = sat(col[i * 3 + 1] * k) * 255; dI.data[o + 2] = sat(col[i * 3 + 2] * k) * 255; dI.data[o + 3] = 255;
      const l = Math.hypot(dx, dy, 1); nI.data[o] = (-dx / l * 0.5 + 0.5) * 255; nI.data[o + 1] = (dy / l * 0.5 + 0.5) * 255; nI.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; nI.data[o + 3] = 255;
      aI.data[o] = ao * 255; aI.data[o + 1] = sat(r[i]) * 255; aI.data[o + 2] = 0; aI.data[o + 3] = 255;
    }
    dC.getContext('2d').putImageData(dI, 0, 0); nC.getContext('2d').putImageData(nI, 0, 0); aC.getContext('2d').putImageData(aI, 0, 0);
    return { d: dC, n: nC, a: aC };
  };

  // ---------- wood ----------
  // grain runs along v (vertical); `boards` splits u into planks with seams
  const wood = (o) => {
    const base = hex(o.base), dark = hex(o.dark), light = hex(o.light), R = rng(o.seed || 7);
    const nb = o.boards || 1, tints = [], offs = []; for (let k = 0; k < nb; k++) { tints.push(0.88 + R() * 0.24); offs.push(R() * 40); }
    const knots = []; for (let k = 0; k < (o.knots ?? 2); k++) knots.push([R(), R(), 0.02 + R() * 0.02]);
    return surface((u, v) => {
      const bi = Math.min(nb - 1, Math.floor(u * nb)), bu = u * nb - bi, t = tints[bi];
      // warp grain by low-frequency noise and knots
      let w = fbm(u * 4, v * 2, 4, 3 + bi) * 1.6; for (const [kx, ky, kr] of knots) { const dx = (u - kx), dy = (v - ky) * 0.35, d = Math.hypot(dx, dy); w += kr * 0.12 / (d + 0.02) * Math.exp(-d / (kr * 2)); }
      const ring = 0.5 + 0.5 * Math.sin((u * nb * (o.rings || 9) + w * 3 + offs[bi]) * Math.PI * 2);
      const streak = fbm(u * 64, v * 3, 64, 11 + bi, 3);
      let c = mix(base, dark, sstep(0.55, 0.95, ring) * 0.55 + sstep(0.6, 0.9, streak) * 0.25);
      c = mix(c, light, sstep(0.1, 0.0, ring) * 0.35 + sstep(0.35, 0.15, streak) * 0.2);
      c = c.map(x => x * t * (0.92 + 0.16 * fbm(u * 2, v * 2, 2, 41)));
      // cracks (long thin dark lines) on rough boards
      let hgt = 0.75 + streak * 0.08;
      if (o.cracks) { const cr = Math.abs(vnoise(u * 3, v * 0.5, 3, 77 + bi) - 0.5); if (cr < 0.006) { c = c.map(x => x * 0.55); hgt -= 0.25; } }
      // plank seams: dark gap, bevelled edges
      if (nb > 1) { const e = Math.min(bu, 1 - bu) * S / nb; const bev = sstep(0, 3, e); hgt = hgt * bev; if (e < 0.8) c = c.map(x => x * 0.35); }
      // end joints across long boards
      if (o.joints) { const jv = (v + offs[bi] * 0.37) % 1, ej = Math.min(jv, 1 - jv) * S; if (ej < 2.5) { hgt *= sstep(0, 2.5, ej); if (ej < 0.7) c = c.map(x => x * 0.4); } }
      return { c, h: hgt, r: 0.72 + streak * 0.15 };
    });
  };

  // ---------- masonry: rows of blocks/bricks with mortar ----------
  const masonry = (o) => {
    const base = hex(o.base), alt = hex(o.alt), mortar = hex(o.mortar), R = rng(o.seed || 3);
    const rows = o.rows, cols = o.cols, gap = o.gap, cell = [];
    for (let j = 0; j < rows; j++) { const row = []; let acc = 0; const sh = j % 2 ? 0.5 : 0; while (acc < cols - 1e-6) { const w = o.irregular ? Math.min(cols - acc, 0.7 + R() * 0.9) : 1; row.push([acc, w, R(), R()]); acc += w; } cell.push({ sh, row }); }
    return surface((u, v) => {
      const j = Math.floor(v * rows), rv = v * rows - j, rowD = cell[j];
      let cu = ((u * cols + rowD.sh * (o.irregular ? 1.3 : 1)) % cols + cols) % cols, b = rowD.row[0];
      for (const bb of rowD.row) if (cu >= bb[0] && cu < bb[0] + bb[1]) b = bb;
      const bu = (cu - b[0]) / b[1], eu = Math.min(bu, 1 - bu) * b[1] / cols * S, ev = Math.min(rv, 1 - rv) / rows * S;
      // rounded/chipped edge distance
      const chip = fbm(u * 24, v * 24, 24, 9) * 3, e = Math.min(eu, ev) - chip * (o.chip || 1);
      const n = fbm(u * 8, v * 8, 8, 5), fine = fbm(u * 48, v * 48, 48, 6, 2);
      let c = mix(base, alt, b[2] * 0.8); c = c.map(x => x * (0.86 + 0.28 * n) * (0.94 + 0.12 * fine));
      if (e < gap) { const m = fbm(u * 64, v * 64, 64, 8, 2); return { c: mortar.map(x => x * (0.85 + 0.3 * m)), h: 0.1 + 0.1 * m, r: 0.95 }; }
      const bev = sstep(gap, gap + (o.bevel || 6), e);
      return { c, h: 0.35 + 0.55 * bev + fine * 0.06, r: 0.82 + 0.1 * fine };
    });
  };

  // ---------- flagstone floor: tileable Voronoi cells ----------
  const flags = (o) => {
    // jittered grid (G x G cells, one stone per cell) so each pixel only checks its 3x3 neighbourhood
    const G = o.grid, R = rng(o.seed || 11), pts = [];
    for (let j = 0; j < G; j++) { const row = []; for (let i = 0; i < G; i++) row.push([(i + 0.15 + R() * 0.7) / G, (j + 0.15 + R() * 0.7) / G, R()]); pts.push(row); }
    const base = hex(o.base), alt = hex(o.alt), grout = hex(o.grout);
    return surface((u, v) => {
      let d1 = 9, d2 = 9, id = 0; const ci = Math.floor(u * G), cj = Math.floor(v * G);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = ci + di, j = cj + dj, wi = ((i % G) + G) % G, wj = ((j % G) + G) % G, p = pts[wj][wi];
        const px = p[0] + (i - wi) / G, py = p[1] + (j - wj) / G, d = Math.hypot(u - px, v - py);
        if (d < d1) { d2 = d1; d1 = d; id = p[2]; } else if (d < d2) d2 = d;
      }
      const e = (d2 - d1) * S * 0.5 - fbm(u * 20, v * 20, 20, 4) * 1.5;
      const n = fbm(u * 6, v * 6, 6, 2), fine = fbm(u * 40, v * 40, 40, 3, 2);
      if (e < o.gap) return { c: grout.map(x => x * (0.8 + 0.4 * fine)), h: 0.05, r: 0.95 };
      let c = mix(base, alt, id); c = c.map(x => x * (0.84 + 0.3 * n) * (0.94 + 0.12 * fine));
      return { c, h: 0.4 + 0.5 * sstep(o.gap, o.gap + 5, e) + 0.06 * fine, r: 0.78 + 0.12 * fine };
    });
  };

  // ---------- plaster: warm lime wash with soft patches and faint brush marks ----------
  const plaster = (o) => {
    const base = hex(o.base), dark = hex(o.dark), light = hex(o.light);
    return surface((u, v) => {
      const n = fbm(u * 3, v * 3, 3, 21), m = fbm(u * 12, v * 12, 12, 22, 3), brush = fbm(u * 2, v * 40, 2, 23, 2);
      let c = mix(base, dark, sstep(0.55, 0.8, n) * 0.5); c = mix(c, light, sstep(0.45, 0.2, m) * 0.35); c = c.map(x => x * (0.95 + 0.1 * brush));
      return { c, h: 0.5 + 0.2 * m + 0.05 * brush, r: 0.9 };
    });
  };

  // ---------- painted textures by original key ----------
  const PAINT = {
    // furniture and timber
    wood_table_worn: () => wood({ base: '#946a48', dark: '#62402a', light: '#b88e64', rings: 5, knots: 2, seed: 3 }),
    dark_wood: () => wood({ base: '#7a4a2a', dark: '#4a2a16', light: '#9c6a40', rings: 8, knots: 1, seed: 5 }),
    rough_wood: () => wood({ base: '#866448', dark: '#56402e', light: '#a88a66', rings: 6, knots: 2, seed: 9 }),
    old_planks_02: () => wood({ base: '#927050', dark: '#5c4430', light: '#b49272', boards: 4, rings: 3, joints: true, seed: 13 }),
    medieval_wood: () => wood({ base: '#80603e', dark: '#523a24', light: '#a2805a', boards: 4, rings: 3, seed: 17 }),
    roof_planks: () => wood({ base: '#725238', dark: '#46301e', light: '#94704e', boards: 5, rings: 3, joints: true, seed: 19 }),
    rough_pine_door: () => wood({ base: '#8a5a34', dark: '#55341c', light: '#b07a4a', boards: 4, rings: 4, seed: 23 }),
    // masonry
    medieval_red_brick: () => masonry({ base: '#a4553a', alt: '#83422c', mortar: '#b6a284', rows: 16, cols: 4, gap: 1.7, bevel: 3, chip: 0.8, seed: 4 }),
    medieval_blocks_02: () => masonry({ base: '#a89a86', alt: '#8a7c6a', mortar: '#6a5e50', rows: 6, cols: 3, gap: 2, bevel: 6, chip: 1.3, irregular: true, seed: 6 }),
    monastery_stone_floor: () => flags({ base: '#958068', alt: '#6c5a48', grout: '#3e3228', grid: 5, gap: 1.6, seed: 12 }),
    // walls
    grey_plaster_02: () => plaster({ base: '#d8c094', dark: '#b8966a', light: '#ead8b0' }),
  };
  const painted = RMS.paintedKeys = new Set(Object.keys(PAINT));

  RMS.paint = (A, onProgress) => {
    const keys = Object.keys(PAINT); let done = 0;
    for (const k of keys) {
      const t = toCanvases(PAINT[k](), k.includes('brick') || k.includes('blocks') || k.includes('floor') ? 4 : 2.2);
      A.tex[k + '_Diffuse'] = t.d; A.tex[k + '_nor_gl'] = t.n; A.tex[k + '_arm'] = t.a;
      if (onProgress) onProgress(++done / keys.length);
    }
  };
  // material tints were tuned for photo scans; soften them toward white for painted keys
  RMS.paintTint = (key, col) => painted.has(key) ? col.map(c => 1 - (1 - c) * 0.35) : col;
})();
