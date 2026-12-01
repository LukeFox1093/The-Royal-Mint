// ===== Equipment operation & manufacturing simulation =====
(function () {
  const { m4, v3, models: M } = RMS;
  const W = RMS.W, D = RMS.D, E = RMS.E;
  const ST = RMS.ST = {};
  const G = () => RMS.G;
  const name = e => D.ITEMNAME(e);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const toast = (m, k) => RMS.UI.toast(m, k);
  const isMolten = c => c.p.g > 0.01 && c.p.metal && c.p.temp >= D.METALS[c.p.metal].melt;
  ST.isMolten = isMolten;
  const act = (label, fn, dis) => ({ label, fn, dis: dis || null });
  const pulse = () => { RMS.hands.opPulse = 0.6; };

  // ---------- anvil helpers ----------
  ST.anvilLayout = () => {
    const a = G().anvil; const s = W.anvilSocket;
    if (a.die) { const d = E.get(a.die); d.node.pos = [s[0], s[1] - 0.095 + 0.002, s[2]]; d.node.rot = [0, 0, 0];
      const lo = d.node.model.lower, up = d.node.model.upper; lo.pos = [0, 0, 0];
      const piece = a.piece ? E.get(a.piece) : null;
      if (a.upper) up.pos = [0, 0.106 + (piece ? 0.0045 : 0) + RMS.hands.dieBounce, 0];
      else { const r = W.anvilRest; up.pos = [r[0] - s[0], r[1] - (s[1] - 0.093), r[2] - s[2]]; }
      if (piece) { piece.node.pos = [s[0], s[1] + 0.0095, s[2]]; piece.node.rot = [0, 0, 0]; }
      d.box = d.node.localBounds(); if (piece) piece.box = piece.node.localBounds();
    }
  };
  RMS.hands.dieBounce = 0;
  const finalizeCoin = (c) => {
    const a = G().anvil, p = c.p, up = G().upgrades;
    const prep = clamp(p.pq * 0.7 + p.filed * (up.files ? 0.2 : 0.15));
    const d = p.depth; let ss;
    if (d < 0.6) ss = d / 0.6 * 0.5; else if (d < 1.0) ss = 0.5 + (d - 0.6) / 0.4 * 0.5; else if (d <= 1.35) ss = 1; else ss = Math.max(0, 1 - (d - 1.35) * 1.5);
    const avg = p.accs.length ? p.accs.reduce((x, y) => x + y, 0) / p.accs.length : 0; ss *= 0.6 + 0.4 * avg;
    const equip = clamp(((p.hcond ?? 1) + (p.dcond ?? 1)) / 2);
    let q = 100 * (0.15 * prep + 0.25 * p.align + 0.45 * ss + 0.15 * equip);
    const defects = [];
    if (d < 0.6) defects.push('Weak strike – design shallow');
    if (d > 1.6) defects.push('Over-struck – design doubled');
    if (p.align < 0.5) defects.push('Off-centre strike');
    if (prep < 0.55) defects.push('Rough, unfinished edge');
    if (p.pq < 0.75) defects.push('Casting porosity (poured too cool)');
    if (equip < 0.5) defects.push('Worn tooling marks');
    p.q = Math.round(clamp(q, 0, 100)); p.defects = defects; p.prep = prep; p.ss = ss;
    p.g = D.BLANK_G * (d > 1.6 ? 0.98 : 1);
  };
  ST.finalizeCoin = finalizeCoin;
  const anvilActs = (he) => {
    const a = G().anvil, acts = [], info = [];
    const die = a.die ? E.get(a.die) : null, piece = a.piece ? E.get(a.piece) : null;
    if (die) info.push(`Die: ${M.designName[die.p.design]} (${Math.round(die.p.cond * 100)}%)`);
    if (piece) info.push(piece.type === 'coin' ? `Coin on die – ${piece.p.strikes || 0} strike(s)` : `${D.METALS[piece.p.metal].name} blank on die`);
    if (!die) {
      if (he && he.type === 'dieset') acts.push(act(`Install lower die (${M.designName[he.p.design]})`, () => { E.setLoc(he, { k: 'st', s: 'anvil' }); a.die = he.id; a.upper = false; RMS.audio.play('metal'); ST.anvilLayout(); RMS.emit('installDie', { e: he }); }));
      else acts.push(act('Install a coin die set', null, 'Bring a die set from the die rack'));
      return { acts, info };
    }
    if (!piece) {
      if (he && (he.type === 'blank' || he.type === 'coin')) acts.push(act(he.type === 'blank' ? 'Place blank on lower die' : 'Place coin for re-striking', () => {
        E.setLoc(he, { k: 'st', s: 'anvil' }); a.piece = he.id; a.upper = false; RMS.audio.play('coin'); ST.anvilLayout(); RMS.emit('placeBlank', { e: he });
      }));
      else if (!he) acts.push(act('Remove die set', () => { a.die = null; a.upper = false; die.node.model.upper.pos = [0.04, 0, 0]; die.node.model.lower.pos = [-0.035, 0, 0]; E.pickUp(die); }));
      else acts.push(act('Place a coin blank here', null, 'Hold a coin blank'));
      return { acts, info };
    }
    if (!a.upper) {
      if (!he || he.type === 'hammer') acts.push(act('Position the upper die', () => ST.positionUpper()));
      else acts.push(act('Position the upper die', null, 'Free a hand first'));
      if (!he) acts.push(act(piece.type === 'coin' ? 'Take the coin' : 'Take the blank', () => { a.piece = null; if (piece.type === 'coin') finalizeCoin(piece); E.pickUp(piece); RMS.emit('takeCoin', { e: piece }); }));
      return { acts, info };
    }
    if (he && he.type === 'hammer') {
      acts.push(act(he.p.cond <= 0.02 ? 'Hammer is broken' : 'Strike the upper die', he.p.cond <= 0.02 ? null : () => ST.strike(), he.p.cond <= 0.02 ? 'Buy a replacement hammer' : null));
      acts.push(act('Lift the upper die', () => ST.liftUpper()));
    } else if (!he) { acts.push(act('Lift the upper die', () => ST.liftUpper())); acts.push(act('Strike (needs hammer)', null, 'Collect the hammer from the rack')); }
    else acts.push(act('Lift the upper die', () => ST.liftUpper()));
    return { acts, info };
  };
  ST.positionUpper = () => {
    const a = G().anvil; const piece = E.get(a.piece);
    pulse();
    RMS.UI.meter({ title: 'Align the upper die', hint: 'Tap when the marker is centred', speed: 0.8, zone: G().upgrades.anvil ? 0.22 : 0.14 }, (acc) => {
      a.upper = true; piece.p.align = piece.type === 'coin' ? Math.min(piece.p.align ?? acc, acc) : acc; a.alignNow = acc;
      RMS.audio.play('metal'); ST.anvilLayout(); RMS.emit('positionUpper', { acc });
      toast(acc > 0.85 ? 'Die seated squarely' : acc > 0.5 ? 'Die slightly off-centre' : 'Die badly off-centre');
    });
  };
  ST.strike = () => {
    const a = G().anvil, he = E.heldEnt(); let piece = E.get(a.piece); const die = E.get(a.die);
    RMS.UI.meter({ title: 'Strike!', hint: 'Tap in the gold zone for a clean blow', speed: 1.25, zone: 0.16 }, (acc) => {
      RMS.hands.swing = 1;
      setTimeout(() => {
        RMS.audio.play('strike', 0.6 + acc * 0.5); RMS.UI.shake(0.5);
        if (piece.type === 'blank') { // convert blank into stamped coin
          const bp = piece.p; piece.type = 'coin';
          piece.p = { metal: bp.metal, design: die.p.design, g: bp.g, pq: bp.pq, filed: bp.filed, align: bp.align ?? a.alignNow ?? 0.5, depth: 0, strikes: 0, accs: [], q: 0, defects: [], insp: null };
          E.rebuild(piece); ST.anvilLayout(); RMS.emit('firstStrike', { e: piece });
        }
        const p = piece.p; p.depth += 0.15 + 0.3 * acc; p.strikes++; p.accs.push(acc);
        he.p.cond = Math.max(0, he.p.cond - 0.004); die.p.cond = Math.max(0, die.p.cond - 0.003); p.hcond = he.p.cond; p.dcond = die.p.cond;
        if (p.design !== die.p.design) { p.defects = ['Struck with two different dies']; p.design = die.p.design; }
        finalizeCoin(piece);
        RMS.hands.dieBounce = 0.012; setTimeout(() => { RMS.hands.dieBounce = 0; ST.anvilLayout(); }, 90); ST.anvilLayout();
        toast(`Strike ${p.strikes}: ${acc > 0.85 ? 'clean blow' : acc > 0.5 ? 'fair blow' : 'glancing blow'} · impression ${Math.min(100, Math.round(p.depth / 1.0 * 100))}%`);
        RMS.emit('strike', { e: piece, acc });
      }, 160);
    });
  };
  ST.liftUpper = () => { const a = G().anvil; a.upper = false; const piece = E.get(a.piece); if (piece && piece.type === 'coin') finalizeCoin(piece); RMS.audio.play('metal'); ST.anvilLayout(); pulse(); RMS.emit('liftUpper', { e: piece }); };

  // ---------- describe target ----------
  ST.describe = (hit) => {
    const he = E.heldEnt();
    if (hit.kind === 'surf') {
      const s = hit.slot; let label = `Place on ${hit.label}`;
      const special = { furnace: 'Insert crucible into furnace', stand: 'Set crucible on the stand', 'pour.mould': 'Set mould at pouring station', vise: 'Clamp blank in the vise', 'insp.pad': 'Place on inspection pad', 'pack.box': 'Place box on packing table' };
      if (special[s.id]) label = special[s.id]; if (hit.group === 'rack') label = 'Hang die set on rack'; if (hit.group === 'hammerboard') label = 'Hang hammer on rack';
      return { title: name(he), info: [`Target: ${hit.label}`], acts: [act(label, () => { E.placeHeld(s); })] };
    }
    if (hit.kind === 'ent') return entDescribe(hit.e, he);
    return stDescribe(hit.key, he, hit);
  };
  const entInfo = (e) => {
    const p = e.p, i = [];
    switch (e.type) {
      case 'crucible': if (p.g > 0) i.push(`${D.METALS[p.metal].name}: ${Math.round(p.g)} g · ${Math.round(p.temp)}°C`, isMolten(e) ? 'Molten – ready to pour' : p.temp > 400 ? `Heating… melts at ${D.METALS[p.metal].melt}°C` : 'Solid'); else i.push(`Empty · ${Math.round(p.temp)}°C`); break;
      case 'mould': i.push(p.n ? `${p.n} ${D.METALS[p.metal].name.toLowerCase()} blanks · ${Math.round(p.temp)}°C ${p.temp > 200 ? '(cooling)' : '(cool)'}` : 'Empty – six cavities'); break;
      case 'blank': i.push(`${p.g} g · edges filed ${p.filed}/2 · casting ${Math.round(p.pq * 100)}%`); break;
      case 'coin': i.push(p.insp ? `Inspected: ${p.insp} · quality ${p.q}%` : 'Not yet inspected'); break;
      case 'hammer': i.push(`Condition ${Math.round(p.cond * 100)}%`); break;
      case 'dieset': i.push(`Condition ${Math.round(p.cond * 100)}%`); break;
      case 'fuel': i.push(`${p.units} units of charcoal`); break;
      case 'box': i.push(p.sealed ? `Sealed for order #${p.order}` : `${p.coins.length} coins inside`); break;
      case 'doc': { const o = RMS.B.order(p.order); if (o) i.push(`#${o.id} ${o.cust}: ${o.qty} × ${D.METALS[o.metal].name} ${M.designName[o.design]}, min ${o.minQ}%`); break; }
      case 'smallchest': i.push(`${p.items.length} items stored`); break;
    }
    return i;
  };
  const surfaceFallback = (e, he, acts) => { // allow placing onto the surface an item sits on
    if (!he || !e.loc || e.loc.k !== 'slot') return; const g = W.slots[e.loc.s].group; const sl = E.freeSlot(g, he, e.node.worldPos()); if (sl) acts.push(act(`Place ${name(he).split(' (')[0]} here`, () => E.placeHeld(sl)));
  };
  const entDescribe = (e, he) => {
    const p = e.p, acts = [], info = entInfo(e), s = e.loc && e.loc.k === 'slot' ? e.loc.s : null;
    if (e.loc && e.loc.k === 'st') { const r = anvilActs(he); return { title: name(e), info: r.info.concat(info), acts: r.acts }; }
    switch (e.type) {
      case 'crucible':
        if (he && (he.type === 'ingot' || he.type === 'scrap')) {
          let dis = null; if (p.metal && p.g > 0.01 && p.metal !== he.p.metal) dis = `Crucible holds ${D.METALS[p.metal].name.toLowerCase()}`; else if (p.g + he.p.g > D.CRUCIBLE_CAP + 0.01) dis = 'Crucible is too full';
          acts.push(act(`Add ${name(he)}`, () => { p.metal = he.p.metal; p.g += he.p.g; E.destroy(he); RMS.hands.setPose('empty'); RMS.audio.play('metal'); E.refresh(e); RMS.emit('fillCrucible', { e }); }, dis));
        } else if (he && he.type === 'tongs') acts.push(act('Lift crucible with tongs', () => { E.clearLoc(he); p.tongs = he.id; he.loc = { k: 'with', e: e.id }; E.setLoc(e, { k: 'held' }); RMS.audio.play('metal'); RMS.emit('tongsCrucible', { e }); }));
        else if (!he) acts.push(act('Pick up crucible', () => E.pickUp(e), p.temp > 80 ? 'Too hot – use the tongs' : null));
        break;
      case 'mould':
        if (he && he.type === 'crucible' && s === 'pour.mould') {
          let dis = null; if (!he.p.tongs) dis = 'Hold the crucible with tongs'; else if (!(he.p.g > 0)) dis = 'Crucible is empty'; else if (!isMolten(he)) dis = 'Metal is not molten yet'; else if (p.n > 0 && p.metal !== he.p.metal) dis = 'Mould holds a different metal'; else if (p.n >= D.MOULD_CAV) dis = 'Remove the blanks first'; else if (he.p.g < D.BLANK_G) dis = 'Not enough metal for a blank';
          acts.push(act('Pour metal into the mould', () => ST.pour(he, e), dis));
        } else if (he && he.type === 'crucible') acts.push(act('Pour metal', null, 'Set the mould at the pouring station'));
        if (!he) {
          if (p.n > 0) acts.push(act('Remove coin blanks', () => ST.removeBlanks(e), p.temp > 200 ? `Still cooling (${Math.round(p.temp)}°C)` : null));
          else acts.push(act('Pick up mould', () => E.pickUp(e)));
        }
        break;
      case 'blank':
        if (s === 'vise' && !he) acts.push(act('File the edges smooth', () => { if (p.filed >= 2) return; p.filed++; RMS.audio.play('file'); pulse(); toast(`Edges filed (${p.filed}/2)`); RMS.emit('file', { e }); }, p.filed >= 2 ? 'Edges already finished' : null));
        if (!he) acts.push(act('Pick up blank', () => E.pickUp(e)));
        if (s === 'insp.pad') info.push('Blanks must be stamped before inspection');
        break;
      case 'coin':
        if (s === 'insp.pad' && !he) acts.push(act('Inspect coin', () => { pulse(); RMS.UI.inspect(e); }));
        if (!he) acts.push(act('Pick up coin', () => E.pickUp(e)));
        break;
      case 'box':
        if (he && he.type === 'coin') acts.push(act('Put coin in box', () => { const pc = JSON.parse(JSON.stringify(he.p)); p.coins.push(pc); E.destroy(he); RMS.hands.setPose('empty'); RMS.audio.play('coin'); E.refresh(e); RMS.emit('boxCoin', { e }); }, p.sealed ? 'Box is sealed' : null));
        if (!he) { if (!p.sealed && s === 'pack.box') acts.push(act('Packing list & seal…', () => RMS.UI.packing(e))); acts.push(act(p.sealed ? 'Pick up sealed box' : 'Pick up box', () => E.pickUp(e))); }
        break;
      case 'smallchest':
        if (he && he.type !== 'smallchest') acts.push(act(`Store ${name(he)}`, () => E.store(he, 'sc' + e.id)));
        if (!he) { acts.push(act('Open small chest', () => RMS.UI.chest('sc' + e.id))); acts.push(act('Pick up chest', () => E.pickUp(e))); }
        break;
      default:
        if (!he) acts.push(act(`Pick up ${e.type === 'doc' ? 'document' : name(e).split(' (')[0].toLowerCase()}`, () => E.pickUp(e)));
    }
    if (!he && !acts.length) acts.push(act('Pick up', () => E.pickUp(e)));
    surfaceFallback(e, he, acts);
    return { title: name(e), info, acts };
  };
  const stDescribe = (key, he, hit) => {
    const g = G(), f = g.furnace, acts = [], info = []; let title = hit.tg ? hit.tg.name : key;
    switch (key) {
      case 'gauge': info.push(`Furnace ${Math.round(f.temp)}°C · ${f.lit ? 'burning' : 'cold'}`, `Melting points: copper 1085°, silver 962°, gold 1064°`); break;
      case 'hopper': info.push(`Fuel: ${Math.round(f.fuel)} units`); if (he && he.type === 'fuel') acts.push(act('Tip charcoal into hopper', () => { f.fuel = Math.min(150, f.fuel + he.p.units); E.destroy(he); RMS.hands.setPose('empty'); RMS.audio.play('chest'); RMS.emit('fuel'); }, f.fuel >= 150 ? 'Hopper is full' : null)); else info.push('Bring a charcoal sack to refuel'); break;
      case 'furnaceCtl':
        info.push(`Furnace ${Math.round(f.temp)}°C · fuel ${Math.round(f.fuel)}`);
        if (!f.lit) acts.push(act('Light the furnace', () => { f.lit = true; RMS.audio.play('ignite'); pulse(); RMS.emit('furnaceLit'); toast('The charcoal catches – work the bellows to heat faster'); }, f.fuel <= 0 ? 'No fuel – add charcoal to the hopper' : null));
        else { acts.push(act('Work the bellows', () => { f.boost = Math.min(12, f.boost + 4); f.pump = 1; RMS.audio.play('bellows'); pulse(); RMS.emit('bellows'); })); acts.push(act('Bank the fire (put out)', () => { f.lit = false; RMS.audio.play('sizzle'); pulse(); })); }
        break;
      case 'furnaceMouth': {
        const occ = W.slots.furnace.occ; info.push(`Furnace ${Math.round(f.temp)}°C`);
        if (he && he.type === 'crucible' && !occ) acts.push(act('Insert crucible into furnace', () => { E.placeHeld(W.slots.furnace); RMS.emit('crucibleIn'); }));
        else if (occ) info.push('A crucible is inside');
        break;
      }
      case 'anvil': { const r = anvilActs(he); info.push(...r.info); acts.push(...r.acts); break; }
      case 'scales': { const o = W.slots['insp.pad'].occ; if (o) { const e = E.get(o); info.push(`Pan reads ${e.p.g.toFixed(2)} g (${name(e)})`); } else info.push('Place a coin on the inspection pad to weigh it'); break; }
      case 'bucket': {
        const r = g.recycle; info.push(`Scrap: copper ${Math.round(r.copper)} g · silver ${Math.round(r.silver)} g · gold ${Math.round(r.gold)} g`);
        if (he && ['coin', 'blank', 'scrap', 'ingot'].includes(he.type)) acts.push(act(`Recycle ${name(he).toLowerCase()}`, () => { r[he.p.metal] += he.p.g; E.destroy(he); RMS.hands.setPose('empty'); RMS.audio.play('metal'); RMS.emit('recycle'); }));
        else if (!he) { const m = Object.keys(r).sort((a, b) => r[b] - r[a])[0]; if (r[m] >= 1) acts.push(act(`Take ${D.METALS[m].name.toLowerCase()} scrap (${Math.round(Math.min(100, r[m]))} g)`, () => { const amt = Math.min(100, r[m]); r[m] -= amt; const s = E.spawn('scrap', { metal: m, g: amt }); E.pickUp(s); })); }
        break;
      }
      case 'finChest': case 'rawChest': {
        const ck = key === 'finChest' ? 'fin' : 'raw'; const c = E.containers[ck]; info.push(`${c.items.length} items stored`);
        if (he && he.type === 'box' && ck === 'fin' && !he.p.sealed) acts.push(act('Pack coins for an order…', () => RMS.UI.packFromChest(he)));
        if (he && he.type !== 'smallchest') acts.push(act(`Store ${name(he).split(' (')[0].toLowerCase()}`, () => { E.store(he, ck); RMS.hands.setPose('empty'); }));
        if (!he) acts.push(act('Open chest', () => { RMS.audio.play('chest'); RMS.UI.chest(ck); }));
        break;
      }
      case 'delivery':
        if (he && he.type === 'box') { if (he.p.sealed) acts.push(act('Hand the order to the courier', () => RMS.B.deliver(he))); else acts.push(act('Hand over', null, 'Seal the box at the packaging station first')); }
        else info.push('Bring sealed delivery boxes here', 'Purchases arrive on the GOODS IN pallet');
        break;
      case 'ledger': acts.push(act('Open the order ledger', () => { RMS.audio.play('page'); RMS.UI.ledger(RMS.Tut.quotesLocked() ? 'letters' : 'quotes'); })); info.push(`${g.quotes.length} quotation(s) · ${g.active.length} active order(s)`); break;
      case 'tray': acts.push(act('Read correspondence', () => { RMS.audio.play('page'); RMS.UI.ledger('letters'); })); { const un = g.letters.filter(l => !l.read).length; info.push(un ? `${un} unread letter(s)` : 'No new letters'); } break;
    }
    if (he && !acts.length && !['delivery', 'gauge', 'scales'].includes(key)) info.push('Nothing to do here with ' + name(he).toLowerCase());
    return { title, info, acts };
  };

  // ---------- pouring & blanks ----------
  ST.pour = (cru, mould) => {
    const n = Math.min(D.MOULD_CAV - mould.p.n, Math.floor(cru.p.g / D.BLANK_G + 1e-6)); if (n <= 0) return;
    const sh = cru.p.temp - D.METALS[cru.p.metal].melt; const pq = sh >= 80 ? 1 : 0.6 + 0.4 * Math.max(0, sh) / 80;
    RMS.UI.busy(true); RMS.hands.pour = 0.01; RMS.audio.play('pour');
    const start = mould.p.n; let t = 0;
    const iv = setInterval(() => {
      t += 0.1; RMS.hands.pour = Math.min(1, t * 2);
      const k = Math.min(n, Math.floor(t / 1.4 * n + 0.5)); mould.p.n = start + k; mould.p.metal = cru.p.metal; mould.p.temp = cru.p.temp; E.refresh(mould);
      if (t >= 1.5) {
        clearInterval(iv); mould.p.n = start + n; mould.p.pq = start ? Math.min(mould.p.pq, pq) : pq; cru.p.g -= n * D.BLANK_G; if (cru.p.g < 0.01) { cru.p.g = 0; cru.p.metal = null; }
        E.refresh(mould); E.refresh(cru); RMS.hands.pour = 0; RMS.UI.busy(false); RMS.audio.play('sizzle');
        toast(`Poured ${n} blank(s)${pq < 0.9 ? ' – metal was barely molten' : ''}. ${cru.p.g > 0 ? Math.round(cru.p.g) + ' g remains in the crucible.' : ''}`);
        RMS.emit('pour', { n });
      }
    }, 100);
  };
  ST.removeBlanks = (mould) => {
    const free = Object.keys(W.slots).filter(k => /^tray\d$/.test(k) && !W.slots[k].occ);
    if (!free.length) { toast('The blank tray is full – clear it first', 'warn'); RMS.audio.play('error'); return; }
    const n = Math.min(free.length, mould.p.n);
    for (let i = 0; i < n; i++) E.spawn('blank', { metal: mould.p.metal, g: D.BLANK_G, pq: mould.p.pq, filed: 0 }, { k: 'slot', s: free[i] });
    mould.p.n -= n; if (!mould.p.n) mould.p.metal = null; E.refresh(mould); RMS.audio.play('coin'); pulse();
    toast(`${n} blank(s) moved to the preparation tray${mould.p.n ? ` (${mould.p.n} left in mould)` : ''}`);
    RMS.emit('blanksRemoved', { n });
  };

  // ---------- per-frame simulation ----------
  let acc = 0;
  ST.update = (dt) => {
    const g = G(), f = g.furnace, up = g.upgrades;
    const target = f.lit && f.fuel > 0 ? 1180 + (f.boost > 0 ? 200 : 0) + (up.bellows ? 80 : 0) : 20;
    const rate = f.lit ? (up.bellows ? 0.09 : 0.065) * (f.boost > 0 ? 1.6 : 1) : 0.02;
    f.temp += (target - f.temp) * (1 - Math.exp(-rate * dt));
    if (f.lit) { f.fuel -= dt * (0.2 + (f.boost > 0 ? 0.25 : 0)); if (f.fuel <= 0) { f.fuel = 0; f.lit = false; toast('The furnace has burned out of fuel', 'warn'); } }
    f.boost = Math.max(0, f.boost - dt); f.pump = Math.max(0, (f.pump || 0) - dt * 2);
    for (const e of E.ents.values()) {
      if (e.type === 'crucible') {
        const inF = e.loc && e.loc.k === 'slot' && e.loc.s === 'furnace';
        const was = isMolten(e); e.p.temp += ((inF ? f.temp : 20) - e.p.temp) * (1 - Math.exp(-(inF ? 0.13 : 0.006) * dt));
        if (!was && isMolten(e)) { RMS.emit('molten', { e }); toast(`The ${D.METALS[e.p.metal].name.toLowerCase()} has melted`); }
        if (was && !isMolten(e) && e.p.g > 0) toast('The metal in the crucible has solidified', 'warn');
      } else if (e.type === 'mould' && e.p.n) { const was = e.p.temp; e.p.temp += (20 - e.p.temp) * (1 - Math.exp(-0.2 * dt)); if (was > 200 && e.p.temp <= 200) { RMS.emit('mouldCool'); toast('The blanks have cooled'); } }
    }
    acc += dt; if (acc > 0.15) { acc = 0; for (const e of E.ents.values()) if (e.type === 'crucible' || (e.type === 'mould' && e.p.n)) E.refresh(e); }
    // visuals
    const fur = W.st.furnace, heat = Math.max(0, Math.min(1, (f.temp - 60) / 1100)), fl = 0.9 + 0.1 * Math.sin(RMS.time * 13) * Math.sin(RMS.time * 7.3);
    fur.glow.mat.color = [0.08 + 1.0 * heat * fl, 0.05 + 0.85 * heat * fl, 0.04 + 0.6 * heat * heat];
    if (fur.embers) { fur.embers.emis = [0.85 * heat * fl, 0.26 * heat * fl, 0.03 * heat]; fur.flameMat.opacity = Math.min(1, heat * 1.4);
      fur.flames.forEach((q, k) => { const w = Math.sin(RMS.time * (9 + k * 1.7) + k * 2.1); q.scl = [0.8 + 0.2 * w, (0.5 + 0.7 * heat) * (0.85 + 0.25 * w), 1]; q.rot[1] = (k - 2) * 0.3 + w * 0.15; }); }
    W.lights[0].col = [1.6 * heat * fl, 0.75 * heat * fl, 0.25 * heat];
    fur.gauge.needle.rot = [0, 0, 2.4 - 4.8 * Math.min(1, f.temp / 1400)];
    fur.hopper.coal.scl = [1, 0.3 + Math.min(1, f.fuel / 100) * 0.9, 1]; fur.hopper.coal.pos[1] = 0.23 + Math.min(1, f.fuel / 100) * 0.04;
    fur.ctl.lever.pos[1] = 0.13 - 0.07 * Math.sin(f.pump * Math.PI); fur.ctl.lever.rot = [0, 0, 0.12 * Math.sin(f.pump * Math.PI)];
    const c = W.candle; if (c) { const k = 0.85 + 0.15 * Math.sin(RMS.time * 17) * Math.sin(RMS.time * 5.1); c.flame.scl = [1, k, 1]; W.lights[1].col = [0.55 * k, 0.38 * k, 0.2 * k]; }
    RMS.audio.furnace(f.lit ? 0.35 + heat * 0.5 + (f.boost > 0 ? 0.3 : 0) : 0);
    const bucket = W.st.bucket, r = g.recycle, tot = r.copper + r.silver + r.gold; bucket.pile.visible = tot > 0.5; if (tot > 0.5) { const m = Object.keys(r).sort((a, b) => r[b] - r[a])[0]; bucket.pile.mat = M.metalMat[m]; bucket.pile.scl = [Math.min(1, 0.5 + tot / 400), 0.35, Math.min(1, 0.5 + tot / 400)]; }
    // scales beam reacts to coin on pad
    const sc = W.st.scales; sc.beam.rot[2] += ((W.slots['insp.pad'].occ ? 0.12 : 0) + Math.sin(RMS.time * 2) * 0.01 - sc.beam.rot[2]) * Math.min(1, dt * 4);
    for (const p of sc.pans) p.rot[2] = -sc.beam.rot[2];
    // chest lids
    for (const [k, ch] of [['raw', W.st.rawChest], ['fin', W.st.finChest]]) { const open = RMS.UI.openChest === k ? -1.1 : 0; ch.lid.rot[0] += (open - ch.lid.rot[0]) * Math.min(1, dt * 8); }
  };
})();

