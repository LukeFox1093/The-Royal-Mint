// ===== RMS Models: procedural stylised medieval assets =====
(function () {
  const { Node, Mat, geo: G, tex: T, m4 } = RMS;
  const M = RMS.models = {};
  const PI = Math.PI;
  const mesh = (g, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { const n = new Node(g, mat); n.pos = p.slice(); n.rot = r.slice(); n.scl = s.slice(); return n; };
  M.mesh = mesh;
  const grp = (...c) => { const n = new Node(); n.add(...c); return n; };
  M.grp = grp;
  // merge several [geo, matrix] into one geo
  const mg = (...parts) => { const g = new RMS.Geo(); for (const [gg, p, r, s] of parts) g.merge(gg, m4.trs(p || [0, 0, 0], r || [0, 0, 0], s || [1, 1, 1])); return g; };
  M.mg = mg;

  // ---------- material palette ----------
  T.seed(77);
  const tx = {
    woodDark: T.wood([0.42, 0.26, 0.15], 4), woodMid: T.wood([0.6, 0.4, 0.24], 4), woodLight: T.wood([0.72, 0.55, 0.36], 3),
    woodBeam: T.wood([0.36, 0.24, 0.15], 1), floor: T.stone(), plaster: T.plaster(), brick: T.brick(),
    iron: T.metal([0.24, 0.24, 0.26], 128, 128, 8, 0.3), steel: T.metal([0.55, 0.56, 0.58], 128, 128, 12, 0.12),
    parch: T.parchment(), burlap: T.metal([0.62, 0.52, 0.36], 128, 128, 2, 0.35), leather: T.metal([0.45, 0.28, 0.16], 128, 128, 6, 0.25),
    clay: T.metal([0.3, 0.28, 0.27], 128, 128, 6, 0.3), felt: T.metal([0.18, 0.32, 0.22], 64, 64, 3, 0.2), straw: T.wood([0.85, 0.72, 0.4], 1, 128, 128),
  };
  M.tx = tx;
  // procedural cast / forged metal surface: mottled albedo + pitted normal map (tileable)
  M.castTex = (() => { let c = null; return () => {
    if (c) return c; const S = 256; T.seed(991);
    const alb = T.canvas(S, S), ax = alb.getContext('2d'); ax.fillStyle = '#d8d8d8'; ax.fillRect(0, 0, S, S); T.noise(ax, S, S, 48, 0.18); T.noise(ax, S, S, 12, 0.12); T.noise(ax, S, S, 3, 0.06);
    const h = T.canvas(S, S), hx = h.getContext('2d'); hx.fillStyle = '#808080'; hx.fillRect(0, 0, S, S); T.noise(hx, S, S, 20, 0.35); T.noise(hx, S, S, 5, 0.2);
    for (let i = 0; i < 260; i++) { const x = T.rnd() * S, y = T.rnd() * S, r = 0.8 + T.rnd() * 2.4; for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { hx.fillStyle = 'rgba(0,0,0,0.55)'; hx.beginPath(); hx.arc(x + dx, y + dy, r, 0, 7); hx.fill(); } ax.fillStyle = 'rgba(40,30,20,0.25)'; ax.beginPath(); ax.arc(x, y, r * 1.3, 0, 7); ax.fill(); }
    const src = hx.getImageData(0, 0, S, S).data, nm = T.canvas(S, S), nx = nm.getContext('2d'), img = nx.createImageData(S, S), d = img.data, H = (i, j) => src[(((j + S) % S) * S + ((i + S) % S)) * 4] / 255;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = (H(i + 1, j) - H(i - 1, j)) * 2.2, dy = (H(i, j + 1) - H(i, j - 1)) * 2.2, l = Math.hypot(dx, dy, 1), o = (j * S + i) * 4; d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (dy / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255; }
    nx.putImageData(img, 0, 0); return (c = { alb, nm });
  }; })();
  const P = (pbr, rep, o = {}) => new Mat(Object.assign({ pbr, color: [1, 1, 1], uvScale: [rep, rep] }, o));
  const mat = M.mat = {
    woodDark: P('dark_wood', 1.4, { color: [0.46, 0.36, 0.3] }),
    woodMid: P('wood_table_worn', 1.0),
    tableWood: P('wood_table_worn', 1.6, { color: [0.9, 0.82, 0.75] }),
    woodLight: P('old_planks_02', 0.8, { color: [1.1, 1.05, 1.0] }),
    beam: P('rough_wood', 0.7, { color: [0.62, 0.52, 0.45] }),
    floor: P('monastery_stone_floor', 0.4),
    plaster: P('grey_plaster_02', 0.45, { color: [1.18, 1.08, 0.92] }),
    brick: P('medieval_red_brick', 0.9),
    stone: P('medieval_blocks_02', 1.8, { color: [0.5, 0.46, 0.42] }),
    ceiling: P('roof_planks', 0.6, { color: [0.7, 0.62, 0.55] }),
    iron: null, steel: null,
    brass: new Mat({ color: [0.88, 0.67, 0.36], metalness: 1, rough: 0.32 }),
    copper: new Mat({ color: [0.93, 0.56, 0.42], metalness: 1, rough: 0.3 }),
    silver: new Mat({ color: [0.95, 0.95, 0.96], metalness: 1, rough: 0.22 }),
    gold: new Mat({ color: [1.0, 0.8, 0.38], metalness: 1, rough: 0.25 }),
    leather: P('brown_leather', 3),
    burlap: P('hessian_230', 2.5),
    clay: P('clay_plaster', 4, { color: [0.36, 0.33, 0.32] }),
    parch: new Mat({ map: tx.parch, color: [1, 1, 1], rough: 0.85, uvScale: [3, 3] }),
    felt: P('hessian_230', 4, { color: [0.3, 0.55, 0.32] }),
    straw: P('hessian_230', 3, { color: [1.25, 1.1, 0.6] }),
    wax: new Mat({ color: [0.95, 0.9, 0.8], rough: 0.5, emis: [0.12, 0.08, 0.03] }),
    flame: new Mat({ color: [1, 0.75, 0.3], unlit: true, noShadow: true }),
    ink: new Mat({ color: [0.04, 0.04, 0.06], rough: 0.2 }),
    soot: new Mat({ color: [0.05, 0.045, 0.04], rough: 0.95 }),
    coal: P('rusty_metal_03', 6, { color: [0.15, 0.13, 0.12], rough: 0.9, metalness: 0.1 }),
    glow: new Mat({ color: [1, 0.45, 0.12], unlit: true, noShadow: true }),
    glass: new Mat({ color: [0.85, 0.92, 1], opacity: 0.22, rough: 0.05, metalness: 0, transparent: true }),
    feather: new Mat({ color: [0.95, 0.93, 0.88], rough: 0.8, cull: false }),
    red: new Mat({ color: [0.5, 0.06, 0.05], rough: 0.45 }),
    sky: new Mat({ color: [0.78, 0.74, 0.62], unlit: true, noShadow: true }),
    shaft: new Mat({ color: [1, 0.88, 0.65], opacity: 0.06, unlit: true, transparent: true, noShadow: true, cull: false, depthWrite: false }),
    cloth: P('hessian_230', 5, { color: [0.8, 0.3, 0.2] }),
  };
  mat.iron = new Mat({ map: M.castTex().alb, nmap: M.castTex().nm, nscale: 0.5, uvScale: [3, 3], color: [0.19, 0.185, 0.18], metalness: 0.8, rough: 0.62, envK: 1.1 });
  mat.steel = new Mat({ map: M.castTex().alb, nmap: M.castTex().nm, nscale: 0.4, uvScale: [6, 6], color: [0.82, 0.83, 0.86], metalness: 1, rough: 0.32, envK: 2.6 });
  M.metalMat = { copper: mat.copper, silver: mat.silver, gold: mat.gold };
  M.metalCol = { copper: [0.93, 0.56, 0.42], silver: [0.95, 0.95, 0.96], gold: [1.0, 0.8, 0.38] };

  // ---------- coin designs ----------
  const DESIGNS = M.DESIGNS = ['crown', 'lion', 'shield', 'castle', 'guild', 'dragon', 'portrait', 'swords'];
  M.designName = { crown: 'Royal Crown', lion: 'Lion', shield: 'Shield', castle: 'Castle', guild: 'Merchant Guild', dragon: 'Dragon', portrait: 'Royal Portrait', swords: 'Crossed Swords' };
  // draw in 100x100 space centered at 50,50
  const drawDesign = {
    crown(x) { x.beginPath(); x.moveTo(26, 64); x.lineTo(22, 34); x.lineTo(36, 48); x.lineTo(42, 28); x.lineTo(50, 44); x.lineTo(58, 28); x.lineTo(64, 48); x.lineTo(78, 34); x.lineTo(74, 64); x.closePath(); x.fill(); x.fillRect(25, 66, 50, 8); for (const [cx, cy] of [[22, 31], [42, 25], [58, 25], [78, 31], [50, 41]]) { x.beginPath(); x.arc(cx, cy, 3.4, 0, 7); x.fill(); } },
    lion(x) { // stylised lion face with mane
      x.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2, r = i % 2 ? 23 : 30; x.lineTo(50 + Math.cos(a) * r, 52 + Math.sin(a) * r); } x.closePath(); x.fill();
      x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(50, 53, 17, 0, 7); x.fill(); x.restore();
      x.beginPath(); x.arc(50, 53, 14.5, 0, 7); x.fill();
      x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.ellipse(44, 49, 2.6, 1.8, 0, 0, 7); x.ellipse(56, 49, 2.6, 1.8, 0, 0, 7); x.fill();
      x.beginPath(); x.moveTo(46, 57); x.lineTo(54, 57); x.lineTo(50, 61); x.closePath(); x.fill(); x.lineWidth = 1.6; x.beginPath(); x.moveTo(50, 61); x.lineTo(50, 64); x.moveTo(45, 65); x.quadraticCurveTo(50, 67, 55, 65); x.stroke(); x.restore();
      x.beginPath(); x.arc(37, 37, 4, 0, 7); x.arc(63, 37, 4, 0, 7); x.fill();
    },
    shield(x) { x.beginPath(); x.moveTo(30, 26); x.lineTo(70, 26); x.lineTo(70, 50); x.quadraticCurveTo(68, 70, 50, 80); x.quadraticCurveTo(32, 70, 30, 50); x.closePath(); x.fill(); x.save(); x.globalCompositeOperation = 'destination-out'; x.fillRect(47, 30, 6, 44); x.fillRect(34, 42, 32, 6); x.restore(); },
    castle(x) { x.fillRect(28, 44, 44, 32); for (const tx0 of [24, 62]) { x.fillRect(tx0, 32, 14, 44); for (let k = 0; k < 3; k++) x.fillRect(tx0 + k * 5, 27, 3.5, 6); } x.fillRect(43, 24, 14, 22); for (let k = 0; k < 3; k++) x.fillRect(43 + k * 5, 19, 3.5, 6); x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(44, 76); x.lineTo(44, 64); x.arc(50, 64, 6, PI, 0); x.lineTo(56, 76); x.fill(); x.fillRect(29, 40, 3, 6); x.fillRect(67, 40, 3, 6); x.fillRect(48.5, 30, 3, 7); x.restore(); },
    guild(x) { x.fillRect(48, 22, 4, 52); x.fillRect(30, 30, 40, 3.5); x.fillRect(38, 74, 24, 5); x.lineWidth = 1.5; x.beginPath(); x.moveTo(32, 33); x.lineTo(24, 54); x.moveTo(32, 33); x.lineTo(40, 54); x.moveTo(68, 33); x.lineTo(60, 54); x.moveTo(68, 33); x.lineTo(76, 54); x.stroke(); x.beginPath(); x.ellipse(32, 55, 10, 3.5, 0, 0, PI); x.fill(); x.beginPath(); x.ellipse(68, 55, 10, 3.5, 0, 0, PI); x.fill(); x.beginPath(); x.arc(50, 22, 4, 0, 7); x.fill(); },
    dragon(x) { // wyvern silhouette
      x.beginPath(); x.moveTo(70, 30); x.quadraticCurveTo(78, 26, 80, 32); x.lineTo(74, 34); x.quadraticCurveTo(70, 40, 66, 46); x.quadraticCurveTo(62, 60, 50, 64); x.quadraticCurveTo(36, 68, 34, 78); x.quadraticCurveTo(28, 70, 40, 62); x.quadraticCurveTo(52, 56, 56, 44); x.quadraticCurveTo(60, 34, 70, 30); x.fill();
      x.beginPath(); x.moveTo(58, 44); x.lineTo(30, 22); x.lineTo(34, 32); x.lineTo(24, 30); x.lineTo(30, 40); x.lineTo(20, 42); x.lineTo(48, 52); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(34, 78); x.lineTo(28, 84); x.lineTo(38, 80); x.fill(); x.fillRect(52, 62, 3, 9); x.fillRect(60, 56, 3, 9);
    },
    portrait(x) { // bust in profile facing right with crown
      x.beginPath(); x.moveTo(38, 80); x.quadraticCurveTo(36, 66, 44, 62); x.lineTo(46, 56); x.quadraticCurveTo(38, 52, 38, 42); x.quadraticCurveTo(38, 28, 52, 28); x.quadraticCurveTo(62, 28, 63, 38); x.lineTo(67, 46); x.lineTo(63, 47); x.lineTo(64, 51); x.lineTo(62, 53); x.quadraticCurveTo(62, 58, 56, 58); x.lineTo(57, 62); x.quadraticCurveTo(68, 66, 68, 80); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(40, 31); x.lineTo(41, 20); x.lineTo(46, 26); x.lineTo(50, 17); x.lineTo(54, 25); x.lineTo(59, 19); x.lineTo(61, 31); x.closePath(); x.fill();
    },
    swords(x) { for (const s of [1, -1]) { x.save(); x.translate(50, 50); x.rotate(s * PI / 4); x.beginPath(); x.moveTo(-2.5, -30); x.lineTo(0, -36); x.lineTo(2.5, -30); x.lineTo(2.5, 14); x.lineTo(-2.5, 14); x.fill(); x.fillRect(-10, 14, 20, 4); x.fillRect(-1.8, 18, 3.6, 10); x.beginPath(); x.arc(0, 30, 3.2, 0, 7); x.fill(); x.restore(); } },
  };
  M.drawDesign = drawDesign;
  const coinTexCache = {};
  M.coinTex = (metal, design) => {
    const k = metal + '|' + design; if (coinTexCache[k]) return coinTexCache[k];
    const S = 256, c = T.canvas(S, S), x = c.getContext('2d'); const col = M.metalCol[metal];
    const sh = (f) => `rgb(${col.map(v => Math.round(Math.min(1, v * f) * 255)).join(',')})`;
    const g = x.createRadialGradient(S * 0.4, S * 0.38, S * 0.05, S / 2, S / 2, S * 0.55); g.addColorStop(0, sh(1.1)); g.addColorStop(1, sh(0.78)); x.fillStyle = g; x.fillRect(0, 0, S, S);
    T.seed(design.length * 31 + metal.length); T.noise(x, S, S, 8, 0.05);
    x.save(); x.scale(S / 100, S / 100);
    x.lineWidth = 2.2; x.strokeStyle = sh(1.25); x.beginPath(); x.arc(50, 50, 46.5, 0, 7); x.stroke(); x.strokeStyle = sh(0.55); x.lineWidth = 1; x.beginPath(); x.arc(50, 50, 44.5, 0, 7); x.stroke();
    // bead ring
    for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; x.fillStyle = sh(0.6); x.beginPath(); x.arc(50.4 + Math.cos(a) * 41.5, 50.4 + Math.sin(a) * 41.5, 1.2, 0, 7); x.fill(); x.fillStyle = sh(1.3); x.beginPath(); x.arc(50 + Math.cos(a) * 41.5, 50 + Math.sin(a) * 41.5, 1.0, 0, 7); x.fill(); }
    if (design) {
      const layer = (f, dx, dy) => { x.save(); x.translate(50, 50); x.scale(0.72, 0.72); x.translate(-50 + dx, -50 + dy); x.fillStyle = sh(f); x.strokeStyle = sh(f); drawDesign[design](x); x.restore(); };
      layer(0.72, 0.9, 0.9); layer(1.12, -0.5, -0.5); layer(1.0, 0, 0);
    }
    x.restore();
    // edge texel band (for coin side) at bottom row
    x.fillStyle = sh(0.9); x.fillRect(0, S - 3, S, 3);
    return (coinTexCache[k] = c);
  };
  M.blankTex = (metal) => {
    const k = metal + '|blank'; if (coinTexCache[k]) return coinTexCache[k];
    const S = 128, c = T.canvas(S, S), x = c.getContext('2d'), col = M.metalCol[metal];
    const sh = (f) => `rgb(${col.map(v => Math.round(Math.min(1, v * f) * 255)).join(',')})`;
    const g = x.createRadialGradient(S * 0.4, S * 0.38, 4, S / 2, S / 2, S * 0.6); g.addColorStop(0, sh(1.05)); g.addColorStop(1, sh(0.72)); x.fillStyle = g; x.fillRect(0, 0, S, S); T.noise(x, S, S, 5, 0.12);
    x.fillStyle = sh(0.85); x.fillRect(0, S - 3, S, 3);
    return (coinTexCache[k] = c);
  };
  M.dieTex = (design) => {
    const k = 'die|' + design; if (coinTexCache[k]) return coinTexCache[k];
    const S = 128, c = T.canvas(S, S), x = c.getContext('2d'); x.fillStyle = '#8d9096'; x.fillRect(0, 0, S, S); T.noise(x, S, S, 6, 0.12);
    x.save(); x.scale(S / 100, S / 100); x.strokeStyle = '#3c3f44'; x.lineWidth = 2; x.beginPath(); x.arc(50, 50, 45, 0, 7); x.stroke();
    x.translate(50, 50); x.scale(-0.72, 0.72); x.translate(-50, -50); x.fillStyle = '#2b2d31'; x.strokeStyle = '#2b2d31'; drawDesign[design](x); x.restore();
    x.fillStyle = '#7d8086'; x.fillRect(0, S - 3, S, 3);
    return (coinTexCache[k] = c);
  };
  const coinMatCache = {};
  // height-field -> normal map (raised relief); used for coins (and inverted for dies)
  const nmCache = {};
  M.coinNormal = (design) => {
    const k = 'n|' + design; if (nmCache[k]) return nmCache[k];
    const S = 256, h = T.canvas(S, S), x = h.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.save(); x.scale(S / 100, S / 100);
    x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.beginPath(); x.arc(50, 50, 46.5, 0, 7); x.stroke();
    if (design) { for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; x.fillStyle = '#ddd'; x.beginPath(); x.arc(50 + Math.cos(a) * 41.5, 50 + Math.sin(a) * 41.5, 1.1, 0, 7); x.fill(); }
      x.save(); x.translate(50, 50); x.scale(0.72, 0.72); x.translate(-50, -50); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; drawDesign[design](x); x.restore(); }
    x.restore();
    // blur for soft bevels
    const b = T.canvas(S, S), bx = b.getContext('2d'); bx.filter = 'blur(1.6px)'; bx.drawImage(h, 0, 0);
    const src = bx.getImageData(0, 0, S, S).data, out = T.canvas(S, S), ox = out.getContext('2d'), img = ox.createImageData(S, S), d = img.data, H = (i, j) => src[(((j + S) % S) * S + ((i + S) % S)) * 4] / 255;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = (H(i + 1, j) - H(i - 1, j)) * 3.2, dy = (H(i, j + 1) - H(i, j - 1)) * 3.2; const l = Math.hypot(dx, dy, 1); const o = (j * S + i) * 4; d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (dy / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255; }
    ox.putImageData(img, 0, 0); return (nmCache[k] = out);
  };
  M.coinMat = (metal, design) => { const k = metal + design; return coinMatCache[k] || (coinMatCache[k] = new Mat({ map: design ? M.coinTex(metal, design) : M.blankTex(metal), nmap: M.coinNormal(design), nscale: 1.4, color: [1, 1, 1], metalness: 1, rough: metal === 'copper' ? 0.36 : 0.26 })); };

  // label texture (signs)
  M.signTex = (text, w = 256, h = 64) => { const c = T.canvas(w, h), x = c.getContext('2d'); x.drawImage(tx.woodLight, 0, 0, w, h); x.fillStyle = 'rgba(40,20,5,0.15)'; x.fillRect(0, 0, w, h); x.font = `bold ${h * 0.42}px Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,240,200,0.4)'; x.fillText(text, w / 2 + 1, h / 2 + 1); x.fillStyle = '#2a1608'; x.fillText(text, w / 2, h / 2); return c; };

  // ---------- reusable geometry ----------
  const geoCache = {};
  const cg = (k, f) => geoCache[k] || (geoCache[k] = f());
  M.cg = cg;
  const turnedLeg = (h, r) => G.lathe([[0, 0], [r * 0.9, 0], [r, h * 0.04], [r * 0.75, h * 0.1], [r * 0.7, h * 0.45], [r * 1.05, h * 0.55], [r * 0.8, h * 0.62], [r * 0.85, h * 0.9], [r * 1.0, h * 0.95], [r, h], [0, h]], 10);

  // ---------- furniture ----------
  // plank-top table; returns {node, topY}
  M.table = (w, d, h, matTop = mat.woodMid, opt = {}) => {
    const n = new Node(); n.add(RMS.glNode('wooden_table_02', { fit: [w, h, d], mat: matTop === mat.woodMid ? mat.tableWood : matTop })); n.topY = h; return n;
  };
  M.desk = () => {
    const n = new Node();
    n.add(RMS.glNode('WoodenTable_01', { fit: [1.5, 0.78, 0.8] }));
    // back gallery: plain dark boards holding a row of leather-bound books
    n.add(mesh(G.swapUV(G.rbox(1.5, 0.3, 0.03, 0.008, 2)), mat.woodDark, [0, 0.93, -0.385]), mesh(G.swapUV(G.rbox(1.54, 0.03, 0.17, 0.01, 2)), mat.woodDark, [0, 1.095, -0.31]));
    for (const x of [-0.74, 0.74]) n.add(mesh(G.rbox(0.03, 0.32, 0.17, 0.006, 2), mat.woodDark, [x, 0.94, -0.31]));
    const books = RMS.glNode('book_encyclopedia_set_01', { only: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => 'book_encyclopedia_set_01_book' + String(k).padStart(2, '0')) });
    books.pos = [-0.44, 0.78, -0.3]; books.rot = [0, 0, 0]; n.add(books);
    const lean = RMS.glNode('book_encyclopedia_set_01', { only: ['book_encyclopedia_set_01_book11', 'book_encyclopedia_set_01_book12'] });
    lean.pos = [-0.25, 0.785, -0.3]; lean.rot = [0, 0, -0.22]; n.add(lean);
    // inkwell + quill + candle
    n.add(mesh(G.lathe([[0, 0], [0.03, 0], [0.032, 0.03], [0.018, 0.045], [0.012, 0.05], [0, 0.05]], 14), mat.ink, [0.45, 0.78, -0.15]));
    const quill = grp(mesh(G.cyl(0.002, 0.003, 0.22, 6), mat.feather, [0, 0.11, 0]), mesh(G.lathe([[0, 0], [0.012, 0.03], [0.016, 0.1], [0.008, 0.15], [0, 0.16]], 8), mat.feather, [0, 0.08, 0], [0, 0, 0], [1, 1, 0.15]));
    quill.pos = [0.46, 0.79, -0.15]; quill.rot = [0.3, 0.5, -0.35]; n.add(quill);
    const cnd = M.candle(); cnd.pos = [-0.6, 0.78, -0.12]; n.add(cnd);
    return n;
  };
  // aged paper with handwriting: stains, foxing, darker edges, ruled cursive lines in brown ink
  const pageCache = {};
  M.pageTex = (seed, o = {}) => {
    const k = seed + JSON.stringify(o); if (pageCache[k]) return pageCache[k];
    const W = 256, H = o.h || 340, c = T.canvas(W, H), x = c.getContext('2d'); T.seed(seed);
    x.fillStyle = '#e6d3a6'; x.fillRect(0, 0, W, H); T.noise(x, W, H, 24, 0.08); T.noise(x, W, H, 4, 0.05);
    for (let i = 0; i < 5; i++) { const g = x.createRadialGradient(T.rnd() * W, T.rnd() * H, 2, T.rnd() * W, T.rnd() * H, 20 + T.rnd() * 50); g.addColorStop(0, 'rgba(150,100,40,0.18)'); g.addColorStop(1, 'rgba(150,100,40,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    const v = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.65); v.addColorStop(0, 'rgba(90,55,20,0)'); v.addColorStop(1, 'rgba(90,55,20,0.45)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(45,25,10,0.85)'; x.lineCap = 'round'; x.lineJoin = 'round';
    const lines = o.lines || 14, top = o.top || 34, gap = (H - top - 30) / lines;
    if (o.title) { x.font = 'italic bold 22px Georgia, serif'; x.fillStyle = 'rgba(60,30,10,0.9)'; x.textAlign = 'center'; x.fillText(o.title, W / 2, 26); }
    for (let l = 0; l < lines; l++) {
      const y0 = top + gap * (l + 0.7), end = l === lines - 1 ? 60 + T.rnd() * 80 : W - 26 - T.rnd() * 30; let px = 22 + (l === 0 ? 20 : 0);
      if (o.ledger) { x.save(); x.strokeStyle = 'rgba(120,40,30,0.35)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(14, y0 + 4); x.lineTo(W - 14, y0 + 4); x.stroke(); x.restore(); }
      while (px < end) {
        // one "word": a run of loops and strokes
        const wl = 10 + T.rnd() * 30; x.lineWidth = 1.1 + T.rnd() * 0.5; x.beginPath(); x.moveTo(px, y0);
        for (let q = px; q < Math.min(end, px + wl); q += 3 + T.rnd() * 2) { const hgt = T.rnd() < 0.15 ? 9 : 4 + T.rnd() * 2; x.quadraticCurveTo(q + 1.5, y0 - hgt, q + 3, y0 + (T.rnd() < 0.08 ? 5 : 0)); }
        x.stroke(); px += wl + 6 + T.rnd() * 4;
      }
      if (o.ledger) { x.font = '13px Georgia, serif'; x.fillStyle = 'rgba(45,25,10,0.85)'; x.textAlign = 'right'; x.fillText(String(Math.round(T.rnd() * 90 + 5)) + ' f', W - 16, y0 + 2); }
    }
    if (o.sign) { x.lineWidth = 1.6; x.beginPath(); x.moveTo(W - 110, H - 30); for (let q = 0; q < 70; q += 5) x.quadraticCurveTo(W - 108 + q, H - 44 + T.rnd() * 10, W - 105 + q, H - 30); x.stroke(); }
    return (pageCache[k] = c);
  };
  const paperMat = (seed, o) => new Mat({ map: M.pageTex(seed, o), color: [1, 1, 1], rough: 0.9 });
  // wax seal: irregular blob with a raised ring
  M.sealGeo = () => cg('seal', () => G.warp(G.lathe([[0, 0], [0.016, 0], [0.017, 0.002], [0.015, 0.004], [0.011, 0.0045], [0.009, 0.0035], [0, 0.004]], 18), ([x, y, z]) => { const a = Math.atan2(z, x), k = 1 + 0.12 * Math.sin(a * 5) + 0.06 * Math.sin(a * 11); return [x * k, y, z * k]; }));
  M.waxMat = new Mat({ color: [0.55, 0.06, 0.05], rough: 0.35, metalness: 0 });
  M.candle = () => { const n = new Node(); const cs = RMS.glNode('wooden_candlestick', { size: 0.24 }); n.add(cs); const f = mesh(G.lathe([[0, 0], [0.008, 0.01], [0.006, 0.025], [0, 0.042]], 8), mat.flame, [0, cs.extBox.mx[1] - 0.004, 0]); n.add(f); n.flame = f; return n; };
  M.ledgerBook = () => {
    const n = new Node();
    const cover = new Mat({ pbr: 'brown_leather', uvScale: [3, 3], color: [1.0, 0.55, 0.42] });
    n.add(mesh(G.rbox(0.30, 0.012, 0.4, 0.004, 1), cover, [0, 0.006, 0]), mesh(G.rbox(0.30, 0.012, 0.4, 0.004, 1), cover, [-0.3, 0.006, 0]));
    // page blocks with a gentle curve toward the spine
    const pg = cg('pg2', () => G.warp(G.rbox(0.28, 0.022, 0.38, 0.006, 2, 1), ([x, y, z]) => [x, y + (y > 0 ? 0.006 * Math.sin((x / 0.28 + 0.5) * Math.PI) : 0), z]));
    n.add(mesh(pg, mat.parch, [-0.01, 0.02, 0], [0, 0, -0.03]), mesh(pg, mat.parch, [-0.29, 0.02, 0], [0, PI, -0.03]));
    const page = cg('pgTop', () => G.warp(G.plane(0.27, 0.37), ([x, y, z]) => [x, y, z + 0.006 * Math.sin((x / 0.27 + 0.5) * Math.PI)]));
    n.add(mesh(page, paperMat(11, { ledger: true, title: 'Orders', lines: 13 }), [-0.01, 0.031, 0], [-PI / 2, 0, -0.03]));
    n.add(mesh(page, paperMat(12, { ledger: true, lines: 14, top: 18 }), [-0.29, 0.031, 0], [-PI / 2, 0, 0.03]));
    n.add(mesh(G.cyl(0.02, 0.02, 0.4, 10, false), cover, [-0.15, 0.015, 0], [PI / 2, 0, 0], [1, 1, 0.5]));
    // silk ribbon bookmark
    n.add(mesh(G.box(0.008, 0.001, 0.22), mat.red, [-0.15, 0.038, 0.13], [0, 0.15, 0]));
    return n;
  };
  M.tray = () => {
    const n = new Node();
    n.add(mesh(G.rbox(0.34, 0.02, 0.26, 0.006, 1), mat.woodMid, [0, 0.01, 0]));
    for (const [x, z, w, d] of [[0, 0.125, 0.34, 0.012], [0, -0.125, 0.34, 0.012], [0.165, 0, 0.012, 0.26], [-0.165, 0, 0.012, 0.26]]) n.add(mesh(G.rbox(w, 0.05, d, 0.004, 1), mat.woodMid, [x, 0.03, z]));
    for (let k = 0; k < 3; k++) n.add(mesh(G.warp(G.plane(0.24, 0.18), ([x, y, z]) => [x, y, z + 0.002 * Math.sin(x * 20 + k)]), paperMat(20 + k, { h: 190, lines: 8, top: 20, sign: true }), [0.0, 0.025 + k * 0.004, 0], [-PI / 2, 0, k * 0.12 - 0.1]));
    n.add(mesh(M.sealGeo(), M.waxMat, [0.05, 0.034, 0.03]));
    return n;
  };
  M.chest = (w = 0.9, d = 0.55, h = 0.5) => {
    const n = new Node(); const body = RMS.glNode('treasure_chest', { fit: [w, h * 1.22, d] }); n.add(body);
    const g = body.ext; g.updateMatrixWorld(true); let lidMesh = null; g.traverse(o => { if (o.name === 'treasure_chest_lid' && !lidMesh) lidMesh = o; });
    const lb = new THREE.Box3().setFromObject(lidMesh); const pivot = [0, lb.min.y + 0.01, lb.min.z + 0.02];
    const lid = RMS.glSplit(body, 'treasure_chest_lid', pivot); n.add(lid);
    n.lid = lid; n.topY = h; return n;
  };
  M.barrel = (h = 0.8, r = 0.28) => { const n = new Node(); n.add(RMS.glNode('wine_barrel_01', { fit: [r * 2.6, h, r * 2.6] })); return n; };
  M.barrelOld = (h = 0.8, r = 0.28) => {
    const p = []; for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([r * (0.82 + 0.18 * Math.sin(t * PI)), t * h]); }
    const n = grp(mesh(G.lathe([[0, 0], ...p, [0, h]], 18, { us: 6, vs: 1.2 }), mat.woodMid));
    for (const t of [0.12, 0.88, 0.35, 0.65]) { const rr = r * (0.82 + 0.18 * Math.sin(t * PI)) + 0.006; n.add(mesh(G.cyl(rr, rr, 0.035, 18, false), mat.iron, [0, t * h, 0])); }
    return n;
  };
  M.sack = (h = 0.5, r = 0.2, m = mat.burlap) => {
    const n = grp(mesh(G.lathe([[0, 0], [r * 0.8, 0.01], [r, h * 0.2], [r * 1.02, h * 0.55], [r * 0.7, h * 0.85], [r * 0.25, h * 0.92], [r * 0.2, h], [r * 0.32, h * 1.12], [0, h * 1.14]], 14), m));
    n.add(mesh(G.torus(r * 0.22, 0.012, 12, 5), mat.leather, [0, h * 0.93, 0]));
    return n;
  };
  M.shelf = (w = 1.2, levels = 3, h = 1.6, d = 0.35) => {
    const n = new Node();
    for (const sx of [-1, 1]) n.add(mesh(G.rbox(0.05, h, d, 0.01, 1), mat.woodDark, [sx * w / 2, h / 2, 0]));
    for (let k = 0; k < levels; k++) n.add(mesh(G.rbox(w, 0.035, d, 0.008, 1), mat.woodMid, [0, 0.3 + k * (h - 0.35) / (levels - 1), 0]));
    return n;
  };

  // ---------- items ----------
  // cast ingot: rounded bar whose top is narrower than its base (draft angle), slightly irregular, worn metal finish
  M.ingotGeo = () => cg('ingot2', () => {
    const L = 0.13, Wd = 0.062, H = 0.032, g = G.rbox(L, H, Wd, 0.006, 3);
    for (let k = 0; k < g.p.length; k += 3) {
      const t = (g.p[k + 1] + H / 2) / H; // 0 bottom .. 1 top
      g.p[k] *= 1 - 0.13 * t; g.p[k + 2] *= 1 - 0.27 * t; g.p[k + 1] += H / 2;
      // gentle casting irregularity on the top face
      if (t > 0.95) g.p[k + 1] -= 0.0012 * (Math.sin(g.p[k] * 140) * Math.cos(g.p[k + 2] * 170) + 1) * 0.5;
    }
    G.recalcNormals(g); return g;
  });
  const ingotMats = {};
  M.ingotMat = (metal) => ingotMats[metal] || (ingotMats[metal] = new Mat({ map: M.castTex().alb, nmap: M.castTex().nm, nscale: 0.7, uvScale: [9, 9], color: { copper: [1.0, 0.56, 0.36], silver: [0.97, 0.97, 0.99], gold: [1.0, 0.79, 0.37] }[metal], metalness: 1, rough: 0.3, envK: 3.6 }));
  M.ingot = (metal) => grp(mesh(M.ingotGeo(), M.ingotMat(metal)));
  M.scrap = (metal) => { const g = cg('scrap', () => { const s = G.sphere(0.035, 9, 6); for (let k = 0; k < s.p.length; k += 3) { const f = 0.75 + 0.5 * Math.abs(Math.sin(k * 1.7)); s.p[k] *= f * 1.3; s.p[k + 1] *= f * 0.6; s.p[k + 2] *= f; } G.recalcNormals(s); return s; }); return grp(mesh(g, M.ingotMat(metal), [0, 0.02, 0])); };
  M.hammer = () => { const n = new Node(); n.add(RMS.glNode('cross_pein_hammer', { size: 0.335 })); return n; };
  M.file = () => grp(mesh(G.rbox(0.2, 0.006, 0.022, 0.002, 1), mat.steel, [0.1, 0, 0]), mesh(G.lathe([[0, 0], [0.013, 0.01], [0.014, 0.08], [0.01, 0.1], [0, 0.1]], 8), mat.woodLight, [0, 0, 0], [0, 0, PI / 2]));
  M.dieLower = (design) => {
    const n = new Node();
    n.add(mesh(cg('dlb', () => G.latheSharp([[0, 0], [0.016, 0], [0.024, 0.04], [0.032, 0.05], [0.032, 0.095], [0.029, 0.1], [0, 0.1]], 16)), mat.iron));
    n.add(mesh(cg('dface', () => G.coin(0.027, 0.004, 20)), new Mat({ map: M.dieTex(design), nmap: M.coinNormal(design), nscale: -1.2, color: [1, 1, 1], metalness: 1, rough: 0.3 }), [0, 0.101, 0]));
    return n;
  };
  M.dieUpper = (design) => {
    const n = new Node();
    n.add(mesh(cg('dub', () => G.latheSharp([[0, 0], [0.027, 0], [0.03, 0.01], [0.026, 0.03], [0.024, 0.12], [0.03, 0.135], [0.034, 0.15], [0, 0.155]], 16)), mat.iron));
    n.add(mesh(cg('dface', () => G.coin(0.027, 0.004, 20)), new Mat({ map: M.dieTex(design), nmap: M.coinNormal(design), nscale: -1.2, color: [1, 1, 1], metalness: 1, rough: 0.3 }), [0, -0.001, 0], [PI, 0, 0]));
    // design marking band
    n.add(mesh(cg('dband', () => G.cyl(0.0255, 0.0255, 0.012, 16, false)), mat.brass, [0, 0.07, 0]));
    return n;
  };
  M.dieSet = (design) => { const n = new Node(); const lo = M.dieLower(design), up = M.dieUpper(design); lo.pos = [-0.035, 0, 0]; up.pos = [0.04, 0, 0]; n.add(lo, up); n.lower = lo; n.upper = up; return n; };
  M.coin = (metal, design) => grp(mesh(cg('coin', () => G.coin(0.022, 0.0035, 26)), M.coinMat(metal, design), [0, 0.00175, 0]));
  M.blank = (metal) => grp(mesh(cg('blank', () => G.coin(0.021, 0.004, 22)), M.coinMat(metal, null), [0, 0.002, 0]));
  M.fuelSack = () => { const n = M.sack(0.34, 0.15); n.add(mesh(cg('coalTop', () => G.sphere(0.06, 8, 5)), mat.coal, [0, 0.34, 0], [0, 0, 0], [1, 0.4, 1])); return n; };
  M.deliveryBox = () => {
    const n = new Node();
    n.add(mesh(G.rbox(0.36, 0.02, 0.26, 0.004, 1), mat.woodLight, [0, 0.01, 0]));
    for (const [x, z, w, d] of [[0, 0.12, 0.36, 0.02], [0, -0.12, 0.36, 0.02], [0.17, 0, 0.02, 0.26], [-0.17, 0, 0.02, 0.26]]) for (const y of [0.05, 0.13]) n.add(mesh(G.rbox(w, 0.07, d, 0.004, 1), mat.woodLight, [x, y, z]));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.add(mesh(G.rbox(0.03, 0.17, 0.03, 0.004, 1), mat.woodMid, [sx * 0.165, 0.085, sz * 0.115]));
    const lid = grp(mesh(G.rbox(0.38, 0.02, 0.28, 0.004, 1), mat.woodLight), mesh(G.rbox(0.38, 0.022, 0.03, 0.003, 1), mat.iron, [0, 0.002, 0]), mesh(G.cyl(0.02, 0.02, 0.006, 12), mat.red, [0, 0.014, 0.06]));
    lid.pos = [0, 0.18, 0]; lid.visible = false; n.add(lid); n.lid = lid;
    const stacks = new Node(); n.add(stacks); n.stacks = stacks;
    return n;
  };
  M.coinStack = (metal, count) => { const n = new Node(); const g = cg('coin', () => G.coin(0.022, 0.0035, 26)); for (let k = 0; k < count; k++) n.add(mesh(g, M.coinMat(metal, 'crown'), [Math.sin(k * 2.1) * 0.0015, 0.00175 + k * 0.0036, Math.cos(k * 1.3) * 0.0015], [0, k * 0.7, 0])); return n; };
  M.document = () => { const n = new Node(); n.add(mesh(cg('docS', () => G.rbox(0.16, 0.003, 0.22, 0.001, 1)), mat.parch, [0, 0.0015, 0])); n.add(mesh(cg('docP', () => G.plane(0.155, 0.215)), paperMat(31, { h: 340, lines: 11, title: 'Order', sign: true }), [0, 0.0032, 0], [-PI / 2, 0, 0])); n.add(mesh(M.sealGeo(), M.waxMat, [0.04, 0.003, 0.07], [0, 0.4, 0], [0.8, 1, 0.8])); return n; };
  M.smallChest = () => { const n = M.chest(0.42, 0.28, 0.24, mat.woodDark); return n; };

  // ---------- equipment ----------
  M.furnace = () => {
    const n = new Node();
    // stone plinth + brick body
    n.add(mesh(G.rbox(1.5, 0.25, 1.1, 0.03, 2), mat.stone, [0, 0.125, 0]));
    const body = G.rbox(1.25, 1.05, 0.95, 0.06, 3, 1);
    n.add(mesh(body, mat.brick, [0, 0.77, -0.02]));
    // dark arched mouth
    const arch = []; arch.push([-0.24, 0]); for (let i = 0; i <= 10; i++) { const a = PI * i / 10; arch.push([-Math.cos(a) * 0.24, 0.2 + Math.sin(a) * 0.16]); } arch.push([0.24, 0]);
    n.add(mesh(G.extrude(arch, 0.1), mat.soot, [0, 0.58, 0.43]));
    const fireTex = (() => { const c = T.canvas(128, 128), x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#1a0802'); g.addColorStop(0.45, '#6a1c04'); g.addColorStop(0.75, '#f07818'); g.addColorStop(1, '#ffd060'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 40; i++) { const px = Math.random() * 128, py = 80 + Math.random() * 48, r = 4 + Math.random() * 9; x.fillStyle = `rgba(${40 + Math.random() * 60},${10 + Math.random() * 20},5,0.75)`; x.beginPath(); x.ellipse(px, py, r, r * 0.6, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,200,80,0.6)'; x.lineWidth = 1.2; x.stroke(); } return c; })();
    const archUV = G.extrude(arch.map(([x, y]) => [x * 0.9, y * 0.9]), 0.004); for (let k = 0; k < archUV.u.length; k += 2) { const px = archUV.p[k / 2 * 3], py = archUV.p[k / 2 * 3 + 1]; archUV.u[k] = px / 0.5 + 0.5; archUV.u[k + 1] = 1 - py / 0.34; }
    const glow = mesh(archUV, new Mat({ map: fireTex, color: [1, 0.45, 0.12], unlit: true, noShadow: true, noTone: true }), [0, 0.6, 0.483]); n.add(glow); n.glow = glow;
    // stone arch surround
    const ring = []; for (let i = 0; i <= 12; i++) { const a = PI * i / 12; ring.push([-Math.cos(a) * 0.32, 0.2 + Math.sin(a) * 0.23]); } for (let i = 12; i >= 0; i--) { const a = PI * i / 12; ring.push([-Math.cos(a) * 0.245, 0.2 + Math.sin(a) * 0.165]); }
    n.add(mesh(G.extrude(ring, 0.06, 1), mat.stone, [0, 0.58, 0.47]));
    n.add(mesh(G.rbox(0.66, 0.06, 0.1, 0.015, 1), mat.stone, [0, 0.58, 0.47]));
    // coal bed inside
    // coal bed: irregular lumps whose glowing cracks brighten with heat (n.embers), plus flame tongues (n.flames)
    const ember = new Mat({ pbr: 'rusty_metal_03', uvScale: [6, 6], color: [0.12, 0.1, 0.09], rough: 0.85, metalness: 0.1, emis: [0, 0, 0] });
    const lump = cg('coalLump2', () => G.warp(G.sphere(0.04, 8, 5), ([x, y, z]) => { const k = 1 + 0.25 * Math.sin(x * 90 + z * 40) + 0.15 * Math.cos(y * 120); return [x * k, y * 0.65 * k, z * k]; }));
    T.seed(5); for (let k = 0; k < 26; k++) { const a = T.rnd() * PI, r = T.rnd(); n.add(mesh(lump, ember, [-Math.cos(a) * 0.2 * r, 0.61 + T.rnd() * 0.025, 0.5 - Math.sin(a) * 0.03 * r], [T.rnd() * 3, T.rnd() * 3, T.rnd() * 3], [0.7 + T.rnd() * 0.6, 0.7 + T.rnd() * 0.5, 0.7 + T.rnd() * 0.6])); }
    n.embers = ember;
    const flameTex = (() => { const c = T.canvas(64, 128), x = c.getContext('2d'); const g = x.createRadialGradient(32, 100, 2, 32, 90, 60); g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.3, 'rgba(255,160,40,0.85)'); g.addColorStop(0.7, 'rgba(200,50,5,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(32, 4); x.bezierCurveTo(52, 50, 62, 90, 32, 126); x.bezierCurveTo(2, 90, 12, 50, 32, 4); x.fill(); return c; })();
    const fmat = new Mat({ map: flameTex, color: [1, 1, 1], unlit: true, noShadow: true, transparent: true, additive: true, depthWrite: false, cull: false, opacity: 0 });
    n.flames = []; for (let k = 0; k < 5; k++) { const f = mesh(cg('flameQ', () => G.plane(0.12, 0.22)), fmat, [-0.16 + k * 0.08, 0.7, 0.49 - (k % 2) * 0.01], [0, (k - 2) * 0.3, 0]); n.add(f); n.flames.push(f); }
    n.flameMat = fmat;
    // iron bands, tapered hood + chimney
    n.add(mesh(G.rbox(1.29, 0.05, 0.99, 0.01, 1), mat.iron, [0, 1.3, -0.02]));
    // iron tie-rod plates bracing the brickwork, and a lower iron band
    n.add(mesh(G.rbox(1.29, 0.04, 0.99, 0.01, 1), mat.iron, [0, 0.33, -0.02]));
    for (const sx of [-1, 1]) for (const y of [0.55, 1.05]) { n.add(mesh(G.rbox(0.012, 0.1, 0.1, 0.004, 1), mat.iron, [sx * 0.632, y, 0.38])); n.add(mesh(G.cyl(0.012, 0.012, 0.03, 6), mat.iron, [sx * 0.64, y, 0.38], [0, 0, PI / 2])); }
    for (let k = 0; k < 5; k++) n.add(mesh(G.rbox(0.3 - (k % 2) * 0.02, 0.012, 0.012, 0.004, 1), mat.soot, [-0.6 + k * 0.3, 0.13, 0.551]));
    n.add(mesh(G.lathe([[0.55, 0], [0.5, 0.05], [0.25, 0.45], [0.2, 0.5]], 4, { a0: PI / 4, us: 2.6 }), mat.brick, [0, 1.3, -0.05], [0, 0, 0], [1.1, 1, 0.85]));
    n.add(mesh(G.lathe([[0.2, -0.85], [0.2, 0.85]], 4, { a0: PI / 4, us: 1.2 }), mat.brick, [0, 2.6, -0.05], [0, 0, 0], [1.1, 1, 0.85]));
    // temperature gauge (brass dial) on right front
    const gauge = new Node(); gauge.pos = [0.42, 1.05, 0.46];
    gauge.add(mesh(G.cyl(0.075, 0.075, 0.02, 20), mat.brass, [0, 0, 0], [PI / 2, 0, 0]));
    gauge.add(mesh(G.cyl(0.062, 0.062, 0.005, 20), new Mat({ map: M.gaugeTex(), color: [1, 1, 1], spec: 0.2 }), [0, 0, 0.012], [PI / 2, 0, 0]));
    const needle = mesh(G.box(0.006, 0.05, 0.003), mat.soot, [0, 0.022, 0]); const np = new Node(); np.pos = [0, 0, 0.017]; np.add(needle); gauge.add(np); gauge.needle = np;
    gauge.add(mesh(G.rbox(0.06, 0.05, 0.08, 0.008, 1), mat.iron, [0, -0.09, -0.03]));
    n.add(gauge); n.gauge = gauge;
    // fuel hopper (left front)
    const hop = new Node(); hop.pos = [-0.48, 0.25, 0.62];
    // plank coal bin with iron corner straps and a rolled iron rim
    for (let k = 0; k < 3; k++) for (const [x, z, w, d] of [[0, 0.14, 0.36, 0.025], [0, -0.14, 0.36, 0.025], [0.17, 0, 0.025, 0.26], [-0.17, 0, 0.025, 0.26]])
      hop.add(mesh(G.swapUV(G.rbox(w, 0.096, d, 0.006, 1)), mat.beam, [x, 0.05 + k * 0.1, z], [0, 0, (k - 1) * 0.004]));
    hop.add(mesh(G.rbox(0.33, 0.02, 0.27, 0.004, 1), mat.soot, [0, 0.19, 0]));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { hop.add(mesh(G.rbox(0.03, 0.3, 0.006, 0.002, 1), mat.iron, [sx * 0.165, 0.15, sz * 0.155])); hop.add(mesh(G.rbox(0.006, 0.3, 0.03, 0.002, 1), mat.iron, [sx * 0.185, 0.15, sz * 0.135])); }
    hop.add(mesh(G.rbox(0.385, 0.025, 0.315, 0.008, 2), mat.iron, [0, 0.3, 0]));
    const coal = mesh(G.rbox(0.3, 0.04, 0.24, 0.02, 2), mat.coal, [0, 0.27, 0]); hop.add(coal); hop.coal = coal;
    n.add(hop); n.hopper = hop;
    // bellows (control) on right: teardrop boards, pleated leather, iron nozzle, lever handle
    const ctl = new Node(); ctl.pos = [0.74, 0.25, 0.18];
    const tear = []; for (let i = 0; i <= 20; i++) { const a = -PI * 0.78 + i / 20 * PI * 1.56; tear.push([Math.cos(a) * 0.17, Math.sin(a) * 0.17]); } tear.push([-0.36, 0.035]); tear.push([-0.36, -0.035]);
    const board = G.extrude(tear, 0.025, 2);
    // sturdy bellows stand: slab top on four splayed legs with stretchers
    ctl.add(mesh(G.rbox(0.4, 0.045, 0.38, 0.01, 2), mat.woodDark, [0, 0.288, 0]));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ctl.add(mesh(G.rbox(0.05, 0.28, 0.05, 0.008, 1), mat.beam, [sx * 0.15, 0.135, sz * 0.14], [sz * 0.06, 0, -sx * 0.06]));
    for (const sz of [-1, 1]) ctl.add(mesh(G.rbox(0.34, 0.035, 0.03, 0.006, 1), mat.beam, [0, 0.08, sz * 0.145]));
    for (const sx of [-1, 1]) ctl.add(mesh(G.rbox(0.03, 0.035, 0.3, 0.006, 1), mat.beam, [sx * 0.155, 0.08, 0]));
    const bel = new Node(); bel.pos = [0, 0.33, 0]; ctl.add(bel);
    bel.add(mesh(board, mat.woodMid, [0, 0.0125, 0], [PI / 2, 0, 0]));
    const pleat = G.extrude(tear.map(([x, y]) => [x * 0.94, y * 0.94]), 0.03, 4);
    for (let k = 0; k < 3; k++) bel.add(mesh(pleat, mat.leather, [0, 0.04 + k * 0.03, 0], [PI / 2, 0, 0], [1 - (k % 2) * 0.06, 1 - (k % 2) * 0.06, 1]));
    const top = new Node(); top.pos = [0, 0.13, 0]; bel.add(top);
    top.add(mesh(board, mat.woodMid, [0, 0, 0], [PI / 2, 0, 0]));
    for (const y of [0.0]) top.add(mesh(G.cyl(0.012, 0.012, 0.03, 8), mat.brass, [0.05, 0.02 + y, 0]));
    bel.add(mesh(G.cyl(0.012, 0.035, 0.22, 10), mat.iron, [-0.44, 0.07, 0], [0, 0, PI / 2]));
    const lever = new Node(); lever.pos = [0.17, 0.0, 0]; top.add(lever);
    lever.add(mesh(G.rbox(0.2, 0.03, 0.05, 0.008, 1), mat.woodDark, [0.1, 0.01, 0]), mesh(G.lathe([[0, 0], [0.02, 0.01], [0.02, 0.12], [0, 0.13]], 10), mat.woodLight, [0.2, 0.01, 0], [0, 0, -PI / 2]));
    ctl.lever = top;
    n.add(ctl); n.ctl = ctl;
    return n;
  };
  M.gaugeTex = () => { const S = 128, c = T.canvas(S, S), x = c.getContext('2d'); x.fillStyle = '#efe3c2'; x.fillRect(0, 0, S, S); x.translate(S / 2, S / 2); const seg = [['#6b8fb0', -2.4, -0.8], ['#d9a33a', -0.8, 0.6], ['#c0392b', 0.6, 2.4]]; for (const [col, a0, a1] of seg) { x.strokeStyle = col; x.lineWidth = 14; x.beginPath(); x.arc(0, 0, 44, a0 - PI / 2, a1 - PI / 2); x.stroke(); } x.strokeStyle = '#2a1a0a'; x.lineWidth = 2; for (let k = 0; k <= 10; k++) { const a = -2.4 + 4.8 * k / 10 - PI / 2; x.beginPath(); x.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); x.lineTo(Math.cos(a) * 50, Math.sin(a) * 50); x.stroke(); } return c; };
  M.scales = () => {
    const n = new Node();
    n.add(mesh(G.lathe([[0, 0], [0.08, 0], [0.08, 0.02], [0.03, 0.03], [0, 0.03]], 16), mat.woodDark));
    n.add(mesh(G.lathe([[0, 0], [0.01, 0], [0.008, 0.3], [0.014, 0.31], [0, 0.33]], 10), mat.brass, [0, 0.03, 0]));
    const beam = new Node(); beam.pos = [0, 0.32, 0]; n.add(beam); n.beam = beam;
    beam.add(mesh(G.rbox(0.34, 0.012, 0.012, 0.004, 1), mat.brass));
    beam.add(mesh(G.lathe([[0, 0], [0.006, 0.0], [0.0, 0.05]], 6), mat.brass, [0, 0.005, 0]));
    n.pans = [];
    for (const sx of [-1, 1]) {
      const p = new Node(); p.pos = [sx * 0.16, 0, 0]; beam.add(p);
      for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; p.add(mesh(cg('chain', () => G.cyl(0.0015, 0.0015, 0.16, 4)), mat.brass, [Math.cos(a) * 0.03, -0.08, Math.sin(a) * 0.03], [Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18])); }
      p.add(mesh(cg('pan', () => G.lathe([[0, 0], [0.04, 0.0], [0.065, 0.02], [0.062, 0.022], [0, 0.004]], 18)), mat.brass, [0, -0.17, 0]));
      n.pans.push(p);
    }
    return n;
  };
  M.magnifier = () => { const n = new Node(); n.add(RMS.glNode('magnifying_glass_01', { size: 0.26, rot: [-PI / 2, 0, 0.4] })); return n; };
  M.magnifierOld = () => {
    const n = new Node();
    n.add(mesh(G.lathe([[0, 0], [0.05, 0], [0.05, 0.015], [0, 0.02]], 14), mat.iron));
    n.add(mesh(G.cyl(0.006, 0.006, 0.25, 6), mat.brass, [0, 0.13, 0]));
    const head = new Node(); head.pos = [0.05, 0.25, 0]; head.rot = [0, 0, -0.9];
    head.add(mesh(G.torus(0.05, 0.007, 20, 6), mat.brass, [0, 0, 0], [PI / 2, 0, 0]), mesh(G.cyl(0.049, 0.049, 0.004, 20), mat.glass, [0, 0, 0], [PI / 2, 0, 0]));
    n.add(head, mesh(G.rbox(0.06, 0.01, 0.01, 0.003, 1), mat.brass, [0.02, 0.25, 0], [0, 0, -0.5]));
    return n;
  };
  M.bucket = () => {
    const n = new Node();
    n.add(RMS.glNode('wooden_bucket_01', { fit: [0.5, 0.62, 0.47] }));
    const pile = mesh(G.sphere(0.17, 10, 6), mat.copper, [0, 0.12, 0], [0, 0, 0], [1, 0.35, 1]); pile.visible = false; n.add(pile); n.pile = pile;
    return n;
  };
  M.pallet = () => {
    const n = new Node();
    for (let k = 0; k < 5; k++) n.add(mesh(G.rbox(1.1, 0.025, 0.16, 0.004, 1), mat.woodLight, [0, 0.11, -0.4 + k * 0.2]));
    for (const x of [-0.5, 0, 0.5]) n.add(mesh(G.rbox(0.1, 0.09, 0.95, 0.006, 1), mat.woodMid, [x, 0.05, 0]));
    return n;
  };
  M.signPost = (text) => { const n = new Node(); n.add(mesh(G.rbox(0.05, 1.5, 0.05, 0.01, 1), mat.woodDark, [0, 0.75, 0]), mesh(G.rbox(0.6, 0.18, 0.03, 0.01, 1), mat.woodMid, [0, 1.45, 0.03]), mesh(G.plane(0.56, 0.15), new Mat({ map: M.signTex(text), color: [1, 1, 1] }), [0, 1.45, 0.047])); return n; };
  M.lantern = () => {
    const n = new Node();
    n.add(mesh(G.cyl(0.005, 0.005, 0.55, 5), mat.iron, [0, 0.27, 0]));
    const l = RMS.glNode('wooden_lantern_01', { size: 0.4, base: 'top', cast: false }); n.add(l);
    n.add(mesh(G.lathe([[0, 0], [0.016, 0.02], [0.011, 0.045], [0, 0.075]], 8), mat.flame, [0, -0.27, 0]));
    n.add(mesh(G.sphere(0.05, 10, 8), new Mat({ color: [1, 0.6, 0.25], opacity: 0.35, unlit: true, transparent: true, noShadow: true, depthWrite: false }), [0, -0.24, 0]));
    n.traverse(c => c.castShadow = false);
    return n;
  };
  M.packTable = () => {
    const n = M.workbench(1.3, 0.65);
    // straw bed + pouches + box stack
    n.add(mesh(G.rbox(0.3, 0.04, 0.4, 0.02, 2), mat.straw, [-0.45, 0.87, 0]));
    for (let k = 0; k < 3; k++) n.add(mesh(cg('pouch', () => G.lathe([[0, 0], [0.04, 0.005], [0.05, 0.03], [0.04, 0.06], [0.015, 0.075], [0.025, 0.09], [0, 0.092]], 10)), mat.leather, [-0.5 + k * 0.06, 0.89, -0.1 + k * 0.08]));
    // string spool
    n.add(mesh(G.cyl(0.03, 0.03, 0.05, 10), mat.straw, [0.55, 0.875, -0.22]));
    return n;
  };

  // ---------- room shell ----------
  M.room = (W, D, H, door) => {
    // returns {static: Node, colliders: []}
    const n = new Node(), cols = [];
    const floor = mesh(G.box(W, 0.1, D, 1), mat.floor, [0, -0.05, 0]); n.add(floor);
    // walls with door gap on +Z wall
    const wt = 0.25, mkWall = (x, z, w, d, h = H, y = H / 2) => { const m = mesh(G.box(w, h, d, 1), mat.plaster, [x, y, z]); m.castShadow = false; n.add(m); cols.push({ mn: [x - w / 2, z - d / 2], mx: [x + w / 2, z + d / 2] }); };
    mkWall(0, -D / 2 - wt / 2, W + wt * 2, wt); mkWall(-W / 2 - wt / 2, 0, wt, D); mkWall(W / 2 + wt / 2, 0, wt, D);
    const dl = door.x - door.w / 2, dr = door.x + door.w / 2;
    mkWall((-W / 2 + dl) / 2, D / 2 + wt / 2, dl + W / 2, wt); mkWall((dr + W / 2) / 2, D / 2 + wt / 2, W / 2 - dr, wt);
    const lintel = mesh(G.box(door.w, H - door.h, wt, 1), mat.plaster, [door.x, door.h + (H - door.h) / 2, D / 2 + wt / 2]); lintel.castShadow = false; n.add(lintel);
    // timber framing on walls
    const beamG = (w, h, d) => G.rbox(w, h, d, 0.015, 1, 1);
    const fr = new RMS.Geo();
    for (const z of [-D / 2 + 0.03, D / 2 - 0.03]) { fr.merge(beamG(W, 0.18, 0.08), m4.trs([0, H - 0.09, z], [0, 0, 0], [1, 1, 1])); fr.merge(beamG(W, 0.14, 0.08), m4.trs([0, 0.07, z], [0, 0, 0], [1, 1, 1])); }
    for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) { fr.merge(beamG(0.08, 0.18, D), m4.trs([x, H - 0.09, 0], [0, 0, 0], [1, 1, 1])); fr.merge(beamG(0.08, 0.14, D), m4.trs([x, 0.07, 0], [0, 0, 0], [1, 1, 1])); }
    for (let k = 0; k <= 5; k++) { const x = -W / 2 + W * k / 5; for (const z of [-D / 2 + 0.04, D / 2 - 0.04]) if (Math.abs(x - door.x) > door.w / 2 + 0.1 || z < 0) fr.merge(beamG(0.16, H, 0.08), m4.trs([Math.max(-W / 2 + 0.08, Math.min(W / 2 - 0.08, x)), H / 2, z], [0, 0, 0], [1, 1, 1])); }
    for (let k = 0; k <= 4; k++) { const z = -D / 2 + D * k / 4; for (const x of [-W / 2 + 0.04, W / 2 - 0.04]) fr.merge(beamG(0.08, H, 0.16), m4.trs([x, H / 2, Math.max(-D / 2 + 0.08, Math.min(D / 2 - 0.08, z))], [0, 0, 0], [1, 1, 1])); }
    // diagonal braces
    for (const [x, z, ry] of [[-W / 2 + 1, -D / 2 + 0.04, 0], [W / 2 - 1, -D / 2 + 0.04, 0], [W / 2 - 0.04, -1.5, PI / 2], [-W / 2 + 0.04, -1.8, PI / 2]]) fr.merge(beamG(0.1, 1.5, 0.06), m4.trs([x, 1.9, z], [0, ry, 0.7], [1, 1, 1]));
    // door frame
    fr.merge(beamG(0.16, door.h, 0.32), m4.trs([dl - 0.08, door.h / 2, D / 2 + 0.1], [0, 0, 0], [1, 1, 1])); fr.merge(beamG(0.16, door.h, 0.32), m4.trs([dr + 0.08, door.h / 2, D / 2 + 0.1], [0, 0, 0], [1, 1, 1])); fr.merge(beamG(door.w + 0.32, 0.18, 0.32), m4.trs([door.x, door.h + 0.09, D / 2 + 0.1], [0, 0, 0], [1, 1, 1]));
    const frame = mesh(fr, mat.beam); frame.castShadow = false; n.add(frame);
    // ceiling + rafters
    const ceil = mesh(G.box(W + 0.5, 0.06, D + 0.5, 1), mat.ceiling, [0, H + 0.03, 0]); ceil.castShadow = false; n.add(ceil);
    const raf = new RMS.Geo(); for (let k = 0; k < 6; k++) raf.merge(beamG(W, 0.22, 0.18), m4.trs([0, H - 0.11, -D / 2 + 0.8 + k * (D - 1.6) / 5], [0, 0, 0], [1, 1, 1]));
    raf.merge(beamG(0.2, 0.25, D), m4.trs([0, H - 0.3, 0], [0, 0, 0], [1, 1, 1]));
    const rf = mesh(raf, mat.beam); rf.castShadow = false; n.add(rf);
    // closed medieval double door
    n.add(M.door(door.w, door.h, [door.x, 0, D / 2 + 0.06]));
    return { node: n, colliders: cols };
  };
  M.door = (w, h, pos) => {
    // Poly Haven large_castle_door (frame + two leaves), squeezed to the opening; hardware faces the room (-Z)
    const n = new Node(); n.pos = pos;
    const d = RMS.glNode('large_castle_door', { fit: [w + 0.22, h + 0.06, null], rot: [0, PI, 0] }); n.add(d);
    n.add(mesh(G.box(w + 0.2, h + 0.1, 0.02), mat.soot, [0, h / 2, 0.16])); // dark backing so no daylight shows round the arch
    return n;
  };

  M.streetTex = () => {
    const w = 512, h = 384, c = T.canvas(w, h), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9cc4dc'); g.addColorStop(0.55, '#f2deb0'); g.addColorStop(0.56, '#8c7c64'); g.addColorStop(1, '#6e604c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    // facades of houses opposite
    for (let k = 0; k < 6; k++) { const bx = k * 90 - 10, bw = 84, bh = 120 + (k % 3) * 30, by = 215 - bh; x.fillStyle = ['#d8c8a4', '#e4d6b6', '#cbb894'][k % 3]; x.fillRect(bx, by, bw, bh); x.strokeStyle = '#4a3220'; x.lineWidth = 5; x.strokeRect(bx, by, bw, bh); x.beginPath(); x.moveTo(bx, by + bh / 2); x.lineTo(bx + bw, by + bh / 2); x.moveTo(bx, by); x.lineTo(bx + bw, by + bh / 2); x.stroke(); x.fillStyle = '#7a3a24'; x.beginPath(); x.moveTo(bx - 6, by); x.lineTo(bx + bw / 2, by - 40); x.lineTo(bx + bw + 6, by); x.fill(); x.fillStyle = '#3b2a1c'; x.fillRect(bx + 20, by + bh * 0.62, 16, 22); x.fillRect(bx + 52, by + bh * 0.62, 16, 22); }
    T.noise(x, w, h, 6, 0.06); return c;
  };

  // ---------- first-person hands ----------
  M.handMat = new Mat({ color: [0.93, 0.95, 1.0], opacity: 0.42, rim: [0.55, 0.78, 1.0], rimPow: 2.0, emis: [0.05, 0.06, 0.08], spec: 0.35, shin: 30, transparent: true, noShadow: true });
  M.handMat.ghost = true;
  M.wristMat = M.handMat.clone({ opacity: 0.22 }); M.wristMat.ghost = true;
  // finger spec: [x, z, segment lengths, radii]
  const FINGERS = [
    { x: -0.027, z: -0.044, len: [0.044, 0.026, 0.021], r: [0.0098, 0.0088, 0.0078], spread: 0.08 },
    { x: -0.009, z: -0.048, len: [0.048, 0.029, 0.023], r: [0.0102, 0.0091, 0.008], spread: 0.0 },
    { x: 0.009, z: -0.046, len: [0.045, 0.027, 0.022], r: [0.0097, 0.0087, 0.0077], spread: -0.06 },
    { x: 0.026, z: -0.040, len: [0.035, 0.021, 0.019], r: [0.0086, 0.0077, 0.0069], spread: -0.14 },
  ];
  M.hand = (left) => {
    const root = new Node(); const body = new Node(); root.add(body); if (left) body.scl = [-1, 1, 1];
    const hm = M.handMat;
    // palm: rounded slab, slightly wider at knuckles, plus thenar pad
    const palm = cg('palm', () => {
      const g = G.rbox(0.078, 0.026, 0.088, 0.0125, 3);
      for (let k = 0; k < g.p.length; k += 3) { const z = g.p[k + 2]; const f = 1 + (-z / 0.044) * 0.06; g.p[k] *= f; if (g.p[k + 1] < 0) g.p[k + 1] *= 1.1; }
      const th = G.sphere(0.022, 12, 8); g.merge(th, m4.trs([-0.026, -0.004, 0.012], [0, 0.4, 0], [0.75, 0.6, 1.3]));
      const kn = G.capsule(0.011, 0.011, 0.06, 10); g.merge(kn, m4.trs([0.03, 0.0, -0.038], [0, 0, PI / 2], [1, 1, 1]));
      return g;
    });
    body.add(mesh(palm, hm, [0, 0, 0]));
    // wrist stub (no arm)
    body.add(mesh(cg('wrist', () => G.capsule(0.024, 0.022, 0.055, 12)), M.wristMat, [0, 0.0, 0.03], [PI / 2, 0, 0], [1.3, 1, 0.8]));
    const fingers = [];
    for (const f of FINGERS) {
      const chain = []; let parent = body; let pz = [f.x, 0.001, f.z];
      for (let s = 0; s < 3; s++) {
        const j = new Node(); j.pos = s === 0 ? pz : [0, 0, -f.len[s - 1]]; if (s === 0) j.rot = [0, f.spread, 0];
        const r1 = f.r[s], r2 = s < 2 ? f.r[s + 1] : f.r[s] * 0.85;
        j.add(mesh(cg('ph' + r1 + f.len[s], () => G.capsule(r1, r2, f.len[s] - r2 * 0.4, 10)), hm, [0, 0, 0], [-PI / 2, 0, 0]));
        parent.add(j); chain.push(j); parent = j;
      }
      fingers.push(chain);
    }
    // thumb: base joint near wrist on -X side
    const tb = new Node(); tb.pos = [-0.03, -0.006, 0.02]; body.add(tb);
    const tlen = [0.042, 0.032, 0.026], trad = [0.0135, 0.0112, 0.0098]; const thumb = []; let par = tb;
    for (let s = 0; s < 3; s++) { const j = new Node(); j.pos = s === 0 ? [0, 0, 0] : [0, 0, -tlen[s - 1]]; j.add(mesh(cg('th' + s, () => G.capsule(trad[s], s < 2 ? trad[s + 1] : trad[s] * 0.85, tlen[s] - 0.004, 10)), hm, [0, 0, 0], [-PI / 2, 0, 0])); par.add(j); thumb.push(j); par = j; }
    root.fingers = fingers; root.thumb = thumb; root.thumbBase = tb; root.body = body;
    // grip anchor for held items (in hand space, mirrored for left)
    root.grip = new Node(); body.add(root.grip);
    return root;
  };
  // apply pose: {f:[[c1,c2,c3] x4], t:[yaw,pitch,roll,c1,c2], spread}
  M.poseHand = (h, p) => {
    for (let i = 0; i < 4; i++) { const c = p.f[i]; for (let s = 0; s < 3; s++) h.fingers[i][s].rot[0] = -c[s]; }
    const t = p.t; h.thumbBase.rot = [-t[1], t[0], t[2]]; h.thumb[1].rot[0] = -t[3]; h.thumb[2].rot[0] = -t[4]; h.thumb[0].rot[0] = 0;
  };
})();

