/**
 * nomenclature.js v3.3 — Modular Chemistry Nomenclature, Acidity & Stereochemistry Engine
 * Reads custom names, daily-life icons, Thai labels & uses from compounds.js (window.CUSTOM_COMPOUNDS).
 * New in v3.3:
 *  - lookupCompoundMeta() returns icon, daily, th, use & tag for Sidebar Daily-Life cards
 *  - 1° / 2° / 3° Alcohol & Amine auto-classification in Functional Group chips
 *  - Acidity (pKₐ) estimator & Cis/Trans Eligibility Checker
 */
(function (global) {
  'use strict';

  const IUPAC_ORDER = [
    'Fr','Cs','Rb','K','Na','Li','Ra','Ba','Sr','Ca','Mg','Be','Al','Ga','In','Sn','Pb','Bi',
    'Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ag','Cd','Pt','Au','Hg','U',
    'B','Si','Ge','As','Sb','Te','C','P','N','H','Se','S','At','I','Br','Cl','O','F','Rn','Xe','Kr','Ar','Ne','He'
  ];
  const ORDER_RANK = new Map(IUPAC_ORDER.map((s, i) => [s, i]));

  const ATOMIC_MASS = {
    H:1.008, He:4.003, Li:6.94, Be:9.012, B:10.81, C:12.011, N:14.007, O:15.999, F:18.998, Ne:20.18,
    Na:22.99, Mg:24.305, Al:26.982, Si:28.085, P:30.974, S:32.06, Cl:35.45, Ar:39.948,
    K:39.098, Ca:40.078, Ti:47.867, Cr:51.996, Mn:54.938, Fe:55.845, Co:58.933, Ni:58.693,
    Cu:63.546, Zn:65.38, As:74.922, Se:78.971, Br:79.904, Ag:107.87, Sn:118.71, I:126.90, Ba:137.33, Pt:195.08, Au:196.97, Hg:200.59, Pb:207.2
  };
  const GROUP_VE = {
    H:1, He:2, Li:1, Be:2, B:3, C:4, N:5, O:6, F:7, Ne:8,
    Na:1, Mg:2, Al:3, Si:4, P:5, S:6, Cl:7, Ar:8, K:1, Ca:2, Ga:3, Ge:4, As:5, Se:6, Br:7, Kr:8, I:7
  };
  const ELEMENT_NAMES = {
    H:'hydrogen', He:'helium', Li:'lithium', Be:'beryllium', B:'boron', C:'carbon', N:'nitrogen', O:'oxygen',
    F:'fluorine', Ne:'neon', Na:'sodium', Mg:'magnesium', Al:'aluminum', Si:'silicon', P:'phosphorus', S:'sulfur',
    Cl:'chlorine', Ar:'argon', K:'potassium', Ca:'calcium', Ti:'titanium', Cr:'chromium', Mn:'manganese',
    Fe:'iron', Co:'cobalt', Ni:'nickel', Cu:'copper', Zn:'zinc', Br:'bromine', Ag:'silver', Sn:'tin', I:'iodine', Ba:'barium', Au:'gold', Hg:'mercury', Pb:'lead'
  };
  const NONMETALS = new Set(['H','C','N','O','F','P','S','Cl','Se','Br','I','He','Ne','Ar','Kr','Xe','Rn','Og']);
  const METALLOIDS = new Set(['B','Si','Ge','As','Sb','Te','At']);
  const NOBLE_GASES = new Set(['He','Ne','Ar','Kr','Xe','Rn','Og']);
  const HALOGENS = new Set(['F','Cl','Br','I','At']);
  const isMetal = (el) => !NONMETALS.has(el) && !METALLOIDS.has(el);

  const FIXED_METALS = { Li:1,Na:1,K:1,Rb:1,Cs:1, Be:2,Mg:2,Ca:2,Sr:2,Ba:2, Al:3, Zn:2,Cd:2,Ag:1 };
  const VAR_METALS = { Ti:[2,3,4], Cr:[2,3,6], Mn:[2,3,4,6,7], Fe:[2,3], Co:[2,3], Ni:[2,3], Cu:[1,2], Sn:[2,4], Pb:[2,4], Au:[1,3], Hg:[1,2] };
  const ANIONS = {
    H:{c:-1,ide:'hydride'}, B:{c:-3,ide:'boride'}, C:{c:-4,ide:'carbide'}, Si:{c:-4,ide:'silicide'},
    N:{c:-3,ide:'nitride'}, P:{c:-3,ide:'phosphide'}, O:{c:-2,ide:'oxide'}, S:{c:-2,ide:'sulfide'},
    F:{c:-1,ide:'fluoride'}, Cl:{c:-1,ide:'chloride'}, Br:{c:-1,ide:'bromide'}, I:{c:-1,ide:'iodide'}
  };
  const BIN_ACID = { F:'fluor', Cl:'chlor', Br:'brom', I:'iod', S:'sulfur' };
  const POLY_IONS = [
    { c:{N:1,H:4}, q:1, name:'ammonium', f:'NH₄⁺' }, { c:{O:1,H:3}, q:1, name:'hydronium', f:'H₃O⁺' },
    { c:{O:1,H:1}, q:-1, name:'hydroxide', f:'OH⁻' }, { c:{C:1,N:1}, q:-1, name:'cyanide', f:'CN⁻' },
    { c:{C:1,O:3}, q:-2, name:'carbonate', f:'CO₃²⁻' }, { c:{H:1,C:1,O:3}, q:-1, name:'bicarbonate', f:'HCO₃⁻' },
    { c:{C:2,H:3,O:2}, q:-1, name:'acetate', f:'CH₃COO⁻' }, { c:{C:7,H:5,O:2}, q:-1, name:'benzoate', f:'C₆H₅COO⁻' },
    { c:{C:7,H:4,Cl:1,O:2}, q:-1, name:'p-chlorobenzoate', f:'ClC₆H₄COO⁻' }, { c:{C:7,H:5,O:3}, q:-1, name:'salicylate', f:'C₇H₅O₃⁻' },
    { c:{N:1,O:2}, q:-1, name:'nitrite', f:'NO₂⁻' }, { c:{N:1,O:3}, q:-1, name:'nitrate', f:'NO₃⁻' },
    { c:{S:1,O:3}, q:-2, name:'sulfite', f:'SO₃²⁻' }, { c:{S:1,O:4}, q:-2, name:'sulfate', f:'SO₄²⁻' },
    { c:{P:1,O:4}, q:-3, name:'phosphate', f:'PO₄³⁻' }, { c:{Cl:1,O:3}, q:-1, name:'chlorate', f:'ClO₃⁻' },
    { c:{Cl:1,O:4}, q:-1, name:'perchlorate', f:'ClO₄⁻' }, { c:{Mn:1,O:4}, q:-1, name:'permanganate', f:'MnO₄⁻' }
  ];
  const OXYACIDS = [
    { c:{H:2,C:1,O:3}, n:'Carbonic acid' }, { c:{H:2,C:2,O:4}, n:'Oxalic acid' },
    { c:{H:1,N:1,O:2}, n:'Nitrous acid' }, { c:{H:1,N:1,O:3}, n:'Nitric acid' },
    { c:{H:2,S:1,O:3}, n:'Sulfurous acid' }, { c:{H:2,S:1,O:4}, n:'Sulfuric acid' },
    { c:{H:3,P:1,O:4}, n:'Phosphoric acid' }, { c:{H:1,Cl:1,O:3}, n:'Chloric acid' }, { c:{H:1,Cl:1,O:4}, n:'Perchloric acid' }
  ];
  const GREEK = ['','mono','di','tri','tetra','penta','hexa','hepta','octa','nona','deca','undeca','dodeca'];
  const ROOTS = ['','meth','eth','prop','but','pent','hex','hept','oct','non','dec','undec','dodec','tridec','tetradec','pentadec','hexadec','heptadec','octadec','nonadec','icos'];

  function toSub(n) { const s = '₀₁₂₃₄₅₆₇₈₉'; return String(n).split('').map(c => s[Number(c)] || c).join(''); }
  function toSupCharge(q) { if (!q) return ''; const s = '⁰¹²³⁴⁵⁶⁷⁸⁹', m = Math.abs(q); return (m > 1 ? String(m).split('').map(c => s[Number(c)] || c).join('') : '') + (q > 0 ? '⁺' : '⁻'); }
  function toRoman(num) { const m = [[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; let n = Math.round(num), o = ''; for (const [v, sym] of m) while (n >= v) { o += sym; n -= v; } return o || String(num); }
  function cap(s) { return s ? s.replace(/[a-zA-Z]/, c => c.toUpperCase()) : s; }
  function countEls(nodes) { const c = {}; for (const n of nodes) c[n.el] = (c[n.el] || 0) + 1; return c; }
  function eqCounts(a, b) { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(k => a[k] === b[k]); }
  function getN(info, fn, id) { return typeof fn === 'function' ? fn(id) : (info.nodes.find(n => n.id === id) || null); }
  function usedOf(info, id) { return (info.adj.get(id) || []).reduce((s, x) => s + x.order, 0); }
  function remOf(info, fn, id) { const n = getN(info, fn, id); return n ? n.valence - usedOf(info, id) : 0; }
  function cmpEl(a, b) { return (ORDER_RANK.get(a) ?? 999) - (ORDER_RANK.get(b) ?? 999) || a.localeCompare(b); }
  function greekPrefix(cnt, stem, first) { if (cnt === 1 && first) return stem; let p = GREEK[cnt] || `${cnt}-`; if (stem.startsWith('o') && /[ao]$/.test(p)) p = p.slice(0, -1); return p + stem; }

  const BASE_COMMON = {
    'Ethyne':'Acetylene', 'Methanol':'Wood alcohol', 'Ethanol':'Ethyl alcohol', 'Methoxymethane':'Dimethyl ether',
    'Ethoxyethane':'Diethyl ether', 'Methanal':'Formaldehyde', 'Ethanal':'Acetaldehyde', 'Propanone':'Acetone',
    'Butanone':'MEK', 'Methanoic acid':'Formic acid', 'Ethanoic acid':'Acetic acid', 'Propanoic acid':'Propionic acid',
    'Butanoic acid':'Butyric acid', 'Methyl methanoate':'Methyl formate', 'Methyl ethanoate':'Methyl acetate',
    'Ethyl ethanoate':'Ethyl acetate', 'Methanamide':'Formamide', 'Ethanamide':'Acetamide', 'Ethanenitrile':'Acetonitrile',
    'Trichloromethane':'Chloroform', 'Dichloromethane':'Methylene chloride', '2-Methylpropane':'Isobutane', '2,2-Dimethylpropane':'Neopentane',
    'Bicyclo[4.4.0]decane':'Decalin', 'Bicyclo[2.2.1]heptane':'Norbornane', 'Diphenylmethanol':'Benzhydrol', 'Diphenylmethanone':'Benzophenone'
  };

  function findCustomRecord(nameStr) {
    if (!Array.isArray(global.CUSTOM_COMPOUNDS) || !nameStr) return null;
    const base = String(nameStr).replace(/\s*\([^)]*\)\s*$/, '').trim().toLowerCase();
    return global.CUSTOM_COMPOUNDS.find(item =>
      (item.iupac && item.iupac.toLowerCase() === base) ||
      (item.display && item.display.toLowerCase() === base) ||
      (Array.isArray(item.aliases) && item.aliases.some(a => a.toLowerCase() === base))
    ) || null;
  }

  function lookupDisplayAlias(iupacName) {
    const base = String(iupacName || '').replace(/\s*\([omp]-isomer\)$/, '').trim();
    const hit = findCustomRecord(base);
    if (hit && hit.display) return hit.display.toLowerCase() === base.toLowerCase() ? base : `${base} (${hit.display})`;
    return BASE_COMMON[base] ? `${base} (${BASE_COMMON[base]})` : iupacName;
  }

  function lookupCompoundMeta(info, fn) {
    const nm = commonName(info, fn);
    const rec = findCustomRecord(nm);
    return rec ? {
      icon: rec.icon || '',
      daily: rec.daily || '',
      iupac: rec.iupac,
      display: rec.display || '',
      th: rec.th || '',
      use: rec.use || '',
      tag: rec.tag || ''
    } : null;
  }

  /* =========================================================================
   * 1. MOLAR MASS, IHD, CHIRALITY, CIS/TRANS CHECK, 1°/2°/3° GROUPS & pKa
   * ========================================================================= */
  function computeMolarMass(nodes) {
    if (!nodes || !nodes.length) return 0;
    let s = 0; for (const n of nodes) s += ATOMIC_MASS[n.el] || 12.0; return s;
  }

  function computeIHD(nodes) {
    if (!nodes || !nodes.length) return null;
    const c = countEls(nodes); if (!c.C) return null;
    const X = (c.F || 0) + (c.Cl || 0) + (c.Br || 0) + (c.I || 0);
    return Math.max(0, +(c.C + 1 - ((c.H || 0) + X - (c.N || 0)) / 2).toFixed(1));
  }

  function branchSig(uId, blockedId, info, fn, depth, seen) {
    const nd = getN(info, fn, uId);
    if (!nd) return '';
    if (depth <= 0) return nd.el;
    const nextSeen = new Set(seen); nextSeen.add(uId);
    const nbs = (info.adj.get(uId) || []).filter(nb => nb.to !== blockedId);
    const parts = nbs.map(nb => {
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
      if (nbs.length !== 4 || nbs.some(nb => nb.order !== 1)) continue;
      const sigs = nbs.map(nb => branchSig(nb.to, n.id, info, fn, 5, new Set([n.id])));
      if (new Set(sigs).size === 4) chiral.add(n.id);
    }
    return chiral;
  }

  function checkCisTransEligibility(info, fn) {
    if (!info || !info.nodes || !info.nodes.length) return { possible: false, label: '—' };
    const ringCs = info.nodes.filter(n => n.el === 'C' && info.cycleNodes.has(n.id));
    let aroSet = new Set();
    if (ringCs.length >= 6) {
      const rSet = new Set(ringCs.map(n => n.id));
      if (info.activeEdges.filter(e => rSet.has(e.a) && rSet.has(e.b) && e.order === 2).length >= 3) aroSet = rSet;
    }
    const ccDbls = info.activeEdges.filter(e => {
      if (e.order !== 2) return false;
      const a = getN(info, fn, e.a), b = getN(info, fn, e.b);
      return a && b && a.el === 'C' && b.el === 'C' && !(aroSet.has(a.id) && aroSet.has(b.id));
    });
    if (!ccDbls.length) return { possible: false, label: 'No C=C alkene' };

    for (const e of ccDbls) {
      if (info.cycleNodes.has(e.a) && info.cycleNodes.has(e.b)) continue;
      const nbsA = (info.adj.get(e.a) || []).filter(x => x.to !== e.b);
      const nbsB = (info.adj.get(e.b) || []).filter(x => x.to !== e.a);
      if (nbsA.length !== 2 || nbsB.length !== 2) continue;
      const sigA0 = branchSig(nbsA[0].to, e.a, info, fn, 4, new Set([e.a, e.b]));
      const sigA1 = branchSig(nbsA[1].to, e.a, info, fn, 4, new Set([e.a, e.b]));
      const sigB0 = branchSig(nbsB[0].to, e.b, info, fn, 4, new Set([e.a, e.b]));
      const sigB1 = branchSig(nbsB[1].to, e.b, info, fn, 4, new Set([e.a, e.b]));
      if (sigA0 !== sigA1 && sigB0 !== sigB1) {
        const nm = commonName(info, fn);
        if (/^cis-/i.test(nm)) return { possible: true, label: 'Yes — cis (Z) isomer' };
        if (/^trans-/i.test(nm)) return { possible: true, label: 'Yes — trans (E) isomer' };
        return { possible: true, label: 'Yes — cis/trans possible' };
      }
    }
    return { possible: false, label: 'No (identical groups on C=)' };
  }

  function detectFunctionalGroups(info, fn) {
    if (!info || !info.nodes || !info.nodes.length) return [];
    const found = new Map(), add = (l, cls = '') => { if (!found.has(l)) found.set(l, cls); };
    const getNbs = (id) => (info.adj.get(id) || []).map(nb => ({ id:nb.to, order:nb.order, node:getN(info, fn, nb.to) }));
    const ringCs = info.nodes.filter(n => n.el === 'C' && info.cycleNodes.has(n.id));
    let aroSet = new Set();
    if (ringCs.length >= 6) {
      const rSet = new Set(ringCs.map(n => n.id));
      if (info.activeEdges.filter(e => rSet.has(e.a) && rSet.has(e.b) && e.order === 2).length >= 3) { aroSet = rSet; add('Aromatic Ring', 'aro'); }
    }
    if (info.rings >= 1 && !aroSet.size) add(info.rings >= 2 ? 'Polycyclic Ring' : 'Cycloalkane', 'aro');
    for (const e of info.activeEdges) {
      const a = getN(info, fn, e.a), b = getN(info, fn, e.b);
      if (a.el === 'C' && b.el === 'C') {
        if (e.order === 2 && !(aroSet.has(a.id) && aroSet.has(b.id))) add('Alkene (C=C)');
        if (e.order === 3) add('Alkyne (C≡C)');
      }
    }
    for (const n of info.nodes) {
      const nbs = getNbs(n.id);
      if (HALOGENS.has(n.el)) add(`Halide (–${n.el})`, 'hal');
      if (n.el === 'N') {
        if (nbs.filter(x => x.node.el === 'O').length >= 2) add('Nitro (–NO₂)', 'nit');
        else if (nbs.some(x => x.order === 3 && x.node.el === 'C')) add('Nitrile (–C≡N)', 'nit');
        else if (nbs.some(x => x.node.el === 'C' && getNbs(x.id).some(y => y.order === 2 && y.node.el === 'O'))) add('Amide', 'nit');
        else {
          const cAttached = nbs.filter(x => x.node.el === 'C');
          if (cAttached.length === 1) add(aroSet.has(cAttached[0].id) ? '1° Aromatic Amine' : '1° Amine (RNH₂)', 'nit');
          else if (cAttached.length === 2) add('2° Amine (R₂NH)', 'nit');
          else if (cAttached.length >= 3) add('3° Amine (R₃N)', 'nit');
        }
      }
      if (n.el === 'S' && nbs.some(x => x.node.el === 'H') && nbs.some(x => x.node.el === 'C')) add('Thiol (–SH)', 'nit');
      if (n.el === 'C') {
        const dblO = nbs.find(x => x.order === 2 && x.node.el === 'O'), sglOs = nbs.filter(x => x.order === 1 && x.node.el === 'O');
        const oh = sglOs.find(o => getNbs(o.id).some(y => y.node.el === 'H'));
        const orO = sglOs.find(o => getNbs(o.id).filter(y => y.id !== n.id && y.node.el === 'C').length === 1);
        const cNbs = nbs.filter(x => x.node.el === 'C');
        if (dblO && oh) add('Carboxylic Acid', 'oxy');
        else if (dblO && orO) add('Ester', 'oxy');
        else if (dblO && nbs.some(x => x.node.el === 'N')) add('Amide', 'nit');
        else if (dblO && (nbs.some(x => x.node.el === 'H') || cNbs.length <= 1)) add('Aldehyde', 'oxy');
        else if (dblO && cNbs.length >= 2) add('Ketone', 'oxy');
        else {
          if (oh) {
            if (aroSet.has(n.id)) add('Phenol (Ar–OH)', 'oxy');
            else {
              const degC = cNbs.length;
              add(degC >= 3 ? '3° Alcohol (–OH)' : degC === 2 ? '2° Alcohol (–OH)' : '1° Alcohol (–OH)', 'oxy');
            }
          }
          if (orO && !getNbs(orO.id).some(y => y.node.el === 'C' && getNbs(y.id).some(z => z.order === 2 && z.node.el === 'O'))) add('Ether', 'oxy');
        }
      }
    }
    if (!found.size && info.nodes.some(n => n.el === 'C')) add('Alkane');
    return [...found.entries()].map(([label, cls]) => ({ label, cls }));
  }

  function predictProperties(info, fn) {
    if (!info || !info.nodes || !info.nodes.length) return { polarity:'—', hBond:'—', solubility:'—', bpEst:'—', pKa:'—', cisTrans:'—' };
    const counts = countEls(info.nodes), mw = computeMolarMass(info.nodes);
    const getNbs = (id) => (info.adj.get(id) || []).map(nb => ({ id:nb.to, order:nb.order, node:getN(info, fn, nb.to) }));
    const hasMetal = info.nodes.some(n => isMetal(n.el));
    const netQ = info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0);
    const ct = checkCisTransEligibility(info, fn);

    if (hasMetal || netQ !== 0) {
      return { polarity:'Ionic / Charged', hBond:'Ion–Dipole', solubility:'Water-soluble', bpEst:'Very High (Ionic)', pKa: netQ > 0 ? 'Conjugate Acid' : 'Conjugate Base', cisTrans: ct.label };
    }
    let donors = 0, acceptors = 0;
    for (const n of info.nodes) {
      if (n.el === 'O' || n.el === 'N' || n.el === 'F') {
        acceptors++;
        if (getNbs(n.id).some(x => x.node.el === 'H')) donors++;
      }
    }
    const cCount = counts.C || 0, hetCount = (counts.O || 0) + (counts.N || 0) + (counts.F || 0) + (counts.Cl || 0) + (counts.Br || 0);
    const nm = commonName(info, fn);
    const fgs = detectFunctionalGroups(info, fn).map(x => x.label);
    const isTransSym = /^trans-1,2-dichloroethene/i.test(nm) || /^carbon dioxide/i.test(nm);
    const polar = !isTransSym && (hetCount > 0);
    const hBond = donors > 0 ? `Donor (${donors}) & Acc (${acceptors})` : acceptors > 0 ? `Acceptor (${acceptors})` : 'None (London)';

    let solubility = 'Oil / Nonpolar';
    if (donors > 0 && cCount <= 4) solubility = 'Miscible in H₂O';
    else if ((donors > 0 && cCount <= 7) || (acceptors > 0 && cCount <= 4)) solubility = 'Partial H₂O';
    else if (!polar) solubility = 'Insoluble in H₂O';

    let pKa = 'Neutral (pKₐ > 40)';
    if (/Sulfuric|Nitric|Hydrochloric|Hydrobromic|Hydroiodic/i.test(nm)) pKa = 'Strong Acid (pKₐ < 0)';
    else if (fgs.includes('Carboxylic Acid')) pKa = 'Weak Acid (pKₐ ≈ 4.8)';
    else if (fgs.includes('Phenol (Ar–OH)')) pKa = 'Very Weak Acid (pKₐ ≈ 10)';
    else if (fgs.some(x => /Amine/.test(x)) || nm === 'Ammonia') pKa = 'Weak Base (pKᵦ ≈ 3–4)';
    else if (fgs.some(x => /Alcohol/.test(x)) || eqCounts(counts, { H:2, O:1 })) pKa = 'Neutral (pKₐ ≈ 15–16)';
    else if (fgs.includes('Alkyne (C≡C)')) pKa = 'pKₐ ≈ 25 (Alkyne)';

    let bpC = -170 + Math.sqrt(mw) * 28 + donors * 58 + (acceptors - donors) * 18 + (info.rings * 14);
    if (eqCounts(counts, { H:2, O:1 })) bpC = 100;
    else if (eqCounts(counts, { C:1, H:4 })) bpC = -161;
    else if (eqCounts(counts, { C:2, H:6, O:1 }) && donors > 0) bpC = 78;
    else if (eqCounts(counts, { C:2, H:6, O:1 }) && !donors) bpC = -24;
    else if (eqCounts(counts, { C:6, H:6 })) bpC = 80;
    else if (eqCounts(counts, { C:8, H:18 })) bpC = 125;
    else if (eqCounts(counts, { C:16, H:34 })) bpC = 287;

    const rank = bpC < 25 ? 'Gas' : bpC < 110 ? 'Low-BP' : bpC < 220 ? 'Med-BP' : 'High-BP';
    return {
      polarity: isTransSym ? 'Nonpolar (Sym)' : polar ? (donors > 0 ? 'Strongly Polar' : 'Moderately Polar') : 'Nonpolar',
      hBond, solubility, bpEst: `~${Math.round(bpC)} °C (${rank})`, pKa, cisTrans: ct.label
    };
  }

  /* =========================================================================
   * 2. ATOM ELECTRONIC INSPECTOR & MOLECULAR FORMULA
   * ========================================================================= */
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
    if (el === 'H' || isMetal(el) || sigmaBonds === 0) { hybridization = isMetal(el) ? 'Metal' : '1s'; geometry = sigmaBonds === 0 ? 'Isolated' : 'Terminal'; }
    else if (sn <= 2) { hybridization = 'sp'; geometry = 'Linear (180°)'; }
    else if (sn === 3) { hybridization = 'sp²'; geometry = lonePairs === 0 ? 'Trigonal planar (120°)' : 'Bent (~117°)'; }
    else if (sn === 4) { hybridization = 'sp³'; geometry = lonePairs === 0 ? 'Tetrahedral (109.5°)' : lonePairs === 1 ? 'Trigonal pyramidal' : 'Bent (~104.5°)'; }
    else if (sn === 5) { hybridization = 'sp³d'; geometry = lonePairs === 0 ? 'Trigonal bipyramidal' : 'Seesaw'; }
    else { hybridization = 'sp³d²'; geometry = 'Octahedral (90°)'; }
    return { el, bondOrder, sigmaBonds, lonePairs, formalCharge, stericNumber: sn, hybridization, geometry };
  }

  function molecularFormula(nodes) {
    if (!nodes || !nodes.length) return '—';
    const counts = countEls(nodes), els = Object.keys(counts);
    const netQ = nodes.reduce((s, n) => s + Number(n.charge || 0), 0), qSup = toSupCharge(netQ);
    if (netQ === 0) for (const ox of OXYACIDS) if (eqCounts(counts, ox.c)) {
      const rest = els.filter(e => e !== 'H' && e !== 'O').sort(cmpEl);
      return ['H', ...rest, 'O'].map(e => e + (counts[e] > 1 ? toSub(counts[e]) : '')).join('');
    }
    const metals = els.filter(isMetal), nonMetals = els.filter(e => !isMetal(e));
    if (netQ === 0 && metals.length === 1 && nonMetals.length === 2 && counts.O && counts.H && counts.O === counts.H) {
      const m = metals[0]; return m + (counts[m] > 1 ? toSub(counts[m]) : '') + (counts.O > 1 ? `(OH)${toSub(counts.O)}` : 'OH');
    }
    if (eqCounts(counts, { N:1, H:4 }) && netQ === 1) return 'NH₄⁺';
    if (eqCounts(counts, { O:1, H:3 }) && netQ === 1) return 'H₃O⁺';
    if (metals.length === 0 && counts.C && counts.H) {
      const others = els.filter(e => e !== 'C' && e !== 'H').sort(cmpEl);
      return ['C', 'H', ...others].map(e => e + (counts[e] > 1 ? toSub(counts[e]) : '')).join('') + qSup;
    }
    return els.slice().sort(cmpEl).map(e => e + (counts[e] > 1 ? toSub(counts[e]) : '')).join('') + qSup;
  }

  /* =========================================================================
   * 3. INORGANIC + ORGANIC IUPAC + AROMATIC + POLYCYCLIC NAMING
   * ========================================================================= */
  function matchPolyIon(counts, q) { return POLY_IONS.find(i => i.q === q && eqCounts(counts, i.c)) || null; }
  function nameSingleAtom(n) {
    const el = n.el, base = ELEMENT_NAMES[el] || el, q = Number(n.charge || 0);
    if (NOBLE_GASES.has(el) && q === 0) return `${cap(base)} (noble gas)`;
    if (isMetal(el)) { const c = q > 0 ? q : (FIXED_METALS[el] || n.valence || 2); return `${FIXED_METALS[el] ? cap(base) : `${cap(base)}(${toRoman(c)})`} ion (${el}${toSupCharge(c)})`; }
    if (ANIONS[el]) { const c = q !== 0 ? q : ANIONS[el].c; return `${cap(c < 0 ? ANIONS[el].ide : base)} ion (${el}${toSupCharge(c)})`; }
    return `${cap(base)} atom`;
  }
  function detectPolyatomicIon(info) {
    const counts = countEls(info.nodes), explicitQ = info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0);
    if (info.allSatisfied && explicitQ !== 0) {
      const ex = matchPolyIon(counts, explicitQ);
      return ex ? `${cap(ex.name)} ion (${ex.f})` : `Polyatomic ${explicitQ > 0 ? 'cation' : 'anion'} (${molecularFormula(info.nodes)})`;
    }
    return null;
  }
  function detectIonic(info, fn) {
    const metals = info.nodes.filter(n => isMetal(n.el)), nonMetals = info.nodes.filter(n => !isMetal(n.el));
    if (!metals.length || !nonMetals.length) return null;
    const mEls = [...new Set(metals.map(n => n.el))]; if (mEls.length !== 1) return null;
    const mEl = mEls[0]; if (!nonMetals.every(n => remOf(info, fn, n.id) === 0)) return null;
    const mSet = new Set(metals.map(n => n.id)), nmEdges = info.activeEdges.filter(e => !mSet.has(e.a) && !mSet.has(e.b));
    const nmEls = [...new Set(nonMetals.map(n => n.el))];
    const fmtM = (q) => FIXED_METALS[mEl] ? cap(ELEMENT_NAMES[mEl] || mEl) : `${cap(ELEMENT_NAMES[mEl] || mEl)}(${toRoman(q)})`;
    const okQ = (q) => Number.isInteger(q) && q > 0 && (FIXED_METALS[mEl] ? FIXED_METALS[mEl] === q : VAR_METALS[mEl] ? VAR_METALS[mEl].includes(q) : q <= 7);
    if (nmEls.length === 1 && !nmEdges.length) {
      const an = ANIONS[nmEls[0]]; if (!an) return null;
      const tot = nonMetals.length * Math.abs(an.c); if (tot % metals.length !== 0) return null;
      const mQ = tot / metals.length; if (!okQ(mQ) || (FIXED_METALS[mEl] && !info.allSatisfied)) return null;
      return `${fmtM(mQ)} ${an.ide}`;
    }
    return null;
  }
  function detectAcid(info, fn) {
    if (!info.allSatisfied || info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0) !== 0) return null;
    const counts = countEls(info.nodes), els = Object.keys(counts);
    if (!counts.H || els.some(isMetal)) return null;
    if (eqCounts(counts, { H:1, C:1, N:1 })) return 'Hydrocyanic acid (HCN)';
    if (els.length === 2) { const o = els.find(e => e !== 'H'); if (BIN_ACID[o] && counts[o] === 1) return `Hydro${BIN_ACID[o]}ic acid`; }
    if (counts.O && !info.activeEdges.some(e => { const a = getN(info,fn,e.a), b = getN(info,fn,e.b); return (a.el==='C'&&b.el==='H')||(a.el==='H'&&b.el==='C'); })) {
      const ox = OXYACIDS.find(o => eqCounts(counts, o.c)); if (ox) return ox.n;
    }
    return null;
  }
  function detectCovalent(info) {
    if (!info.allSatisfied || info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0) !== 0) return null;
    const counts = countEls(info.nodes), els = Object.keys(counts); if (els.some(isMetal)) return null;
    const ex = [{c:{H:2,O:1},n:'Water'},{c:{H:2,O:2},n:'Hydrogen peroxide'},{c:{N:1,H:3},n:'Ammonia'},{c:{C:1,O:1},n:'Carbon monoxide'},{c:{O:3},n:'Ozone'}].find(x => eqCounts(counts, x.c));
    if (ex) return ex.n;
    if (els.length === 1) { const el = els[0], b = ELEMENT_NAMES[el] || el; return counts[el] === 2 ? `${cap(b)} gas` : cap(b); }
    if (els.length === 2 && !(counts.C && counts.H)) {
      const [e1, e2] = els.slice().sort(cmpEl), an = ANIONS[e2]; if (!an) return null;
      return `${cap(greekPrefix(counts[e1], ELEMENT_NAMES[e1] || e1, true))} ${greekPrefix(counts[e2], an.ide, false)}`;
    }
    return null;
  }

  function collectSubtree(start, blocked, adj) {
    const seen = new Set([start]), q = [start];
    while (q.length) { const u = q.shift(); for (const nb of (adj.get(u)||[])) if (nb.to!==blocked && !seen.has(nb.to)) { seen.add(nb.to); q.push(nb.to); } }
    return seen;
  }
  function nameAlkyl(rootC, parentId, cAdj) {
    const set = collectSubtree(rootC, parentId, cAdj), n = set.size;
    if (n === 1) return 'methyl';
    if (n === 2) { const o = [...set].find(x=>x!==rootC), e = cAdj.get(rootC).find(x=>x.to===o); return e&&e.order===2?'ethenyl':e&&e.order===3?'ethynyl':'ethyl'; }
    if (n === 3) return cAdj.get(rootC).filter(x=>set.has(x.to)).length === 2 ? 'isopropyl' : 'propyl';
    if (n === 4) { const d = cAdj.get(rootC).filter(x=>set.has(x.to)).length; return d===3?'tert-butyl':d===2?'sec-butyl':'butyl'; }
    return n <= 20 ? `${ROOTS[n]}yl` : `${n}C-alkyl`;
  }
  function enumeratePaths(cIdList, cAdj, allowed) {
    const paths = []; let steps = 0;
    function dfs(u, path, seen) {
      paths.push(path.slice()); if (++steps > 3500) return;
      for (const nb of (cAdj.get(u)||[])) { if (!allowed.has(nb.to)||seen.has(nb.to)) continue; seen.add(nb.to); path.push(nb.to); dfs(nb.to, path, seen); path.pop(); seen.delete(nb.to); if (steps > 3500) return; }
    }
    for (const s of cIdList.slice().sort((a,b)=>cAdj.get(a).length-cAdj.get(b).length)) { if (steps > 3500) break; dfs(s, [s], new Set([s])); }
    return paths;
  }
  function cmpArr(a, b) { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; }

  function detectAlkeneCisTrans(seq, dblLocants, getNbs, info, fn) {
    if (dblLocants.length !== 1) return '';
    const idx = dblLocants[0] - 1, c1 = getN(info, fn, seq[idx]), c2 = getN(info, fn, seq[idx + 1]);
    if (!c1 || !c2) return '';
    const n1 = getNbs(c1.id).filter(x => x.id !== c2.id && x.node.el !== 'H'), n2 = getNbs(c2.id).filter(x => x.id !== c1.id && x.node.el !== 'H');
    if (n1.length !== 1 || n2.length !== 1) return '';
    const p1 = n1[0].node, p2 = n2[0].node, vx = c2.c - c1.c, vy = c2.r - c1.r;
    const cr1 = vx * (p1.r - c1.r) - vy * (p1.c - c1.c), cr2 = vx * (p2.r - c2.r) - vy * (p2.c - c2.c);
    return (cr1 === 0 || cr2 === 0) ? '' : (cr1 * cr2 > 0 ? 'cis-' : 'trans-');
  }

  function namePolycyclic(info) {
    const counts = countEls(info.nodes), heavy = info.nodes.filter(n => n.el !== 'H'), hIds = heavy.map(n => n.id);
    const dbl = info.activeEdges.filter(e => e.order === 2).length;
    if (eqCounts(counts, {C:10,H:8}) && dbl===5) return { name:'Naphthalene', chainIds:hIds, parts:[{text:'Naphthalene',role:'root',desc:'Fused 6+6 aromatic'}] };
    if (eqCounts(counts, {C:10,H:18}) && !dbl) return { name:'Decahydronaphthalene (Decalin)', chainIds:hIds, parts:[{text:'Decalin',role:'root',desc:'Bicyclo[4.4.0]decane'}] };
    if (eqCounts(counts, {C:12,H:10}) && dbl===6) return { name:'Biphenyl', chainIds:hIds, parts:[{text:'Biphenyl',role:'root',desc:'Two linked benzene rings'}] };
    if (eqCounts(counts, {C:13,H:24,O:1}) && !dbl) return { name:'Dicyclohexylmethanol', chainIds:hIds, parts:[{text:'Dicyclohexyl',role:'prefix',desc:'Two cyclohexyl rings'},{text:'methanol',role:'root',desc:'Central -CH(OH)-'}] };
    if (eqCounts(counts, {C:8,H:7,N:1}) && dbl===4) return { name:'Indole', chainIds:hIds, parts:[{text:'Indole',role:'root',desc:'Fused benzene + pyrrole'}] };
    if (eqCounts(counts, {C:14,H:10}) && dbl===7) return { name:'Anthracene / Phenanthrene', chainIds:hIds, parts:[{text:'Anthracene',role:'root',desc:'3-ring fused aromatic'}] };
    return null;
  }

  function analyzeOrganicIUPAC(info, fn) {
    if (!info.allSatisfied || info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0) !== 0) return null;
    const nodes = info.nodes, cNodes = nodes.filter(n => n.el === 'C');
    if (!cNodes.length || nodes.some(n => isMetal(n.el))) return null;
    if (info.rings >= 2) return namePolycyclic(info);

    const getNbs = (id) => (info.adj.get(id) || []).map(nb => ({ id: nb.to, order: nb.order, node: getN(info, fn, nb.to) }));
    const counts = countEls(nodes);
    const cIds = new Set(cNodes.map(n => n.id)), cAdj = new Map(cNodes.map(n => [n.id, []]));
    for (const e of info.activeEdges) if (cIds.has(e.a) && cIds.has(e.b)) { cAdj.get(e.a).push({ to:e.b, order:e.order }); cAdj.get(e.b).push({ to:e.a, order:e.order }); }

    const ringCarbons = cNodes.filter(n => info.cycleNodes.has(n.id));
    if (ringCarbons.length === 6 && info.rings === 1) {
      const rSet = new Set(ringCarbons.map(n => n.id)), rEdges = info.activeEdges.filter(e => rSet.has(e.a) && rSet.has(e.b));
      if (rEdges.length === 6 && rEdges.filter(e=>e.order===2).length === 3 && rEdges.filter(e=>e.order===1).length === 3) {
        const rOrder = [ringCarbons[0].id]; let prev = -1, cur = ringCarbons[0].id;
        while (rOrder.length < 6) { const nxt = cAdj.get(cur).find(x => rSet.has(x.to) && x.to !== prev); if (!nxt) break; rOrder.push(nxt.to); prev = cur; cur = nxt.to; }
        if (rOrder.length === 6) {
          const classifyAr = (cId, nb) => {
            const el = nb.node.el;
            if (el === 'F') return { name:'fluoro', prio:1 };
            if (el === 'Cl') return { name:'chloro', prio:1 };
            if (el === 'Br') return { name:'bromo', prio:1 };
            if (el === 'I') return { name:'iodo', prio:1 };
            if (el === 'O') {
              const on = getNbs(nb.id).filter(y => y.id !== cId);
              if (on.some(y => y.node.el === 'H')) return { name:'hydroxy', parent:'phenol', prio:6 };
              if (on.length === 1 && on[0].node.el === 'C') {
                const cSub = on[0], cNbs = getNbs(cSub.id).filter(y => y.id !== nb.id);
                if (cNbs.some(y => y.order === 2 && y.node.el === 'O')) return { name: collectSubtree(cSub.id, nb.id, cAdj).size===2 ? 'acetoxy' : 'acyloxy', prio:4 };
                const sz = collectSubtree(cSub.id, nb.id, cAdj).size; return { name:`${ROOTS[sz]||''}oxy`, parent: sz===1 ? 'anisole' : null, prio:3 };
              }
            }
            if (el === 'N') {
              const nn = getNbs(nb.id).filter(y => y.id !== cId);
              if (nn.filter(y => y.node.el === 'O').length === 2) return { name:'nitro', parent:'nitrobenzene', prio:2 };
              if (nn.filter(y => y.node.el === 'H').length === 2) return { name:'amino', parent:'aniline', prio:5 };
              const ac = nn.find(y => y.node.el === 'C' && getNbs(y.id).some(z => z.order === 2 && z.node.el === 'O'));
              if (ac && collectSubtree(ac.id, nb.id, cAdj).size === 2) return { name:'acetamido', isAcetamido:true, prio:8 };
            }
            if (el === 'C') {
              const cn = getNbs(nb.id).filter(y => y.id !== cId), dblO = cn.find(y => y.order===2 && y.node.el==='O'), sglO = cn.find(y => y.order===1 && y.node.el==='O');
              if (dblO && sglO) {
                const oR = getNbs(sglO.id).filter(y => y.id !== nb.id);
                if (oR.some(y => y.node.el === 'H')) return { name:'carboxy', parent:'benzoic acid', isCarboxy:true, prio:10 };
                if (oR.length === 1 && oR[0].node.el === 'C') { const an = nameAlkyl(oR[0].id, sglO.id, cAdj); return { name:`${an}oxycarbonyl`, esterAlkyl:an, parent:'benzoate', prio:9 }; }
              }
              if (cn.some(y => y.order===3 && y.node.el==='N')) return { name:'cyano', parent:'benzonitrile', prio:8 };
              if (dblO && cn.some(y => y.node.el==='H')) return { name:'formyl', parent:'benzaldehyde', prio:7 };
              if (dblO && cn.some(y => y.node.el==='C') && collectSubtree(nb.id, cId, cAdj).size === 2) return { name:'acetyl', parent:'acetophenone', prio:6.5 };
              if (sglO && getNbs(sglO.id).some(y => y.node.el==='H') && collectSubtree(nb.id, cId, cAdj).size === 1) return { name:'hydroxymethyl', parent:'benzyl alcohol', prio:5.5 };
              const alk = nameAlkyl(nb.id, cId, cAdj);
              return { name: alk, parent: alk==='methyl' ? 'toluene' : (alk==='ethenyl' ? 'styrene' : null), prio:3 };
            }
            return { name: el.toLowerCase(), prio:0 };
          };
          const subsByIdx = rOrder.map(cid => getNbs(cid).filter(x => !rSet.has(x.id) && x.node.el !== 'H').map(nb => classifyAr(cid, nb)));
          const allFlat = subsByIdx.flat();
          if (!allFlat.length) return { name:'Benzene (Aromatic Ring)', chainIds:rOrder, parts:[{text:'Benzene', role:'root', desc:'6-carbon aromatic ring'}] };
          if (allFlat.length === 2 && allFlat.every(s => s.isCarboxy)) {
            const idxs = subsByIdx.map((a,i)=>a.length?i:-1).filter(i=>i>=0), d = Math.min((idxs[1]-idxs[0]+6)%6, (idxs[0]-idxs[1]+6)%6);
            return { name: lookupDisplayAlias(`Benzene-1,${d+1}-dicarboxylic acid`), chainIds:rOrder, parts:[{text:'Benzene',role:'root',desc:'Aromatic ring'},{text:`-1,${d+1}-dicarboxylic acid`,role:'suffix',desc:'Two -COOH groups'}] };
          }
          if (allFlat.length === 2 && allFlat.some(s => s.isAcetamido) && allFlat.some(s => s.name === 'hydroxy')) {
            const i1 = subsByIdx.findIndex(a=>a.some(s=>s.isAcetamido)), i2 = subsByIdx.findIndex(a=>a.some(s=>s.name==='hydroxy'));
            if (Math.min((i2-i1+6)%6, (i1-i2+6)%6) === 3) return { name: lookupDisplayAlias('N-(4-Hydroxyphenyl)ethanamide'), chainIds:rOrder, parts:[{text:'N-(4-Hydroxyphenyl)',role:'prefix',desc:'p-Hydroxyphenyl'},{text:'ethanamide',role:'root',desc:'Paracetamol'}] };
          }
          let best = null;
          for (let sh = 0; sh < 6; sh++) {
            const fwd = Array.from({length:6}, (_, k) => (sh + k) % 6), rev = [fwd[0], ...fwd.slice(1).reverse()];
            for (const perm of [fwd, rev]) {
              const at1 = subsByIdx[perm[0]][0]; if (!at1) continue;
              const useP = !!(at1.parent && (at1.prio >= 5 || allFlat.length === 1));
              const pPrio = useP ? at1.prio : 0, pWord = useP ? at1.parent : 'benzene';
              const locs = [], items = [];
              perm.forEach((origI, pos) => subsByIdx[origI].forEach((sb, k) => { if (pos===0 && k===0 && useP) return; locs.push(pos+1); items.push({ loc:pos+1, name:sb.name }); }));
              const sc = { pPrio, locs, items, perm, pWord, at1 };
              if (!best || sc.pPrio > best.pPrio || (sc.pPrio === best.pPrio && cmpArr(sc.locs, best.locs) < 0)) best = sc;
            }
          }
          if (best) {
            const chainIds = best.perm.map(i => rOrder[i]);
            if (!best.items.length) {
              const monoMap = { toluene:'Methylbenzene', phenol:'Hydroxybenzene', aniline:'Aminobenzene', styrene:'Ethenylbenzene', 'benzyl alcohol':'Phenylmethanol' };
              const raw = best.at1.esterAlkyl ? `${cap(best.at1.esterAlkyl)} benzoate` : (monoMap[best.pWord] || cap(best.pWord));
              return { name: lookupDisplayAlias(raw), chainIds, parts:[{text:raw, role:'root', desc:'Monosubstituted aromatic'}] };
            }
            const grp = new Map(); best.items.forEach(it => { if (!grp.has(it.name)) grp.set(it.name, []); grp.get(it.name).push(it.loc); });
            const pref = [...grp.keys()].sort().map(nm => { const ls = grp.get(nm).sort((a,b)=>a-b); return `${ls.join(',')}-${ls.length>1?GREEK[ls.length]:''}${nm}`; }).join('-');
            const raw = best.at1.esterAlkyl ? `${cap(best.at1.esterAlkyl)} ${pref}${best.pWord}` : cap(`${pref}${best.pWord}`);
            const ann = lookupDisplayAlias(raw);
            let finalName = ann;
            if (ann === raw && allFlat.length === 2) { const p2 = best.locs[best.locs.length - 1], omp = p2===2?'o-':p2===3?'m-':p2===4?'p-':''; if (omp) finalName += ` (${omp}isomer)`; }
            return { name: finalName, chainIds, parts:[{text:pref,role:'prefix',desc:'Substituents & locants'}, {text:best.pWord,role:'root',desc:'Aromatic parent'}] };
          }
        }
      }
    }

    for (const oNode of nodes) {
      if (oNode.el !== 'O') continue;
      const oNbs = getNbs(oNode.id); if (oNbs.length !== 2 || oNbs.some(x=>x.order!==1||x.node.el!=='C')) continue;
      const [c1, c2] = oNbs, isC = (id) => getNbs(id).some(x=>x.order===2&&x.node.el==='O');
      if (isC(c1.id) !== isC(c2.id) && info.rings === 0) {
        const acC = isC(c1.id) ? c1.id : c2.id, alC = isC(c1.id) ? c2.id : c1.id;
        const acS = collectSubtree(acC, oNode.id, cAdj), alS = collectSubtree(alC, oNode.id, cAdj);
        if (acS.size + alS.size === cNodes.length && acS.size <= 12) {
          const alN = nameAlkyl(alC, oNode.id, cAdj), raw = `${cap(alN)} ${ROOTS[acS.size]}anoate`;
          return { name: lookupDisplayAlias(raw), chainIds:[...acS], parts:[{text:cap(alN),role:'prefix',desc:'Ester alkyl'},{text:`${ROOTS[acS.size]}an`,role:'root',desc:'Acyl chain'},{text:'oate',role:'suffix',desc:'Ester'}] };
        }
      }
    }

    const nBrs = nodes.filter(n => n.el === 'N' && getNbs(n.id).filter(x=>x.node.el==='C'&&x.order===1).length >= 2);
    if (nBrs.length === 1 && info.rings === 0 && !nodes.some(n => n.el === 'O')) {
      const nn = nBrs[0], cBs = getNbs(nn.id).filter(x=>x.node.el==='C');
      const pI = cBs.map(x=>({set:collectSubtree(x.id,nn.id,cAdj),name:nameAlkyl(x.id,nn.id,cAdj)})).sort((a,b)=>b.set.size-a.set.size);
      const grp = new Map(); pI.slice(1).map(x=>x.name).sort().forEach(a=>grp.set(a,(grp.get(a)||0)+1));
      const nP = [...grp.entries()].map(([nm,cnt])=>cnt>1?`N,N-${GREEK[cnt]}${nm}`:`N-${nm}`).join('-');
      return { name: lookupDisplayAlias(`${nP}${ROOTS[pI[0].set.size]}anamine`), chainIds:[...pI[0].set], parts:[{text:nP,role:'prefix',desc:'Alkyl(s) on N'},{text:`${ROOTS[pI[0].set.size]}an`,role:'root',desc:'Principal chain'},{text:'amine',role:'suffix',desc:`${cBs.length}° Amine`}] };
    }

    const fgMap = new Map(cNodes.map(c => [c.id, []]));
    for (const c of cNodes) {
      const nbs = getNbs(c.id), dblO = nbs.find(x=>x.order===2&&x.node.el==='O'), sglO = nbs.filter(x=>x.order===1&&x.node.el==='O');
      const trpN = nbs.find(x=>x.order===3&&x.node.el==='N'), sglN = nbs.filter(x=>x.order===1&&x.node.el==='N');
      const sglS = nbs.filter(x=>x.order===1&&x.node.el==='S'), sglH = nbs.filter(x=>x.order===1&&x.node.el==='H'), cNbs = nbs.filter(x=>x.node.el==='C');
      const oh = sglO.find(o=>getNbs(o.id).some(y=>y.node.el==='H')), nh2 = sglN.find(nn=>getNbs(nn.id).every(y=>y.id===c.id||y.node.el==='H'));
      if (dblO && oh) fgMap.get(c.id).push({ type:'carboxylic_acid', prio:10 });
      else if (dblO && nh2) fgMap.get(c.id).push({ type:'amide', prio:8 });
      else if (trpN) fgMap.get(c.id).push({ type:'nitrile', prio:7 });
      else if (dblO && (sglH.length >= 1 || cNbs.length <= 1)) fgMap.get(c.id).push({ type:'aldehyde', prio:6 });
      else if (dblO && cNbs.length >= 2) fgMap.get(c.id).push({ type:'ketone', prio:5 });
      else { if (oh) fgMap.get(c.id).push({ type:'alcohol', prio:4 }); if (sglS.some(s=>getNbs(s.id).some(y=>y.node.el==='H'))) fgMap.get(c.id).push({ type:'thiol', prio:3.5 }); if (nh2) fgMap.get(c.id).push({ type:'amine', prio:3 }); }
    }
    let topPrio = 0, topType = null;
    for (const list of fgMap.values()) for (const f of list) if (f.prio > topPrio) { topPrio = f.prio; topType = f.type; }

    const oBrs = nodes.filter(n => n.el==='O' && getNbs(n.id).length===2 && getNbs(n.id).every(x=>x.order===1&&x.node.el==='C'));
    if (topPrio === 0 && oBrs.length === 1 && info.rings === 0) {
      const ob = oBrs[0], [c1, c2] = getNbs(ob.id), s1 = collectSubtree(c1.id, ob.id, cAdj), s2 = collectSubtree(c2.id, ob.id, cAdj);
      if (s1.size + s2.size === cNodes.length && Math.max(s1.size, s2.size) <= 12) {
        const par = s1.size >= s2.size ? s1 : s2, alk = s1.size >= s2.size ? s2 : s1;
        return { name: lookupDisplayAlias(cap(`${ROOTS[alk.size]}oxy${ROOTS[par.size]}ane`)), chainIds:[...par], parts:[{text:cap(`${ROOTS[alk.size]}oxy`),role:'prefix',desc:'Alkoxy ether'},{text:`${ROOTS[par.size]}ane`,role:'root',desc:'Parent alkane'}] };
      }
    }

    let parentPath = null, isCyclic = false;
    if (info.rings === 1 && ringCarbons.length >= 3 && ringCarbons.length <= 10 && (topPrio === 0 || ringCarbons.some(c => fgMap.get(c.id).some(f => f.type === topType)))) {
      const rSet = new Set(ringCarbons.map(n=>n.id)), rOrd = [ringCarbons[0].id]; let prev = -1, cur = ringCarbons[0].id;
      while (rOrd.length < ringCarbons.length) { const nxt = cAdj.get(cur).find(x=>rSet.has(x.to)&&x.to!==prev); if (!nxt) break; rOrd.push(nxt.to); prev = cur; cur = nxt.to; }
      if (rOrd.length === ringCarbons.length) { parentPath = rOrd; isCyclic = true; }
    }
    if (!parentPath) {
      let bestScore = null;
      for (const p of enumeratePaths(cNodes.map(n=>n.id), cAdj, cIds)) {
        const pSet = new Set(p), pfg = topType ? p.filter(id=>fgMap.get(id).some(f=>f.type===topType)).length : 0;
        let mult = 0, dbl = 0, subs = 0;
        for (let i = 0; i < p.length - 1; i++) { const e = cAdj.get(p[i]).find(x=>x.to===p[i+1]); if (e&&e.order>=2) { mult++; if (e.order===2) dbl++; } }
        for (const id of p) for (const nb of getNbs(id)) if (nb.node.el !== 'H' && !pSet.has(nb.id)) subs++;
        const sc = [pfg, mult, p.length, dbl, subs];
        if (!bestScore || cmpArr(sc, bestScore) > 0) { bestScore = sc; parentPath = p; }
      }
    }
    if (!parentPath || parentPath.length > 20) return null;

    const cands = isCyclic ? parentPath.flatMap((_, sh) => { const f = parentPath.map((__, i) => parentPath[(sh+i)%parentPath.length]); return [f, [f[0], ...f.slice(1).reverse()]]; }) : [parentPath, parentPath.slice().reverse()];
    let bestSeq = null, bestData = null;
    for (const seq of cands) {
      const L = seq.length, pSet = new Set(seq), pfgLoc = [], dblLoc = [], trpLoc = [], subs = [];
      for (let i = 0; i < (isCyclic ? L : L - 1); i++) { const e = cAdj.get(seq[i]).find(x=>x.to===seq[(i+1)%L]); if (e&&e.order===2) dblLoc.push(i+1); else if (e&&e.order===3) trpLoc.push(i+1); }
      for (let i = 0; i < L; i++) {
        const cid = seq[i], loc = i + 1, hasTop = topType && fgMap.get(cid).some(f=>f.type===topType);
        if (hasTop) pfgLoc.push(loc);
        for (const nb of getNbs(cid)) {
          if (pSet.has(nb.id) || nb.node.el === 'H') continue;
          const el = nb.node.el;
          if (hasTop && ((topType==='carboxylic_acid'&&el==='O')||(topType==='amide'&&(el==='O'||el==='N'))||(topType==='nitrile'&&el==='N'&&nb.order===3)||((topType==='aldehyde'||topType==='ketone')&&el==='O'&&nb.order===2)||(topType==='alcohol'&&el==='O'&&nb.order===1&&getNbs(nb.id).some(y=>y.node.el==='H'))||(topType==='thiol'&&el==='S'&&nb.order===1&&getNbs(nb.id).some(y=>y.node.el==='H'))||(topType==='amine'&&el==='N'&&nb.order===1))) continue;
          if (el==='F') subs.push({loc,name:'fluoro'}); else if (el==='Cl') subs.push({loc,name:'chloro'}); else if (el==='Br') subs.push({loc,name:'bromo'}); else if (el==='I') subs.push({loc,name:'iodo'});
          else if (el==='O' && nb.order===2) subs.push({loc,name:'oxo'});
          else if (el==='O' && nb.order===1) { const on = getNbs(nb.id).filter(y=>y.id!==cid); if (on.some(y=>y.node.el==='H')) subs.push({loc,name:'hydroxy'}); else if (on.length===1&&on[0].node.el==='C') subs.push({loc,name:`${ROOTS[collectSubtree(on[0].id,nb.id,cAdj).size]||''}oxy`}); }
          else if (el==='S' && nb.order===1 && getNbs(nb.id).some(y=>y.node.el==='H')) subs.push({loc,name:'sulfanyl'});
          else if (el==='N' && nb.order===1) { const nn = getNbs(nb.id).filter(y=>y.id!==cid); subs.push({loc,name:nn.filter(y=>y.node.el==='O').length===2?'nitro':'amino'}); }
          else if (el==='C') { const cn = getNbs(nb.id).filter(y=>y.id!==cid); subs.push({loc,name:cn.some(y=>y.order===3&&y.node.el==='N')?'cyano':nameAlkyl(nb.id,cid,cAdj)}); }
        }
      }
      const data = { pfgLoc, dblLoc, trpLoc, allMult:[...dblLoc,...trpLoc].sort((a,b)=>a-b), subs, subLocs:subs.map(s=>s.loc).sort((a,b)=>a-b) };
      if (!bestData || cmpArr(data.pfgLoc,bestData.pfgLoc)<0 || (cmpArr(data.pfgLoc,bestData.pfgLoc)===0 && (cmpArr(data.allMult,bestData.allMult)<0 || (cmpArr(data.allMult,bestData.allMult)===0 && (cmpArr(data.dblLoc,bestData.dblLoc)<0 || (cmpArr(data.dblLoc,bestData.dblLoc)===0 && cmpArr(data.subLocs,bestData.subLocs)<0)))))) { bestData = data; bestSeq = seq; }
    }

    const L = bestSeq.length, rootWord = (isCyclic ? 'cyclo' : '') + (ROOTS[L] || `${L}C-`);
    const subGrp = new Map(); bestData.subs.forEach(s => { if (!subGrp.has(s.name)) subGrp.set(s.name, []); subGrp.get(s.name).push(s.loc); });
    const sortedSubs = [...subGrp.keys()].sort((a,b)=>a.replace(/^(tert|sec)-/,'').localeCompare(b.replace(/^(tert|sec)-/,'')));
    const prefParts = sortedSubs.map(nm => {
      const ls = subGrp.get(nm).sort((a,b)=>a-b), mult = ls.length > 1 ? GREEK[ls.length] : '';
      const omit = (L===1&&!isCyclic) || ((L===2||isCyclic)&&sortedSubs.length===1&&ls.length===1&&!topType&&!bestData.allMult.length) || (L===2&&!isCyclic&&ls.length===4);
      return omit ? `${mult}${nm}` : `${ls.join(',')}-${mult}${nm}`;
    });
    let prefStr = ''; prefParts.forEach((p,i) => { prefStr += (i>0 && /^\d/.test(p) ? '-' : '') + p; });

    const pCnt = bestData.pfgLoc.length, pMult = pCnt > 1 ? GREEK[pCnt] : '';
    let suf = '', sufVow = false, sufLoc = false, sufDesc = '';
    if (topType==='carboxylic_acid') { suf=`${pMult}oic acid`; sufVow=pCnt===1; sufDesc='Carboxylic acid'; }
    else if (topType==='amide') { suf=`${pMult}amide`; sufVow=pCnt===1; sufDesc='Amide'; }
    else if (topType==='nitrile') { suf=`${pMult}nitrile`; sufDesc='Nitrile'; }
    else if (topType==='aldehyde') { suf=`${pMult}al`; sufVow=pCnt===1; sufDesc='Aldehyde'; }
    else if (topType==='ketone') { suf=`${pMult}one`; sufVow=pCnt===1; sufLoc=L>=5||pCnt>1||(L===4&&(prefParts.length>0||bestData.allMult.length>0)); sufDesc='Ketone'; }
    else if (topType==='alcohol') { suf=`${pMult}ol`; sufVow=pCnt===1; sufLoc=(L>=3&&!isCyclic)||pCnt>1||(isCyclic&&(pCnt>1||prefParts.length>0)); sufDesc='Alcohol (-OH)'; }
    else if (topType==='thiol') { suf=`${pMult}thiol`; sufLoc=(L>=3&&!isCyclic)||pCnt>1; sufDesc='Thiol'; }
    else if (topType==='amine') { suf=`${pMult}amine`; sufVow=pCnt===1; sufLoc=(L>=3&&!isCyclic)||pCnt>1; sufDesc='Amine'; }

    const nD = bestData.dblLoc.length, nT = bestData.trpLoc.length;
    let infix = '';
    if (!nD && !nT) infix = (!topType || !sufVow) ? 'ane' : 'an';
    else {
      if (nD > 1 || (!nD && nT > 1)) infix += 'a';
      if (nD) { const om = (L<=3&&!isCyclic&&nD===1&&!nT&&!topType)||(isCyclic&&nD===1&&!nT&&!topType&&!prefParts.length); infix += om ? `${nD>1?GREEK[nD]:''}${(nT||(topType&&sufVow))?'en':'ene'}` : `-${bestData.dblLoc.join(',')}-${nD>1?GREEK[nD]:''}${(nT||(topType&&sufVow))?'en':'ene'}`; }
      if (nT) { const om = (L<=3&&!isCyclic&&nT===1&&!nD&&!topType); infix += om ? `${nT>1?GREEK[nT]:''}${(topType&&sufVow)?'yn':'yne'}` : `-${bestData.trpLoc.join(',')}-${nT>1?GREEK[nT]:''}${(topType&&sufVow)?'yn':'yne'}`; }
    }

    const stereo = (!isCyclic && nD === 1 && !nT) ? detectAlkeneCisTrans(bestSeq, bestData.dblLoc, getNbs, info, fn) : '';
    const sufFull = topType ? (sufLoc ? `-${bestData.pfgLoc.join(',')}-${suf}` : suf) : '';
    const rawName = stereo + cap(`${prefStr}${rootWord}${infix}${sufFull}`);
    const parts = [];
    if (stereo) parts.push({ text:stereo.replace(/-$/,''), role:'stereo', desc:stereo==='cis-'?'Same-side (Z) isomer':'Opposite-side (E) isomer' });
    if (prefStr) parts.push({ text:prefStr, role:'prefix', desc:'Substituents & locants' });
    parts.push({ text:rootWord, role:'root', desc:`${L}-carbon ${isCyclic?'ring':'chain'}` });
    parts.push({ text:infix, role:'infix', desc:!nD&&!nT?'Single C–C bonds':(nD?'Double bond':'Triple bond') });
    if (sufFull) parts.push({ text:sufFull, role:'suffix', desc:sufDesc });

    let finalName = lookupDisplayAlias(rawName);
    if (finalName === rawName && !topType && !isCyclic && !nD && !nT && Object.keys(counts).every(e => e === 'C' || e === 'H')) {
      if (counts.C >= 5 && counts.C <= 10) finalName += ` (Gasoline / Petrol, C${toSub(counts.C)})`;
      else if (counts.C >= 11 && counts.C <= 14) finalName += ` (Kerosene / Jet Fuel, C${toSub(counts.C)})`;
      else if (counts.C >= 15 && counts.C <= 20) finalName += ` (Diesel Fuel, C${toSub(counts.C)})`;
    }
    return { name: finalName, chainIds: bestSeq, parts };
  }

  function explainName(info, getNodeFn) {
    if (!info || !info.nodes || !info.nodes.length) return { name:'—', chainIds:[], parts:[] };
    if (info.nodes.length === 1) { const nm = nameSingleAtom(info.nodes[0]); return { name:nm, chainIds:[info.nodes[0].id], parts:[{text:nm,role:'root',desc:'Monatomic species'}] }; }
    if (!info.connected) return { name:'Multiple fragments', chainIds:[], parts:[] };
    const ionic = detectIonic(info, getNodeFn); if (ionic) return { name:ionic, chainIds:[], parts:[{text:ionic,role:'root',desc:'Ionic compound'}] };
    const poly = detectPolyatomicIon(info); if (poly) return { name:poly, chainIds:[], parts:[{text:poly,role:'suffix',desc:'Polyatomic ion'}] };
    if (!info.allSatisfied) return { name:'Incomplete valence', chainIds:[], parts:[] };
    const acid = detectAcid(info, getNodeFn); if (acid) return { name:acid, chainIds:[], parts:[{text:acid,role:'suffix',desc:'Acid'}] };
    const cov = detectCovalent(info); if (cov) return { name:cov, chainIds:[], parts:[{text:cov,role:'root',desc:'Covalent compound'}] };
    const org = analyzeOrganicIUPAC(info, getNodeFn); if (org) return org;
    const form = molecularFormula(info.nodes);
    const fb = info.rings >= 2 ? `Polycyclic compound (${form})` : info.rings === 1 ? `Cyclic compound (${form})` : `Molecular compound (${form})`;
    return { name:fb, chainIds:[], parts:[{text:fb,role:'root',desc:'Molecular structure'}] };
  }

  function commonName(info, getNodeFn) { return explainName(info, getNodeFn).name; }

  global.ChemNomenclature = {
    molecularFormula, commonName, explainName, inspectAtom,
    detectFunctionalGroups, computeMolarMass, computeIHD,
    findChiralCenters, checkCisTransEligibility, predictProperties, lookupCompoundMeta,
    toSubscript: toSub, toSuperscriptCharge: toSupCharge, version: '3.3.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);