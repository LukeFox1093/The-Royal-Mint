// ===== Medieval-style user interface =====
(function () {
  const D = RMS.D, E = RMS.E, M = RMS.models, B = RMS.B, W = RMS.W;
  const UI = RMS.UI = { open: null, openChest: null, busyN: 0 };
  const $ = id => document.getElementById(id);
  const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const coinImg = {}; UI.coinImg = (m, d) => coinImg[m + d] || (coinImg[m + d] = M.coinTex(m, d).toDataURL());
  UI.isOpen = () => !!UI.open || UI.busyN > 0;
  UI.busy = (b) => { UI.busyN = Math.max(0, UI.busyN + (b ? 1 : -1)); };
  UI.toast = (msg, kind = '') => {
    const t = h(`<div class="toast ${kind}">${msg}</div>`); $('toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
  };
  UI.shake = (k) => { RMS.shake = Math.max(RMS.shake || 0, k); };
  // ---------- modal ----------
  UI.modal = (cls, html, onClose) => {
    UI.close(true); const m = $('modal'); m.className = 'show'; m.innerHTML = `<div class="${cls}">${html}</div>`; UI.open = { cls, onClose };
    m.querySelectorAll('[data-close]').forEach(b => b.onclick = () => UI.close());
    RMS.player.reset(); return m.firstElementChild;
  };
  UI.close = (silent) => { const m = $('modal'); if (!UI.open) return; const oc = UI.open.onClose; UI.open = null; m.className = ''; m.innerHTML = ''; if (oc) oc(); if (!silent) RMS.audio.play('click'); };
  UI.confirm = (html, yes, no) => {
    const el = UI.modal('panel small', `<h2>Please confirm</h2><p>${html}</p><div class="row"><button class="btn" id="cNo">Cancel</button><button class="btn gold" id="cYes">Confirm</button></div>`);
    el.querySelector('#cYes').onclick = () => { UI.close(true); yes && yes(); }; el.querySelector('#cNo').onclick = () => { UI.close(); no && no(); };
  };
  UI.choose = (title, opts, cb) => {
    const el = UI.modal('panel small', `<h2>${title}</h2><div class="list">${opts.map((o, i) => `<button class="btn wide ${o.dis ? 'dis' : ''}" data-i="${i}">${o.label}${o.sub ? `<small>${o.sub}</small>` : ''}</button>`).join('')}</div><div class="row"><button class="btn" data-close>Cancel</button></div>`);
    el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const o = opts[+b.dataset.i]; if (o.dis) { UI.toast(o.dis, 'warn'); return; } UI.close(true); cb(o); });
  };
  // ---------- target / action buttons ----------
  let cur = null;
  UI.setTarget = (d) => {
    cur = d; const box = $('desc'), b1 = $('act1'), b2 = $('act2');
    if (!d) { box.style.opacity = 0; b1.classList.add('idle'); b1.querySelector('span').textContent = ''; b2.style.display = 'none'; return; }
    box.style.opacity = 1; box.innerHTML = `<b>${esc(d.title)}</b>${d.info.map(i => `<div>${esc(i)}</div>`).join('')}`;
    const a = d.acts[0];
    if (a) { b1.classList.remove('idle'); b1.classList.toggle('dis', !!a.dis); b1.querySelector('span').textContent = a.label; if (a.dis) box.innerHTML += `<div class="why">${esc(a.dis)}</div>`; }
    else { b1.classList.add('idle'); b1.querySelector('span').textContent = ''; }
    const a2 = d.acts.find((x, i) => i > 0 && !x.dis) || d.acts[1];
    if (a2) { b2.style.display = ''; b2.textContent = a2.label; b2.classList.toggle('dis', !!a2.dis); b2.act = a2; } else b2.style.display = 'none';
  };
  UI.getTarget = () => cur;
  UI.doPrimary = () => { if (UI.isOpen() || !cur || !cur.acts[0]) return; const a = cur.acts[0]; if (a.dis || !a.fn) { RMS.audio.play('error'); UI.toast(a.dis || 'Not possible', 'warn'); return; } a.fn(); RMS.afterAction(); };
  UI.doSecondary = () => { const a = $('act2').act; if (UI.isOpen() || !a) return; if (a.dis || !a.fn) { RMS.audio.play('error'); UI.toast(a.dis || 'Not possible', 'warn'); return; } a.fn(); RMS.afterAction(); };
  UI.doDrop = () => { if (UI.isOpen() || !E.held) return; E.dropHeld(); RMS.afterAction(); };
  // ---------- HUD ----------
  UI.hud = () => {
    const g = RMS.G; $('funds').textContent = D.fmt(g.funds); $('clock').textContent = B.clock();
    $('drop').style.display = E.held ? '' : 'none';
    const he = E.heldEnt(); $('heldTag').textContent = he ? 'Holding: ' + D.ITEMNAME(he) : ''; $('heldTag').style.display = he ? '' : 'none';
    $('xhair').classList.toggle('on', !!cur);
  };
  UI.tutorial = (text, i, n) => { const t = $('tut'); if (!text) { t.style.display = 'none'; return; } t.style.display = ''; t.innerHTML = `<small>Tutorial ${i}/${n}</small>${text}`; };
  // ---------- timing meter ----------
  UI.meter = (o, cb) => {
    if (RMS.settings.simple) { UI.busy(true); setTimeout(() => { UI.busy(false); cb(0.85); RMS.afterAction(); }, 250); return; }
    const el = UI.modal('meter', `<div class="mt">${o.title}</div><div class="bar"><div class="zone" style="left:${50 - o.zone * 50}%;width:${o.zone * 100}%"></div><div class="zone2" style="left:${50 - o.zone * 150}%;width:${o.zone * 300}%"></div><div class="needle"></div></div><div class="mh">${o.hint} – tap anywhere</div>`);
    const nd = el.querySelector('.needle'); let t = Math.random() * 2, done = false, last = performance.now();
    const loop = (now) => { if (done) return; t += (now - last) / 1000 * o.speed; last = now; const x = Math.abs(((t % 2) + 2) % 2 - 1); nd.style.left = (x * 100) + '%'; nd.dataset.x = x; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const stop = (ev) => { if (done) return; ev && ev.preventDefault(); done = true; const x = +nd.dataset.x; const off = Math.abs(x - 0.5); const acc = off <= o.zone / 2 ? 1 - off / (o.zone / 2) * 0.1 : Math.max(0, 0.9 - (off - o.zone / 2) / 0.4); UI.close(true); cb(Math.max(0, Math.min(1, acc))); RMS.afterAction(); };
    $('modal').onpointerdown = stop; UI.open.onClose = () => { $('modal').onpointerdown = null; };
  };
  // ---------- inspection ----------
  UI.inspect = (e) => {
    const p = e.p, o = RMS.G.active;
    const suit = o.map(x => `<div class="${B.validCoin({ ...p, insp: 'accepted' }, x) ? 'ok' : 'bad'}">#${x.id} ${esc(x.cust)}: ${B.validCoin({ ...p, insp: 'accepted' }, x) ? 'suitable' : 'not suitable'} <small>(${D.METALS[x.metal].name}, ${M.designName[x.design]}, ≥${x.minQ}%)</small></div>`).join('') || '<div>No active orders</div>';
    const el = UI.modal('inspect', `<div class="spin" id="spin"><div class="hint">Drag to rotate · tap Flip to see the reverse</div></div>
      <div class="panel ip"><h2>Inspection – ${esc(D.ITEMNAME(e))}</h2>
      <div class="grid2"><div>Metal</div><div>${D.METALS[p.metal].name}</div><div>Design</div><div>${M.designName[p.design]}</div><div>Weight</div><div>${p.g.toFixed(2)} g (standard ${D.BLANK_G.toFixed(2)} g)</div>
      <div>Strikes</div><div>${p.strikes || 0} · impression ${Math.min(100, Math.round((p.depth || 0) * 100))}%</div><div>Alignment</div><div>${Math.round((p.align || 0) * 100)}%</div><div>Blank preparation</div><div>${Math.round((p.prep || 0) * 100)}%</div>
      <div>Stamping quality</div><div><b>${p.q}% – ${D.qclass(p.q)}</b></div></div>
      <div class="defects">${p.defects.length ? 'Defects: ' + p.defects.map(esc).join('; ') : 'No visible defects'}</div>
      <div class="suit"><b>Suitability for active orders</b>${suit}</div>
      <div class="row"><button class="btn" id="iFlip">Flip</button><button class="btn red" id="iRej">Reject</button><button class="btn gold" id="iAcc">Accept</button><button class="btn" data-close>Close</button></div></div>`, () => { RMS.inspectView = null; });
    const view = RMS.inspectView = { e, yaw: 0, pitch: 0.0, flip: 0 };
    const sp = el.querySelector('#spin'); let last = null;
    sp.onpointerdown = ev => { last = [ev.clientX, ev.clientY]; sp.setPointerCapture(ev.pointerId); };
    sp.onpointermove = ev => { if (!last) return; view.yaw += (ev.clientX - last[0]) * 0.012; view.pitch += (ev.clientY - last[1]) * 0.012; last = [ev.clientX, ev.clientY]; };
    sp.onpointerup = () => last = null;
    el.querySelector('#iFlip').onclick = () => { view.flip = view.flip ? 0 : 1; RMS.audio.play('coin'); };
    const fin = (r) => { p.insp = r; UI.close(true); RMS.audio.play(r === 'accepted' ? 'success' : 'error'); UI.toast(r === 'accepted' ? `Coin accepted (${p.q}%, ${D.qclass(p.q)}) – move it to finished stock or a delivery box` : 'Coin rejected – put it in the recycling bucket', r === 'accepted' ? 'good' : 'warn'); RMS.emit('inspected', { e, r }); };
    el.querySelector('#iAcc').onclick = () => fin('accepted'); el.querySelector('#iRej').onclick = () => fin('rejected');
    RMS.emit('inspectOpen', { e });
  };
  // ---------- chest contents ----------
  UI.chest = (key) => {
    const c = E.container(key); UI.openChest = key;
    const groups = {}; for (const id of c.items) { const e = E.get(id); if (!e) continue; const k = D.ITEMNAME(e) + (e.type === 'coin' ? ` – ${e.p.insp || 'uninspected'}, ${e.p.q}%` : ''); (groups[k] = groups[k] || []).push(id); }
    const rows = Object.entries(groups).map(([k, ids]) => `<div class="li"><span>${esc(k)}</span><b>× ${ids.length}</b><button class="btn sm" data-take="${ids[0]}">Take</button></div>`).join('') || '<p class="muted">The chest is empty.</p>';
    const el = UI.modal('panel', `<h2>${esc(c.label)}</h2><div class="list scroll">${rows}</div><p class="muted">Items taken from the chest go into your hands.</p><div class="row"><button class="btn" data-close>Close lid</button></div>`, () => { UI.openChest = null; });
    el.querySelectorAll('[data-take]').forEach(b => b.onclick = () => { if (E.held) { UI.toast('Your hands are full', 'warn'); return; } E.retrieve(+b.dataset.take); UI.close(true); UI.openChest = null; RMS.afterAction(); });
  };
  // ---------- packing ----------
  const orderOpts = (box) => RMS.G.active.map(o => { const v = B.verify(box, o); return { o, label: `#${o.id} ${o.cust}`, sub: `${o.qty} × ${D.METALS[o.metal].name} ${M.designName[o.design]} ≥${o.minQ}% · box has ${v.valid}/${o.qty} valid` }; });
  UI.packing = (box, selId) => {
    const p = box.p; const act = RMS.G.active; const sel = act.find(o => o.id === selId) || act.find(o => B.verify(box, o).valid > 0) || act[0];
    const groups = {}; for (const c of p.coins) { const k = `${D.METALS[c.metal].name} ${M.designName[c.design]} – ${c.insp || 'uninspected'} – ${D.qclass(c.q)} (${c.q}%)`; groups[k] = (groups[k] || 0) + 1; }
    const list = Object.entries(groups).map(([k, n]) => `<div class="li"><span>${esc(k)}</span><b>× ${n}</b></div>`).join('') || '<p class="muted">Empty. Put inspected coins into the box, or carry the box to the finished coin chest.</p>';
    let ver = '<p class="muted">No active orders.</p>', canSeal = false, v = null;
    if (sel) {
      v = B.verify(box, sel); canSeal = v.ok;
      ver = `<div class="sel">${act.map(o => `<button class="btn sm ${o === sel ? 'gold' : ''}" data-o="${o.id}">#${o.id}</button>`).join('')}</div>
        <div class="ordercard"><img src="${UI.coinImg(sel.metal, sel.design)}"><div><b>#${sel.id} ${esc(sel.cust)}</b><br>${sel.qty} × ${D.METALS[sel.metal].name} ${M.designName[sel.design]} · minimum ${sel.minQ}%</div></div>
        <div class="check ${v.valid === sel.qty ? 'ok' : 'bad'}">Valid coins: ${v.valid} / ${sel.qty}${v.extra ? ` (${v.extra} too many)` : ''}</div>
        <div class="check ${v.invalid.length ? 'bad' : 'ok'}">${v.invalid.length ? `${v.invalid.length} incorrect coin(s): ${[...new Set(v.reasons)].map(esc).join('; ')}` : 'No incorrect coins'}</div>`;
    }
    const el = UI.modal('panel', `<h2>Packing list – delivery box</h2><div class="list scroll">${list}</div>${ver}
      <div class="row wrap"><button class="btn" id="pRem" ${sel && (v.invalid.length || v.extra) ? '' : 'disabled'}>Remove incorrect / extra coins</button><button class="btn gold" id="pSeal" ${canSeal ? '' : 'disabled'}>Seal for #${sel ? sel.id : ''}</button><button class="btn" data-close>Close</button></div>`);
    el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => UI.packing(box, +b.dataset.o));
    const rem = el.querySelector('#pRem'); if (rem) rem.onclick = () => {
      let extra = v.extra; const keep = [], out = [];
      for (const c of p.coins) { if (!B.validCoin(c, sel)) out.push(c); else if (extra > 0) { out.push(c); extra--; } else keep.push(c); }
      p.coins = keep; let toChest = 0;
      for (const c of out) { const sl = E.freeSlot('pack', { type: 'coin' }, W.slots['pack.box'].pos); const ent = E.spawn('coin', c); if (sl && sl.id !== 'pack.box') E.setLoc(ent, { k: 'slot', s: sl.id }); else { E.setLoc(ent, { k: 'in', c: 'fin' }); toChest++; } }
      E.refresh(box); UI.toast(`${out.length} coin(s) removed${toChest ? ` (${toChest} placed in the finished coin chest)` : ' onto the packing table'}`); UI.packing(box, sel.id);
    };
    const seal = el.querySelector('#pSeal'); if (seal) seal.onclick = () => { p.sealed = true; p.order = sel.id; E.refresh(box); UI.close(true); RMS.audio.play('chest'); UI.toast(`Box sealed for order #${sel.id} – carry it to the delivery point`, 'good'); RMS.emit('seal', { box, o: sel }); };
  };
  UI.packFromChest = (box) => {
    const opts = orderOpts(box); if (!opts.length) { UI.toast('No active orders', 'warn'); return; }
    UI.choose('Pack accepted coins for which order?', opts, ({ o }) => {
      const need = o.qty - B.verify(box, o).valid; if (need <= 0) { UI.toast('The box already holds enough coins for this order'); return; }
      const c = E.containers.fin; const ids = c.items.filter(id => { const e = E.get(id); return e && e.type === 'coin' && B.validCoin(e.p, o); }).slice(0, need);
      for (const id of ids) { const e = E.get(id); box.p.coins.push(JSON.parse(JSON.stringify(e.p))); E.destroy(e); }
      E.refresh(box); RMS.audio.play('coin');
      UI.toast(ids.length ? `Packed ${ids.length} coin(s) for #${o.id}${ids.length < need ? ` – still ${need - ids.length} short` : ''}` : 'No suitable accepted coins in the chest', ids.length ? 'good' : 'warn'); RMS.emit('boxCoin', { e: box });
    });
  };
  // ---------- ledger ----------
  const TABS = [['quotes', 'Quotations'], ['active', 'Active orders'], ['done', 'Completed'], ['declined', 'Declined'], ['letters', 'Correspondence'], ['deadlines', 'Deadlines'], ['fin', 'Finances'], ['inv', 'Inventory'], ['shop', 'Merchant']];
  const orderRow = (o, extra = '') => `<div class="ordercard"><img src="${UI.coinImg(o.metal, o.design)}"><div><b>#${o.id} ${esc(o.cust)}</b> <small>${esc(o.ctype)}</small><br>${o.qty} × ${D.METALS[o.metal].name} ${M.designName[o.design]} · min. ${o.minQ}% (${D.qclass(o.minQ)})<br>Payment ${D.fmt(o.pay)} · due end of day ${o.due}${extra}</div></div>`;
  UI.ledger = (tab = 'quotes', arg) => {
    const g = RMS.G; let body = '';
    if (tab === 'quotes' && RMS.Tut.quotesLocked()) body = `<p class="qtext">The quotations are sealed. Read the <b>introductory letter</b> from the Wardens before reviewing any commissions.</p><div class="row"><button class="btn gold" data-tab="letters">Open correspondence</button></div>`;
    else if (tab === 'quotes') body = g.quotes.length ? g.quotes.map(q => arg === q.id ? `<div class="quote open">${orderRow(q)}<p class="qtext">“${esc(q.cust)}, ${esc(q.ctitle || '')}, requests the striking of <b>${q.qty}</b> coins of <b>${D.METALS[q.metal].name.toLowerCase()}</b> bearing the <b>${M.designName[q.design]}</b>, each of no lesser quality than ${q.minQ} parts in the hundred, to be delivered by the close of day ${q.due}. Payment of ${D.fmt(q.pay)} upon acceptance of the delivered coins.”</p>
        <p class="muted">${B.ownedDesigns().includes(q.design) ? 'You own this die.' : 'You do not own this die yet (merchant: 40 ƒ).'} Material needed ≈ ${q.qty * D.BLANK_G} g ${q.metal} (${D.fmt(q.qty * D.BLANK_G * D.METALS[q.metal].perGram)}). Quotation valid until day ${q.expires}.</p>
        <div class="row"><button class="btn red" data-dec="${q.id}">Decline</button><button class="btn gold" data-acc="${q.id}">Accept</button></div></div>`
      : `<div class="quote">${orderRow(q)}<div class="row"><button class="btn sm" data-read="${q.id}">Read quotation</button></div></div>`).join('') : '<p class="muted">No quotations at present. New requests arrive each morning.</p>';
    if (tab === 'active') body = g.active.map(o => orderRow(o, `<br>${g.day > o.due ? '<span class="bad">OVERDUE</span>' : `${o.due - g.day} day(s) left`}`)).join('') || '<p class="muted">No active orders.</p>';
    if (tab === 'done') body = g.done.slice().reverse().map(o => orderRow(o, `<br>Paid ${D.fmt(o.paid)} on day ${o.completed}${o.late ? ' (late)' : ''}`)).join('') || '<p class="muted">No completed orders yet.</p>';
    if (tab === 'declined') body = g.declined.slice().reverse().map(o => orderRow(o, `<br>${o.status === 'expired' ? 'Expired' : 'Declined'}`)).join('') || '<p class="muted">None.</p>';
    if (tab === 'letters') body = g.letters.map(l => `<div class="letter ${l.read ? '' : 'unread'}" data-l="${l.id}"><b>${esc(l.subject)}</b><small>From ${esc(l.from)} · day ${l.day}</small>${arg === l.id ? `<p>${l.body}</p>` : ''}</div>`).join('') || '<p class="muted">No letters.</p>';
    if (tab === 'deadlines') body = g.active.slice().sort((a, b) => a.due - b.due).map(o => `<div class="li"><span>#${o.id} ${esc(o.cust)} – ${o.qty} × ${D.METALS[o.metal].name} ${M.designName[o.design]}</span><b class="${o.due < g.day ? 'bad' : ''}">day ${o.due}</b></div>`).join('') || '<p class="muted">No deadlines.</p>';
    if (tab === 'fin') { const f = g.fin; body = `<div class="grid2 big"><div>Current funds</div><div><b>${D.fmt(g.funds)}</b></div><div>Total income</div><div>${D.fmt(f.income)}</div><div>Total expenditure</div><div>${D.fmt(f.expense)}</div><div>Material & fuel costs</div><div>${D.fmt(f.materials)}</div><div>Profit / loss</div><div class="${f.income - f.expense < 0 ? 'bad' : 'ok'}"><b>${D.fmt(f.income - f.expense)}</b></div></div>
      <h3>Order payments</h3>${f.payments.map(x => `<div class="li"><span>Day ${x.day}: ${esc(x.what)}</span><b class="ok">+${D.fmt(x.n)}</b></div>`).join('') || '<p class="muted">None yet.</p>'}
      <h3>Purchases</h3>${f.purchases.map(x => `<div class="li"><span>Day ${x.day}: ${esc(x.what)}</span><b class="bad">−${D.fmt(x.n)}</b></div>`).join('') || '<p class="muted">None yet.</p>'}`; }
    if (tab === 'inv') { const rows = B.inventory(); body = `<div class="li"><span>Furnace fuel</span><b>${Math.round(g.furnace.fuel)} units</b></div>` + Object.entries(rows).sort().map(([k, r]) => `<div class="li"><span>${esc(k)}</span><b>${r.n ? '× ' + r.n : ''}${r.g ? ` · ${Math.round(r.g)} g` : ''}</b></div>`).join(''); if (g.pendingGoods.length) body += `<p class="bad">${g.pendingGoods.length} purchased item(s) waiting for pallet space.</p>`; }
    if (tab === 'shop') { let cat = ''; body = `<p class="muted">Funds: <b>${D.fmt(g.funds)}</b>. Goods are delivered to the GOODS IN pallet beside the entrance.</p>` + D.CATALOGUE.map(it => { const hdr = it.cat !== cat ? `<h3>${(cat = it.cat)}</h3>` : ''; const own = it.upgrade && g.upgrades[it.upgrade]; return hdr + `<div class="li shop">${it.id.startsWith('die_') ? `<img src="${UI.coinImg('silver', it.id.slice(4))}">` : it.id.startsWith('ing_') ? `<i class="ing ${it.id.slice(4)}"></i>` : ''}<span>${esc(it.name)}</span><b>${it.price} ${D.CUR}</b><button class="btn sm ${own ? 'dis' : ''}" data-buy="${it.id}">${own ? 'Owned' : 'Buy'}</button></div>`; }).join(''); }
    const el = UI.modal('book', `<div class="tabs">${TABS.map(([k, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${n}${k === 'letters' && g.letters.some(l => !l.read) ? ' •' : ''}${k === 'quotes' && RMS.Tut.quotesLocked() ? ' 🔒' : k === 'quotes' && g.quotes.length ? ` (${g.quotes.length})` : ''}</button>`).join('')}</div>
      <div class="page"><h2>${TABS.find(t => t[0] === tab)[1]}</h2><div class="scroll">${body}</div></div><button class="close" data-close>✕</button>`);
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { RMS.audio.play('page'); UI.ledger(b.dataset.tab); });
    el.querySelectorAll('[data-read]').forEach(b => b.onclick = () => { const qq = g.quotes.find(x => x.id === +b.dataset.read); if (qq) qq.viewed = true; RMS.emit('viewQuote', { id: +b.dataset.read }); UI.ledger('quotes', +b.dataset.read); });
    el.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => { const q = g.quotes.find(x => x.id === +b.dataset.acc); B.accept(q); UI.toast(`Quotation #${q.id} accepted – the order document is on your desk`, 'good'); UI.ledger('active'); });
    el.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => { const q = g.quotes.find(x => x.id === +b.dataset.dec); if (q.tutorial) { UI.toast('This is your first commission – the tutorial needs it', 'warn'); return; } B.decline(q); UI.ledger('quotes'); });
    el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const l = g.letters.find(x => x.id === +b.dataset.l); l.read = true; RMS.audio.play('page'); RMS.emit('readLetter', { l }); UI.ledger('letters', l.id); });
    el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const it = D.CATALOGUE.find(x => x.id === b.dataset.buy); if (B.buy(it)) UI.ledger('shop'); });
    RMS.emit('ledgerTab', { tab });
  };
  // ---------- menus ----------
  UI.title = () => {
    const has = k => !!localStorage.getItem(RMS.Save.key(k));
    const el = UI.modal('title', `<div class="logo"><img src="${UI.coinImg('gold', 'crown')}"><h1>Royal Mint<br>Simulator</h1><small>v${D.VERSION} · prototype</small></div>
      <div class="list"><button class="btn wide gold" id="tNC">New Career</button><button class="btn wide" id="tCC" ${has('career') ? '' : 'disabled'}>Continue Career</button>
      <button class="btn wide" id="tNS">New Sandbox</button><button class="btn wide" id="tCS" ${has('sandbox') ? '' : 'disabled'}>Continue Sandbox</button>
      <button class="btn wide" id="tSet">Settings</button><button class="btn wide" id="tHelp">How to play</button></div>`);
    const start = (mode, cont) => { RMS.audio.init(); if (!cont && has(mode)) { UI.confirm(`Start a new ${mode}? This overwrites your existing ${mode} save.`, () => RMS.start(mode, false), () => UI.title()); return; } UI.close(true); RMS.start(mode, cont); };
    el.querySelector('#tNC').onclick = () => start('career', false); el.querySelector('#tCC').onclick = () => start('career', true);
    el.querySelector('#tNS').onclick = () => start('sandbox', false); el.querySelector('#tCS').onclick = () => start('sandbox', true);
    el.querySelector('#tSet').onclick = () => UI.settings(UI.title); el.querySelector('#tHelp').onclick = () => UI.help(UI.title);
  };
  UI.help = (back) => {
    const el = UI.modal('panel', `<h2>How to play</h2><div class="scroll help">
      <p><b>Move</b> with the left thumb (joystick appears where you touch). <b>Look</b> by swiping on the right. Aim the centre dot at an object – it glows when you can use it.</p>
      <p>The <b>large button</b> performs the action shown; the small button above it is an alternative action. <b>Drop</b> puts down what you hold.</p>
      <p><b>The minting process:</b> accept a quotation at the desk → buy metal from the merchant (ledger) → collect it from the GOODS IN pallet → put the crucible on its stand and add metal → insert the crucible in the furnace → light the furnace and work the bellows → lift the molten crucible with tongs → pour into the mould → remove the cooled blanks → (optionally file their edges in the vise) → install the die set on the anvil → place a blank → position the upper die → strike with the hammer (two or three clean blows is ideal) → lift the die and take the coin → inspect it → put accepted coins in a delivery box → seal it for the order → carry it to the DELIVERIES table.</p>
      <p><b>Keyboard:</b> WASD move · drag mouse to look · E action · Q alternative · G drop · Esc menu.</p></div>
      <div class="row"><button class="btn" id="hb">Back</button></div>`);
    el.querySelector('#hb').onclick = () => back ? back() : UI.close();
  };
  UI.settings = (back) => {
    const s = RMS.settings;
    const sel = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, n]) => `<button class="btn sm ${String(s[k]) === String(v) ? 'gold' : ''}" data-v="${v}">${n}</button>`).join('')}</div>`;
    const el = UI.modal('panel', `<h2>Settings</h2><div class="settings">
      <label>Graphics quality</label>${sel('gfx', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}
      <label>Camera sensitivity <span id="sv">${s.sens.toFixed(1)}</span></label><input type="range" min="0.3" max="2.5" step="0.1" value="${s.sens}" id="sSens">
      <label>Sound volume</label><input type="range" min="0" max="1" step="0.05" value="${s.vol}" id="sVol">
      <label>Music volume</label><input type="range" min="0" max="1" step="0.05" value="${s.music}" id="sMus">
      <label>Hand visibility</label>${sel('hands', [['auto', 'When interacting'], ['always', 'Always'], ['off', 'Hidden']])}
      <label>Interaction highlighting</label>${sel('highlight', [[true, 'On'], [false, 'Off']])}
      <label>Simplified interaction mode</label>${sel('simple', [[false, 'Off'], [true, 'On']])}<small class="muted">Simplified mode replaces timing challenges with a fixed good result.</small>
      </div><div class="row"><button class="btn gold" id="sb">Done</button></div>`);
    el.querySelectorAll('.seg').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => { const k = sg.dataset.k; let v = b.dataset.v; if (v === 'true') v = true; if (v === 'false') v = false; s[k] = v; RMS.applySettings(); UI.settings(back); }));
    el.querySelector('#sSens').oninput = e => { s.sens = +e.target.value; el.querySelector('#sv').textContent = s.sens.toFixed(1); RMS.applySettings(); };
    el.querySelector('#sVol').oninput = e => { s.vol = +e.target.value; RMS.applySettings(); };
    el.querySelector('#sMus').oninput = e => { s.music = +e.target.value; RMS.applySettings(); };
    el.querySelector('#sb').onclick = () => { RMS.applySettings(true); back ? back() : UI.close(); };
  };
  UI.pause = () => {
    const el = UI.modal('panel small', `<h2>Paused</h2><p class="muted">${RMS.G.mode === 'career' ? 'Career' : 'Sandbox'} · ${B.clock()}</p><div class="list"><button class="btn wide gold" data-close>Resume</button><button class="btn wide" id="pS">Save game</button><button class="btn wide" id="pSet">Settings</button><button class="btn wide" id="pH">How to play</button><button class="btn wide" id="pQ">Save & quit to title</button></div>`);
    el.querySelector('#pS').onclick = () => { RMS.Save.save(); UI.toast('Game saved', 'good'); };
    el.querySelector('#pSet').onclick = () => UI.settings(UI.pause); el.querySelector('#pH').onclick = () => UI.help(UI.pause);
    el.querySelector('#pQ').onclick = () => { RMS.Save.save(); RMS.running = false; UI.title(); };
  };
})();

