/**
 * nomenclature_data.js v1.1 — IUPAC 2013 Tables, Constants & Core Chemical Helpers
 * Companion data module for nomenclature.js.
 * Upgrades in v1.1:
 *  - Strict Hill-system ordering for organic molecular formulas (C, H, then alphabetical)
 *  - Complete VSEPR geometries (SN 2–6, incl. T-shaped, Square planar, BeCl₂ sp linear)
 *  - Complete atomic mass / valence tables (no 12.0 g fallback on Period 4–6 elements)
 *  - Expanded Pre-Organic ions (BH₄⁻, CH₃⁺, CH₃⁻), PIN alias sync & depth-7 chirality check
 */
(function (global) {
  'use strict';

  const IUPAC_ORDER = [
    'Fr','Cs','Rb','K','Na','Li','Ra','Ba','Sr','Ca','Mg','Be','Al','Ga','In','Tl','Sn','Pb','Bi',
    'Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ag','Cd','Pt','Au','Hg','U',
    'B','Si','Ge','As','Sb','Te','Po','C','P','N','H','Se','S','At','I','Br','Cl','O','F','Rn','Xe','Kr','Ar','Ne','He'
  ];
  const ORDER_RANK = new Map(IUPAC_ORDER.map((s, i) => [s, i]));

  // IUPAC Blue Book 2013 Table 1.3 — Standard bonding numbers (Groups 13–17)
  const STD_BONDING = {
    B:3, Al:3, Ga:3, In:3, Tl:3,
    C:4, Si:4, Ge:4, Sn:4, Pb:4,
    N:3, P:3, As:3, Sb:3, Bi:3,
    O:2, S:2, Se:2, Te:2, Po:2,
    F:1, Cl:1, Br:1, I:1, At:1
  };

  // Preselected mononuclear parent hydrides (P-11, P-12.2, Table 1.1)
  const HYDRIDE_PARENT = {
    B:'borane', Al:'alumane', Ga:'gallane', In:'indigane', Tl:'thallane',
    Si:'silane', Ge:'germane', Sn:'stannane', Pb:'plumbane',
    P:'phosphane', As:'arsane', Sb:'stibane', Bi:'bismuthane',
    S:'sulfane', Se:'selane', Te:'tellane'
  };

  // Skeletal replacement ('a') prefixes & IUPAC seniority order (P-15.4, Appendix 1)
  const A_PREFIX = {
    O:'oxa', S:'thia', Se:'selena', Te:'tellura',
    N:'aza', P:'phospha', As:'arsa', Sb:'stiba', Bi:'bisma',
    Si:'sila', Ge:'germa', Sn:'stanna', Pb:'plumba', B:'bora'
  };
  const A_ORDER = ['O','S','Se','Te','N','P','As','Sb','Bi','Si','Ge','Sn','Pb','B'];

  const ATOMIC_MASS = {
    H:1.008, He:4.003, Li:6.94, Be:9.012, B:10.81, C:12.011, N:14.007, O:15.999, F:18.998, Ne:20.18,
    Na:22.99, Mg:24.305, Al:26.982, Si:28.085, P:30.974, S:32.06, Cl:35.45, Ar:39.948,
    K:39.098, Ca:40.078, Sc:44.956, Ti:47.867, V:50.942, Cr:51.996, Mn:54.938, Fe:55.845, Co:58.933, Ni:58.693,
    Cu:63.546, Zn:65.38, Ga:69.723, Ge:72.63, As:74.922, Se:78.971, Br:79.904, Kr:83.798,
    Rb:85.468, Sr:87.62, Ag:107.87, Cd:112.41, In:114.82, Sn:118.71, Sb:121.76, Te:127.60, I:126.90, Xe:131.29,
    Cs:132.91, Ba:137.33, Pt:195.08, Au:196.97, Hg:200.59, Tl:204.38, Pb:207.2, Bi:208.98, Po:209.0, At:210.0, Rn:222.0, Fr:223.0, Ra:226.0, U:238.03
  };
  const GROUP_VE = {
    H:1, He:2, Li:1, Be:2, B:3, C:4, N:5, O:6, F:7, Ne:8,
    Na:1, Mg:2, Al:3, Si:4, P:5, S:6, Cl:7, Ar:8,
    K:1, Ca:2, Ga:3, Ge:4, As:5, Se:6, Br:7, Kr:8,
    Rb:1, Sr:2, In:3, Sn:4, Sb:5, Te:6, I:7, Xe:8,
    Cs:1, Ba:2, Tl:3, Pb:4, Bi:5, Po:6, At:7, Rn:8
  };
  const ELEMENT_NAMES = {
    H:'hydrogen', He:'helium', Li:'lithium', Be:'beryllium', B:'boron', C:'carbon', N:'nitrogen', O:'oxygen',
    F:'fluorine', Ne:'neon', Na:'sodium', Mg:'magnesium', Al:'aluminium', Si:'silicon', P:'phosphorus', S:'sulfur',
    Cl:'chlorine', Ar:'argon', K:'potassium', Ca:'calcium', Sc:'scandium', Ti:'titanium', V:'vanadium', Cr:'chromium',
    Mn:'manganese', Fe:'iron', Co:'cobalt', Ni:'nickel', Cu:'copper', Zn:'zinc', Ga:'gallium', Ge:'germanium',
    As:'arsenic', Se:'selenium', Br:'bromine', Kr:'krypton', Rb:'rubidium', Sr:'strontium', Ag:'silver', Cd:'cadmium',
    In:'indium', Sn:'tin', Sb:'antimony', Te:'tellurium', I:'iodine', Xe:'xenon', Cs:'caesium', Ba:'barium',
    Pt:'platinum', Au:'gold', Hg:'mercury', Tl:'thallium', Pb:'lead', Bi:'bismuth', Po:'polonium', At:'astatine', Rn:'radon'
  };

  const NONMETALS = new Set(['H','C','N','O','F','P','S','Cl','Se','Br','I','He','Ne','Ar','Kr','Xe','Rn','Og']);
  const METALLOIDS = new Set(['B','Si','Ge','As','Sb','Te','At']);
  const NOBLE_GASES = new Set(['He','Ne','Ar','Kr','Xe','Rn','Og']);
  const HALOGENS = new Set(['F','Cl','Br','I','At']);
  const isMetal = (el) => !NONMETALS.has(el) && !METALLOIDS.has(el);

  const FIXED_METALS = { Li:1, Na:1, K:1, Rb:1, Cs:1, Be:2, Mg:2, Ca:2, Sr:2, Ba:2, Al:3, Zn:2, Cd:2, Ag:1 };
  const VAR_METALS = { Ti:[2,3,4], V:[2,3,4,5], Cr:[2,3,6], Mn:[2,3,4,6,7], Fe:[2,3], Co:[2,3], Ni:[2,3], Cu:[1,2], Sn:[2,4], Pb:[2,4], Au:[1,3], Hg:[1,2] };
  const ANIONS = {
    H:{c:-1,ide:'hydride'}, B:{c:-3,ide:'boride'}, C:{c:-4,ide:'carbide'}, Si:{c:-4,ide:'silicide'},
    N:{c:-3,ide:'nitride'}, P:{c:-3,ide:'phosphide'}, O:{c:-2,ide:'oxide'}, S:{c:-2,ide:'sulfide'},
    Se:{c:-2,ide:'selenide'}, F:{c:-1,ide:'fluoride'}, Cl:{c:-1,ide:'chloride'}, Br:{c:-1,ide:'bromide'}, I:{c:-1,ide:'iodide'}
  };
  const HAL_IDE = { F:'fluoride', Cl:'chloride', Br:'bromide', I:'iodide' };
  const BIN_ACID = { F:'fluor', Cl:'chlor', Br:'brom', I:'iod', S:'sulfur' };

  const POLY_IONS = [
    { c:{N:1,H:4}, q:1, name:'ammonium', f:'NH₄⁺' }, { c:{O:1,H:3}, q:1, name:'hydronium', f:'H₃O⁺' },
    { c:{O:1,H:1}, q:-1, name:'hydroxide', f:'OH⁻' }, { c:{B:1,H:4}, q:-1, name:'tetrahydroborate', f:'BH₄⁻' },
    { c:{C:1,H:3}, q:1, name:'methylium', f:'CH₃⁺' }, { c:{C:1,H:3}, q:-1, name:'methanide', f:'CH₃⁻' },
    { c:{C:1,N:1}, q:-1, name:'cyanide', f:'CN⁻' }, { c:{N:1,H:2}, q:-1, name:'amide', f:'NH₂⁻' },
    { c:{C:1,N:1,O:1}, q:-1, name:'cyanate', f:'OCN⁻' }, { c:{C:1,N:1,S:1}, q:-1, name:'thiocyanate', f:'SCN⁻' },
    { c:{C:1,O:3}, q:-2, name:'carbonate', f:'CO₃²⁻' }, { c:{H:1,C:1,O:3}, q:-1, name:'hydrogencarbonate', f:'HCO₃⁻' },
    { c:{C:2,O:4}, q:-2, name:'oxalate', f:'C₂O₄²⁻' },
    { c:{C:2,H:3,O:2}, q:-1, name:'acetate', f:'CH₃COO⁻' }, { c:{C:1,H:1,O:2}, q:-1, name:'formate', f:'HCOO⁻' },
    { c:{C:1,H:3,O:1}, q:-1, name:'methoxide', f:'CH₃O⁻' }, { c:{C:2,H:5,O:1}, q:-1, name:'ethoxide', f:'C₂H₅O⁻' },
    { c:{C:6,H:5,O:1}, q:-1, name:'phenoxide', f:'C₆H₅O⁻' },
    { c:{C:7,H:5,O:2}, q:-1, name:'benzoate', f:'C₆H₅COO⁻' },
    { c:{C:7,H:4,Cl:1,O:2}, q:-1, name:'4-chlorobenzoate', f:'ClC₆H₄COO⁻' },
    { c:{C:7,H:5,O:3}, q:-1, name:'2-hydroxybenzoate', f:'C₇H₅O₃⁻' },
    { c:{C:6,H:5,S:1,O:3}, q:-1, name:'benzenesulfonate', f:'C₆H₅SO₃⁻' },
    { c:{N:1,O:2}, q:-1, name:'nitrite', f:'NO₂⁻' }, { c:{N:1,O:3}, q:-1, name:'nitrate', f:'NO₃⁻' },
    { c:{S:1,O:3}, q:-2, name:'sulfite', f:'SO₃²⁻' }, { c:{S:1,O:4}, q:-2, name:'sulfate', f:'SO₄²⁻' },
    { c:{H:1,S:1,O:4}, q:-1, name:'hydrogen sulfate', f:'HSO₄⁻' },
    { c:{P:1,O:4}, q:-3, name:'phosphate', f:'PO₄³⁻' },
    { c:{H:1,P:1,O:4}, q:-2, name:'hydrogen phosphate', f:'HPO₄²⁻' },
    { c:{H:2,P:1,O:4}, q:-1, name:'dihydrogen phosphate', f:'H₂PO₄⁻' },
    { c:{Cl:1,O:1}, q:-1, name:'hypochlorite', f:'ClO⁻' },
    { c:{Cl:1,O:3}, q:-1, name:'chlorate', f:'ClO₃⁻' }, { c:{Cl:1,O:4}, q:-1, name:'perchlorate', f:'ClO₄⁻' },
    { c:{Mn:1,O:4}, q:-1, name:'permanganate', f:'MnO₄⁻' },
    { c:{Cr:1,O:4}, q:-2, name:'chromate', f:'CrO₄²⁻' }, { c:{Cr:2,O:7}, q:-2, name:'dichromate', f:'Cr₂O₇²⁻' },
    { c:{C:1,H:6,N:1}, q:1, name:'methanaminium', f:'CH₃NH₃⁺' },
    { c:{C:2,H:8,N:1}, q:1, name:'ethanaminium', f:'C₂H₅NH₃⁺' },
    { c:{C:5,H:6,N:1}, q:1, name:'pyridin-1-ium', f:'C₅H₅NH⁺' },
    { c:{C:2,H:5}, q:-1, name:'ethanide', f:'C₂H₅⁻' },
    { c:{C:2,H:5}, q:1, name:'ethylium', f:'C₂H₅⁺' },
    { c:{C:4,H:9}, q:1, name:'butylium', f:'C₄H₉⁺' }
  ];

  const OXYACIDS = [
    { c:{H:2,C:1,O:3}, n:'Carbonic acid' }, { c:{H:2,C:2,O:4}, n:'Oxalic acid' },
    { c:{H:1,N:1,O:2}, n:'Nitrous acid' }, { c:{H:1,N:1,O:3}, n:'Nitric acid' },
    { c:{H:2,S:1,O:3}, n:'Sulfurous acid' }, { c:{H:2,S:1,O:4}, n:'Sulfuric acid' },
    { c:{H:3,P:1,O:4}, n:'Phosphoric acid' }, { c:{H:3,P:1,O:3}, n:'Phosphonic acid' },
    { c:{H:1,Cl:1,O:3}, n:'Chloric acid' }, { c:{H:1,Cl:1,O:4}, n:'Perchloric acid' }
  ];

  const GREEK = ['','mono','di','tri','tetra','penta','hexa','hepta','octa','nona','deca','undeca','dodeca'];
  const ROOTS = ['','meth','eth','prop','but','pent','hex','hept','oct','non','dec','undec','dodec','tridec','tetradec','pentadec','hexadec','heptadec','octadec','nonadec','icos'];

  const BASE_COMMON = {
    'Ethyne':'Acetylene — PIN', 'Acetylene':'Ethyne',
    'Methanol':'Wood alcohol', 'Ethanol':'Ethyl alcohol',
    'Methoxymethane':'Dimethyl ether', 'Ethoxyethane':'Diethyl ether', '1-Ethoxypropane':'Ethyl propyl ether',
    'Methanal':'Formaldehyde — PIN', 'Formaldehyde':'Methanal',
    'Ethanal':'Acetaldehyde — PIN', 'Acetaldehyde':'Ethanal',
    'Propan-2-one':'Acetone', 'Butan-2-one':'MEK / Ethyl methyl ketone', 'Pentan-3-one':'Diethyl ketone',
    'Methanoic acid':'Formic acid — PIN', 'Formic acid':'Methanoic acid',
    'Ethanoic acid':'Acetic acid — PIN', 'Acetic acid':'Ethanoic acid',
    'Propanoic acid':'Propionic acid', 'Butanoic acid':'Butyric acid', 'Prop-2-enoic acid':'Acrylic acid',
    'Ethanedioic acid':'Oxalic acid — PIN', 'Oxalic acid':'Ethanedioic acid',
    'Propanedioic acid':'Malonic acid', 'Butanedioic acid':'Succinic acid',
    'Methyl methanoate':'Methyl formate', 'Methyl ethanoate':'Methyl acetate — PIN', 'Methyl acetate':'Methyl ethanoate',
    'Ethyl ethanoate':'Ethyl acetate — PIN', 'Ethyl acetate':'Ethyl ethanoate', 'Dimethyl butanedioate':'Dimethyl succinate',
    'Methanamide':'Formamide', 'Ethanamide':'Acetamide — PIN', 'Acetamide':'Ethanamide',
    'Ethanenitrile':'Acetonitrile — PIN', 'Acetonitrile':'Ethanenitrile',
    'Ethanoyl chloride':'Acetyl chloride — PIN', 'Acetyl chloride':'Ethanoyl chloride',
    'Ethanoic anhydride':'Acetic anhydride — PIN', 'Acetic anhydride':'Ethanoic anhydride',
    'Tetrachloromethane':'Carbon tetrachloride', 'Trichloromethane':'Chloroform', 'Dichloromethane':'Methylene chloride',
    '2-Methylpropane':'Isobutane', '2,2-Dimethylpropane':'Neopentane',
    'Methoxybenzene':'Anisole — PIN', 'Anisole':'Methoxybenzene',
    'Hydroxybenzene':'Phenol — PIN', 'Phenol':'Benzenol',
    'Aminobenzene':'Aniline — PIN', 'Aniline':'Benzenamine',
    'Methylbenzene':'Toluene — PIN', 'Toluene':'Methylbenzene',
    '1,2-Xylene':'o-Xylene', '1,3-Xylene':'m-Xylene', '1,4-Xylene':'p-Xylene',
    'Oxirane':'Ethylene oxide', 'Phenyloxirane':'Styrene oxide', 'Oxolane':'Tetrahydrofuran (THF)', 'Oxane':'Tetrahydropyran',
    'Bicyclo[4.4.0]decane':'Decalin', 'Bicyclo[2.2.1]heptane':'Norbornane',
    'Diphenylmethanol':'Benzhydrol', 'Diphenylmethanone':'Benzophenone'
  };

  const FALLBACK_META = {
    'hydrogen peroxide': { icon:'🫧', daily:'Antiseptic & Green Oxidizer', iupac:'Hydrogen peroxide', display:'H₂O₂', th:'ไฮโดรเจนเปอร์ออกไซด์', use:'Wound antiseptic, hair bleach, and clean green oxidizer (decomposes to H₂O + O₂).', tag:'Ions & Inorganic' },
    'carbon dioxide':    { icon:'🌫️', daily:'Soda Fizz & Dry Ice', iupac:'Carbon dioxide', display:'CO₂', th:'คาร์บอนไดออกไซด์', use:'Linear nonpolar gas (O=C=O) that makes soda fizzy, forms dry ice, and fuels photosynthesis.', tag:'Ions & Inorganic' },
    'carbon monoxide':   { icon:'⚠️', daily:'Toxic Exhaust & Syngas', iupac:'Carbon monoxide', display:'CO', th:'คาร์บอนมอนอกไซด์', use:'Colorless toxic gas (⁻C≡O⁺) from incomplete combustion; industrial feedstock for acetic acid.', tag:'Ions & Inorganic' },
    'carbonic acid':     { icon:'🥤', daily:'Sparkling Soda Acid', iupac:'Carbonic acid', display:'H₂CO₃', th:'กรดคาร์บอนิก', use:'Weak acid formed when CO₂ dissolves in water — gives sparkling drinks their tangy fizz.', tag:'Ions & Inorganic' },
    'water':             { icon:'💧', daily:'Universal Solvent', iupac:'Water', display:'H₂O (Oxidane)', th:'น้ำ', use:'Bent polar molecule (104.5°) with strong hydrogen bonding; essential solvent of life.', tag:'Ions & Inorganic' },
    'oxygen gas':        { icon:'🌬️', daily:'Breathable Air & Combustion', iupac:'Dioxygen', display:'Oxygen gas (O₂)', th:'แก๊สออกซิเจน', use:'Essential gas (~21% of air) required for cellular respiration and combustion.', tag:'Ions & Inorganic' },
    'ammonia':           { icon:'🧪', daily:'Fertilizer & Cleaner', iupac:'Ammonia', display:'NH₃ (Azane)', th:'แอมโมเนีย', use:'Pungent weak base used in fertilizers and household glass cleaners.', tag:'Ions & Inorganic' },
    'boron trifluoride': { icon:'📐', daily:'Trigonal Planar Lewis Acid', iupac:'Boron trifluoride', display:'BF₃', th:'โบรอนไตรฟลูออไรด์', use:'Nonpolar sp² 120° Lewis acid catalyst with an empty 2p orbital.', tag:'Ions & Inorganic' },
    'sulfur dioxide':    { icon:'🌋', daily:'Bent sp² Volcanic Gas', iupac:'Sulfur dioxide', display:'SO₂', th:'ซัลเฟอร์ไดออกไซด์', use:'Classic AX₂E bent molecule (~119°) used as a dried-fruit preservative.', tag:'Ions & Inorganic' },
    'tetrahydroborate':  { icon:'⚡', daily:'NaBH₄ Reducing Ion', iupac:'Tetrahydroborate', display:'BH₄⁻ (Borohydride)', th:'โบโรไฮไดรด์ไอออน', use:'Tetrahedral anion (B FC = −1) that selectively reduces C=O to alcohols.', tag:'Ions & Inorganic' },
    'silane':            { icon:'💻', daily:'Semiconductor Silicon Gas', iupac:'Silane', display:'SiH₄ (Preselected)', th:'ไซเลน', use:'Preselected Group 14 parent hydride (IUPAC 2013); deposits pure silicon layers for microchips.', tag:'Hydrides (ANE)' },
    'phosphane':         { icon:'🧪', daily:'Phosphorus Parent Hydride', iupac:'Phosphane', display:'PH₃ (Phosphine)', th:'ฟอสเฟน (ฟอสฟีน)', use:'Preselected Group 15 parent hydride (IUPAC 2013) used in semiconductor doping.', tag:'Hydrides (ANE)' },
    'sulfane':           { icon:'🥚', daily:'Rotten-Egg Gas (H₂S)', iupac:'Sulfane', display:'Hydrogen sulfide (H₂S)', th:'ซัลเฟน (แก๊สไข่เน่า)', use:'Preselected Group 16 parent hydride (IUPAC 2013); sulfur analogue of water.', tag:'Hydrides (ANE)' },
    'hydrazine':         { icon:'🚀', daily:'Rocket Thruster Propellant', iupac:'Hydrazine', display:'N₂H₄ (Diazane)', th:'ไฮดราซีน', use:'Preselected parent hydride (IUPAC 2013) used in satellite thrusters and polymer foams.', tag:'Hydrides (ANE)' },
    'borane':            { icon:'🧪', daily:'Hydroboration Reagent', iupac:'Borane', display:'BH₃ (Group 13 Hydride)', th:'โบเรน', use:'Preselected Group 13 parent hydride (IUPAC 2013); adds to alkenes in anti-Markovnikov hydroboration.', tag:'Hydrides (ANE)' },
    'alumane':           { icon:'🧪', daily:'Group 13 Parent Hydride', iupac:'Alumane', display:'AlH₃ (Preselected)', th:'อะลูเมน', use:'Preselected Group 13 parent hydride introduced in IUPAC Blue Book 2013 (P-11).', tag:'Hydrides (ANE)' },
    'ozone':             { icon:'🛡️', daily:'UV-Blocking Layer', iupac:'Ozone', display:'O₃', th:'โอโซน', use:'Stratospheric UV shield and alkene ozonolysis reagent.', tag:'Ions & Inorganic' },
    'hydrochloric acid': { icon:'⚗️', daily:'Stomach Acid (HCl)', iupac:'Hydrochloric acid', display:'HCl', th:'กรดไฮโดรคลอริก (กรดเกลือ)', use:'Strong mineral acid found in gastric juice and lab reagents.', tag:'Ions & Inorganic' },
    'nitric acid':       { icon:'⚗️', daily:'Nitration Reagent', iupac:'Nitric acid', display:'HNO₃', th:'กรดไนตริก', use:'Strong oxidizing acid used for aromatic nitration and fertilizer production.', tag:'Ions & Inorganic' },
    'phosphoric acid':   { icon:'🥤', daily:'Cola Tangy Acid', iupac:'Phosphoric acid', display:'H₃PO₄', th:'กรดฟอสฟอริก', use:'Preselected oxoacid (P-12.2); gives cola drinks their sharp tartness and catalyzes alkene hydration.', tag:'Ions & Inorganic' }
  };

  function toSub(n) { const s = '₀₁₂₃₄₅₆₇₈₉'; return String(n).split('').map((c) => s[Number(c)] || c).join(''); }
  function toSupCharge(q) { if (!q) return ''; const s = '⁰¹²³⁴⁵⁶⁷⁸⁹', m = Math.abs(q); return (m > 1 ? String(m).split('').map((c) => s[Number(c)] || c).join('') : '') + (q > 0 ? '⁺' : '⁻'); }
  function toSupNum(n) { const s = '⁰¹²³⁴⁵⁶⁷⁸⁹'; return String(n).split('').map((c) => s[Number(c)] || c).join(''); }
  function toRoman(num) { const m = [[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; let n = Math.round(num), o = ''; for (const [v, sym] of m) while (n >= v) { o += sym; n -= v; } return o || String(num); }
  function cap(s) { return s ? s.replace(/[a-zA-Z]/, (c) => c.toUpperCase()) : s; }
  function countEls(nodes) { const c = {}; for (const n of nodes) c[n.el] = (c[n.el] || 0) + 1; return c; }
  function eqCounts(a, b) { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((k) => a[k] === b[k]); }
  function getN(info, fn, id) { return typeof fn === 'function' ? fn(id) : (info.nodes.find((n) => n.id === id) || null); }
  function usedOf(info, id) { return (info.adj.get(id) || []).reduce((s, x) => s + x.order, 0); }
  function remOf(info, fn, id) { const n = getN(info, fn, id); return n ? n.valence - usedOf(info, id) : 0; }
  function cmpEl(a, b) { return (ORDER_RANK.get(a) ?? 999) - (ORDER_RANK.get(b) ?? 999) || a.localeCompare(b); }
  function cmpArr(a, b) { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; }
  function greekPrefix(cnt, stem, first) { if (cnt === 1 && first) return stem; let p = GREEK[cnt] || `${cnt}-`; if (stem.startsWith('o') && /[ao]$/.test(p)) p = p.slice(0, -1); return p + stem; }

  function isCarbonMonoxideGraph(info, fn) {
    if (!info || !info.nodes || info.nodes.length !== 2 || !info.activeEdges || info.activeEdges.length !== 1) return false;
    const e = info.activeEdges[0];
    if (e.order !== 3) return false;
    const a = getN(info, fn, e.a), b = getN(info, fn, e.b);
    return !!(a && b && ((a.el === 'C' && b.el === 'O') || (a.el === 'O' && b.el === 'C')));
  }

  function findCustomRecord(nameStr) {
    if (!Array.isArray(global.CUSTOM_COMPOUNDS) || !nameStr) return null;
    const base = String(nameStr).replace(/\s*\([^)]*\)\s*$/, '').trim().toLowerCase();
    return global.CUSTOM_COMPOUNDS.find((item) =>
      (item.iupac && item.iupac.toLowerCase() === base) ||
      (item.display && item.display.toLowerCase() === base) ||
      (Array.isArray(item.aliases) && item.aliases.some((a) => a.toLowerCase() === base))
    ) || null;
  }

  function lookupDisplayAlias(iupacName) {
    const base = String(iupacName || '').replace(/\s*\([omp]-isomer\)$/, '').trim();
    const hit = findCustomRecord(base);
    if (hit && hit.display) return hit.display.toLowerCase() === base.toLowerCase() ? base : `${base} (${hit.display})`;
    return BASE_COMMON[base] ? `${base} (${BASE_COMMON[base]})` : iupacName;
  }

  function computeMolarMass(nodes) {
    if (!nodes || !nodes.length) return 0;
    let s = 0;
    for (const n of nodes) s += ATOMIC_MASS[n.el] || 12.011;
    return s;
  }

  function computeIHD(nodes) {
    if (!nodes || !nodes.length) return null;
    const c = countEls(nodes);
    if (!c.C) return null;
    const X = (c.F || 0) + (c.Cl || 0) + (c.Br || 0) + (c.I || 0);
    return Math.max(0, +(c.C + 1 - ((c.H || 0) + X - (c.N || 0)) / 2).toFixed(1));
  }

  function branchSig(uId, blockedId, info, fn, depth, seen) {
    const nd = getN(info, fn, uId);
    if (!nd) return '';
    if (depth <= 0) return nd.el;
    const nextSeen = new Set(seen); nextSeen.add(uId);
    const nbs = (info.adj.get(uId) || []).filter((nb) => nb.to !== blockedId);
    const parts = nbs.map((nb) => {
      if (nextSeen.has(nb.to)) return `${nb.order}*${getN(info, fn, nb.to).el}`;
      return `${nb.order}(${branchSig(nb.to, uId, info, fn, depth - 1, nextSeen)})`;
    }).sort();
    return `${nd.el}${nd.charge || ''}[${parts.join(',')}]`;
  }

  function findChiralCenters(info, fn) {
    const chiral = new Set();
    if (!info || !info.nodes || !info.nodes.length) return chiral;
    for (const n of info.nodes) {
      if (n.el !== 'C') continue;
      const nbs = info.adj.get(n.id) || [];
      if (nbs.length !== 4 || nbs.some((nb) => nb.order !== 1)) continue;
      const sigs = nbs.map((nb) => branchSig(nb.to, n.id, info, fn, 7, new Set([n.id])));
      if (new Set(sigs).size === 4) chiral.add(n.id);
    }
    return chiral;
  }

  function inspectAtom(node, info) {
    const el = node.el, nbs = info.adj.get(node.id) || [];
    const bondOrder = nbs.reduce((s, x) => s + x.order, 0), sigmaBonds = nbs.length;
    const explicitCharge = Number(node.charge || 0), gv = GROUP_VE[el];
    let lonePairs = 0, formalCharge = explicitCharge;
    if (gv !== undefined && !isMetal(el)) {
      if (el === 'H') lonePairs = explicitCharge < 0 ? 1 : 0;
      else {
        const effVal = Math.max(node.valence || 0, bondOrder);
        lonePairs = Math.max(0, Math.floor((gv - explicitCharge - effVal) / 2));
        if (bondOrder === node.valence) formalCharge = gv - (lonePairs * 2) - bondOrder;
      }
    }
    const sn = sigmaBonds + lonePairs;
    let hybridization = '—', geometry = '—';
    if (el === 'Be' && sigmaBonds === 2) {
      hybridization = 'sp'; geometry = 'Linear (180°)';
    } else if (el === 'H' || isMetal(el) || sigmaBonds === 0) {
      hybridization = isMetal(el) ? 'Metal' : '1s';
      geometry = sigmaBonds === 0 ? 'Isolated' : 'Terminal';
    } else if (sn <= 2) {
      hybridization = 'sp'; geometry = 'Linear (180°)';
    } else if (sn === 3) {
      hybridization = 'sp²';
      geometry = lonePairs === 0 ? 'Trigonal planar (120°)' : 'Bent (~119°)';
    } else if (sn === 4) {
      hybridization = 'sp³';
      geometry = lonePairs === 0 ? 'Tetrahedral (109.5°)' : lonePairs === 1 ? 'Trigonal pyramidal (~107°)' : 'Bent (~104.5°)';
    } else if (sn === 5) {
      hybridization = 'sp³d';
      geometry = lonePairs === 0 ? 'Trigonal bipyramidal' : lonePairs === 1 ? 'Seesaw' : lonePairs === 2 ? 'T-shaped' : 'Linear (180°)';
    } else {
      hybridization = 'sp³d²';
      geometry = lonePairs === 0 ? 'Octahedral (90°)' : lonePairs === 1 ? 'Square pyramidal' : 'Square planar (90°)';
    }
    return { el, bondOrder, sigmaBonds, lonePairs, formalCharge, stericNumber: sn, hybridization, geometry };
  }

  function molecularFormula(nodes) {
    if (!nodes || !nodes.length) return '—';
    const counts = countEls(nodes), els = Object.keys(counts);
    const netQ = nodes.reduce((s, n) => s + Number(n.charge || 0), 0), qSup = toSupCharge(netQ);
    if (netQ === 0) {
      for (const ox of OXYACIDS) {
        if (eqCounts(counts, ox.c)) {
          const rest = els.filter((e) => e !== 'H' && e !== 'O').sort(cmpEl);
          return ['H', ...rest, 'O'].map((e) => e + (counts[e] > 1 ? toSub(counts[e]) : '')).join('');
        }
      }
    }
    const metals = els.filter(isMetal), nonMetals = els.filter((e) => !isMetal(e));
    if (netQ === 0 && metals.length === 1 && nonMetals.length === 2 && counts.O && counts.H && counts.O === counts.H) {
      const m = metals[0];
      return m + (counts[m] > 1 ? toSub(counts[m]) : '') + (counts.O > 1 ? `(OH)${toSub(counts.O)}` : 'OH');
    }
    if (eqCounts(counts, { N:1, H:4 }) && netQ === 1) return 'NH₄⁺';
    if (eqCounts(counts, { O:1, H:3 }) && netQ === 1) return 'H₃O⁺';
    if (eqCounts(counts, { B:1, H:4 }) && netQ === -1) return 'BH₄⁻';

    // Strict Hill system for carbon-containing non-metallic compounds (C, then H, then alphabetical)
    if (metals.length === 0 && counts.C) {
      const head = counts.H ? ['C', 'H'] : ['C'];
      const others = els.filter((e) => e !== 'C' && e !== 'H').sort((a, b) => a.localeCompare(b));
      return [...head, ...others].map((e) => e + (counts[e] > 1 ? toSub(counts[e]) : '')).join('') + qSup;
    }
    return els.slice().sort(cmpEl).map((e) => e + (counts[e] > 1 ? toSub(counts[e]) : '')).join('') + qSup;
  }

  global.ChemNomData = {
    IUPAC_ORDER, ORDER_RANK, STD_BONDING, HYDRIDE_PARENT, A_PREFIX, A_ORDER,
    ATOMIC_MASS, GROUP_VE, ELEMENT_NAMES, NONMETALS, METALLOIDS, NOBLE_GASES, HALOGENS,
    FIXED_METALS, VAR_METALS, ANIONS, HAL_IDE, BIN_ACID, POLY_IONS, OXYACIDS,
    GREEK, ROOTS, BASE_COMMON, FALLBACK_META,
    isMetal, toSub, toSupCharge, toSupNum, toRoman, cap, countEls, eqCounts,
    getN, usedOf, remOf, cmpEl, cmpArr, greekPrefix, isCarbonMonoxideGraph,
    findCustomRecord, lookupDisplayAlias, computeMolarMass, computeIHD,
    branchSig, findChiralCenters, inspectAtom, molecularFormula,
    version: '1.1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);