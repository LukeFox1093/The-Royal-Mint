// ===== Save / load (independent per mode) =====
(function () {
  const E = RMS.E, W = RMS.W;
  const S = RMS.Save = {};
  S.key = mode => 'rms020_' + mode;
  S.serialize = () => {
    const g = JSON.parse(JSON.stringify(RMS.G, (k, v) => v === Infinity ? 'INF' : v));
    const ents = [...E.ents.values()].map(e => {
      let loc = e.loc; if (loc && loc.k === 'slot' && W.slots[loc.s] && W.slots[loc.s].group === 'floor') { const s = W.slots[loc.s]; loc = { k: 'floor', pos: [s.pos[0], s.pos[2]], ry: s.ry }; }
      return { id: e.id, type: e.type, p: e.p, loc };
    });
    const P = RMS.player;
    return { v: RMS.D.VERSION, g, ents, containers: Object.fromEntries(Object.entries(E.containers).map(([k, c]) => [k, c.items])), player: { x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch }, saved: Date.now() };
  };
  S.save = () => { try { localStorage.setItem(S.key(RMS.G.mode), JSON.stringify(S.serialize())); S.last = performance.now(); return true; } catch (e) { RMS.UI.toast('Saving failed: ' + e.message, 'warn'); return false; } };
  S.auto = () => { if (RMS.running && RMS.G) S.save(); };
  S.load = (mode) => {
    const raw = localStorage.getItem(S.key(mode)); if (!raw) return false;
    let d; try { d = JSON.parse(raw); } catch (e) { return false; }
    if (!String(d.v).startsWith('0.2.')) return false;
    RMS.G = JSON.parse(JSON.stringify(d.g), (k, v) => v === 'INF' ? Infinity : v);
    E.reset();
    let max = 0; const later = [];
    for (const s of d.ents) { const e = { id: s.id, type: s.type, p: s.p, loc: null }; E.ents.set(e.id, e); E.buildNode(e); max = Math.max(max, e.id); later.push([e, s.loc]); }
    E.next = max + 1;
    for (const [e] of later) if (e.type === 'smallchest') e.p.items = [];
    for (const [e, loc] of later) if (loc && loc.k === 'with') e.loc = loc;
    for (const [e, loc] of later) {
      if (!loc || loc.k === 'with') continue;
      if (loc.k === 'floor') { const id = E.addFloorSlot(loc.pos[0], loc.pos[1], loc.ry); E.setLoc(e, { k: 'slot', s: id }); }
      else if (loc.k === 'slot' && !W.slots[loc.s]) { const id = E.addFloorSlot(0, 0, 0); E.setLoc(e, { k: 'slot', s: id }); }
      else if (loc.k === 'in') { if (E.container(loc.c)) E.setLoc(e, loc); }
      else if (loc.k !== 'held') E.setLoc(e, loc);
    }
    for (const [e, loc] of later) if (loc && loc.k === 'held') E.setLoc(e, loc);
    RMS.ST.anvilLayout(); for (const e of E.ents.values()) { if (e.loc && e.loc.k === 'st') e.box = e.node.localBounds(); E.refresh(e); }
    Object.assign(RMS.player, d.player);
    return true;
  };
})();

