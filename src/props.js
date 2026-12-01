// ===== RMS Props: detailed workshop equipment (stylised realism) =====
// Each builder keeps the interaction anchors (slot heights, child handles) the stations rely on.
(function () {
  const { Node, Mat, geo: G, models: M } = RMS;
  const { mesh, grp, mg, cg, mat } = M;
  const PI = Math.PI;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  // tiny deterministic jitter so repeated planks are not identical
  let seed = 1234; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const jit = (a) => (rnd() - 0.5) * 2 * a;

  // ---------- shared materials ----------
  const wrought = new Mat({ map: M.castTex().alb, nmap: M.castTex().nm, nscale: 1.1, uvScale: [7, 7], color: [0.15, 0.145, 0.14], metalness: 0.75, rough: 0.68, envK: 1.0 });
  const forged = new Mat({ map: M.castTex().alb, nmap: M.castTex().nm, nscale: 0.5, uvScale: [3, 3], color: [0.22, 0.215, 0.21], metalness: 0.85, rough: 0.55, envK: 1.2 });
  const polished = new Mat({ map: M.castTex().alb, nmap: M.castTex().nm, nscale: 0.25, uvScale: [6, 6], color: [0.6, 0.6, 0.62], metalness: 1, rough: 0.3, envK: 2.2 });
  const anvilIron = new Mat({ map: M.castTex().alb, nmap: M.castTex().nm, nscale: 0.45, uvScale: [3, 3], color: [0.13, 0.128, 0.125], metalness: 0.8, rough: 0.6, envK: 1.0 });
  const sand = new Mat({ pbr: 'clay_plaster', uvScale: [3, 3], color: [0.95, 0.78, 0.55], rough: 0.95 });
  const endGrain = new Mat({ pbr: 'rough_wood', uvScale: [1.5, 1.5], color: [0.78, 0.62, 0.46] });
  const benchTop = new Mat({ pbr: 'wood_table_worn', uvScale: [1.4, 1.4], color: [0.8, 0.68, 0.58] });
  const benchFrame = new Mat({ pbr: 'rough_wood', uvScale: [1.1, 1.1], color: [0.72, 0.56, 0.42] });
  const plank = new Mat({ pbr: 'old_planks_02', uvScale: [1.2, 1.2], color: [0.95, 0.84, 0.72] });
  const slat = new Mat({ pbr: 'rough_wood', uvScale: [0.8, 0.8], color: [0.8, 0.64, 0.5] });
  // horizontal timber: rounded box with grain running along its longest horizontal axis
  const beamBox = (w, h, d, r, seg = 1) => { const g = G.rbox(w, h, d, r, seg); return w >= d ? G.swapUV(g) : g; };
  M.propMat = { wrought, forged, polished, sand, endGrain, benchTop, benchFrame, plank, slat, beamBox };

  // ---------- small reusable parts ----------
  const rivetGeo = () => cg('rivet', () => G.lathe([[0, 0], [0.007, 0], [0.0068, 0.002], [0.005, 0.004], [0, 0.0048]], 10));
  // rivet head facing direction: 'y' (up), 'z' (front), 'x' (side)
  const rivet = (p, axis = 'z', s = 1, m = wrought) => mesh(rivetGeo(), m, p, axis === 'z' ? [PI / 2, 0, 0] : axis === 'x' ? [0, 0, -PI / 2] : axis === '-z' ? [-PI / 2, 0, 0] : [0, 0, 0], [s, s, s]);
  const boltGeo = () => cg('bolt', () => G.latheSharp([[0, 0], [0.011, 0], [0.011, 0.006], [0.008, 0.008], [0, 0.008]], 6));
  const bolt = (p, s = 1) => mesh(boltGeo(), forged, p, [0, 0.3, 0], [s, s, s]);
  // flat iron strap with rivets along it; runs along local X, face toward +Z
  const strap = (len, w = 0.03, t = 0.005, nRiv = 3) => {
    const n = grp(mesh(G.rbox(len, w, t, t * 0.45, 1), wrought));
    for (let k = 0; k < nRiv; k++) n.add(rivet([-len / 2 + len * (k + 0.5) / nRiv, 0, t / 2], 'z', 0.8));
    return n;
  };

  // ---------- workbench: chunky joined frame, three-plank top, slatted shelf ----------
  M.workbench = (w = 1.4, d = 0.7, h = 0.85) => {
    const n = new Node(); seed = Math.round(w * 1000 + d * 100);
    const T = 0.06, pw = d / 3;
    for (let k = 0; k < 3; k++) n.add(mesh(G.rbox(w + jit(0.01), T, pw - 0.006, 0.01, 2), benchTop, [jit(0.006), h - T / 2 + jit(0.002), -d / 2 + pw * (k + 0.5)], [0, jit(0.004), 0]));
    // breadboard ends
    for (const sx of [-1, 1]) n.add(mesh(G.rbox(0.06, T + 0.004, d + 0.01, 0.01, 2), benchFrame, [sx * (w / 2 + 0.02), h - T / 2, 0]));
    const lx = w / 2 - 0.09, lz = d / 2 - 0.07, legH = h - T;
    const leg = cg('wbleg' + legH, () => G.rbox(0.085, legH, 0.085, 0.012, 2));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      n.add(mesh(leg, benchFrame, [sx * lx, legH / 2, sz * lz]));
      // through-tenon pegs
      n.add(mesh(cg('peg', () => G.cyl(0.009, 0.009, 0.01, 8)), mat.woodDark, [sx * lx, h - T - 0.05, sz * (lz + 0.043)], [PI / 2, 0, 0]));
      n.add(mesh(cg('peg', () => G.cyl(0.009, 0.009, 0.01, 8)), mat.woodDark, [sx * lx, 0.16, sz * (lz + 0.043)], [PI / 2, 0, 0]));
    }
    // aprons + stretchers
    for (const sz of [-1, 1]) {
      n.add(mesh(beamBox(2 * lx - 0.06, 0.11, 0.035, 0.008, 1), benchFrame, [0, h - T - 0.06, sz * (lz + 0.01)]));
      n.add(mesh(beamBox(2 * lx - 0.06, 0.06, 0.04, 0.008, 1), benchFrame, [0, 0.16, sz * lz]));
    }
    for (const sx of [-1, 1]) { n.add(mesh(beamBox(0.035, 0.11, 2 * lz - 0.06, 0.008, 1), benchFrame, [sx * lx, h - T - 0.06, 0])); n.add(mesh(beamBox(0.04, 0.06, 2 * lz - 0.06, 0.008, 1), benchFrame, [sx * lx, 0.16, 0])); }
    // slatted lower shelf
    const ns = Math.max(3, Math.round((2 * lz) / 0.11));
    for (let k = 0; k < ns; k++) n.add(mesh(beamBox(2 * lx + 0.04, 0.022, (2 * lz) / ns - 0.012, 0.005, 1), slat, [jit(0.01), 0.2, -lz + (2 * lz) * (k + 0.5) / ns], [0, jit(0.01), 0]));
    // iron corner brackets on the front apron
    for (const sx of [-1, 1]) { const s = strap(0.16, 0.028, 0.005, 3); s.pos = [sx * (lx - 0.1), h - T - 0.06, lz + 0.03]; n.add(s); }
    n.topY = h; return n;
  };

  // ---------- anvil station: London-pattern anvil on a hooped stump ----------
  M.anvilGeo = () => cg('anvil', () => {
    const prof = [[-0.17, 0], [0.17, 0], [0.17, 0.03], [0.11, 0.05], [0.07, 0.1], [0.075, 0.14], [0.11, 0.155], [0.125, 0.21],
      [-0.2, 0.21], [-0.215, 0.188], [-0.2, 0.165], [-0.13, 0.15], [-0.08, 0.14], [-0.07, 0.1], [-0.11, 0.05], [-0.17, 0.03]];
    const g = G.bextrude(prof, 0.2, 0.012, 3, 4);
    // narrow waist, feet splay, face width
    G.warp(g, ([x, y, z]) => { const s = y < 0.035 ? 1 : y < 0.1 ? lerp(1, 0.48, (y - 0.035) / 0.065) : y < 0.15 ? lerp(0.48, 0.62, (y - 0.1) / 0.05) : 0.62; return [x, y, z * s]; });
    // conical horn along a gentle curve
    const path = [], rad = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; path.push([0.1 + t * 0.22, 0.176 - 0.004 * t * t, 0]); rad.push(0.034 * Math.pow(1 - t, 0.85) + 0.002); }
    g.merge(G.tube(path, rad, 14));
    return g;
  });
  M.anvilStation = () => {
    const n = new Node();
    n.add(RMS.glNode('tree_stump_01', { fit: [0.78, 0.66, 0.78] }));
    // sawn block on the stump, with end grain and two iron hoops
    n.add(mesh(G.cyl(0.25, 0.27, 0.12, 28), mat.woodDark, [0, 0.555, 0]));
    n.add(mesh(G.cyl(0.249, 0.249, 0.004, 28), endGrain, [0, 0.616, 0]));
    for (const [y, r] of [[0.52, 0.268], [0.595, 0.253]]) n.add(mesh(G.torus(r, 0.008, 36, 6), wrought, [0, y, 0], [0, 0, 0], [1, 1.6, 1]));
    const a = new Node(); a.pos = [0, 0.618, 0]; n.add(a);
    a.add(mesh(M.anvilGeo(), anvilIron));
    // hardened steel face plate, socket, hardy + pritchel holes
    a.add(mesh(G.rbox(0.315, 0.006, 0.118, 0.002, 1), polished, [-0.045, 0.211, 0]));
    a.add(mesh(G.rbox(0.024, 0.002, 0.024, 0.001, 1), mat.soot, [-0.17, 0.2145, 0]));
    a.add(mesh(G.cyl(0.0075, 0.0075, 0.002, 10), mat.soot, [-0.137, 0.2145, 0]));
    a.add(mesh(G.cyl(0.033, 0.033, 0.002, 24), mat.soot, [0, 0.2145, 0]));
    a.add(mesh(G.torus(0.04, 0.008, 28, 8), polished, [0, 0.217, 0]));
    // upper-die rest: small V-cradle on the heel
    for (const sz of [-1, 1]) a.add(mesh(G.rbox(0.07, 0.016, 0.018, 0.005, 1), forged, [-0.12, 0.222, 0.04 + sz * 0.016], [sz * 0.35, 0, 0]));
    // hold-down dogs at the feet
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { a.add(mesh(G.rbox(0.04, 0.014, 0.03, 0.004, 1), wrought, [sx * 0.16, 0.012, sz * 0.085])); a.add(rivet([sx * 0.16, 0.019, sz * 0.085], 'y', 1.2)); }
    n.socketY = 0.835;
    return n;
  };

  // ---------- crucible stand: forged tripod with scroll feet over a sand pan ----------
  M.crucibleStand = () => {
    const n = new Node();
    n.add(mesh(G.torus(0.095, 0.013, 32, 8), forged, [0, 0.615, 0]));
    n.add(mesh(G.torus(0.108, 0.006, 32, 6), wrought, [0, 0.6, 0]));
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * PI * 2 + PI / 6, c = Math.cos(a), s = Math.sin(a), path = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12, r = 0.1 + 0.07 * Math.pow(t, 1.6); path.push([c * r, 0.61 - t * 0.56, s * r]); }
      // scroll foot curling outward
      for (let i = 1; i <= 8; i++) { const b = i / 8 * PI * 1.4, rr = 0.03 * (1 - i / 14); path.push([c * (0.17 + Math.sin(b) * rr), 0.05 - (1 - Math.cos(b)) * rr * 0.9 + 0.0, s * (0.17 + Math.sin(b) * rr)]); }
      n.add(mesh(G.tube(path, 0.011, 8), forged));
      n.add(rivet([c * 0.105, 0.615, s * 0.105], 'y', 1.2));
      // inner lug the crucible sits on
      n.add(mesh(G.rbox(0.03, 0.01, 0.014, 0.003, 1), wrought, [c * 0.085, 0.605, s * 0.085], [0, -a, 0]));
    }
    n.add(mesh(G.torus(0.143, 0.007, 32, 6), wrought, [0, 0.25, 0]));
    // sand pan to catch spills
    n.add(mesh(G.lathe([[0, 0.002], [0.2, 0.002], [0.215, 0.03], [0.21, 0.034], [0.196, 0.012], [0, 0.012]], 28), wrought));
    n.add(mesh(G.lathe([[0, 0.022], [0.12, 0.024], [0.2, 0.016], [0, 0.016]], 28), sand));
    for (let k = 0; k < 4; k++) n.add(mesh(cg('drip', () => G.sphere(0.012, 8, 5)), mat.copper, [Math.cos(k * 1.9) * 0.09, 0.024, Math.sin(k * 1.9) * 0.09], [0, k, 0], [1 + k * 0.2, 0.3, 0.8]));
    return n;
  };

  // ---------- pouring station: workbench with a raised cast-iron casting bed ----------
  M.pourStation = () => {
    const n = M.workbench(1.2, 0.65);
    n.add(mesh(G.rbox(0.62, 0.03, 0.46, 0.006, 2), forged, [0, 0.855, 0]));
    for (const [x, z, w, d] of [[0, 0.225, 0.62, 0.02], [0, -0.225, 0.62, 0.02], [0.305, 0, 0.02, 0.47], [-0.305, 0, 0.02, 0.47]]) n.add(mesh(G.rbox(w, 0.022, d, 0.005, 1), wrought, [x, 0.875, z]));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.add(rivet([sx * 0.29, 0.886, sz * 0.21], 'y', 1.3));
    // splashes of spilt metal on the bed
    const sp = [[0.22, 0.12, 'copper'], [-0.2, -0.15, 'silver'], [0.18, -0.17, 'copper'], [-0.24, 0.14, 'gold']];
    for (const [x, z, m] of sp) n.add(mesh(cg('splash', () => G.sphere(0.014, 9, 5)), M.metalMat[m], [x, 0.871, z], [0, x * 9, 0], [1.4, 0.18, 1]));
    // ladle hooked on the side of the bench
    const ladle = new Node(); ladle.pos = [-0.42, 0.78, 0.3]; ladle.rot = [0, 0, 0.04];
    ladle.add(mesh(G.tube([[0, 0, 0], [0, -0.3, 0], [0, -0.42, 0.02], [0, -0.46, 0.06]], 0.007, 6), wrought));
    ladle.add(mesh(G.tube([[0, 0, 0], [0.03, 0.02, 0], [0.04, 0.0, 0]], 0.006, 6), wrought));
    ladle.add(mesh(G.lathe([[0, 0], [0.03, 0.002], [0.045, 0.02], [0.047, 0.04], [0.043, 0.04], [0.04, 0.022], [0.028, 0.008], [0, 0.006]], 18), forged, [0, -0.5, 0.07]));
    n.add(ladle);
    return n;
  };

  // ---------- bench vice with serrated jaws and T-handle screw ----------
  M.vise = () => {
    const n = new Node();
    n.add(mesh(G.rbox(0.18, 0.016, 0.13, 0.005, 2), forged, [0, 0.008, 0]));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.add(bolt([sx * 0.075, 0.016, sz * 0.052]));
    n.add(mesh(G.rbox(0.13, 0.04, 0.075, 0.01, 2), forged, [-0.01, 0.036, 0]));
    // jaws (fixed on -X, moving on +X)
    for (const sx of [-1, 1]) {
      n.add(mesh(G.bextrude([[-0.013, 0], [0.013, 0], [0.016, 0.06], [0.013, 0.07], [-0.013, 0.07]].map(([x, y]) => [x * -sx, y]), 0.11, 0.004, 2), forged, [sx * 0.03, 0.055, 0]));
      n.add(mesh(G.rbox(0.004, 0.026, 0.1, 0.001, 1), polished, [sx * 0.0155, 0.111, 0]));
      for (let k = 0; k < 6; k++) n.add(mesh(cg('serr', () => G.box(0.0012, 0.026, 0.0015)), mat.soot, [sx * 0.0135, 0.111, -0.04 + k * 0.016]));
    }
    // slide bar, screw with threads, T-handle with ball ends
    n.add(mesh(G.rbox(0.12, 0.02, 0.03, 0.006, 1), polished, [0.09, 0.06, 0]));
    n.add(mesh(G.cyl(0.008, 0.008, 0.12, 10), polished, [0.11, 0.085, 0], [0, 0, PI / 2]));
    for (let k = 0; k < 8; k++) n.add(mesh(cg('thread', () => G.torus(0.0085, 0.0018, 12, 4)), polished, [0.07 + k * 0.01, 0.085, 0], [0, 0, PI / 2]));
    n.add(mesh(G.cyl(0.016, 0.016, 0.02, 12), forged, [0.17, 0.085, 0], [0, 0, PI / 2]));
    const th = new Node(); th.pos = [0.175, 0.085, 0]; th.rot = [0.5, 0, 0];
    th.add(mesh(G.cyl(0.005, 0.005, 0.15, 8), polished, [0, 0, 0], [PI / 2, 0, 0]));
    for (const sz of [-1, 1]) th.add(mesh(cg('vball', () => G.sphere(0.009, 10, 6)), polished, [0, 0, sz * 0.078]));
    n.add(th);
    return n;
  };

  // ---------- coin mould: cast-iron block, six cavities, sprue channels, loop handles ----------
  M.mould = () => {
    const n = new Node();
    n.add(mesh(G.rbox(0.36, 0.06, 0.22, 0.012, 3), forged, [0, 0.03, 0]));
    n.add(mesh(G.rbox(0.37, 0.012, 0.23, 0.005, 1), wrought, [0, 0.006, 0]));
    for (const sx of [-1, 1]) n.add(mesh(G.tube([[sx * 0.17, 0.035, -0.05], [sx * 0.22, 0.035, -0.045], [sx * 0.24, 0.035, 0], [sx * 0.22, 0.035, 0.045], [sx * 0.17, 0.035, 0.05]], 0.007, 8), wrought));
    n.cav = []; n.fills = [];
    const cav = cg('cavL', () => G.lathe([[0.0245, 0.0605], [0.0235, 0.057], [0.02, 0.0545], [0, 0.054]], 22));
    for (let k = 0; k < 6; k++) {
      const x = -0.11 + (k % 3) * 0.11, z = k < 3 ? -0.05 : 0.05;
      n.add(mesh(cav, mat.soot, [x, 0, z]));
      n.add(mesh(cg('cavRim', () => G.torus(0.025, 0.0015, 22, 4)), polished, [x, 0.0603, z]));
      const f = mesh(cg('fill', () => G.cyl(0.023, 0.023, 0.006, 18)), new Mat({ color: [1, 0.5, 0.2], unlit: true, noShadow: true }), [x, 0.058, z]); f.visible = false; n.add(f); n.fills.push(f); n.cav.push([x, z]);
    }
    // sprue channels between cavities
    for (const z of [-0.05, 0.05]) for (const x of [-0.055, 0.055]) n.add(mesh(cg('sprue', () => G.box(0.06, 0.002, 0.006)), mat.soot, [x, 0.0598, z]));
    n.add(mesh(cg('sprueC', () => G.box(0.006, 0.002, 0.06)), mat.soot, [0, 0.0598, 0]));
    return n;
  };

  // ---------- crucible: thick clay pot with rolled rim, spout and soot ----------
  M.crucible = () => {
    const n = new Node();
    const prof = [[0, 0], [0.045, 0], [0.058, 0.008], [0.068, 0.04], [0.077, 0.1], [0.08, 0.127], [0.078, 0.133], [0.071, 0.134], [0.066, 0.126], [0.059, 0.04], [0.048, 0.03], [0, 0.03]];
    n.add(mesh(G.lathe(prof, 28, { vs: 3 }), mat.clay));
    n.add(mesh(G.lathe([[0.0455, -0.001], [0.059, 0.008], [0.069, 0.045], [0.0695, 0.05], [0.0455, 0.0]], 28), mat.soot));
    n.add(mesh(G.torus(0.079, 0.0055, 28, 6), mat.clay, [0, 0.131, 0]));
    // pouring spout
    n.add(mesh(G.bextrude([[0, 0], [0.032, 0.004], [0.034, 0.012], [0, 0.014]], 0.03, 0.004, 2), mat.clay, [0.07, 0.124, 0]));
    const solid = grp(mesh(cg('cs', () => G.rbox(0.07, 0.03, 0.05, 0.008, 1)), mat.copper, [0, 0.05, 0], [0, 0.3, 0.1]));
    const molten = mesh(cg('cm', () => G.cyl(0.062, 0.058, 0.02, 24)), new Mat({ color: [1, 0.5, 0.15], unlit: true, noShadow: true }), [0, 0.08, 0]);
    n.add(solid, molten); n.solid = solid; n.molten = molten; solid.visible = false; molten.visible = false;
    return n;
  };

  // ---------- tongs: forged round-bar arms, curved bow jaws, riveted pivot, leather grips ----------
  M.tongs = () => {
    const n = new Node();
    for (const s of [1, -1]) {
      const path = [[0, 0.011 * s, 0], [0.12, 0.01 * s, 0], [0.26, 0.007 * s, 0], [0.34, 0.003 * s, 0], [0.37, -0.002 * s, 0], [0.41, -0.01 * s, 0], [0.45, -0.012 * s, 0], [0.485, -0.006 * s, 0], [0.505, 0.002 * s, 0]];
      const r = [0.0055, 0.0058, 0.0062, 0.0075, 0.008, 0.0068, 0.006, 0.0052, 0.0045];
      n.add(mesh(G.tube(path.map(([x, y, z]) => [x, y, z + s * 0.006]), r, 8), forged));
      n.add(mesh(G.tube([[0.01, 0.011 * s, s * 0.006], [0.165, 0.0095 * s, s * 0.006]], 0.0095, 10), mat.leather));
    }
    n.add(mesh(G.cyl(0.01, 0.01, 0.03, 10), polished, [0.36, 0, 0], [PI / 2, 0, 0]));
    for (const sz of [-1, 1]) n.add(rivet([0.36, 0, sz * 0.015], sz > 0 ? 'z' : '-z', 1.1, polished));
    n.rot = [0, 0, 0]; return n;
  };

  // ---------- die rack: framed plank board, two lipped shelves on scrolled brackets ----------
  M.dieRack = () => {
    const n = new Node(); seed = 77;
    for (let k = 0; k < 5; k++) n.add(mesh(G.rbox(0.198, 0.6, 0.022, 0.004, 1), plank, [-0.4 + k * 0.2, 0.015, 0], [0, 0, jit(0.004)]));
    n.add(mesh(beamBox(1.1, 0.06, 0.045, 0.01, 2), benchFrame, [0, 0.33, 0.01]));
    n.add(mesh(beamBox(1.14, 0.022, 0.07, 0.008, 2), benchFrame, [0, 0.368, 0.02]));
    n.add(mesh(beamBox(1.08, 0.05, 0.04, 0.01, 2), benchFrame, [0, -0.29, 0.01]));
    for (const sx of [-1, 1]) n.add(mesh(G.rbox(0.05, 0.68, 0.045, 0.01, 2), benchFrame, [sx * 0.545, 0.02, 0.01]));
    const brk = cg('dbrk', () => { const pts = [[0, 0], [0.11, 0]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; pts.push([0.11 - Math.sin(a) * 0.1, -0.012 - (1 - Math.cos(a)) * 0.085]); } pts.push([0, -0.1]); return G.bextrude(pts, 0.02, 0.004, 2); });
    for (const y of [-0.2, 0.05]) {
      n.add(mesh(G.rbox(1.0, 0.03, 0.12, 0.008, 2), benchTop, [0, y, 0.07]));
      n.add(mesh(beamBox(1.0, 0.028, 0.016, 0.005, 1), benchFrame, [0, y + 0.024, 0.124]));
      for (const x of [-0.46, 0, 0.46]) n.add(mesh(brk, benchFrame, [x, y - 0.015, 0.011], [0, -PI / 2, 0]));
    }
    // brass plaque and hanging rings
    n.add(mesh(G.rbox(0.26, 0.055, 0.008, 0.003, 1), mat.brass, [0, 0.25, 0.017]));
    n.add(mesh(G.plane(0.24, 0.045), new Mat({ map: M.signTex('COIN DIES', 256, 48), color: [1.15, 1.0, 0.7] }), [0, 0.25, 0.0215]));
    for (const sx of [-1, 1]) { n.add(rivet([sx * 0.12, 0.25, 0.021], 'z', 0.8, mat.brass)); n.add(mesh(G.torus(0.022, 0.004, 16, 6), wrought, [sx * 0.42, 0.37, 0.03], [PI / 2, 0, 0])); }
    return n;
  };

  // ---------- tool board: framed plank board with forged hooks ----------
  M.toolBoard = (label) => {
    const n = new Node(); seed = 31;
    for (let k = 0; k < 4; k++) n.add(mesh(G.rbox(0.149, 0.45, 0.02, 0.004, 1), plank, [-0.225 + k * 0.15, 0, 0], [0, 0, jit(0.005)]));
    for (const y of [-0.235, 0.235]) n.add(mesh(beamBox(0.66, 0.04, 0.035, 0.008, 2), benchFrame, [0, y, 0.008]));
    for (const sx of [-1, 1]) n.add(mesh(G.rbox(0.04, 0.5, 0.035, 0.008, 2), benchFrame, [sx * 0.31, 0, 0.008]));
    if (label) n.add(mesh(G.plane(0.4, 0.07), new Mat({ map: M.signTex(label), color: [1, 1, 1] }), [0, 0.17, 0.017]));
    const hook = cg('hook', () => G.tube([[0, 0, 0], [0, 0, 0.05], [0, 0.005, 0.075], [0, 0.03, 0.085], [0, 0.045, 0.08]], 0.005, 6));
    for (const cx of [-0.15, 0.1]) for (const dx of [-0.045, 0.045]) { n.add(mesh(hook, forged, [cx + dx, -0.04, 0.01])); n.add(rivet([cx + dx, -0.04, 0.012], 'z', 1.2)); }
    return n;
  };
})();
