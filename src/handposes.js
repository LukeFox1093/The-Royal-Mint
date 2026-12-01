// ===== Predefined hand poses (right hand data; left mirrored) =====
(function () {
  const M = RMS.models, PI = Math.PI;
  const F = (a, b, c) => [a, b, c];
  const all = (a, b, c) => [F(a, b, c), F(a, b, c), F(a, b, c), F(a, b, c)];
  // t: [yaw, pitch, roll, c1, c2]
  const relaxed = { f: [F(0.25, 0.35, 0.2), F(0.3, 0.38, 0.22), F(0.35, 0.42, 0.25), F(0.42, 0.46, 0.28)], t: [0.55, 0.25, -0.5, 0.15, 0.15] };
  const fist = { f: [F(1.35, 1.55, 0.9), F(1.4, 1.6, 0.95), F(1.45, 1.6, 0.95), F(1.5, 1.6, 0.95)], t: [0.15, 0.85, -1.25, 0.55, 0.45] };
  const P = RMS.HANDPOSES = {
    empty: { label: 'Empty hands', r: relaxed, rp: [0.17, -0.2, -0.36], rr: [0.15, 0.1, 0.25], lp: [-0.17, -0.2, -0.36], lr: [0.15, -0.1, -0.25] },
    hammer: { label: 'Gripping a hammer', r: fist, rp: [0.25, -0.27, -0.5], rr: [0.35, 0.25, -1.45], grip: { p: [0.065, -0.028, -0.052], r: [0, 0, PI / 2] }, item: () => M.hammer() },
    tongs: { label: 'Holding tongs', r: { f: all(1.05, 1.15, 0.7), t: [0.2, 0.9, -1.0, 0.4, 0.3] }, rp: [0.17, -0.2, -0.36], rr: [0.25, 0.05, 0.1], grip: { p: [0.0, -0.03, 0.06], r: [0.18, PI / 2, 0] }, item: () => M.tongs() },
    ingot: { label: 'Holding an ingot', r: { f: all(0.35, 0.35, 0.2), t: [0.6, 0.1, -0.3, 0.2, 0.1] }, rp: [0.13, -0.19, -0.36], rr: [0.35, 0.2, PI - 0.2], grip: { p: [0.0, -0.016, -0.02], r: [0, 0.4, PI] }, item: () => M.ingot('gold') },
    coin: { label: 'Pinching a coin', r: { f: [F(0.55, 0.75, 0.45), F(1.25, 1.45, 0.9), F(1.35, 1.5, 0.9), F(1.45, 1.5, 0.9)], t: [0.45, 0.55, -0.95, 0.35, 0.25] }, rp: [0.14, -0.15, -0.33], rr: [0.4, 0.2, -0.5], grip: { p: [-0.03, -0.035, -0.098], r: [PI / 2 - 0.3, 0.0, 0.2] }, item: () => M.coin('gold', 'crown') },
    die: { label: 'Holding a coin die', r: { f: all(1.25, 1.4, 0.85), t: [0.2, 0.8, -1.2, 0.5, 0.4] }, rp: [0.17, -0.2, -0.36], rr: [0.3, 0.2, -1.4], grip: { p: [0.045, -0.03, -0.05], r: [0, 0, PI / 2] }, item: () => M.dieUpper('lion') },
    chest: { label: 'Carrying a chest / box', r: { f: all(0.35, 0.3, 0.15), t: [0.5, 0.2, -0.4, 0.1, 0.1] }, rp: [0.215, -0.27, -0.5], rr: [0.25, 0.0, -PI / 2 + 0.1], lp: [-0.215, -0.27, -0.5], lr: [0.25, 0.0, PI / 2 - 0.1], twoHand: true, carry: { p: [0, -0.36, -0.52], r: [0.3, 0, 0] } },
    parchment: { label: 'Holding parchment', r: { f: [F(0.4, 0.5, 0.3), F(0.8, 1.0, 0.6), F(1.0, 1.2, 0.7), F(1.1, 1.3, 0.8)], t: [0.4, 0.4, -0.7, 0.2, 0.15] }, rp: [0.12, -0.2, -0.36], rr: [0.6, 0.3, -0.5], lp: [-0.12, -0.2, -0.36], lr: [0.6, -0.3, 0.5], twoHand: true, carry: { p: [0, -0.15, -0.36], r: [1.2, 0, 0] } },
    operate: { label: 'Operating equipment', r: { f: all(0.1, 0.12, 0.05), t: [0.7, 0.1, -0.3, 0.05, 0.05] }, rp: [0.12, -0.16, -0.42], rr: [0.6, 0.15, 0.2] },
  };
  P.empty.l = P.empty.r;
  for (const k in P) { if (!P[k].l) P[k].l = P[k].twoHand ? P[k].r : relaxed; if (!P[k].lp) { P[k].lp = P.empty.lp; P[k].lr = P.empty.lr; } }
  // which pose for which held item type
  RMS.poseFor = { hammer: 'hammer', tongs: 'tongs', ingot: 'ingot', scrap: 'ingot', coin: 'coin', blank: 'coin', dieset: 'die', box: 'chest', smallchest: 'chest', fuel: 'chest', doc: 'parchment', crucible: 'ingot', mould: 'chest' };
})();

