// ===== Workshop world: layout, placement slots, colliders, station targets =====
(function () {
  const { Node, Mat, m4, models: M, geo: G } = RMS;
  const PI = Math.PI;
  // merge static meshes of a subtree by material (keeps listed dynamic subtrees)
  RMS.compact = (root, keep = []) => {
    const ks = new Set(keep); root.update(root.parent ? root.parent.world : null);
    const inv = m4.invert(root.world), groups = new Map();
    const walk = (n) => { for (const c of n.children) { if (ks.has(c)) continue; if (c.geo && c.mat && c.visible) { const rel = m4.mul(new Float32Array(16), inv, c.world); const key = c.mat.id + '|' + (c.castShadow && !c.mat.noShadow ? 1 : 0); let g = groups.get(key); if (!g) groups.set(key, g = Object.assign(new RMS.Geo(), { mat: c.mat, cs: c.castShadow && !c.mat.noShadow })); g.merge(c.geo, rel); c.geo = null; } walk(c); } };
    walk(root);
    for (const g of groups.values()) { const n = new Node(g, g.mat); n.castShadow = g.cs; root.add(n); }
    return root;
  };
  const W = RMS.W = { slots: {}, surfaces: {}, targets: [], colliders: [], lights: [], st: {} };
  const place = (n, x, y, z, ry = 0) => { n.pos = [x, y, z]; n.rot = [0, ry, 0]; return n; };
  // slot: id, world pos, yaw, accepts(ent)->bool, group
  const addSlot = (group, id, pos, ry = 0, accepts = null) => { W.slots[id] = { id, pos, ry, accepts, group, occ: null }; (W.surfaces[group] = W.surfaces[group] || { slots: [] }).slots.push(id); return W.slots[id]; };
  const surface = (group, label, mn, mx) => { const s = W.surfaces[group] = W.surfaces[group] || { slots: [] }; s.label = label; s.box = { mn, mx }; s.group = group; };
  const col = (x0, z0, x1, z1) => W.colliders.push({ mn: [x0, z0], mx: [x1, z1] });
  const target = (node, key, name, extra = {}) => { const t = Object.assign({ node, kind: 'st', key, name }, extra); W.targets.push(t); return t; };
  W.target = target; W.addSlot = addSlot;
  const only = (...types) => e => types.includes(e.type);
  W.only = only;

  W.build = (scene) => {
    const room = M.room(10, 8, 3.3, { x: -1.0, w: 1.3, h: 2.3 });
    W.colliders.push(...room.colliders);
    // entrance is closed by the double door
    col(-1.7, 3.9, -0.3, 4.6);
    const staticRoot = new Node(); scene.add(staticRoot); staticRoot.add(room.node);
    const dyn = new Node(); scene.add(dyn); W.dyn = dyn;
    // ---- windows (bright panes + light shafts) ----
    for (const [x, z, ry] of [[-4.98, -0.2, PI / 2], [4.98, 2.8, -PI / 2], [1.8, -3.98, 0]]) {
      const w = new Node(); place(w, x, 2.05, z, ry);
      w.add(M.mesh(G.box(0.9, 0.9, 0.02), M.mat.sky, [0, 0, 0.0]));
      const mul = new RMS.Geo(); mul.merge(G.rbox(1.0, 0.08, 0.1, 0.01, 1), m4.trs([0, 0.47, 0.03], [0, 0, 0], [1, 1, 1])); mul.merge(G.rbox(1.0, 0.1, 0.12, 0.01, 1), m4.trs([0, -0.47, 0.04], [0, 0, 0], [1, 1, 1])); mul.merge(G.rbox(0.08, 1.0, 0.1, 0.01, 1), m4.trs([0.47, 0, 0.03], [0, 0, 0], [1, 1, 1])); mul.merge(G.rbox(0.08, 1.0, 0.1, 0.01, 1), m4.trs([-0.47, 0, 0.03], [0, 0, 0], [1, 1, 1])); mul.merge(G.rbox(0.04, 0.9, 0.05, 0.005, 1), m4.trs([0, 0, 0.03], [0, 0, 0], [1, 1, 1])); mul.merge(G.rbox(0.9, 0.04, 0.05, 0.005, 1), m4.trs([0, 0, 0.03], [0, 0, 0], [1, 1, 1]));
      w.add(M.mesh(mul, M.mat.beam));
      const sh = M.mesh(G.box(0.85, 3.2, 0.01), M.mat.shaft, [0, -0.9, 1.0], [-0.6, 0, 0]); w.add(sh);
      staticRoot.add(w);
    }
    // ---- decor ----
    const deco = (n, x, z, ry = 0, y = 0) => { place(n, x, y, z, ry); staticRoot.add(n); return n; };
    deco(M.shelf(1.2, 3, 1.7, 0.35), 3.5, -3.75); col(2.85, -3.97, 4.15, -3.55);
    for (let k = 0; k < 3; k++) { deco(M.sack(0.28, 0.12), 3.1 + k * 0.33, -3.75, k, 0.315); }
    deco(M.barrel(), 4.5, -3.45); col(4.2, -3.75, 4.8, -3.15);
    deco(M.barrel(0.7, 0.24), 4.55, 3.0); col(4.3, 2.75, 4.8, 3.25);
    deco(M.sack(0.5, 0.2), -4.55, -2.3, 0.4); deco(M.sack(0.45, 0.18), -4.6, -1.9, 1.2); col(-4.8, -2.55, -4.3, -1.65);
    deco(M.shelf(1.0, 3, 1.6, 0.3), -4.83, 3.3, PI / 2); col(-4.98, 2.8, -4.66, 3.8);
    for (let k = 0; k < 5; k++) deco(M.mesh(G.rbox(0.04, 0.26, 0.18, 0.006, 1), new Mat({ pbr: 'brown_leather', uvScale: [3, 3], color: [[1.4, 0.6, 0.5], [0.6, 0.8, 1.2], [0.8, 1, 0.6]][k % 3] })), -4.83, 3.0 + k * 0.05, 0, 1.072);
    // ---- Poly Haven props ----
    const gp = (name, x, y, z, ry, o) => { const n = RMS.glNode(name, o); n.pos = [x, y, z]; n.rot = [0, ry || 0, 0]; staticRoot.add(n); return n; };
    gp('wooden_bucket_02', 2.9, 0, -1.95, 0.4, { fit: [0.62, 0.35, 0.62] }); col(2.6, -2.25, 3.2, -1.65);   // quench tub by the anvil
    gp('wooden_stool_02', 3.2, 0, -0.85, 1.1, { size: 0.28 });
    gp('wooden_stool_01', -3.75, 0, 1.0, 0.5, { size: 0.46 }); col(-3.98, 0.78, -3.52, 1.22);
    gp('wooden_crate_02', -0.2, 0, 3.55, 1.57, { size: 1.0 }); col(-0.32, 3.0, -0.08, 3.95);
    gp('wooden_crate_01', 4.45, 0, 2.55, -1.57, { size: 0.7 }); gp('wooden_crate_01', 4.45, 0.3, 2.55, -1.4, { size: 0.6 }); col(4.25, 2.2, 4.7, 2.9);
    gp('wicker_basket_01', -3.6, 0, -2.45, 0.3, { size: 0.42 });
    gp('kite_shield', -4.86, 1.55, -2.6, Math.PI / 2, { size: 0.9 });
    gp('kite_shield', 0.2, 1.95, -3.86, 0, { size: 0.75 });
    gp('wooden_broom', -1.95, 0, 3.86, 0.15, { size: 1.35 });
    gp('wooden_axe', -4.85, 0, 2.35, Math.PI / 2 + 0.25, { size: 0.65 });
    gp('rusted_spade_01', 2.45, 0, -3.88, 0.12, { size: 1.05 });
    gp('antique_estoc', 1.35, 1.35, 3.95, PI, { size: 1.0, rot: [0, 0, 0.6] });
    gp('ornate_war_hammer', 1.65, 1.35, 3.95, PI, { size: 0.8, rot: [0, 0, -0.6] });
    gp('ornate_medieval_dagger', -4.93, 1.6, -1.55, PI / 2, { size: 0.35 });
    gp('brass_pot_01', 3.1, 0.993, -3.75, 0, { size: 0.24 }); gp('ceramic_pot', 3.7, 0.993, -3.75, 0.3, { size: 0.36 }); gp('brass_goblets', 3.75, 1.668, -3.75, 0.2, { size: 0.32 }); gp('wooden_bowl_01', 3.2, 1.668, -3.75, 0, { size: 0.26 });
    gp('wooden_bowl_01', -4.83, 1.568, 3.3, 0, { size: 0.22 }); gp('brass_candleholders', -4.85, 0.318, 3.3, Math.PI / 2, { size: 0.5 });
    // ---- lanterns (lights) ----
    const lan = (x, z, y = 2.5) => deco(M.lantern(), x, z, 0, y);
    lan(3.4, -1.0); lan(0.2, 0.2); lan(3.0, 2.2); lan(-3.2, 1.6);
    W.lights = [
      { pos: [-2.6, 0.9, -2.45], col: [0, 0, 0], range: 5.5, furnace: true, k: 0.42 },
      { pos: [-3.4, 2.2, 1.4], col: [0.55, 0.38, 0.2], range: 5.5 },
      { pos: [3.4, 2.25, -1.0], col: [0.65, 0.45, 0.25], range: 5.0 },
      { pos: [2.6, 2.25, 2.0], col: [0.6, 0.42, 0.24], range: 5.5 },
    ];

    // ===== FURNACE AREA =====
    const fur = M.furnace(); place(fur, -2.6, 0, -3.35); dyn.add(fur);
    RMS.compact(fur, [fur.glow, fur.gauge, fur.hopper, fur.ctl, ...fur.flames]); RMS.compact(fur.gauge, [fur.gauge.needle]); RMS.compact(fur.hopper, [fur.hopper.coal]); RMS.compact(fur.ctl, [fur.ctl.lever]);
    W.st.furnace = fur; col(-3.4, -3.95, -1.6, -2.55);
    target(fur.gauge, 'gauge', 'Temperature gauge');
    target(fur.hopper, 'hopper', 'Fuel hopper');
    target(fur.ctl, 'furnaceCtl', 'Furnace controls (bellows)');
    const mouth = new Node(); place(mouth, -2.6, 0.78, -2.95); fur.parent.add(mouth);
    target(mouth, 'furnaceMouth', 'Furnace', { box: { mn: [-0.32, -0.2, -0.1], mx: [0.32, 0.25, 0.12] }, hlNode: fur.glow });
    addSlot('furnace', 'furnace', [-2.6, 0.6, -3.03], 0, only('crucible'));
    // tool table beside furnace
    const tt = M.table(0.95, 0.6, 0.85, M.mat.woodMid, { square: true }); deco(tt, -4.15, -3.45); col(-4.65, -3.78, -3.65, -3.12);
    surface('tooltable', 'tool table', [-4.62, 0.8, -3.75], [-3.68, 0.95, -3.15]);
    addSlot('tooltable', 'tt0', [-4.45, 0.85, -3.45], 0.2); addSlot('tooltable', 'tt1', [-4.1, 0.85, -3.4], 1.4); addSlot('tooltable', 'tt2', [-3.85, 0.85, -3.5], 0);
    // crucible stand
    const cs = M.crucibleStand(); place(cs, -1.3, 0, -3.15); dyn.add(cs); RMS.compact(cs); col(-1.48, -3.33, -1.12, -2.97);
    addSlot('stand', 'stand', [-1.3, 0.615, -3.15], 0, only('crucible')); surface('stand', 'crucible stand', [-1.42, 0.5, -3.27], [-1.18, 0.7, -3.03]);
    // pouring station
    const pt = M.pourStation(); deco(pt, -0.05, -3.42); col(-0.67, -3.76, 0.57, -3.08);
    surface('pour', 'pouring station', [-0.62, 0.8, -3.72], [0.52, 0.95, -3.12]);
    addSlot('pour', 'pour.mould', [-0.05, 0.87, -3.42], 0, only('mould')); addSlot('pour', 'pour.a', [-0.48, 0.85, -3.42], 0.3); addSlot('pour', 'pour.b', [0.38, 0.85, -3.42], -0.3);
    // blank preparation station
    const pp = M.workbench(1.4, 0.65); deco(pp, 1.55, -3.42); col(0.83, -3.76, 2.27, -3.08);
    const trayN = M.mesh(G.rbox(0.42, 0.02, 0.28, 0.005, 1), M.mat.woodLight, [1.15, 0.86, -3.42]); staticRoot.add(trayN);
    surface('prep', 'blank preparation station', [0.88, 0.8, -3.72], [2.22, 0.95, -3.12]);
    for (let k = 0; k < 6; k++) addSlot('prep', 'tray' + k, [1.0 + (k % 3) * 0.14, 0.875, -3.49 + Math.floor(k / 3) * 0.13], 0, only('blank', 'coin'));
    // vise + file
    const vise = M.vise(); place(vise, 1.95, 0.85, -3.36);
    const file = M.file(); file.pos = [-0.22, 0.005, 0.1]; file.rot = [0, 0.3, 0]; vise.add(file); dyn.add(vise); W.st.file = file;
    addSlot('prep', 'vise', [1.95, 0.85 + vise.jawY, -3.42], 0, only('blank'));
    // handsaw hanging on the wall above the prep bench
    gp('handsaw_wood', 1.0, 1.45, -3.95, 0, { size: 0.55, rot: [0, 0, 0] });
    addSlot('prep', 'prep.a', [1.55, 0.85, -3.42], 0.5);

    // ===== STAMPING =====
    const anv = M.anvilStation(); place(anv, 3.7, 0, -1.4, -PI / 2); dyn.add(anv); RMS.compact(anv); W.st.anvil = anv; col(3.4, -1.7, 4.0, -1.1);
    target(anv, 'anvil', 'Coin stamping anvil');
    W.anvilSocket = [3.7, 0.835, -1.4]; W.anvilRest = [3.65, 0.845, -1.52];
    const sb = M.workbench(1.4, 0.7); place(sb, 4.55, 0, -1.4, PI / 2); staticRoot.add(sb); col(4.18, -2.12, 4.92, -0.68);
    surface('stampbench', 'stamping bench', [4.2, 0.8, -2.1], [4.9, 0.95, -0.7]);
    addSlot('stampbench', 'sb0', [4.45, 0.85, -1.95], PI / 2); addSlot('stampbench', 'sb1', [4.45, 0.85, -1.55], PI / 2); addSlot('stampbench', 'sb2', [4.45, 0.85, -1.15], 0); addSlot('stampbench', 'sb3', [4.45, 0.85, -0.85], 0);
    const rack = M.dieRack(); place(rack, 4.93, 1.45, -1.4, -PI / 2); dyn.add(rack); RMS.compact(rack);
    surface('rack', 'die rack', [4.75, 1.2, -1.9], [4.97, 1.7, -0.9]);
    for (let k = 0; k < 8; k++) addSlot('rack', 'rack' + k, [4.86, k < 4 ? 1.27 : 1.52, -1.4 + (-0.36 + (k % 4) * 0.24)], PI / 2, only('dieset'));
    const hb = M.toolBoard(); place(hb, 4.95, 1.4, -0.4, -PI / 2); dyn.add(hb); RMS.compact(hb);
    surface('hammerboard', 'hammer rack', [4.85, 1.1, -0.7], [4.99, 1.65, -0.1]);
    addSlot('hammerboard', 'hrack0', [4.88, 1.2, -0.55], 0, only('hammer')); addSlot('hammerboard', 'hrack1', [4.88, 1.2, -0.3], 0, only('hammer'));

    // ===== INSPECTION =====
    const ib = M.workbench(1.3, 0.7); place(ib, 4.45, 0, 1.0, PI / 2); staticRoot.add(ib); col(4.08, 0.33, 4.82, 1.67);
    const pad = M.mesh(G.rbox(0.28, 0.012, 0.28, 0.004, 1), M.mat.felt, [4.3, 0.856, 0.85]); staticRoot.add(pad);
    const sc = M.scales(); place(sc, 4.58, 0.85, 1.35, -PI / 2); dyn.add(sc); W.st.scales = sc; RMS.compact(sc, [sc.beam]); for (const p of sc.pans) RMS.compact(p);
    const mag = M.magnifier(); place(mag, 4.6, 0.85, 0.45, -PI / 2); staticRoot.add(mag);
    target(sc, 'scales', 'Weighing scales');
    surface('insp', 'inspection station', [4.1, 0.8, 0.35], [4.8, 0.95, 1.65]);
    addSlot('insp', 'insp.pad', [4.3, 0.865, 0.85], 0, only('coin', 'blank')); addSlot('insp', 'insp.a', [4.35, 0.85, 1.4], 0.4); addSlot('insp', 'insp.b', [4.35, 0.85, 0.48], 0);
    const bucket = M.bucket(); place(bucket, 3.9, 0, 2.2, -PI / 2 - 0.4); dyn.add(bucket); W.st.bucket = bucket; RMS.compact(bucket, [bucket.pile]); col(3.65, 1.95, 4.15, 2.45);
    target(bucket, 'bucket', 'Recycling bucket');

    // ===== STORAGE / PACKAGING / DELIVERY =====
    const fc = M.chest(0.9, 0.55, 0.5, M.mat.woodDark); place(fc, 3.85, 0, 3.55, PI); dyn.add(fc); RMS.compact(fc, [fc.lid]); RMS.compact(fc.lid); W.st.finChest = fc; col(3.38, 3.25, 4.32, 3.85);
    target(fc, 'finChest', 'Finished coin storage chest');
    const pk = M.packTable(); place(pk, 2.2, 0, 3.5, PI); staticRoot.add(pk); col(1.53, 3.15, 2.87, 3.85);
    surface('pack', 'packaging station', [1.56, 0.8, 3.18], [2.84, 0.95, 3.82]);
    addSlot('pack', 'pack.box', [2.05, 0.85, 3.45], 0, only('box')); addSlot('pack', 'pack.a', [2.5, 0.85, 3.4], 0); addSlot('pack', 'pack.b', [2.7, 0.85, 3.6], 0.5); addSlot('pack', 'pack.c', [1.65, 0.85, 3.3], 0);
    // incoming goods pallet
    const pal = M.pallet(); place(pal, 0.6, 0, 3.35); staticRoot.add(pal); col(0.03, 2.85, 1.17, 3.85);
    surface('pallet', 'goods-in pallet', [0.05, 0.05, 2.87], [1.15, 0.3, 3.83]);
    for (let k = 0; k < 9; k++) addSlot('pallet', 'pal' + k, [0.25 + (k % 3) * 0.35, 0.125, 3.0 + Math.floor(k / 3) * 0.33], (k * 0.7) % 1);
    // outgoing delivery table at door
    const dt = M.table(1.0, 0.6, 0.85, M.mat.woodLight, { square: true }); place(dt, -2.5, 0, 3.5); dyn.add(dt); RMS.compact(dt); col(-3.02, 3.18, -1.98, 3.82);
    target(dt, 'delivery', 'Delivery collection point');
    W.deliveryPos = [-2.5, 0.85, 3.5];
    // raw material chest
    const rc = M.chest(); place(rc, -4.5, 0, -0.9, PI / 2); dyn.add(rc); RMS.compact(rc, [rc.lid]); RMS.compact(rc.lid); W.st.rawChest = rc; col(-4.8, -1.4, -4.2, -0.4);
    target(rc, 'rawChest', 'Raw material storage chest');

    // ===== ADMIN DESK =====
    const desk = M.desk(); place(desk, -4.4, 0, 1.4, PI / 2); dyn.add(desk); W.st.desk = desk; col(-4.82, 0.62, -3.98, 2.18);
    const cand = desk.children.find(c => c.flame); W.candle = cand;
    RMS.compact(desk, [cand]);
    const ledger = M.ledgerBook(); place(ledger, -4.32, 0.785, 1.25, PI / 2); dyn.add(ledger); RMS.compact(ledger);
    target(ledger, 'ledger', 'Order ledger');
    const tray = M.tray(); place(tray, -4.3, 0.785, 1.88, PI / 2); dyn.add(tray); RMS.compact(tray);
    target(tray, 'tray', 'Customer correspondence tray');
    surface('desk', 'administration desk', [-4.75, 0.72, 0.7], [-4.0, 0.9, 2.1]);
    addSlot('desk', 'desk.a', [-4.25, 0.79, 0.85], PI / 2); addSlot('desk', 'desk.b', [-4.55, 0.79, 0.9], PI / 2);
    addSlot('desk', 'doc0', [-4.2, 0.8, 2.12], PI / 2, only('doc')); addSlot('desk', 'doc1', [-4.45, 0.8, 2.12], PI / 2, only('doc'));
    // floor slot group (dynamic)
    W.surfaces.floor = { slots: [], label: 'floor' };

    // bake everything static
    RMS.compact(staticRoot);
    W.static = staticRoot;
    // compute target pick boxes
    scene.update(null);
    for (const t of W.targets) if (!t.box) t.box = t.node.localBounds();
  };

  W.collide = (x, z, r) => {
    for (let it = 0; it < 3; it++) for (const c of W.colliders) {
      const cx = Math.max(c.mn[0], Math.min(c.mx[0], x)), cz = Math.max(c.mn[1], Math.min(c.mx[1], z));
      const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d < r) { if (d > 1e-6) { x = cx + dx / d * r; z = cz + dz / d * r; } else { // inside: push out along min axis
        const opts = [[c.mn[0] - r, z], [c.mx[0] + r, z], [x, c.mn[1] - r], [x, c.mx[1] + r]]; let best = opts[0], bd = 1e9; for (const o of opts) { const dd = Math.hypot(o[0] - x, o[1] - z); if (dd < bd) { bd = dd; best = o; } } x = best[0]; z = best[1]; } }
    }
    return [x, z];
  };
  W.blocked = (x, z, r) => W.colliders.some(c => x > c.mn[0] - r && x < c.mx[0] + r && z > c.mn[1] - r && z < c.mx[1] + r);
})();

