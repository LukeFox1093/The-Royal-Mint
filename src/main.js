// ===== Main: boot, game setup, loop =====
(function () {
  const { Node, Renderer, m4, models: M } = RMS;
  const W = RMS.W, E = RMS.E, B = RMS.B, UI = RMS.UI, P = RMS.player, D = RMS.D;
  const $ = id => document.getElementById(id);
  RMS.time = 0; RMS.running = false; RMS.shake = 0;
  RMS.settings = Object.assign({ gfx: 'medium', sens: 1.0, vol: 0.8, music: 0.35, hands: 'auto', highlight: true, simple: false }, JSON.parse(localStorage.getItem('rms_settings') || '{}'));
  RMS.emit = (name, data = {}) => { RMS.Tut.on(name, data); if (name === 'pickup' && data.e && data.e.loc && data.e.loc.k === 'held') { /* pallet freed */ setTimeout(() => RMS.G && RMS.G.pendingGoods.length && B.flushGoods(), 50); } };
  RMS.afterAction = () => { RMS.nextRay = 0; };
  let R, scene;
  RMS.applySettings = (persist) => {
    const s = RMS.settings, dpr = window.devicePixelRatio || 1;
    if (R) { R.pixelRatio = s.gfx === 'low' ? Math.min(1, dpr) * 0.7 : s.gfx === 'medium' ? Math.min(1.25, dpr) : Math.min(2, dpr); R.shadowOn = s.gfx !== 'low'; R.shadowSize = s.gfx === 'high' ? 2048 : 1024; R.maxPoint = s.gfx === 'low' ? 2 : 4; }
    P.sens = s.sens; RMS.audio.setVol(s.vol, s.music);
    if (persist !== false) localStorage.setItem('rms_settings', JSON.stringify(s));
  };
  const boot = async () => {
    const cv = $('c');
    try { R = RMS.R = new Renderer(cv); } catch (e) { document.body.innerHTML = '<p style="color:#fff;padding:20px">WebGL is not available on this device/browser.</p>'; return; }
    RMS.applySettings(false);
    await RMS.A3.load(R.r, (k) => { $('loadbar').style.width = Math.round(k * 80) + '%'; });
    if (RMS.paint) { await new Promise(r => setTimeout(r, 0)); RMS.paint(RMS.A3, (k) => { $('loadbar').style.width = Math.round(80 + k * 20) + '%'; }); }
    $('loading').style.display = 'none';
    R.env = { hemiK: 0.82, fillK: 0.3, sky: [0.62, 0.52, 0.4], gnd: [0.28, 0.2, 0.13], sunDir: RMS.v3.norm([0.35, 1.0, 0.45]), sunCol: [0.66, 0.52, 0.36], fog: [0.06, 0.05, 0.045], fogN: 12, fogF: 32, lights: [], shadowBox: { c: [0, 0, 0], r: 6.6 } };
    scene = new Node(); W.build(scene); scene.add(E.ghost); R.env.lights = W.lights;
    RMS.hands.init();
    P.init(cv, $('joy'), $('knob'));
    $('act1').onclick = () => UI.doPrimary(); $('act2').onclick = () => UI.doSecondary(); $('drop').onclick = () => UI.doDrop(); $('menuBtn').onclick = () => { if (RMS.running && !UI.open) UI.pause(); };
    for (const id of ['act1', 'act2', 'drop', 'menuBtn']) $(id).addEventListener('pointerdown', e => e.stopPropagation());
    window.addEventListener('keydown', e => { if (!RMS.running) return; if (e.code === 'KeyE' || e.code === 'Space') { if (UI.open && UI.open.cls === 'meter') return; UI.doPrimary(); } if (e.code === 'KeyQ') UI.doSecondary(); if (e.code === 'KeyG') UI.doDrop(); if (e.code === 'Escape') { UI.open ? UI.close() : UI.pause(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) RMS.Save.auto(); });
    window.addEventListener('pagehide', () => RMS.Save.auto());
    RMS.applySettings(false);
    UI.title();
    requestAnimationFrame(loop);
  };
  // ---------- new game ----------
  const setupNew = (mode) => {
    RMS.G = B.newState(mode); E.reset();
    const S = (type, p, s) => E.spawn(type, p, { k: 'slot', s });
    S('crucible', {}, 'tt0'); S('tongs', {}, 'tt1'); S('hammer', { cond: 1 }, 'hrack0');
    S('dieset', { design: 'crown' }, 'rack0'); S('dieset', { design: 'shield' }, 'rack1');
    S('mould', {}, 'pour.mould'); S('box', {}, 'pack.box');
    const fs = E.addFloorSlot(-3.75, -2.55, 0.4); S('fuel', { units: 25 }, fs);
    E.spawn('box', {}, { k: 'in', c: 'raw' });
    if (mode === 'sandbox') {
      ['lion', 'castle', 'guild', 'dragon', 'portrait', 'swords'].forEach((d, i) => S('dieset', { design: d }, 'rack' + (i + 2)));
      for (const m of ['copper', 'copper', 'silver', 'silver', 'gold', 'gold']) E.spawn('ingot', { metal: m, g: 100 }, { k: 'in', c: 'raw' });
      for (let i = 0; i < 3; i++) E.spawn('box', {}, { k: 'in', c: 'raw' });
      S('hammer', { cond: 1 }, 'hrack1'); S('fuel', { units: 25 }, E.addFloorSlot(-3.95, -2.25, 1.2));
      B.letter('Wardens of the Moneyers\' Company', 'Sandbox workshop', 'Your purse is unlimited. Buy anything from the merchant in the ledger and experiment freely. Quotations are optional.');
      B.genQuote(); B.genQuote();
    } else RMS.Tut.setupCareer();
    Object.assign(P, { x: 0.5, z: 1.2, yaw: 0, pitch: -0.12 });
  };
  RMS.start = (mode, cont) => {
    if (!(cont && RMS.Save.load(mode))) { if (cont) UI.toast('Save could not be loaded – starting fresh', 'warn'); setupNew(mode); }
    RMS.running = true; RMS.Save.save(); UI.close(true); RMS.audio.init();
    UI.toast(mode === 'career' ? (cont ? 'Career resumed' : 'A new career begins') : (cont ? 'Sandbox resumed' : 'Sandbox mode – unlimited funds'), 'good');
  };
  // ---------- loop ----------
  let last = performance.now(), hit = null, fpsT = 0, fpsN = 0, saveT = 0; RMS.nextRay = 0;
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; RMS.time += dt;
    fpsT += dt; fpsN++; if (fpsT > 1) { $('fps').textContent = Math.round(fpsN / fpsT) + ' fps'; RMS.fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
    if (RMS.running && RMS.G) {
      const sdt = dt * (RMS.timeScale || 1); P.frozen = UI.isOpen(); P.update(dt); B.tick(sdt); RMS.ST.update(sdt); RMS.hands.update(dt, RMS.settings); RMS.Tut.update(dt);
      RMS.nextRay -= dt;
      if (RMS.nextRay <= 0) {
        RMS.nextRay = 0.06; scene.update(null);
        const cw = P.camWorld(); const o = [cw[12], cw[13], cw[14]], d = P.forward();
        hit = UI.isOpen() ? null : E.raycast(o, d);
        E.setHighlight(hit, RMS.settings.highlight);
        UI.setTarget(hit ? RMS.ST.describe(hit) : (E.held ? { title: D.ITEMNAME(E.heldEnt()), info: E.heldEnt().type === 'doc' ? [] : ['Aim at a surface or equipment'], acts: [] } : null));
        if (E.held && E.heldEnt().type === 'doc') { const o2 = B.order(E.heldEnt().p.order); if (o2) UI.setTarget({ title: `Order #${o2.id} – ${o2.cust}`, info: [`${o2.qty} × ${D.METALS[o2.metal].name} ${M.designName[o2.design]}`, `Minimum quality ${o2.minQ}% · pay ${D.fmt(o2.pay)} · due day ${o2.due}`], acts: hit ? RMS.ST.describe(hit).acts : [] }); }
      }
      UI.hud();
      saveT += dt; if (saveT > 60) { saveT = 0; RMS.Save.auto(); }
    }
    // camera
    RMS.shake = Math.max(0, RMS.shake - dt * 3);
    const cw = P.camWorld(); if (RMS.shake > 0) { cw[12] += (Math.random() - 0.5) * 0.01 * RMS.shake; cw[13] += (Math.random() - 0.5) * 0.01 * RMS.shake; }
    const view = m4.invert(cw), cv = $('c'); R.resize(); const asp = cv.width / Math.max(1, cv.height), fov = asp < 1 ? 1.25 : 1.05; RMS.aspect = asp;
    R.time = RMS.time;
    // inspection view replaces hands
    const ov = RMS.hands.root; let ovRoot = ov;
    if (RMS.inspectView) {
      const iv = RMS.inspectView; if (!iv.node || iv.e !== iv.forE) { iv.node = new Node(); const c = M.coin(iv.e.p.metal, iv.e.p.design); c.scl = [1, 1, 1]; iv.node.add(c); iv.forE = iv.e; iv.inner = c; }
      iv.node.pos = [0, 0.16 * Math.tan(fov / 2) * 0.42, -0.16]; iv.inner.rot = [Math.PI / 2 + iv.pitch + iv.flip * Math.PI, 0, 0]; iv.node.rot = [0, iv.yaw, 0]; iv.node.scl = [1, 1, 1]; ovRoot = iv.node;
    }
    R.render(scene, { pos: [cw[12], cw[13], cw[14]], view, proj: m4.persp(fov, asp, 0.05, 40) }, RMS.running ? { root: ovRoot, parentWorld: cw, view, proj: m4.persp(fov, asp, 0.01, 10) } : null);
    requestAnimationFrame(loop);
  };
  window.addEventListener('load', boot);
  // test hooks
  window.RMS_TEST = { RMS };
})();
