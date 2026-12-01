// ===== Customers, quotations, orders, economy, merchant, calendar =====
(function () {
  const D = RMS.D, E = RMS.E, W = RMS.W, M = RMS.models;
  const B = RMS.B = {};
  const G = () => RMS.G;
  let rng = 1; const rnd = () => { rng = (rng * 16807) % 2147483647; return (rng - 1) / 2147483646; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  B.DAY_START = 6 * 60, B.DAY_END = 20 * 60, B.MIN_PER_SEC = 2;
  B.newState = (mode) => ({
    mode, version: D.VERSION, funds: mode === 'sandbox' ? Infinity : 50,
    fin: { income: 0, expense: 0, materials: 0, payments: [], purchases: [] },
    day: 1, time: 8 * 60, quotes: [], active: [], done: [], declined: [], letters: [], nextOrder: 1, nextLetter: 1,
    furnace: { fuel: mode === 'sandbox' ? 120 : 60, lit: false, temp: 20, boost: 0 },
    anvil: { die: null, piece: null, upper: false }, recycle: { copper: 0, silver: 0, gold: 0 },
    upgrades: {}, pendingGoods: [], tut: { on: mode === 'career', step: 0, done: false }, seed: Math.floor(Math.random() * 1e6) + 1, rep: 0,
  });
  B.order = id => { const g = G(); return [...g.quotes, ...g.active, ...g.done, ...g.declined].find(o => o.id === id); };
  B.letter = (from, subject, body) => { const g = G(); g.letters.unshift({ id: g.nextLetter++, from, subject, body, day: g.day, read: false }); RMS.UI && RMS.UI.toast && RMS.UI.toast(`New letter: ${subject}`); };
  B.makeQuote = (o) => { const g = G(); const q = Object.assign({ id: g.nextOrder++, issued: g.day, expires: g.day + 2 }, o); g.quotes.push(q); return q; };
  B.genQuote = () => {
    const g = G(); rng = (g.seed + g.nextOrder * 7919) % 2147483647 || 1;
    const tierMax = Math.min(3, 1 + Math.floor(g.done.length / 2));
    const custs = D.CUSTOMERS.filter(c => c.tier <= tierMax); const c = pick(custs);
    const metal = c.tier >= 3 ? pick(['gold', 'gold', 'silver']) : c.tier === 2 ? pick(['silver', 'silver', 'gold', 'copper']) : c.tier === 1 ? pick(['copper', 'silver', 'copper']) : 'copper';
    const owned = B.ownedDesigns(); const design = (rnd() < 0.75 && owned.length) ? pick(owned) : pick(M.DESIGNS);
    const qty = metal === 'gold' ? 2 + Math.floor(rnd() * 3) : metal === 'silver' ? 3 + Math.floor(rnd() * 5) : 4 + Math.floor(rnd() * 8);
    const minQ = [40, 50, 60, 60, 70, 80][Math.min(5, c.tier + Math.floor(rnd() * 3))];
    const mat = qty * D.BLANK_G * D.METALS[metal].perGram;
    const pay = Math.round(mat * 1.35 + qty * (3 + minQ / 20) + 6 + rnd() * 6);
    return B.makeQuote({ cust: c.name, ctype: c.type, ctitle: c.title, metal, design, qty, minQ, pay, due: g.day + 2 + Math.floor(rnd() * 3) + (qty > 8 ? 1 : 0) });
  };
  B.ownedDesigns = () => [...new Set(E.byType('dieset').map(e => e.p.design))];
  B.accept = (q) => {
    const g = G(); g.quotes = g.quotes.filter(x => x !== q); q.status = 'active'; q.accepted = g.day; g.active.push(q);
    const slot = ['doc0', 'doc1'].find(s => !W.slots[s].occ); if (slot) E.spawn('doc', { order: q.id }, { k: 'slot', s: slot });
    RMS.audio.play('page'); RMS.emit('acceptQuote', { q });
    if (!B.ownedDesigns().includes(q.design)) RMS.UI.toast(`You will need a ${M.designName[q.design]} die set – order one from the merchant`, 'warn');
  };
  B.decline = (q) => { const g = G(); g.quotes = g.quotes.filter(x => x !== q); q.status = 'declined'; g.declined.push(q); RMS.emit('declineQuote', { q }); };
  // ---- money ----
  B.canAfford = (n) => G().funds === Infinity || G().funds >= n - 1e-9;
  B.spend = (n, what, isMat) => { const g = G(); if (g.funds !== Infinity) g.funds -= n; g.fin.expense += n; if (isMat) g.fin.materials += n; g.fin.purchases.unshift({ day: g.day, what, n }); if (g.fin.purchases.length > 60) g.fin.purchases.pop(); };
  B.earn = (n, what) => { const g = G(); if (g.funds !== Infinity) g.funds += n; g.fin.income += n; g.fin.payments.unshift({ day: g.day, what, n }); };
  // ---- merchant ----
  B.buy = (item, qty = 1) => {
    const g = G(); const total = item.price * qty;
    if (item.upgrade && g.upgrades[item.upgrade]) { RMS.UI.toast('Already installed'); return false; }
    if (!B.canAfford(total)) { RMS.UI.toast('Not enough funds', 'warn'); RMS.audio.play('error'); return false; }
    B.spend(total, `${qty} × ${item.name}`, item.cat === 'Metals' || item.id === 'fuel');
    if (item.upgrade) { g.upgrades[item.upgrade] = true; RMS.UI.toast('Upgrade installed: ' + item.name.replace('Upgrade: ', '')); RMS.audio.play('success'); return true; }
    for (let i = 0; i < qty; i++) g.pendingGoods.push(item.spawn);
    B.flushGoods(); RMS.audio.play('cart'); RMS.emit('purchase', { item, qty });
    return true;
  };
  B.flushGoods = () => {
    const g = G(); let placed = 0;
    while (g.pendingGoods.length) {
      const [type, p] = g.pendingGoods[0]; const tmp = { type, p };
      const sl = W.surfaces.pallet.slots.map(id => W.slots[id]).find(s => !s.occ); if (!sl) break;
      E.spawn(type, JSON.parse(JSON.stringify(p)), { k: 'slot', s: sl.id }); g.pendingGoods.shift(); placed++; void tmp;
    }
    if (placed) RMS.UI.toast(`${placed} item(s) delivered to the GOODS IN pallet`);
    if (g.pendingGoods.length) RMS.UI.toast(`${g.pendingGoods.length} item(s) waiting – clear space on the pallet`, 'warn');
  };
  // ---- verification & delivery ----
  B.validCoin = (c, o) => c.metal === o.metal && c.design === o.design && c.insp === 'accepted' && c.q >= o.minQ;
  B.verify = (box, o) => {
    const coins = box.p.coins, valid = coins.filter(c => B.validCoin(c, o)), invalid = coins.filter(c => !B.validCoin(c, o));
    const reasons = [];
    for (const c of invalid) { const r = []; if (c.metal !== o.metal) r.push(`wrong metal (${c.metal})`); if (c.design !== o.design) r.push(`wrong design (${M.designName[c.design]})`); if (c.insp !== 'accepted') r.push(c.insp === 'rejected' ? 'rejected at inspection' : 'not inspected'); if (c.q < o.minQ) r.push(`quality ${c.q}% < ${o.minQ}%`); reasons.push(r.join(', ')); }
    return { valid: valid.length, invalid, reasons, extra: Math.max(0, valid.length - o.qty), ok: invalid.length === 0 && valid.length === o.qty };
  };
  B.deliver = (box) => {
    const g = G(), o = g.active.find(x => x.id === box.p.order);
    if (!o) { RMS.UI.toast('This box is not assigned to an active order', 'warn'); return; }
    RMS.UI.confirm(`Hand the sealed box to the courier for <b>${o.cust}</b>?<br>Order #${o.id}: ${o.qty} × ${D.METALS[o.metal].name} ${M.designName[o.design]} coins.`, () => {
      const v = B.verify(box, o);
      if (!v.ok) { box.p.sealed = false; E.refresh(box); RMS.UI.toast('The customer\'s agent rejected the box – contents do not match the order', 'warn'); B.letter(o.cust, `Order #${o.id} refused`, `The box we received does not satisfy our order. Please correct it and send it again.`); return; }
      const late = g.day > o.due; const pay = Math.round(o.pay * (late ? 0.7 : 1));
      E.destroy(box); RMS.hands.setPose('empty');
      g.active = g.active.filter(x => x !== o); o.status = 'completed'; o.completed = g.day; o.paid = pay; o.late = late; g.done.push(o);
      const doc = E.byType('doc').find(d => d.p.order === o.id); if (doc) E.destroy(doc);
      B.earn(pay, `Order #${o.id} – ${o.cust}`); g.rep += late ? 0 : 1;
      RMS.audio.play('cash'); RMS.UI.toast(`Delivered! Received ${D.fmt(pay)}${late ? ' (late – 30% withheld)' : ''}`, 'good');
      B.letter(o.cust, `Payment for order #${o.id}`, `The coins arrived ${late ? 'later than agreed, so we have deducted a portion of the fee' : 'in fine condition'}. Enclosed is payment of ${D.fmt(pay)}. We shall remember your mint kindly.`);
      RMS.emit('delivered', { o, pay });
      if (G().quotes.length < 2 && !(G().tut.on && !G().tut.done)) B.genQuote();
    });
  };
  // ---- calendar ----
  B.tick = (dt) => {
    const g = G(); g.time += dt * B.MIN_PER_SEC;
    if (g.time >= B.DAY_END) { g.time = B.DAY_START; g.day++; B.newDay(); }
  };
  B.newDay = () => {
    const g = G(); RMS.UI.toast(`Day ${g.day} begins`);
    g.quotes = g.quotes.filter(q => { if (q.expires < g.day && !q.tutorial) { q.status = 'expired'; g.declined.push(q); return false; } return true; });
    for (const o of g.active) if (o.due === g.day - 1) B.letter(o.cust, `Order #${o.id} overdue`, `Our coins were due yesterday. We will still accept them, but at a reduced fee.`);
    if (!(g.tut.on && !g.tut.done)) { const n = g.mode === 'sandbox' ? 1 : 1 + (rnd() < 0.5 ? 1 : 0); for (let i = 0; i < n && g.quotes.length < 4; i++) { const q = B.genQuote(); B.letter(q.cust, `Request for quotation #${q.id}`, `We wish to commission ${q.qty} ${D.METALS[q.metal].name.toLowerCase()} coins bearing the ${M.designName[q.design]}. See your ledger for terms.`); } }
    RMS.Save && RMS.Save.auto();
  };
  B.clock = () => { const g = G(); const h = Math.floor(g.time / 60), m = Math.floor(g.time % 60); return `Day ${g.day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
  // inventory summary
  B.inventory = () => {
    const rows = {}, add = (k, n = 1, g = 0) => { rows[k] = rows[k] || { n: 0, g: 0 }; rows[k].n += n; rows[k].g += g; };
    for (const e of E.ents.values()) {
      const where = !e.loc ? '' : e.loc.k === 'in' ? 'stored' : e.loc.k === 'held' ? 'in hand' : 'workshop';
      if (e.type === 'ingot' || e.type === 'scrap') add(`${D.METALS[e.p.metal].name} ${e.type}s`, 1, e.p.g);
      else if (e.type === 'crucible' && e.p.g > 0) add(`${D.METALS[e.p.metal].name} in crucible`, 1, e.p.g);
      else if (e.type === 'blank') add(`${D.METALS[e.p.metal].name} blanks`, 1, e.p.g);
      else if (e.type === 'coin') add(`${D.METALS[e.p.metal].name} ${M.designName[e.p.design]} coins (${e.p.insp || 'uninspected'})`, 1, e.p.g);
      else if (e.type === 'mould' && e.p.n) add(`${D.METALS[e.p.metal].name} blanks in mould`, e.p.n, e.p.n * D.BLANK_G);
      else if (e.type === 'box') add(e.p.sealed ? 'Sealed delivery boxes' : 'Delivery boxes', 1, 0);
      else if (e.type === 'dieset') add(`Die set – ${M.designName[e.p.design]}`, 1);
      else add(D.ITEMNAME(e).split(' (')[0].split(' –')[0], 1);
      void where;
    }
    const r = G().recycle; for (const m of ['copper', 'silver', 'gold']) if (r[m] > 0.5) add(`${D.METALS[m].name} scrap in bucket`, 0, r[m]);
    return rows;
  };
})();

