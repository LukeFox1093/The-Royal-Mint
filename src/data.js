// ===== Game data & constants =====
(function () {
  const D = RMS.D = {};
  D.VERSION = '0.2.2';
  D.METALS = {
    copper: { name: 'Copper', melt: 1085, perGram: 0.12, desc: 'Inexpensive and suitable for basic coins' },
    silver: { name: 'Silver', melt: 962, perGram: 0.6, desc: 'More valuable and used for higher-value orders' },
    gold: { name: 'Gold', melt: 1064, perGram: 3.0, desc: 'Expensive and used for prestigious orders' },
  };
  D.INGOT_G = 100; D.BLANK_G = 8; D.CRUCIBLE_CAP = 200; D.MOULD_CAV = 6;
  D.QCLASS = [[95, 'Masterwork'], [80, 'Fine'], [60, 'Standard'], [40, 'Poor'], [0, 'Defective']];
  D.qclass = q => D.QCLASS.find(([t]) => q >= t)[1];
  D.CUR = 'ƒ'; // florins
  D.fmt = n => n === Infinity ? 'Unlimited' : (Math.round(n * 10) / 10).toFixed(n % 1 ? 1 : 0) + ' ' + D.CUR;
  D.CUSTOMERS = [
    { name: 'Master Tobin Hale', type: 'Merchant', title: 'Grain merchant of Brackwater', tier: 0 },
    { name: 'Widow Marjory Pell', type: 'Merchant', title: 'Cloth trader, Wool Street', tier: 0 },
    { name: 'Aldric Venn', type: 'Merchant', title: 'Spice importer', tier: 1 },
    { name: 'Lady Isolde of Harrowmere', type: 'Noble', title: 'of Harrowmere Hall', tier: 2 },
    { name: 'Lord Cedric Ashby', type: 'Noble', title: 'Lord of Ashby Vale', tier: 2 },
    { name: 'Worshipful Guild of Chandlers', type: 'Guild', title: 'Guildhall, Market Row', tier: 1 },
    { name: 'Company of Ironmongers', type: 'Guild', title: 'Smiths\' Lane', tier: 1 },
    { name: 'House Corvell Counting-House', type: 'Bank', title: 'Moneylenders, Bridge Gate', tier: 2 },
    { name: 'Aldermen of Brackwater', type: 'Town council', title: 'Brackwater Moot Hall', tier: 1 },
    { name: 'Abbey of St. Wendreth', type: 'Religious institution', title: 'Brother Anselm, Almoner', tier: 1 },
    { name: 'Sir Edric Vane', type: 'Royal representative', title: 'Clerk to the Royal Treasurer', tier: 3 },
  ];
  D.CATALOGUE = [
    { id: 'ing_copper', name: 'Copper ingot (100 g)', price: 12, spawn: ['ingot', { metal: 'copper', g: 100 }], cat: 'Metals' },
    { id: 'ing_silver', name: 'Silver ingot (100 g)', price: 60, spawn: ['ingot', { metal: 'silver', g: 100 }], cat: 'Metals' },
    { id: 'ing_gold', name: 'Gold ingot (100 g)', price: 300, spawn: ['ingot', { metal: 'gold', g: 100 }], cat: 'Metals' },
    { id: 'fuel', name: 'Charcoal sack (fuel ×25)', price: 6, spawn: ['fuel', { units: 25 }], cat: 'Supplies' },
    { id: 'box', name: 'Wooden delivery box', price: 3, spawn: ['box', {}], cat: 'Supplies' },
    { id: 'hammer', name: 'Minting hammer', price: 15, spawn: ['hammer', { cond: 1 }], cat: 'Tools' },
    { id: 'tongs', name: 'Crucible tongs', price: 12, spawn: ['tongs', {}], cat: 'Tools' },
    { id: 'crucible', name: 'Clay-graphite crucible', price: 20, spawn: ['crucible', {}], cat: 'Tools' },
    { id: 'mould', name: 'Six-cavity coin mould', price: 30, spawn: ['mould', {}], cat: 'Tools' },
    { id: 'smallchest', name: 'Small storage chest', price: 25, spawn: ['smallchest', {}], cat: 'Tools' },
    ...['crown', 'lion', 'shield', 'castle', 'guild', 'dragon', 'portrait', 'swords'].map(d => ({ id: 'die_' + d, name: 'Coin die set: ' + RMS.models.designName[d], price: 40, spawn: ['dieset', { design: d, cond: 1 }], cat: 'Coin dies' })),
    { id: 'up_bellows', name: 'Upgrade: double-action bellows (faster heating)', price: 90, upgrade: 'bellows', cat: 'Upgrades' },
    { id: 'up_anvil', name: 'Upgrade: hardened anvil plate (easier alignment)', price: 120, upgrade: 'anvil', cat: 'Upgrades' },
    { id: 'up_files', name: 'Upgrade: fine file set (better blank preparation)', price: 60, upgrade: 'files', cat: 'Upgrades' },
  ];
  D.ITEMNAME = (e) => {
    const p = e.p, mn = p.metal ? D.METALS[p.metal].name : '';
    switch (e.type) {
      case 'ingot': return `${mn} ingot (${Math.round(p.g)} g)`;
      case 'scrap': return `${mn} scrap (${Math.round(p.g)} g)`;
      case 'crucible': return p.g > 0 ? `Crucible – ${Math.round(p.g)} g ${mn}` : 'Crucible (empty)';
      case 'tongs': return 'Tongs';
      case 'hammer': return `Hammer (${Math.round(p.cond * 100)}% condition)`;
      case 'dieset': return `Coin die set – ${RMS.models.designName[p.design]}`;
      case 'blank': return `${mn} coin blank`;
      case 'coin': return `${mn} ${RMS.models.designName[p.design]} coin`;
      case 'box': return p.sealed ? 'Sealed delivery box' : `Delivery box (${p.coins.length} coins)`;
      case 'fuel': return 'Charcoal sack';
      case 'mould': return 'Coin mould';
      case 'doc': return 'Order document';
      case 'smallchest': return `Small chest (${p.items.length} items)`;
    }
    return e.type;
  };
})();

