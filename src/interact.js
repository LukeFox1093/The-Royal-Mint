// ===== Entities, placement, carrying, raycast targeting, highlight, hands =====
(function () {
  const { Node, Mat, m4, v3, models: M, geo: G } = RMS;
  const W = RMS.W, D = RMS.D;
  const E = RMS.E = { ents: new Map(), next: 1, held: null, containers: {}, hl: null, target: null };
  const PI = Math.PI;
  E.reset = () => {
    for (const e of E.ents.values()) if (e.node && e.node.parent) e.node.parent.remove(e.node);
    E.ents.clear(); E.next = 1; E.held = null;
    for (const s of Object.values(W.slots)) s.occ = null;
    for (const id of W.surfaces.floor.slots.slice()) delete W.slots[id]; W.surfaces.floor.slots = [];
    E.containers = { raw: { key: 'raw', label: 'Raw material chest', items: [] }, fin: { key: 'fin', label: 'Finished coin chest', items: [] } };
  };
  const defaults = {
    ingot: { metal: 'copper', g: 100 }, scrap: { metal: 'copper', g: 10 }, crucible: { metal: null, g: 0, temp: 20 }, tongs: {}, hammer: { cond: 1 },
    dieset: { design: 'crown', cond: 1 }, blank: { metal: 'copper', g: 8, pq: 0.8, filed: 0 }, coin: { metal: 'copper', design: 'crown', g: 8, q: 0, defects: [], insp: null },
    box: { coins: [], sealed: false, order: null }, fuel: { units: 25 }, mould: { n: 0, metal: null, temp: 20, pq: 0 }, doc: { order: null }, smallchest: { items: [] },
  };
  E.buildNode = (e) => {
    const p = e.p; let n;
    switch (e.type) {
      case 'ingot': n = M.ingot(p.metal); break;
      case 'scrap': n = M.scrap(p.metal); break;
      case 'crucible': n = M.crucible(); break;
      case 'tongs': n = M.tongs(); n.rot = [0, 0, 0]; break;
      case 'hammer': n = M.hammer(); break;
      case 'dieset': n = M.dieSet(p.design); break;
      case 'blank': n = M.blank(p.metal); break;
      case 'coin': n = M.coin(p.metal, p.design); break;
      case 'box': n = M.deliveryBox(); break;
      case 'fuel': n = M.fuelSack(); break;
      case 'mould': n = M.mould(); break;
      case 'doc': n = M.document(); break;
      case 'smallchest': n = M.smallChest(); RMS.compact(n, [n.lid]); RMS.compact(n.lid); break;
    }
    // inner model node lets us rest items lying down etc.
    const wrap = new Node(); wrap.add(n); wrap.model = n; wrap.ent = e;
    if (e.type === 'hammer' || e.type === 'tongs') { n.rot = e.type === 'hammer' ? [0, 0, -PI / 2] : [0, 0, 0]; n.pos = e.type === 'hammer' ? [-0.16, 0.026, 0] : [-0.25, 0.012, 0]; }
    if (e.type === 'dieset') n.pos = [0, 0, 0];
    e.node = wrap; wrap.update(null); e.box = wrap.localBounds(); E.refresh(e);
    return wrap;
  };
  E.spawn = (type, p = {}, loc = null) => {
    const e = { id: E.next++, type, p: Object.assign(JSON.parse(JSON.stringify(defaults[type] || {})), p), loc: null };
    E.ents.set(e.id, e); E.buildNode(e); if (loc) E.setLoc(e, loc); return e;
  };
  E.get = id => E.ents.get(id);
  E.rebuild = (e) => { const par = e.node && e.node.parent, pos = e.node && e.node.pos, rot = e.node && e.node.rot; if (par) par.remove(e.node); E.buildNode(e); if (par) { par.add(e.node); e.node.pos = pos; e.node.rot = rot; } };
  E.destroy = (e) => { E.clearLoc(e); if (e.node && e.node.parent) e.node.parent.remove(e.node); E.ents.delete(e.id); if (E.held === e.id) E.held = null; };
  E.clearLoc = (e) => {
    const l = e.loc; if (!l) return;
    if (l.k === 'slot' && W.slots[l.s]) { W.slots[l.s].occ = null; if (W.slots[l.s].group === 'floor') { const id = l.s; delete W.slots[id]; W.surfaces.floor.slots = W.surfaces.floor.slots.filter(x => x !== id); } }
    if (l.k === 'in') { const c = E.container(l.c); if (c) c.items = c.items.filter(x => x !== e.id); }
    if (l.k === 'held') E.held = null;
    e.loc = null; if (e.node.parent) e.node.parent.remove(e.node);
  };
  E.container = (key) => { if (E.containers[key]) return E.containers[key]; const m = /^sc(\d+)$/.exec(key); if (m) { const e = E.get(+m[1]); if (e) return { key, label: 'Small chest', items: e.p.items }; } return null; };
  E.setLoc = (e, loc) => {
    E.clearLoc(e); e.loc = loc; const n = e.node;
    if (loc.k === 'slot') {
      const s = W.slots[loc.s]; s.occ = e.id; W.dyn.add(n); n.pos = s.pos.slice(); n.rot = [0, s.ry || 0, 0]; n.scl = [1, 1, 1];
      if ((e.type === 'coin' || e.type === 'blank') && loc.s === 'vise') n.pos[1] += 0.0;
    } else if (loc.k === 'held') { E.held = e.id; RMS.hands.attach(e); }
    else if (loc.k === 'in') { E.container(loc.c).items.push(e.id); }
    else if (loc.k === 'st') { W.dyn.add(n); } // positioned by station code
    else if (loc.k === 'with') { const host = E.get(loc.e); host.node.add(n); }
    E.refresh(e);
  };
  E.addFloorSlot = (x, z, ry) => { const id = 'floor' + (E.floorN = (E.floorN || 0) + 1); W.addSlot('floor', id, [x, 0, z], ry); return id; };
  E.heldEnt = () => E.held ? E.get(E.held) : null;
  E.freeSlot = (group, e, near) => {
    const s = W.surfaces[group]; if (!s) return null; let best = null, bd = 1e9;
    for (const id of s.slots) { const sl = W.slots[id]; if (sl.occ) continue; if (sl.accepts && !sl.accepts(e)) continue; if (!sl.accepts && group !== 'floor' && ['mould', 'box', 'smallchest', 'fuel'].includes(e.type) && !['pallet', 'pack', 'pour'].includes(group) && group !== 'desk') { /* big items allowed on general slots */ } const d = near ? v3.dist(near, sl.pos) : 0; if (d < bd) { bd = d; best = sl; } }
    return best;
  };
  // visual refresh for state-dependent models
  E.refresh = (e) => {
    const n = e.node && e.node.model; if (!n) return; const p = e.p;
    if (e.type === 'crucible') {
      const has = p.g > 0.01, molten = has && p.temp >= D.METALS[p.metal].melt;
      n.solid.visible = has && !molten; n.molten.visible = molten;
      if (has) {
        const h = Math.min(1, p.g / D.CRUCIBLE_CAP); n.molten.pos[1] = 0.04 + h * 0.07; n.solid.scl = [1, 0.6 + h * 0.8, 1];
        n.solid.children[0].mat = M.metalMat[p.metal];
        const glowK = Math.max(0, Math.min(1, (p.temp - 500) / 700));
        if (!n.solid.hot) { n.solid.hot = M.metalMat[p.metal].clone(); }
        n.solid.hot.emis = [glowK * 0.9, glowK * 0.3, glowK * 0.05]; if (glowK > 0) n.solid.children[0].mat = n.solid.hot;
        const c = M.metalCol[p.metal]; n.molten.mat.color = [Math.min(1, 0.6 + c[0] * 0.5), Math.min(1, 0.35 + c[1] * 0.5), Math.min(1, 0.1 + c[2] * 0.4)];
        n.molten.mat.emis = [0.25, 0.12, 0.02];
      }
    } else if (e.type === 'mould') {
      n.fills.forEach((f, i) => { f.visible = i < p.n; });
      if (p.n) { const hot = Math.max(0, Math.min(1, (p.temp - 150) / 900)), c = M.metalCol[p.metal]; for (const f of n.fills) { f.mat = f.mat === M.metalMat[p.metal] ? f.mat : f.mat; f.mat.color = [c[0] * (1 - hot) + 1 * hot, c[1] * (1 - hot) + 0.5 * hot, c[2] * (1 - hot) + 0.15 * hot]; f.mat.unlit = hot > 0.05; f.mat.metal = hot > 0.05 ? 0 : 0.9; f.mat.spec = 0.9; } }
    } else if (e.type === 'box') {
      n.lid.visible = !!p.sealed; n.stacks.children.slice().forEach(c => n.stacks.remove(c));
      if (!p.sealed) { const by = {}; for (const c of p.coins) (by[c.metal] = by[c.metal] || []).push(c); let k = 0; for (const [metal, arr] of Object.entries(by)) for (let i = 0; i < arr.length; i += 8) { const s = M.coinStack(metal, Math.min(8, arr.length - i)); s.pos = [-0.12 + (k % 5) * 0.06, 0.02, -0.06 + Math.floor(k / 5) * 0.07]; n.stacks.add(s); k++; } }
    } else if (e.type === 'fuel') { n.scl = [1, 0.5 + 0.5 * p.units / 25, 1]; }
  };

  // ===== hands & held item rig (camera space) =====
  const H = RMS.hands = { pose: 'empty', show: 0, opPulse: 0, swing: 0, pour: 0 };
  H.init = () => {
    H.root = new Node(); H.r = M.hand(false); H.l = M.hand(true); H.carry = new Node(); H.root.add(H.r, H.l, H.carry);
    H.setPose('empty');
  };
  H.setPose = (k) => { const P = RMS.HANDPOSES[k]; H.pose = k; M.poseHand(H.r, P.r); M.poseHand(H.l, P.l); H.target = P; };
  H.attach = (e) => {
    const P = RMS.HANDPOSES[RMS.poseFor[e.type] || 'ingot']; const n = e.node;
    if (n.parent) n.parent.remove(n);
    n.pos = [0, 0, 0]; n.rot = [0, 0, 0];
    if (P.twoHand) { H.carry.add(n); H.carry.pos = P.carry.p.slice(); H.carry.rot = P.carry.r.slice(); if (e.type === 'fuel') n.scl = [0.8, 0.8, 0.8]; if (e.type === 'doc') n.scl = [1, 1, 1]; }
    else { H.r.grip.add(n); n.pos = P.grip.p.slice(); n.rot = P.grip.r.slice(); if (e.type === 'tongs' || e.type === 'hammer') n.model.pos = [0, 0, 0], n.model.rot = e.type === 'hammer' ? [0, 0, 0] : [0, 0, 0]; }
    if (e.type === 'tongs') n.model.pos = [-0.08, 0, 0];
    if (e.type === 'crucible' && e.p.tongs) { // carried with tongs
      const t = E.get(e.p.tongs); H.r.grip.add(t.node); t.node.pos = RMS.HANDPOSES.tongs.grip.p.slice(); t.node.rot = RMS.HANDPOSES.tongs.grip.r.slice(); t.node.model.pos = [-0.08, 0, 0];
      t.node.add(n); n.pos = [0.4, -0.06, 0]; n.rot = [-0.18, 0, 0];
      H.setPose('tongs');
    } else H.setPose(RMS.poseFor[e.type] || 'ingot');
  };
  H.detachAll = () => { H.setPose('empty'); };
  H.update = (dt, settings) => {
    const he = E.heldEnt(); const holding = !!he;
    if (!holding && H.pose !== 'empty' && H.pose !== 'operate') H.setPose('empty');
    H.opPulse = Math.max(0, H.opPulse - dt);
    if (!holding && H.opPulse > 0 && H.pose !== 'operate') H.setPose('operate');
    if (!holding && H.opPulse <= 0 && H.pose === 'operate') H.setPose('empty');
    const want = settings.hands === 'off' ? 0 : (holding || H.opPulse > 0 || settings.hands === 'always') ? 1 : 0;
    H.show += (want - H.show) * Math.min(1, dt * 10);
    const P = H.target, drop = (1 - H.show) * 0.25;
    const lerp = (a, b, k) => a + (b - a) * k, k = Math.min(1, dt * 14);
    const sw = Math.sin(Math.min(1, H.swing) * PI); H.swing = Math.max(0, H.swing - dt * 3.2);
    const rp = P.rp.slice(), rr = P.rr.slice();
    if (H.pose === 'hammer' && sw > 0) { rr[0] += -1.0 * sw; rp[1] -= 0.06 * sw; rp[2] -= 0.08 * sw; }
    if (H.pose === 'operate') { rp[2] -= 0.05 * Math.sin(H.opPulse * 9); }
    if (H.pour > 0) { rr[2] += 0.9 * Math.min(1, H.pour); }
    const sq = Math.max(0.42, Math.min(1, (RMS.aspect || 1.6) / 1.45)); rp[0] *= sq; const lp = P.lp.slice(); lp[0] *= sq;
    if (P.twoHand) { const cs = 0.7 + 0.3 * sq; H.carry.scl = [cs, cs, cs]; rp[0] = Math.max(rp[0], 0.2 * cs + 0.012); lp[0] = Math.min(lp[0], -0.2 * cs - 0.012); }
    if (!P.twoHand && sq < 1) { rp[1] -= 0.02 * (1 - sq); }
    for (let i = 0; i < 3; i++) { H.r.pos[i] = lerp(H.r.pos[i], rp[i] - (i === 1 ? drop : 0), k); H.r.rot[i] = lerp(H.r.rot[i], rr[i], k); H.l.pos[i] = lerp(H.l.pos[i], lp[i] - (i === 1 ? drop : 0), k); H.l.rot[i] = lerp(H.l.rot[i], P.lr[i], k); }
    const handsVis = settings.hands !== 'off' && H.show > 0.03;
    for (const h of [H.r, H.l]) h.body.children.forEach(c => { if (c !== h.grip) c.visible = handsVis; });
    H.l.visible = true; H.r.visible = true;
    if (!(P.twoHand || H.pose === 'empty' || H.pose === 'operate') && !holding) {} // nothing
    // left hand only when two-handed or always-show
    const leftVis = handsVis && (P.twoHand || settings.hands === 'always' || (!holding && H.opPulse <= 0 && H.show > 0.03));
    H.l.body.children.forEach(c => { if (c !== H.l.grip) c.visible = leftVis; });
    M.handMat.opacity = 0.42 * H.show; M.wristMat.opacity = 0.2 * H.show;
  };

  // ===== targeting =====
  const ringMat = new Mat({ color: [1, 0.85, 0.4], opacity: 0.55, unlit: true, transparent: true, noShadow: true, cull: false, depthWrite: false });
  E.ghost = new Node(G.torus(0.06, 0.006, 28, 4), ringMat); E.ghost.visible = false;
  E.raycast = (o, d, reach = 2.5) => {
    const he = E.heldEnt(); const hits = [];
    for (const e of E.ents.values()) {
      if (!e.loc || !(e.loc.k === 'slot' || e.loc.k === 'st')) continue;
      if (!e.node.parent) continue;
      const t = RMS.rayBox(o, d, e.node.world, e.box); if (t !== null && t < reach) hits.push({ t, kind: 'ent', e, size: boxSize(e.box), node: e.node });
    }
    for (const tg of W.targets) {
      const t = RMS.rayBox(o, d, tg.node.world, tg.box); if (t !== null && t < reach) hits.push({ t, kind: 'st', tg, key: tg.key, size: boxSize(tg.box) + 1, node: tg.hlNode || tg.node });
    }
    if (he) for (const [g, s] of Object.entries(W.surfaces)) {
      if (!s.box) continue; const t = RMS.rayBox(o, d, m4.ident(), s.box); if (t === null || t > reach) continue;
      const hp = v3.add(o, v3.scale(d, t)); const sl = E.freeSlot(g, he, hp); if (!sl) continue;
      hits.push({ t: t + 0.04, kind: 'surf', group: g, slot: sl, size: 9, label: s.label });
    }
    if (!hits.length) return null;
    hits.sort((a, b) => a.t - b.t);
    // prefer smaller (child) item when nearly equal distance
    let best = hits[0]; for (const h of hits.slice(1)) { if (h.t - best.t < 0.07 && h.size < best.size) best = h; }
    if (best.kind === 'st' && best.key === 'furnaceMouth' && W.slots.furnace.occ) { const c = E.get(W.slots.furnace.occ); return { t: best.t, kind: 'ent', e: c, size: 0, node: c.node }; }
    return best;
  };
  const boxSize = b => (b.mx[0] - b.mn[0]) * (b.mx[1] - b.mn[1]) * (b.mx[2] - b.mn[2]);
  E.setHighlight = (hit, on) => {
    if (E.hlNode) E.hlNode.hl = 0; E.hlNode = null; E.ghost.visible = false;
    if (!hit || !on) return;
    if (hit.kind === 'surf') { E.ghost.visible = true; E.ghost.pos = [hit.slot.pos[0], hit.slot.pos[1] + 0.01, hit.slot.pos[2]]; return; }
    if (hit.node) { hit.node.hl = 1; E.hlNode = hit.node; }
  };
  // place held item at slot
  E.placeHeld = (slot) => {
    const e = E.heldEnt(); if (!e) return false;
    if (e.type === 'crucible' && e.p.tongs) { const t = E.get(e.p.tongs); e.p.tongs = null; E.setLoc(e, { k: 'slot', s: slot.id }); E.setLoc(t, { k: 'held' }); RMS.audio.play('place'); RMS.emit('place', { e, slot: slot.id }); return true; }
    E.setLoc(e, { k: 'slot', s: slot.id }); RMS.audio.play(e.type === 'coin' || e.type === 'blank' ? 'coin' : 'place'); RMS.emit('place', { e, slot: slot.id });
    return true;
  };
  E.dropHeld = () => {
    const e = E.heldEnt(); if (!e) return false; const P = RMS.player;
    let ok = null; for (const dist of [0.75, 0.55, 0.35]) { const x = P.x - Math.sin(P.yaw) * dist, z = P.z - Math.cos(P.yaw) * dist; if (!W.blocked(x, z, 0.12) && Math.abs(x) < 4.85 && Math.abs(z) < 3.85) { ok = [x, z]; break; } }
    if (!ok) ok = [P.x, P.z];
    const id = E.addFloorSlot(ok[0], ok[1], P.yaw); return E.placeHeld(W.slots[id]);
  };
  E.pickUp = (e) => { if (E.held) return false; E.setLoc(e, { k: 'held' }); RMS.audio.play('pickup'); RMS.emit('pickup', { e }); return true; };
  E.store = (e, key) => { E.setLoc(e, { k: 'in', c: key }); RMS.audio.play('chest'); RMS.emit('store', { e, c: key }); };
  E.retrieve = (id) => { const e = E.get(id); if (!e || E.held) return false; E.setLoc(e, { k: 'held' }); RMS.audio.play('pickup'); RMS.emit('pickup', { e, from: 'container' }); return true; };
  E.byType = (type) => [...E.ents.values()].filter(e => e.type === type);
})();

