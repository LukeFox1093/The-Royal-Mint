// ===== Career tutorial: advances only on real player actions =====
(function () {
  const E = RMS.E, W = RMS.W, B = RMS.B, D = RMS.D;
  const T = RMS.Tut = {};
  const G = () => RMS.G;
  const tq = () => { const g = G(); return [...g.quotes, ...g.active, ...g.done].find(o => o.tutorial); };
  const near = (x, z, r) => Math.hypot(RMS.player.x - x, RMS.player.z - z) < r;
  const held = () => E.heldEnt();
  const crucible = () => E.byType('crucible')[0];
  const introRead = () => G().letters.some(l => l.intro && l.read);
  const copperInCrucible = () => E.byType('crucible').some(c => c.p.metal === 'copper' && c.p.g > 0);
  const haveCopper = () => G().fin.purchases.some(p => /Copper ingot/.test(p.what)) || E.byType('ingot').some(e => e.p.metal === 'copper') || copperInCrucible();
  T.quotesLocked = () => { const g = G(); return g && g.tut.on && !g.tut.done && !introRead(); };
  const validCount = () => {
    const o = tq(); if (!o) return 0; let n = 0;
    for (const e of E.ents.values()) { if (e.type === 'coin' && B.validCoin(e.p, o)) n++; if (e.type === 'box') n += e.p.coins.filter(c => B.validCoin(c, o)).length; }
    return n;
  };
  T.steps = [
    { t: 'Welcome to your mint! Walk to the <b>administration desk</b> by the left-hand wall (behind you).', poll: () => near(-4.0, 1.4, 1.7) },
    { t: 'Aim at the <b>correspondence tray</b> on the desk and read the <b>introductory letter</b>.', ev: (n, d) => n === 'readLetter' && d.l.intro, poll: () => introRead() },
    { t: 'Open the <b>order ledger</b> on the desk and <b>read the first quotation</b>.', ev: (n, d) => n === 'viewQuote' && tq() && d.id === tq().id, poll: () => tq() && (tq().viewed || tq().status === 'active' || tq().status === 'completed') },
    { t: '<b>Accept</b> Master Tobin Hale\'s quotation.', ev: (n, d) => n === 'acceptQuote' && d.q.tutorial, poll: () => tq() && (tq().status === 'active' || tq().status === 'completed') },
    { t: 'In the ledger, open the <b>Merchant</b> page and buy a <b>copper ingot</b>.', ev: (n, d) => n === 'purchase' && d.item.id === 'ing_copper', poll: () => haveCopper() },
    { t: 'Close the ledger. Collect the copper ingot from the <b>GOODS IN pallet</b> beside the entrance.', ev: (n, d) => n === 'pickup' && d.e.type === 'ingot' && d.e.p.metal === 'copper', poll: () => (held() && held().type === 'ingot') || copperInCrucible() },
    { t: 'Prepare the crucible: set the ingot down (<b>Drop</b> or on a table), then carry the <b>crucible</b> from the tool table left of the furnace to the <b>crucible stand</b>.', poll: () => { const c = crucible(); return c && ((c.loc && c.loc.k === 'slot' && c.loc.s === 'stand') || c.p.g > 0); } },
    { t: 'Pick up the copper ingot and <b>add it to the crucible</b>.', ev: (n) => n === 'fillCrucible', poll: () => { const c = crucible(); return c && c.p.g >= 8; } },
    { t: 'Carry the crucible and <b>insert it into the furnace</b> mouth.', poll: () => { const c = crucible(); return c && c.p.g > 0 && c.loc && c.loc.k === 'slot' && c.loc.s === 'furnace'; } },
    { t: '<b>Light the furnace</b> at the bellows (right of the furnace) and <b>work the bellows</b> until the copper melts. Watch the gauge.', ev: (n) => n === 'molten', poll: () => { const c = crucible(); return c && RMS.ST.isMolten(c) && c.loc && c.loc.s === 'furnace'; }, live: () => { const c = crucible(); return c ? `Crucible ${Math.round(c.p.temp)}°C / 1085°C` : ''; } },
    { t: 'Pick up the <b>tongs</b> from the tool table and <b>lift the molten crucible</b> out of the furnace.', poll: () => { const h = held(); return h && h.type === 'crucible' && h.p.tongs && RMS.ST.isMolten(h); } },
    { t: 'Carry it to the <b>pouring station</b> and <b>pour</b> the metal into the coin mould. Be quick – it cools!', ev: (n) => n === 'pour' },
    { t: 'Wait for the blanks in the mould to <b>cool</b>.', ev: (n) => n === 'mouldCool', poll: () => E.byType('mould').some(m => m.p.n > 0 && m.p.temp <= 200), live: () => { const m = E.byType('mould').find(m => m.p.n); return m ? `Mould ${Math.round(m.p.temp)}°C` : ''; } },
    { t: 'Set down what you hold, <b>remove the blanks</b> from the mould and <b>pick one up</b>. (Optional: clamp it in the vise and file its edges for better quality.)', ev: (n, d) => n === 'pickup' && d.e.type === 'blank' },
    { t: 'Put the blank down and take the <b>Royal Crown die set</b> from the die rack above the stamping bench.', ev: (n, d) => n === 'pickup' && d.e.type === 'dieset' && d.e.p.design === 'crown', poll: () => RMS.G.anvil.die && E.get(RMS.G.anvil.die).p.design === 'crown' },
    { t: '<b>Install the lower die</b> on the stamping anvil.', ev: (n, d) => n === 'installDie' && d.e.p.design === 'crown', poll: () => RMS.G.anvil.die && E.get(RMS.G.anvil.die).p.design === 'crown' },
    { t: 'Fetch a coin blank and <b>place it on the lower die</b>.', ev: (n) => n === 'placeBlank', poll: () => !!RMS.G.anvil.piece },
    { t: '<b>Position the upper die</b> over the blank – tap when the marker is centred.', ev: (n) => n === 'positionUpper', poll: () => RMS.G.anvil.upper },
    { t: 'Collect the <b>hammer</b> from the hammer rack on the wall.', poll: () => held() && held().type === 'hammer' },
    { t: '<b>Strike the upper die</b> – two or three clean blows give the best impression.', poll: () => { const a = RMS.G.anvil; const p = a.piece && E.get(a.piece); return p && p.type === 'coin' && p.p.depth >= 0.75; } },
    { t: 'Put the hammer down, <b>lift the upper die</b> and <b>take the finished coin</b>.', ev: (n, d) => n === 'takeCoin' && d.e.type === 'coin' },
    { t: 'Place the coin on the <b>inspection pad</b>, <b>inspect</b> it and <b>accept</b> it if it is good enough (≥ 40%).', ev: (n, d) => n === 'inspected' && d.r === 'accepted' && d.e.p.metal === 'copper' && d.e.p.design === 'crown' && d.e.p.q >= 40 },
    { t: 'Make the remaining coins the same way.', poll: () => validCount() >= (tq() ? tq().qty : 3), live: () => `Accepted coins: ${validCount()} / ${tq() ? tq().qty : 3}` },
    { t: 'Put the accepted coins into the <b>delivery box</b> on the packaging table, then open its <b>packing list and seal</b> it for order #1.', ev: (n, d) => n === 'seal' && d.o.tutorial, poll: () => E.byType('box').some(b => b.p.sealed && tq() && b.p.order === tq().id) },
    { t: 'Pick up the sealed box and <b>carry it to the DELIVERIES table</b> by the entrance.', poll: () => { const h = held(); return h && h.type === 'box' && h.p.sealed && near(-2.5, 3.5, 1.8); } },
    { t: '<b>Hand the box to the courier</b>.', ev: (n, d) => n === 'delivered' && d.o.tutorial },
    { t: 'Payment received! It has been added to your funds and recorded in the Finances page of your ledger.', poll: () => G().fin.payments.length > 0, delay: 3.5 },
    { t: '<b>Tutorial complete.</b> New quotations will arrive at your desk. Good luck, Master Moneyer!', poll: () => true, delay: 5 },
  ];
  let wait = 0;
  T.text = () => { const g = G(); if (!g.tut.on || g.tut.done) return null; const s = T.steps[g.tut.step]; if (!s) return null; const l = s.live ? s.live() : ''; return s.t + (l ? `<div class="live">${l}</div>` : ''); };
  T.advance = () => { const g = G(); g.tut.step++; wait = 0; RMS.audio.play('success'); if (g.tut.step >= T.steps.length) T.finish(); RMS.Save.auto(); };
  T.finish = () => { const g = G(); g.tut.done = true; RMS.UI.toast('Tutorial complete!', 'good'); for (let i = 0; i < 2; i++) { const q = B.genQuote(); B.letter(q.cust, `Request for quotation #${q.id}`, `We wish to commission ${q.qty} ${D.METALS[q.metal].name.toLowerCase()} coins bearing the ${RMS.models.designName[q.design]}. See your ledger for terms.`); } };
  T.on = (name, data) => { const g = G(); if (!g || !g.tut.on || g.tut.done) return; const s = T.steps[g.tut.step]; if (s && s.ev && s.ev(name, data)) { if (s.delay) wait = 0.001; else T.advance(); } };
  T.update = (dt) => {
    const g = G(); if (!g.tut.on || g.tut.done) { RMS.UI.tutorial(null); return; }
    const s = T.steps[g.tut.step]; if (!s) return;
    if (s.delay) { if (wait > 0 || (s.poll && s.poll())) { wait += dt; if (wait >= s.delay) T.advance(); } }
    else if (s.poll && s.poll()) { T.advance(); let guard = 0; while (guard++ < 30) { const n = T.steps[G().tut.step]; if (!n || n.delay || !n.poll || !n.poll()) break; T.advance(); } }
    RMS.UI.tutorial(T.text(), g.tut.step + 1, T.steps.length);
  };
  T.setupCareer = () => {
    const g = G();
    B.makeQuote({ cust: 'Master Tobin Hale', ctype: 'Merchant', ctitle: 'Grain merchant of Brackwater', metal: 'copper', design: 'crown', qty: 3, minQ: 40, pay: 40, due: 4, expires: 99, tutorial: true });
    g.letters.unshift({ id: g.nextLetter++, from: 'Wardens of the Moneyers\' Company', subject: 'Your licence to strike coin', day: 1, read: false, intro: true,
      body: 'Master Moneyer,<br><br>By this letter the Wardens grant you licence to strike coin in your own workshop. You have been furnished with a furnace, a crucible and tongs, a six-cavity mould, a stamping anvil with hammer, and die sets for the <b>Royal Crown</b> and the <b>Shield</b>.<br><br>Your first patron, Master Tobin Hale, has sent a modest request. Review it in your ledger. Metal must be bought from the merchant – your purse holds 50 florins, so spend it wisely.<br><br>Strike true, and the Crown may one day call upon your mint.' });
  };
})();

