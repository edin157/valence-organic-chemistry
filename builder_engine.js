/**
 * builder_engine.js v4.1 — Modular Reverse Chemistry Parser (IUPAC Blue Book 2013)
 * Requires: builder_layout.js (window.ChemBuilderLayout), compounds.js & chem_i18n_th.js.
 * Upgrades in v4.1:
 *  - Fixes condensed esters (CH3COOCH3), ketones (CH3COCH3), acyl halides (CH3COCl),
 *    alkyl shorthands (C2H5OH), and nitro groups (CH3NO2)
 *  - Fixes mixed-suffix locant parsing (e.g. prop-2-en-1-ol, pent-4-en-2-one)
 *  - Adds general substituted-benzene parser (incl. o-/m-/p-), N-substituted amines/amides,
 *    dials/dinitriles/diamides, isopropyl/tert-butyl/phenyl prefixes & Pre-Organic VSEPR species
 */
(function (global) {
  'use strict';

  const L = global.ChemBuilderLayout || {};
  const {
    DEFAULT_VALENCE = {}, MONOVALENT = new Set(['H','F','Cl','Br','I']),
    isMetal = () => false, normalizeInput = (s) => String(s || ''),
    makeGraph, beautifySkeletalCoords, layoutMoleculeOnGrid,
    analyzeDrawingPreview, parseDrawingToGraph, scanImageToGraph
  } = L;

  const ROOTS = {
    meth:1, eth:2, prop:3, but:4, pent:5, hex:6, hept:7, oct:8, non:9, dec:10,
    undec:11, dodec:12, tridec:13, tetradec:14, pentadec:15, hexadec:16,
    heptadec:17, octadec:18, nonadec:19, icos:20, eicos:20
  };
  const GREEK_NUM = { mono:1, di:2, tri:3, tetra:4, penta:5, hexa:6, hepta:7, octa:8, nona:9, deca:10 };
  const A_TO_EL = { oxa:'O', thia:'S', aza:'N', phospha:'P', sila:'Si', germa:'Ge', bora:'B' };

  function addNitro(g, pid) {
    const n = g.addAtom('N', 4, 1);
    g.addBond(pid, n, 1);
    g.addBond(n, g.addAtom('O', 2, 0), 2);
    g.addBond(n, g.addAtom('O', 1, -1), 1);
  }
  function addSulfonic(g, pid) {
    const s = g.addAtom('S', 6, 0);
    g.addBond(pid, s, 1);
    g.addBond(s, g.addAtom('O', 2), 2);
    g.addBond(s, g.addAtom('O', 2), 2);
    g.addBond(s, g.addAtom('O', 2), 1);
  }
  function addPhenyl(g, pid) {
    const r = [];
    for (let i = 0; i < 6; i++) r.push(g.addAtom('C', 4));
    for (let i = 0; i < 6; i++) g.addBond(r[i], r[(i + 1) % 6], i % 2 === 0 ? 2 : 1);
    g.addBond(pid, r[0], 1);
  }

  function attachGroupToAtom(g, idx, grp) {
    if (grp === 'CH3') g.addBond(idx, g.addAtom('C', 4), 1);
    else if (grp === 'CH2CH3' || grp === 'C2H5') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('C', 4), 1); }
    else if (grp === 'CH2CH2CH3' || grp === 'C3H7') { const c1 = g.addAtom('C', 4), c2 = g.addAtom('C', 4); g.addBond(idx, c1, 1); g.addBond(c1, c2, 1); g.addBond(c2, g.addAtom('C', 4), 1); }
    else if (grp === 'CH(CH3)2' || grp === 'iPr') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('C', 4), 1); g.addBond(c, g.addAtom('C', 4), 1); }
    else if (grp === 'C(CH3)3' || grp === 'tBu') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); for (let k = 0; k < 3; k++) g.addBond(c, g.addAtom('C', 4), 1); }
    else if (grp === 'CH=CH2') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('C', 4), 2); }
    else if (grp === 'C#CH') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('C', 4), 3); }
    else if (grp === 'CF3') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); for (let k = 0; k < 3; k++) g.addBond(c, g.addAtom('F', 1), 1); }
    else if (grp === 'OH') g.addBond(idx, g.addAtom('O', 2), 1);
    else if (grp === 'SH') g.addBond(idx, g.addAtom('S', 2), 1);
    else if (grp === 'OCH3') { const o = g.addAtom('O', 2); g.addBond(idx, o, 1); g.addBond(o, g.addAtom('C', 4), 1); }
    else if (grp === 'OCH2CH3' || grp === 'OC2H5') { const o = g.addAtom('O', 2), c = g.addAtom('C', 4); g.addBond(idx, o, 1); g.addBond(o, c, 1); g.addBond(c, g.addAtom('C', 4), 1); }
    else if (grp === 'NH2') g.addBond(idx, g.addAtom('N', 3), 1);
    else if (grp === 'NO2') addNitro(g, idx);
    else if (grp === 'SO3H') addSulfonic(g, idx);
    else if (['F','Cl','Br','I'].includes(grp)) g.addBond(idx, g.addAtom(grp, 1), 1);
    else if (grp === 'CHO') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); }
    else if (grp === 'COOH') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, g.addAtom('O', 2), 1); }
    else if (grp === 'CONH2') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, g.addAtom('N', 3), 1); }
    else if (grp === 'COCl' || grp === 'COBr' || grp === 'COF' || grp === 'COI') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, g.addAtom(grp.slice(2), 1), 1); }
    else if (grp === 'CN') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('N', 3), 3); }
    else if (grp === 'COCH3') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, g.addAtom('C', 4), 1); }
    else if (grp === 'CH2OH') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 1); }
    else if (grp === 'OCOCH3') { const o = g.addAtom('O', 2), ca = g.addAtom('C', 4); g.addBond(idx, o, 1); g.addBond(o, ca, 1); g.addBond(ca, g.addAtom('O', 2), 2); g.addBond(ca, g.addAtom('C', 4), 1); }
    else if (grp === 'COOCH3') { const c = g.addAtom('C', 4), o = g.addAtom('O', 2); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, o, 1); g.addBond(o, g.addAtom('C', 4), 1); }
    else if (grp === 'COOCH2CH3' || grp === 'COOC2H5') { const c = g.addAtom('C', 4), o = g.addAtom('O', 2), e1 = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, o, 1); g.addBond(o, e1, 1); g.addBond(e1, g.addAtom('C', 4), 1); }
    else if (grp === 'NHCOCH3') { const n = g.addAtom('N', 3), ca = g.addAtom('C', 4); g.addBond(idx, n, 1); g.addBond(n, ca, 1); g.addBond(ca, g.addAtom('O', 2), 2); g.addBond(ca, g.addAtom('C', 4), 1); }
    else if (grp === 'Ph') addPhenyl(g, idx);
  }

  function buildBenzeneGraph(subFn) {
    const g = makeGraph();
    for (let i = 0; i < 6; i++) g.addAtom('C', 4);
    for (let i = 0; i < 6; i++) g.addBond(i, (i + 1) % 6, i % 2 === 0 ? 2 : 1);
    if (typeof subFn === 'function') subFn(g);
    return g.fillHydrogens();
  }

  function buildFromBenzeneSpec(specStr) {
    const items = specStr.split(',').map((s) => s.trim()).filter(Boolean);
    return buildBenzeneGraph((g) => {
      for (const item of items) {
        const m = item.match(/^(\d+)-(.+)$/);
        if (!m) continue;
        const idx = ((Number(m[1]) - 1) % 6 + 6) % 6;
        attachGroupToAtom(g, idx, m[2]);
      }
    });
  }

  function buildStraightAlkaneLayout(N) {
    const nodes = [], edges = [];
    for (let i = 0; i < N; i++) nodes.push({ id:i, r:2, c:i + 1, el:'C', valence:4, charge:0 });
    for (let i = 0; i < N - 1; i++) edges.push([i, i + 1, 1]);
    const hL = nodes.length; nodes.push({ id:hL, r:2, c:0, el:'H', valence:1, charge:0 }); edges.push([0, hL, 1]);
    const hR = nodes.length; nodes.push({ id:hR, r:2, c:N + 1, el:'H', valence:1, charge:0 }); edges.push([N - 1, hR, 1]);
    for (let i = 0; i < N; i++) {
      const hU = nodes.length; nodes.push({ id:hU, r:1, c:i + 1, el:'H', valence:1, charge:0 }); edges.push([i, hU, 1]);
      const hD = nodes.length; nodes.push({ id:hD, r:3, c:i + 1, el:'H', valence:1, charge:0 }); edges.push([i, hD, 1]);
    }
    return { rows:5, cols:N + 2, nodes, edges };
  }

  function buildDirectStereoLayout(key) {
    if (key === 'cis-but-2-ene') return { rows:6, cols:8, nodes:[{id:0,r:3,c:3,el:'C',valence:4},{id:1,r:3,c:4,el:'C',valence:4},{id:2,r:2,c:2,el:'C',valence:4},{id:3,r:2,c:5,el:'C',valence:4},{id:4,r:4,c:2,el:'H',valence:1},{id:5,r:4,c:5,el:'H',valence:1},{id:6,r:1,c:2,el:'H',valence:1},{id:7,r:2,c:1,el:'H',valence:1},{id:8,r:1,c:1,el:'H',valence:1},{id:9,r:1,c:5,el:'H',valence:1},{id:10,r:2,c:6,el:'H',valence:1},{id:11,r:1,c:6,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1],[2,6,1],[2,7,1],[2,8,1],[3,9,1],[3,10,1],[3,11,1]] };
    if (key === 'trans-but-2-ene') return { rows:7, cols:8, nodes:[{id:0,r:3,c:3,el:'C',valence:4},{id:1,r:3,c:4,el:'C',valence:4},{id:2,r:2,c:2,el:'C',valence:4},{id:3,r:4,c:5,el:'C',valence:4},{id:4,r:4,c:2,el:'H',valence:1},{id:5,r:2,c:5,el:'H',valence:1},{id:6,r:1,c:2,el:'H',valence:1},{id:7,r:2,c:1,el:'H',valence:1},{id:8,r:1,c:1,el:'H',valence:1},{id:9,r:5,c:5,el:'H',valence:1},{id:10,r:4,c:6,el:'H',valence:1},{id:11,r:5,c:6,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1],[2,6,1],[2,7,1],[2,8,1],[3,9,1],[3,10,1],[3,11,1]] };
    if (key === 'cis-1,2-dichloroethene') return { rows:5, cols:6, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:1,c:1,el:'Cl',valence:1},{id:3,r:1,c:4,el:'Cl',valence:1},{id:4,r:3,c:1,el:'H',valence:1},{id:5,r:3,c:4,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1]] };
    if (key === 'trans-1,2-dichloroethene') return { rows:5, cols:6, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:1,c:1,el:'Cl',valence:1},{id:3,r:3,c:4,el:'Cl',valence:1},{id:4,r:3,c:1,el:'H',valence:1},{id:5,r:1,c:4,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1]] };
    if (key === 'maleic acid') return { rows:6, cols:9, nodes:[{id:0,r:3,c:4,el:'C',valence:4},{id:1,r:3,c:5,el:'C',valence:4},{id:2,r:2,c:3,el:'C',valence:4},{id:3,r:2,c:6,el:'C',valence:4},{id:4,r:4,c:3,el:'H',valence:1},{id:5,r:4,c:6,el:'H',valence:1},{id:6,r:1,c:3,el:'O',valence:2},{id:7,r:2,c:2,el:'O',valence:2},{id:8,r:2,c:1,el:'H',valence:1},{id:9,r:1,c:6,el:'O',valence:2},{id:10,r:2,c:7,el:'O',valence:2},{id:11,r:2,c:8,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1],[2,6,2],[2,7,1],[7,8,1],[3,9,2],[3,10,1],[10,11,1]] };
    if (key === 'fumaric acid') return { rows:7, cols:9, nodes:[{id:0,r:3,c:4,el:'C',valence:4},{id:1,r:3,c:5,el:'C',valence:4},{id:2,r:2,c:3,el:'C',valence:4},{id:3,r:4,c:6,el:'C',valence:4},{id:4,r:4,c:3,el:'H',valence:1},{id:5,r:2,c:6,el:'H',valence:1},{id:6,r:1,c:3,el:'O',valence:2},{id:7,r:2,c:2,el:'O',valence:2},{id:8,r:2,c:1,el:'H',valence:1},{id:9,r:5,c:6,el:'O',valence:2},{id:10,r:4,c:7,el:'O',valence:2},{id:11,r:4,c:8,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1],[2,6,2],[2,7,1],[7,8,1],[3,9,2],[3,10,1],[10,11,1]] };
    if (key === 'norbornane' || key === 'bicyclo[2.2.1]heptane') {
      return {
        rows:9, cols:11,
        nodes:[
          {id:0,r:4,c:2,el:'C',valence:4},{id:1,r:4,c:4,el:'C',valence:4},{id:2,r:4,c:6,el:'C',valence:4},
          {id:3,r:4,c:8,el:'C',valence:4},{id:4,r:6,c:8,el:'C',valence:4},{id:5,r:6,c:2,el:'C',valence:4},
          {id:6,r:1,c:5,el:'C',valence:4},
          {id:7,r:4,c:1,el:'H',valence:1},{id:8,r:4,c:9,el:'H',valence:1},
          {id:9,r:0,c:4,el:'H',valence:1},{id:10,r:0,c:6,el:'H',valence:1},
          {id:11,r:3,c:4,el:'H',valence:1},{id:12,r:5,c:4,el:'H',valence:1},
          {id:13,r:3,c:6,el:'H',valence:1},{id:14,r:5,c:6,el:'H',valence:1},
          {id:15,r:6,c:1,el:'H',valence:1},{id:16,r:7,c:2,el:'H',valence:1},
          {id:17,r:6,c:9,el:'H',valence:1},{id:18,r:7,c:8,el:'H',valence:1}
        ],
        edges:[[0,6,1],[6,3,1],[0,1,1],[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,0,1],[0,7,1],[3,8,1],[6,9,1],[6,10,1],[1,11,1],[1,12,1],[2,13,1],[2,14,1],[5,15,1],[5,16,1],[4,17,1],[4,18,1]]
      };
    }
    return null;
  }

  /* --- HETEROCYCLES, CYCLOALKANES & POLYCYCLIC GRAPHS (ring:...) --- */
  function buildRingGraph(rawKey) {
    const k = String(rawKey || '').trim().toLowerCase().replace(/\s+/g, '');
    const g = makeGraph();
    const makeRing = (els, orders) => {
      els.forEach((e) => g.addAtom(typeof e === 'string' ? e : e.el, typeof e === 'string' ? DEFAULT_VALENCE[e] : e.v, typeof e === 'string' ? 0 : (e.q || 0)));
      for (let i = 0; i < els.length; i++) g.addBond(i, (i + 1) % els.length, orders ? orders[i] : 1);
      return g.fillHydrogens();
    };
    if (k === 'cyclopropane') return makeRing(['C','C','C']);
    if (k === 'cyclobutane')  return makeRing(['C','C','C','C']);
    if (k === 'cyclobutene')  return makeRing(['C','C','C','C'], [2,1,1,1]);
    if (k === 'cyclopentane') return makeRing(['C','C','C','C','C']);
    if (k === 'cyclopentene') return makeRing(['C','C','C','C','C'], [2,1,1,1,1]);
    if (k === 'cyclohexane')  return makeRing(['C','C','C','C','C','C']);
    if (k === 'cyclohexene')  return makeRing(['C','C','C','C','C','C'], [2,1,1,1,1,1]);
    if (k === 'cycloheptane') return makeRing(['C','C','C','C','C','C','C']);
    if (k === 'cyclooctane')  return makeRing(['C','C','C','C','C','C','C','C']);
    if (k === 'oxirane' || k === 'ethyleneoxide') return makeRing(['O','C','C']);
    if (k === 'oxetane')      return makeRing(['O','C','C','C']);
    if (k === 'oxolane' || k === 'thf' || k === 'tetrahydrofuran') return makeRing(['O','C','C','C','C']);
    if (k === 'oxane' || k === 'tetrahydropyran') return makeRing(['O','C','C','C','C','C']);
    if (k === '1,4-dioxane' || k === 'dioxane') return makeRing(['O','C','C','O','C','C']);
    if (k === 'morpholine')   return makeRing(['O','C','C','N','C','C']);
    if (k === 'furan')        return makeRing(['O','C','C','C','C'], [1,2,1,2,1]);
    if (k === 'thiophene')    return makeRing(['S','C','C','C','C'], [1,2,1,2,1]);
    if (k === '1h-pyrrole' || k === 'pyrrole') return makeRing(['N','C','C','C','C'], [1,2,1,2,1]);
    if (k === '1h-imidazole' || k === 'imidazole') return makeRing(['N','C','N','C','C'], [1,2,1,2,1]);
    if (k === '1,3-oxazole' || k === 'oxazole') return makeRing(['O','C','N','C','C'], [1,2,1,2,1]);
    if (k === '1,3-thiazole' || k === 'thiazole') return makeRing(['S','C','N','C','C'], [1,2,1,2,1]);
    if (k === 'pyrrolidine')  return makeRing(['N','C','C','C','C']);
    if (k === 'pyridine')     return makeRing(['N','C','C','C','C','C'], [2,1,2,1,2,1]);
    if (k === 'piperidine')   return makeRing(['N','C','C','C','C','C']);
    if (k === 'pyrazine')     return makeRing(['N','C','C','N','C','C'], [2,1,2,1,2,1]);
    if (k === 'pyrimidine')   return makeRing(['N','C','N','C','C','C'], [2,1,2,1,2,1]);
    if (k === 'pyridazine')   return makeRing(['N','N','C','C','C','C'], [1,2,1,2,1,2]);
    if (k === '2h-pyran' || k === 'pyran') return makeRing(['O','C','C','C','C','C'], [1,1,2,1,2,1]);
    if (k === '2h-thiopyran') return makeRing(['S','C','C','C','C','C'], [1,1,2,1,2,1]);
    if (k === 'pyridinium' || k === 'pyridin-1-ium') return makeRing([{el:'N',v:4,q:1},'C','C','C','C','C'], [2,1,2,1,2,1]);

    if (k === 'naphthalene') {
      for (let i = 0; i < 10; i++) g.addAtom('C', 4);
      [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],[2,6,1],[6,7,2],[7,8,1],[8,9,2],[9,3,1]].forEach(([a,b,o]) => g.addBond(a, b, o));
      return g.fillHydrogens();
    }
    if (k === 'tetralin' || k === '1,2,3,4-tetrahydronaphthalene') {
      for (let i = 0; i < 10; i++) g.addAtom('C', 4);
      [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],[2,6,1],[6,7,1],[7,8,1],[8,9,1],[9,3,1]].forEach(([a,b,o]) => g.addBond(a, b, o));
      return g.fillHydrogens();
    }
    if (k === 'decalin' || k === 'decahydronaphthalene') {
      for (let i = 0; i < 10; i++) g.addAtom('C', 4);
      [[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[2,6],[6,7],[7,8],[8,9],[9,3]].forEach(([a,b]) => g.addBond(a, b, 1));
      return g.fillHydrogens();
    }
    if (k === 'biphenyl' || k === "1,1'-biphenyl") {
      for (let i = 0; i < 12; i++) g.addAtom('C', 4);
      for (let i = 0; i < 6; i++) g.addBond(i, (i + 1) % 6, i % 2 === 0 ? 2 : 1);
      for (let i = 0; i < 6; i++) g.addBond(6 + i, 6 + (i + 1) % 6, i % 2 === 0 ? 2 : 1);
      g.addBond(0, 6, 1);
      return g.fillHydrogens();
    }
    if (k === 'quinoline') {
      for (let i = 0; i < 9; i++) g.addAtom('C', 4);
      g.addAtom('N', 3); // id 9 = N1
      [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],[2,6,1],[6,7,2],[7,8,1],[8,9,2],[9,3,1]].forEach(([a,b,o]) => g.addBond(a, b, o));
      return g.fillHydrogens();
    }
    if (k === '1h-indole' || k === 'indole') {
      for (let i = 0; i < 8; i++) g.addAtom('C', 4);
      g.addAtom('N', 3); // id 8 = N1
      [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],[2,6,1],[6,7,2],[7,8,1],[8,3,1]].forEach(([a,b,o]) => g.addBond(a, b, o));
      return g.fillHydrogens();
    }
    if (k === '1h-indene' || k === 'indene') {
      for (let i = 0; i < 9; i++) g.addAtom('C', 4);
      [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],[2,6,1],[6,7,2],[7,8,1],[8,3,1]].forEach(([a,b,o]) => g.addBond(a, b, o));
      return g.fillHydrogens();
    }
    if (k === 'phenyloxirane' || k === 'styreneoxide') {
      for (let i = 0; i < 6; i++) g.addAtom('C', 4);
      for (let i = 0; i < 6; i++) g.addBond(i, (i + 1) % 6, i % 2 === 0 ? 2 : 1);
      const c1 = g.addAtom('C', 4), c2 = g.addAtom('C', 4), o = g.addAtom('O', 2);
      g.addBond(0, c1, 1); g.addBond(c1, c2, 1); g.addBond(c2, o, 1); g.addBond(o, c1, 1);
      return g.fillHydrogens();
    }
    if (k === 'dicyclohexylmethanol') {
      for (let i = 0; i < 13; i++) g.addAtom('C', 4);
      g.addAtom('O', 2);
      for (let i = 0; i < 6; i++) g.addBond(i, (i + 1) % 6, 1);
      for (let i = 0; i < 6; i++) g.addBond(6 + i, 6 + (i + 1) % 6, 1);
      g.addBond(0, 12, 1); g.addBond(6, 12, 1); g.addBond(12, 13, 1);
      return g.fillHydrogens();
    }
    return null;
  }

  function buildSpecialMoleculeGraph(normKey) {
    const k = normKey.replace(/\s+/g, '').replace(/\^/g, ''), kl = k.toLowerCase();
    // Small inorganic, Pre-Organic VSEPR & IUPAC 2013 preselected heterane hydrides
    if (k === 'H2O2' || k === 'HOOH' || k === 'H-O-O-H' || kl === 'hydrogenperoxide') { const g = makeGraph(), o1 = g.addAtom('O',2), o2 = g.addAtom('O',2); g.addBond(o1,o2,1); g.addBond(o1,g.addAtom('H',1),1); g.addBond(o2,g.addAtom('H',1),1); return g; }
    if (k === 'CO2' || k === 'O=C=O' || kl === 'carbondioxide') { const g = makeGraph(), c = g.addAtom('C',4); g.addBond(c,g.addAtom('O',2),2); g.addBond(c,g.addAtom('O',2),2); return g; }
    if (k === 'CO' || k === 'C#O' || k === 'O#C' || kl === 'carbonmonoxide') { const g = makeGraph(); g.addBond(g.addAtom('C',3,-1), g.addAtom('O',3,1), 3); return g; }
    if (k === 'SO2' || kl === 'sulfurdioxide') { const g = makeGraph(), s = g.addAtom('S',4); g.addBond(s,g.addAtom('O',2),2); g.addBond(s,g.addAtom('O',2),2); return g; }
    if (k === 'SO3' || kl === 'sulfurtrioxide') { const g = makeGraph(), s = g.addAtom('S',6); for (let i=0;i<3;i++) g.addBond(s,g.addAtom('O',2),2); return g; }
    if (k === 'BF3' || kl === 'borontrifluoride') { const g = makeGraph(), b = g.addAtom('B',3); for (let i=0;i<3;i++) g.addBond(b,g.addAtom('F',1),1); return g; }
    if (k === 'BeCl2' || kl === 'berylliumchloride') { const g = makeGraph(), be = g.addAtom('Be',2); g.addBond(be,g.addAtom('Cl',1),1); g.addBond(be,g.addAtom('Cl',1),1); return g; }
    if (k === 'PCl3' || kl === 'phosphorustrichloride') { const g = makeGraph(), p = g.addAtom('P',3); for (let i=0;i<3;i++) g.addBond(p,g.addAtom('Cl',1),1); return g; }
    if (k === 'H2CO3' || k === 'HOC(=O)OH' || kl === 'carbonicacid') { const g = makeGraph(), c = g.addAtom('C',4), o2 = g.addAtom('O',2), o3 = g.addAtom('O',2); g.addBond(c,g.addAtom('O',2),2); g.addBond(c,o2,1); g.addBond(c,o3,1); g.addBond(o2,g.addAtom('H',1),1); g.addBond(o3,g.addAtom('H',1),1); return g; }
    if (k === 'H2O' || k === 'HOH' || kl === 'water' || kl === 'oxidane') { const g = makeGraph(), o = g.addAtom('O',2); g.addBond(o,g.addAtom('H',1),1); g.addBond(o,g.addAtom('H',1),1); return g; }
    if (k === 'O2' || k === 'O=O' || kl === 'dioxygen' || kl === 'oxygengas' || kl === 'oxygen') { const g = makeGraph(); g.addBond(g.addAtom('O',2), g.addAtom('O',2), 2); return g; }
    if (k === 'O3' || kl === 'ozone') { const g = makeGraph(), oM = g.addAtom('O',3,1); g.addBond(oM,g.addAtom('O',2),2); g.addBond(oM,g.addAtom('O',1,-1),1); return g; }
    if (k === 'H2' || k === 'H-H' || kl === 'hydrogengas') { const g = makeGraph(); g.addBond(g.addAtom('H',1), g.addAtom('H',1), 1); return g; }
    if (k === 'N2' || k === 'N#N' || kl === 'nitrogengas') { const g = makeGraph(); g.addBond(g.addAtom('N',3), g.addAtom('N',3), 3); return g; }
    if (k === 'Cl2' || k === 'Cl-Cl') { const g = makeGraph(); g.addBond(g.addAtom('Cl',1), g.addAtom('Cl',1), 1); return g; }
    if (k === 'Br2' || k === 'Br-Br') { const g = makeGraph(); g.addBond(g.addAtom('Br',1), g.addAtom('Br',1), 1); return g; }
    if (k === 'F2' || k === 'F-F') { const g = makeGraph(); g.addBond(g.addAtom('F',1), g.addAtom('F',1), 1); return g; }
    if (k === 'I2' || k === 'I-I') { const g = makeGraph(); g.addBond(g.addAtom('I',1), g.addAtom('I',1), 1); return g; }
    if (k === 'NH3' || kl === 'ammonia' || kl === 'azane') { const g = makeGraph(), n = g.addAtom('N',3); for (let i=0;i<3;i++) g.addBond(n,g.addAtom('H',1),1); return g; }
    if (k === 'SiH4' || kl === 'silane') { const g = makeGraph(), si = g.addAtom('Si',4); for (let i=0;i<4;i++) g.addBond(si,g.addAtom('H',1),1); return g; }
    if (k === 'PH3' || kl === 'phosphane' || kl === 'phosphine') { const g = makeGraph(), p = g.addAtom('P',3); for (let i=0;i<3;i++) g.addBond(p,g.addAtom('H',1),1); return g; }
    if (k === 'H2S' || kl === 'sulfane' || kl === 'hydrogensulfide') { const g = makeGraph(), s = g.addAtom('S',2); g.addBond(s,g.addAtom('H',1),1); g.addBond(s,g.addAtom('H',1),1); return g; }
    if (k === 'BH3' || kl === 'borane') { const g = makeGraph(), b = g.addAtom('B',3); for (let i=0;i<3;i++) g.addBond(b,g.addAtom('H',1),1); return g; }
    if (k === 'AlH3' || kl === 'alumane') { const g = makeGraph(), a = g.addAtom('Al',3); for (let i=0;i<3;i++) g.addBond(a,g.addAtom('H',1),1); return g; }
    if (k === 'N2H4' || k === 'H2N-NH2' || k === 'H2NNH2' || kl === 'hydrazine' || kl === 'diazane') { const g = makeGraph(), n1 = g.addAtom('N',3), n2 = g.addAtom('N',3); g.addBond(n1,n2,1); return g.fillHydrogens(); }
    if (k === 'N2H2' || k === 'HN=NH' || kl === 'diazene') { const g = makeGraph(), n1 = g.addAtom('N',3), n2 = g.addAtom('N',3); g.addBond(n1,n2,2); return g.fillHydrogens(); }
    if (k === 'NH2OH' || kl === 'hydroxylamine') { const g = makeGraph(), n = g.addAtom('N',3), o = g.addAtom('O',2); g.addBond(n,o,1); return g.fillHydrogens(); }
    if (k === 'HCl' || k === 'H-Cl' || kl === 'hydrochloricacid' || kl === 'hydrogenchloride') { const g = makeGraph(); g.addBond(g.addAtom('H',1), g.addAtom('Cl',1), 1); return g; }
    if (k === 'HBr' || k === 'H-Br' || kl === 'hydrobromicacid' || kl === 'hydrogenbromide') { const g = makeGraph(); g.addBond(g.addAtom('H',1), g.addAtom('Br',1), 1); return g; }
    if (k === 'HF' || k === 'H-F' || kl === 'hydrofluoricacid') { const g = makeGraph(); g.addBond(g.addAtom('H',1), g.addAtom('F',1), 1); return g; }
    if (k === 'HI' || k === 'H-I' || kl === 'hydroiodicacid') { const g = makeGraph(); g.addBond(g.addAtom('H',1), g.addAtom('I',1), 1); return g; }
    if (k === 'HNO3' || kl === 'nitricacid') { const g = makeGraph(), n = g.addAtom('N',4,1), oh = g.addAtom('O',2); g.addBond(n,g.addAtom('O',2),2); g.addBond(n,g.addAtom('O',1,-1),1); g.addBond(n,oh,1); g.addBond(oh,g.addAtom('H',1),1); return g; }
    if (k === 'H3PO4' || kl === 'phosphoricacid') { const g = makeGraph(), p = g.addAtom('P',5); g.addBond(p,g.addAtom('O',2),2); for (let i=0;i<3;i++) { const o = g.addAtom('O',2); g.addBond(p,o,1); g.addBond(o,g.addAtom('H',1),1); } return g; }
    if (k === 'H2SO4' || kl === 'sulfuricacid') { const g = makeGraph(), s = g.addAtom('S',6), o3 = g.addAtom('O',2), o4 = g.addAtom('O',2); g.addBond(s,g.addAtom('O',2),2); g.addBond(s,g.addAtom('O',2),2); g.addBond(s,o3,1); g.addBond(s,o4,1); g.addBond(o3,g.addAtom('H',1),1); g.addBond(o4,g.addAtom('H',1),1); return g; }

    // Polyatomic & Organic Ions (Blue Book Chapter P-7)
    if (k === 'NH4+' || kl === 'ammonium' || kl === 'ammoniumion') { const g = makeGraph(), n = g.addAtom('N',4,1); for (let i=0;i<4;i++) g.addBond(n,g.addAtom('H',1),1); return g; }
    if (k === 'H3O+' || kl === 'hydronium' || kl === 'hydroniumion') { const g = makeGraph(), o = g.addAtom('O',3,1); for (let i=0;i<3;i++) g.addBond(o,g.addAtom('H',1),1); return g; }
    if (k === 'OH-' || kl === 'hydroxide' || kl === 'hydroxideion') { const g = makeGraph(); g.addBond(g.addAtom('O',1,-1), g.addAtom('H',1), 1); return g; }
    if (k === 'BH4-' || kl === 'borohydride' || kl === 'tetrahydroborate') { const g = makeGraph(), b = g.addAtom('B',4,-1); for (let i=0;i<4;i++) g.addBond(b,g.addAtom('H',1),1); return g; }
    if (k === 'CH3+' || kl === 'methylcation' || kl === 'carbocation') { const g = makeGraph(), c = g.addAtom('C',3,1); for (let i=0;i<3;i++) g.addBond(c,g.addAtom('H',1),1); return g; }
    if (k === 'CH3-' || kl === 'methanide' || kl === 'carbanion') { const g = makeGraph(), c = g.addAtom('C',3,-1); for (let i=0;i<3;i++) g.addBond(c,g.addAtom('H',1),1); return g; }
    if (k === 'CN-' || kl === 'cyanide' || kl === 'cyanideion') { const g = makeGraph(); g.addBond(g.addAtom('C',3,-1), g.addAtom('N',3), 3); return g; }
    if (k === 'NO2-' || kl === 'nitrite' || kl === 'nitriteion') { const g = makeGraph(), n = g.addAtom('N',3); g.addBond(n,g.addAtom('O',2),2); g.addBond(n,g.addAtom('O',1,-1),1); return g; }
    if (k === 'NO3-' || kl === 'nitrate' || kl === 'nitrateion') { const g = makeGraph(), n = g.addAtom('N',4,1); g.addBond(n,g.addAtom('O',2),2); g.addBond(n,g.addAtom('O',1,-1),1); g.addBond(n,g.addAtom('O',1,-1),1); return g; }
    if (k === 'CO32-' || kl === 'carbonate' || kl === 'carbonateion') { const g = makeGraph(), c = g.addAtom('C',4); g.addBond(c,g.addAtom('O',2),2); g.addBond(c,g.addAtom('O',1,-1),1); g.addBond(c,g.addAtom('O',1,-1),1); return g; }
    if (k === 'HCO3-' || kl === 'bicarbonate' || kl === 'bicarbonateion' || kl === 'hydrogencarbonate') { const g = makeGraph(), c = g.addAtom('C',4), oh = g.addAtom('O',2); g.addBond(c,g.addAtom('O',2),2); g.addBond(c,g.addAtom('O',1,-1),1); g.addBond(c,oh,1); g.addBond(oh,g.addAtom('H',1),1); return g; }
    if (k === 'CH3COO-' || kl === 'acetate' || kl === 'acetateion') { const g = makeGraph(), c1 = g.addAtom('C',4), c2 = g.addAtom('C',4); g.addBond(c1,c2,1); g.addBond(c2,g.addAtom('O',2),2); g.addBond(c2,g.addAtom('O',1,-1),1); return g.fillHydrogens(); }
    if (k === 'CH3NH3+' || kl === 'methanaminium') { const g = makeGraph(), c = g.addAtom('C',4), n = g.addAtom('N',4,1); g.addBond(c,n,1); return g.fillHydrogens(); }
    if (k === 'CH3CH2NH3+' || kl === 'ethanaminium') { const g = makeGraph(), c1 = g.addAtom('C',4), c2 = g.addAtom('C',4), n = g.addAtom('N',4,1); g.addBond(c1,c2,1); g.addBond(c2,n,1); return g.fillHydrogens(); }
    if (k === 'SO42-' || kl === 'sulfate' || kl === 'sulfateion') { const g = makeGraph(), s = g.addAtom('S',6); g.addBond(s,g.addAtom('O',2),2); g.addBond(s,g.addAtom('O',2),2); g.addBond(s,g.addAtom('O',1,-1),1); g.addBond(s,g.addAtom('O',1,-1),1); return g; }
    if (k === 'PO43-' || kl === 'phosphate' || kl === 'phosphateion') { const g = makeGraph(), p = g.addAtom('P',5); g.addBond(p,g.addAtom('O',2),2); for (let i=0;i<3;i++) g.addBond(p,g.addAtom('O',1,-1),1); return g; }
    return null;
  }

  function buildFromSpec(spec) {
    if (!spec || !makeGraph || !layoutMoleculeOnGrid) return null;
    if (spec.startsWith('direct:')) return buildDirectStereoLayout(spec.slice(7));
    if (spec.startsWith('alkane:')) return buildStraightAlkaneLayout(Number(spec.slice(7)) || 4);
    if (spec.startsWith('benzene:')) return layoutMoleculeOnGrid(buildFromBenzeneSpec(spec.slice(8)));
    if (spec.startsWith('ring:')) {
      const rk = spec.slice(5);
      const dir = buildDirectStereoLayout(rk); if (dir) return dir;
      return layoutMoleculeOnGrid(buildRingGraph(rk));
    }
    const sp = buildSpecialMoleculeGraph(normalizeInput(spec));
    if (sp) return layoutMoleculeOnGrid(sp);
    return layoutMoleculeOnGrid(parseCondensedToGraph(spec) || parseSingleFormulaToGraph(spec));
  }

  function findCustomCompoundByName(rawKey) {
    if (!Array.isArray(global.CUSTOM_COMPOUNDS)) return null;
    const normTh = rawKey.replace(/\s+/g, '');
    return global.CUSTOM_COMPOUNDS.find((item) =>
      (item.iupac && item.iupac.toLowerCase() === rawKey) ||
      (item.display && item.display.toLowerCase() === rawKey) ||
      (item.th && (item.th.toLowerCase() === rawKey || item.th.replace(/\s+/g, '').toLowerCase() === normTh || item.th.replace(/\([^)]*\)/g, '').trim().toLowerCase() === rawKey)) ||
      (Array.isArray(item.aliases) && item.aliases.some((a) => a.toLowerCase() === rawKey))
    ) || null;
  }

  function parseCondensedToGraph(rawStr) {
    if (!makeGraph) return null;
    const sp = buildSpecialMoleculeGraph(normalizeInput(rawStr)); if (sp) return sp;
    let s = normalizeInput(rawStr).replace(/\s+/g, ''); if (!s) return null;
    const cycM = s.match(/^cyclo-?\((.+)\)$/i), isRing = !!cycM; if (cycM) s = cycM[1];

    // Rewrite leading HOOC (e.g., HOOCCOOH, HOOCCH2COOH) -> HOC(=O)
    if (s.startsWith('HOOC')) s = 'HOC(=O)' + s.slice(4);

    // Expand common alkyl shorthands (C2H5OH, CH3COOC2H5, C3H7OH) when paired with another group
    if (/^(?:C2H5|C3H7|C4H9).+/.test(s)) {
      s = s.replace(/^C2H5/, 'CH3CH2').replace(/^C3H7/, 'CH3CH2CH2').replace(/^C4H9/, 'CH3CH2CH2CH2');
    }
    if (!/^C\d+H\d+$/.test(s)) {
      s = s.replace(/C2H5/g, 'CH2CH3').replace(/C3H7/g, 'CH2CH2CH3').replace(/C4H9/g, 'CH2CH2CH2CH3');
    }

    // Rewrite leading bracket multipliers like (CH3)3C(CH2)2COOH -> CH3C(CH3)(CH3)(CH2)2COOH
    const leadB = s.match(/^\(([^()]+)\)(\d+)([A-Z][a-z]?(?:H\d*)?)(.*)$/);
    if (leadB) {
      const grp = leadB[1], cnt = Number(leadB[2]), ctr = leadB[3], rest = leadB[4];
      const bgrp = grp.toUpperCase() === 'H3C' ? 'CH3' : (grp === 'CH3CH2' ? 'CH2CH3' : grp);
      if (cnt >= 2) s = grp + ctr + `(${bgrp})`.repeat(cnt - 1) + rest;
      else if (cnt === 1) s = grp + ctr + rest;
    }

    // Functional-group condensed shorthands (order matters: COOH -> COO ester -> CO ketone/acyl -> CHO/CN)
    s = s
      .replace(/COOH\b/g, 'C(=O)OH')
      .replace(/SO3H\b/g, 'S(=O)(=O)OH')
      .replace(/COO(?=[A-Z(])/g, 'C(=O)O')
      .replace(/CHO\b/g, 'C(=O)H')
      .replace(/CONH2/g, 'C(=O)NH2')
      .replace(/CO(?=(?:Cl|Br|F|I|N|C|\())/g, 'C(=O)')
      .replace(/CN\b/g, 'C#N');

    s = s.replace(/\(([^()]+)\)(\d+)/g, (_, inner, n) => {
      const k = Math.min(14, Number(n));
      return k <= 1 ? `(${inner})` : /^CH2$/i.test(inner) ? inner.repeat(k) : `(${inner})`.repeat(k);
    });

    const tokens = []; let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if ('()-=#'.includes(ch)) { tokens.push({ type:'sym', val:ch }); i++; continue; }
      if (s.slice(i, i + 3) === 'NO2' && !(i + 3 < s.length && /[a-z0-9]/.test(s[i + 3]))) {
        tokens.push({ type:'nitro' }); i += 3; continue;
      }
      if (/[A-Z]/.test(ch)) {
        let el = ch;
        if (i + 1 < s.length && /[a-z]/.test(s[i + 1]) && DEFAULT_VALENCE[ch + s[i + 1]] !== undefined) { el = ch + s[i + 1]; i += 2; }
        else i++;
        if (DEFAULT_VALENCE[el] === undefined) return null;
        let rep = 1, hCnt = 0;
        if (el !== 'H' && i < s.length && s[i] === 'H' && !(i + 1 < s.length && /[a-z]/.test(s[i + 1]))) {
          i++; let num = ''; while (i < s.length && /\d/.test(s[i])) num += s[i++]; hCnt = num ? Number(num) : 1;
        } else if (i < s.length && /\d/.test(s[i])) {
          let num = ''; while (i < s.length && /\d/.test(s[i])) num += s[i++]; rep = Math.min(14, Number(num));
        }
        const atStart = !tokens.length;
        const nextIsAtom = i < s.length && /[A-Z]/.test(s[i]);
        if (el === 'H' && (rep > 1 || (atStart && nextIsAtom))) tokens.push({ type:'leadMono', el:'H', count:rep });
        else if (atStart && nextIsAtom && MONOVALENT.has(el)) tokens.push({ type:'leadMono', el, count:rep });
        else for (let r = 0; r < rep; r++) tokens.push({ type:'atom', el, hCnt: r === 0 ? hCnt : 0 });
        continue;
      }
      return null;
    }
    if (!tokens.some((t) => t.type === 'atom')) return null;

    const g = makeGraph(), stk = [], leadMonos = []; let cur = -1, first = -1, pOrd = 1;
    for (const tk of tokens) {
      if (tk.type === 'sym') {
        if (tk.val === '-') pOrd = 1;
        else if (tk.val === '=') pOrd = 2;
        else if (tk.val === '#') pOrd = 3;
        else if (tk.val === '(') { stk.push(cur); pOrd = 1; }
        else if (tk.val === ')') { if (stk.length) cur = stk.pop(); pOrd = 1; }
      } else if (tk.type === 'leadMono') {
        for (let k = 0; k < tk.count; k++) leadMonos.push(tk.el);
      } else if (tk.type === 'nitro') {
        if (cur !== -1) addNitro(g, cur);
        pOrd = 1;
      } else {
        const id = g.addAtom(tk.el, DEFAULT_VALENCE[tk.el]);
        if (first === -1) first = id;
        const hadP = cur !== -1;
        if (hadP) g.addBond(cur, id, pOrd);
        pOrd = 1;
        while (leadMonos.length) g.addBond(id, g.addAtom(leadMonos.shift(), 1), 1);
        for (let k = 0; k < tk.hCnt; k++) g.addBond(id, g.addAtom('H', 1), 1);
        if (!hadP || !MONOVALENT.has(tk.el)) cur = id;
      }
    }
    if (isRing && first !== -1 && cur !== -1 && first !== cur) g.addBond(cur, first, pOrd);
    // Upgrade hypervalent S (4/6) and P (5) when explicitly bonded (e.g. -SO3H, DMSO, PO4)
    g.atoms.forEach((a, idx) => {
      const u = g.used(idx);
      if (a.el === 'S' && u > 2) a.valence = u <= 4 ? 4 : 6;
      else if (a.el === 'P' && u > 3) a.valence = 5;
    });
    for (const e of g.bonds) {
      const rA = g.atoms[e.a].valence - g.used(e.a), rB = g.atoms[e.b].valence - g.used(e.b);
      if (rA > 0 && rB > 0 && g.atoms[e.a].el !== 'H' && g.atoms[e.b].el !== 'H') {
        e.order += Math.min(rA, rB, 3 - e.order);
      }
    }
    g.fillHydrogens();
    return g.atoms.length >= 2 ? g : null;
  }

  function parseFormulaCounts(rawStr) {
    let s = normalizeInput(rawStr).replace(/\s+/g, '').replace(/\(([^()]+)\)(\d*)/g, (_, inn, m) => inn.repeat(m ? Number(m) : 1));
    if (!s) return null;
    const c = {}, re = /([A-Z][a-z]?)(\d*)/g; let m, len = 0;
    while ((m = re.exec(s)) !== null) {
      if (m.index !== len || DEFAULT_VALENCE[m[1]] === undefined) return null;
      len += m[0].length;
      c[m[1]] = (c[m[1]] || 0) + (m[2] ? Number(m[2]) : 1);
    }
    return len === s.length && Object.keys(c).length ? c : null;
  }
  function countsEq(a, b) { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((k) => a[k] === b[k]); }

  function parseSingleFormulaToGraph(rawStr) {
    if (!makeGraph) return null;
    const sp = buildSpecialMoleculeGraph(normalizeInput(rawStr)); if (sp) return sp;
    const c = parseFormulaCounts(rawStr); if (!c) return null;
    if (countsEq(c, {C:6,H:6})) return buildBenzeneGraph();
    if (countsEq(c, {C:5,H:5,N:1})) return buildRingGraph('pyridine');
    if (countsEq(c, {C:4,H:4,N:2})) return buildRingGraph('pyrazine');
    if (countsEq(c, {C:4,H:5,N:1})) return buildRingGraph('1H-pyrrole');
    if (countsEq(c, {C:4,H:4,O:1})) return buildRingGraph('furan');
    if (countsEq(c, {C:4,H:4,S:1})) return buildRingGraph('thiophene');
    const els = Object.keys(c), metals = els.filter(isMetal);
    if (!metals.length && c.C) {
      const C = c.C, H = c.H || 0, O = c.O || 0, N = c.N || 0, S = c.S || 0;
      const hals = []; for (const h of ['F','Cl','Br','I']) for (let k = 0; k < (c[h] || 0); k++) hals.push(h);
      const ihdRaw = C + 1 - (H + hals.length - N) / 2; if (!Number.isInteger(ihdRaw) || ihdRaw < 0) return null;
      let ihd = ihdRaw, g = makeGraph(), cIds = [];
      for (let i = 0; i < C; i++) cIds.push(g.addAtom('C', 4));
      for (let i = 0; i < C - 1; i++) g.addBond(cIds[i], cIds[i + 1], 1);
      let rO = O, rN = N, rS = S, cc = C - 1;
      while (ihd > 0 && rO > 0 && cc >= 0) { if (g.atoms[cIds[cc]].valence - g.used(cIds[cc]) >= 2) { g.addBond(cIds[cc], g.addAtom('O', 2), 2); ihd--; rO--; } cc--; }
      if (ihd >= 2 && rN > 0 && g.atoms[cIds[C - 1]].valence - g.used(cIds[C - 1]) >= 3) { g.addBond(cIds[C - 1], g.addAtom('N', 3), 3); ihd -= 2; rN--; }
      for (let p = 0; p < 2 && ihd > 0; p++) for (let i = 0; i < C - 1 && ihd > 0; i++) {
        const e = g.bonds.find((b) => (b.a === cIds[i] && b.b === cIds[i + 1]) || (b.a === cIds[i + 1] && b.b === cIds[i]));
        if (e && e.order < 3 && g.atoms[cIds[i]].valence - g.used(cIds[i]) >= 1 && g.atoms[cIds[i + 1]].valence - g.used(cIds[i + 1]) >= 1) { e.order++; ihd--; }
      }
      if (ihd > 0 && C >= 3) { g.addBond(cIds[0], cIds[C - 1], 1); ihd--; }
      if (ihd !== 0) return null;
      const att = (el, v) => { for (let i = C - 1; i >= 0; i--) if (g.atoms[cIds[i]].valence - g.used(cIds[i]) >= 1) { g.addBond(cIds[i], g.addAtom(el, v), 1); return true; } return false; };
      while (rO-- > 0) if (!att('O', 2)) return null;
      while (rS-- > 0) if (!att('S', 2)) return null;
      while (rN-- > 0) if (!att('N', 3)) return null;
      for (const h of hals) if (!att(h, 1)) return null;
      g.fillHydrogens();
      return g.atoms.filter((a) => a.el === 'H').length === H ? g : null;
    }
    return null;
  }

  function buildAllIsomersFromMolecularFormula(rawStr) {
    const sp = buildSpecialMoleculeGraph(normalizeInput(rawStr));
    if (sp) { const lay = layoutMoleculeOnGrid(sp); return lay ? [lay] : []; }
    const c = parseFormulaCounts(rawStr); if (!c) return [];
    const presets = [
      { c:{C:2,H:4,O:1}, specs:['CH3CHO','ring:oxirane'] },
      { c:{C:2,H:6,O:1}, specs:['CH3CH2OH','CH3OCH3'] },
      { c:{C:3,H:6,O:1}, specs:['CH3C(=O)CH3','CH3CH2C(=O)H','CH2=CHCH2OH'] },
      { c:{C:2,H:4,O:2}, specs:['CH3COOH','HC(=O)OCH3'] },
      { c:{C:4,H:8},     specs:['direct:cis-but-2-ene','direct:trans-but-2-ene','CH2=CHCH2CH3','CH2=C(CH3)2','ring:cyclobutane'] },
      { c:{C:2,H:2,Cl:2},specs:['direct:cis-1,2-dichloroethene','direct:trans-1,2-dichloroethene'] },
      { c:{C:4,H:4,O:4}, specs:['direct:maleic acid','direct:fumaric acid'] },
      { c:{C:8,H:10},    specs:['benzene:1-CH3,2-CH3','benzene:1-CH3,3-CH3','benzene:1-CH3,4-CH3','benzene:1-CH2CH3'] },
      { c:{C:6,H:5,N:1,O:3}, specs:['benzene:1-OH,2-NO2','benzene:1-OH,3-NO2','benzene:1-OH,4-NO2'] },
      { c:{C:8,H:18},    specs:['alkane:8','CH3C(CH3)2CH2CH(CH3)CH3'] },
      { c:{C:12,H:26},   specs:['alkane:12'] },
      { c:{C:16,H:34},   specs:['alkane:16'] },
      { c:{C:4,H:10,O:1},specs:['HOCH2CH(CH3)CH3','CH3CH2CH2CH2OH','CH3CH(OH)CH2CH3','CH3C(OH)(CH3)CH3','CH3CH2OCH2CH3'] },
      { c:{C:5,H:12,O:1},specs:['HOCH2CH2CH(CH3)CH3','HOCH2CH(CH3)CH2CH3','CH3CH2CH2CH2CH2OH'] },
      { c:{C:7,H:6,O:3}, specs:['benzene:1-COOH,2-OH'] },
      { c:{C:9,H:8,O:4}, specs:['benzene:1-COOH,2-OCOCH3'] }
    ];
    const hit = presets.find((p) => countsEq(c, p.c));
    if (hit) return hit.specs.map(buildFromSpec).filter(Boolean);
    const single = layoutMoleculeOnGrid(parseSingleFormulaToGraph(rawStr));
    return single ? [single] : [];
  }

  /* --- GENERAL SUBSTITUTED BENZENE PARSER (o-/m-/p- & numbered parents) --- */
  const BENZ_PARENTS = {
    benzene: null,
    phenol: 'OH',
    toluene: 'CH3',
    aniline: 'NH2',
    anisole: 'OCH3',
    styrene: 'CH=CH2',
    'benzoic acid': 'COOH',
    benzaldehyde: 'CHO',
    benzonitrile: 'CN',
    benzamide: 'CONH2',
    acetophenone: 'COCH3'
  };
  const SUB_TO_GRP = {
    methyl:'CH3', ethyl:'CH2CH3', propyl:'CH2CH2CH3', isopropyl:'CH(CH3)2', 'tert-butyl':'C(CH3)3',
    fluoro:'F', chloro:'Cl', bromo:'Br', iodo:'I',
    hydroxy:'OH', amino:'NH2', nitro:'NO2', sulfanyl:'SH',
    methoxy:'OCH3', ethoxy:'OCH2CH3', cyano:'CN', formyl:'CHO', carboxy:'COOH', phenyl:'Ph'
  };

  function parseSubstitutedBenzene(key) {
    const bm = key.match(/^(.+?)(benzene|phenol|toluene|aniline|anisole|styrene|benzoic acid|benzaldehyde|benzonitrile|benzamide|acetophenone)$/);
    if (!bm) return null;
    let pref = bm[1].trim().replace(/-$/, '');
    const parent = bm[2], baseGrp = BENZ_PARENTS[parent];
    if (!pref) {
      return layoutMoleculeOnGrid(buildBenzeneGraph((g) => { if (baseGrp) attachGroupToAtom(g, 0, baseGrp); }));
    }
    // Expand ortho-/meta-/para- shorthand
    const ompM = pref.match(/^(?:(ortho|meta|para|[omp])-)(.+)$/);
    let ompLoc = null;
    if (ompM) {
      const tag = ompM[1][0];
      ompLoc = tag === 'o' ? 2 : tag === 'm' ? 3 : 4;
      pref = ompM[2];
    }

    const subRe = /(?:(\d+(?:,\d+)*)-)?(?:(di|tri|tetra))?(tert-butyl|isopropyl|methyl|ethyl|propyl|fluoro|chloro|bromo|iodo|hydroxy|amino|nitro|sulfanyl|methoxy|ethoxy|cyano|formyl|carboxy|phenyl)/g;
    const matches = [];
    let sm;
    while ((sm = subRe.exec(pref)) !== null) matches.push(sm);
    if (!matches.length) return null;

    return layoutMoleculeOnGrid(buildBenzeneGraph((g) => {
      if (baseGrp) attachGroupToAtom(g, 0, baseGrp);
      let nextAuto = baseGrp ? 2 : 1;
      for (const m of matches) {
        const grp = SUB_TO_GRP[m[3]];
        if (!grp) continue;
        const mult = m[2] ? GREEK_NUM[m[2]] : 1;
        let locs;
        if (m[1]) locs = m[1].split(',').map(Number);
        else if (ompLoc !== null && !baseGrp && mult === 2) locs = [1, ompLoc];
        else if (ompLoc !== null && baseGrp && mult === 1) locs = [ompLoc];
        else { locs = []; for (let k = 0; k < mult; k++) locs.push(nextAuto++); }
        for (const l of locs) attachGroupToAtom(g, ((l - 1) % 6 + 6) % 6, grp);
      }
    }));
  }

  function parseNameToLayout(rawStr) {
    let text = String(rawStr || '').trim();
    if (!text) return null;
    if (global.ChemI18nTH && global.ChemI18nTH.hasThai(text)) {
      const res = global.ChemI18nTH.resolveThaiCompoundName(text);
      if (res) {
        if (res.build) { const l = buildFromSpec(res.build); if (l) return l; }
        text = res.iupac || res.display || text;
      }
    }
    const key = text.toLowerCase().replace(/\s*\([^)]*\)\s*$/, '').trim();
    if (!key) return null;

    const custom = findCustomCompoundByName(key);
    if (custom && custom.build) return buildFromSpec(custom.build);
    const sp = buildSpecialMoleculeGraph(normalizeInput(text));
    if (sp) return layoutMoleculeOnGrid(sp);
    const dir = buildDirectStereoLayout(key); if (dir) return dir;
    if (key === 'benzene') return layoutMoleculeOnGrid(buildBenzeneGraph());
    const ringG = buildRingGraph(key);
    if (ringG) return layoutMoleculeOnGrid(ringG);
    const benzLay = parseSubstitutedBenzene(key);
    if (benzLay) return benzLay;

    // Simple esters: "<alkyl> <alk>anoate" (e.g., "ethyl propanoate", "methyl butanoate")
    const estM = key.match(/^(meth|eth|prop|but|pent|hex|hept|oct)yl\s+(meth|eth|prop|but|pent|hex|hept|oct)(?:an)?oate$/);
    if (estM) {
      const nAl = ROOTS[estM[1]], nAc = ROOTS[estM[2]], g = makeGraph();
      const acIds = []; for (let i = 0; i < nAc; i++) acIds.push(g.addAtom('C', 4));
      for (let i = 0; i < nAc - 1; i++) g.addBond(acIds[i], acIds[i + 1], 1);
      g.addBond(acIds[nAc - 1], g.addAtom('O', 2), 2);
      const oBr = g.addAtom('O', 2); g.addBond(acIds[nAc - 1], oBr, 1);
      let prev = oBr;
      for (let i = 0; i < nAl; i++) { const c = g.addAtom('C', 4); g.addBond(prev, c, 1); prev = c; }
      return layoutMoleculeOnGrid(g.fillHydrogens());
    }

    // Simple symmetric anhydrides: "<alk>anoic anhydride"
    const anhM = key.match(/^(form|acet|(?:meth|eth|prop|but|pent|hex)ano)ic\s+anhydride$/);
    if (anhM) {
      const nAc = anhM[1] === 'form' ? 1 : anhM[1] === 'acet' ? 2 : ROOTS[anhM[1].replace(/ano$/, '')];
      if (nAc) {
        const g = makeGraph(), oBr = g.addAtom('O', 2);
        for (let side = 0; side < 2; side++) {
          let prev = oBr;
          for (let i = 0; i < nAc; i++) { const c = g.addAtom('C', 4); g.addBond(prev, c, 1); if (i === 0) g.addBond(c, g.addAtom('O', 2), 2); prev = c; }
        }
        return layoutMoleculeOnGrid(g.fillHydrogens());
      }
    }

    // Simple alkoxyalkane ethers: "[loc-]alkoxyalkane" (e.g., "1-ethoxypropane", "methoxymethane")
    const ethM = key.match(/^(?:(\d+)-)?(meth|eth|prop|but|pent|hex)oxy(meth|eth|prop|but|pent|hex|hept|oct)ane$/);
    if (ethM) {
      const loc = ethM[1] ? Number(ethM[1]) : 1, nAlk = ROOTS[ethM[2]], nPar = ROOTS[ethM[3]];
      const g = makeGraph(), pIds = [];
      for (let i = 0; i < nPar; i++) pIds.push(g.addAtom('C', 4));
      for (let i = 0; i < nPar - 1; i++) g.addBond(pIds[i], pIds[i + 1], 1);
      const oBr = g.addAtom('O', 2); g.addBond(pIds[Math.max(0, Math.min(nPar - 1, loc - 1))], oBr, 1);
      let prev = oBr; for (let i = 0; i < nAlk; i++) { const c = g.addAtom('C', 4); g.addBond(prev, c, 1); prev = c; }
      return layoutMoleculeOnGrid(g.fillHydrogens());
    }

    // Skeletal replacement ('a') linear chains (e.g. 2,5,8,11-tetraoxatridecane)
    const aChainM = key.match(/^([\d,]+-(?:di|tri|tetra|penta|hexa)?(?:oxa|thia|aza|sila)(?:-[\d,]+-(?:di|tri|tetra)?(?:oxa|thia|aza|sila))*)(tridec|dodec|undec|pent|hex|hept|oct|non|dec)ane$/);
    if (aChainM) {
      const len = ROOTS[aChainM[2]], els = Array(len).fill('C');
      const segRe = /([\d,]+)-(?:di|tri|tetra|penta|hexa)?(oxa|thia|aza|sila)/g; let sm;
      while ((sm = segRe.exec(aChainM[1])) !== null) {
        const el = A_TO_EL[sm[2]];
        sm[1].split(',').map(Number).forEach((loc) => { if (loc >= 1 && loc <= len) els[loc - 1] = el; });
      }
      const g = makeGraph(), ids = els.map((el) => g.addAtom(el, DEFAULT_VALENCE[el]));
      for (let i = 0; i < len - 1; i++) g.addBond(ids[i], ids[i + 1], 1);
      return layoutMoleculeOnGrid(g.fillHydrogens());
    }

    // General IUPAC 2013 substitutive chain/ring parser
    const clean = key.replace(/^(cis|trans|\(e\)|\(z\)|e|z)-/i, '');
    const rm = clean.match(/^(.*?)(cyclo)?(hexadec|pentadec|tetradec|tridec|dodec|undec|meth|eth|prop|but|pent|hex|hept|oct|non|dec)(?=(?:a(?=-)|an|en|yn|-))(.*)$/);
    if (!rm) return null;
    let pref = rm[1].replace(/-$/, ''), isCyc = !!rm[2], len = ROOTS[rm[3]], tail = rm[4];
    if (!isCyc && !pref && tail === 'ane' && len >= 6) return buildStraightAlkaneLayout(len);

    const g = makeGraph(), cIds = [];
    for (let i = 0; i < len; i++) cIds.push(g.addAtom('C', 4));
    for (let i = 0; i < len - 1; i++) g.addBond(cIds[i], cIds[i + 1], 1);
    if (isCyc && len >= 3) g.addBond(cIds[len - 1], cIds[0], 1);
    const bondAt = (l, o) => { const i = l - 1; if (i >= 0 && i < len && (isCyc || i + 1 < len)) g.addBond(cIds[i], cIds[(i + 1) % len], o); };

    const enM = tail.match(/(?:^|a|-)(?:(\d+(?:,\d+)*)-)?(?:di|tri)?en(?:e|\b|-)/);
    if (enM) (enM[1] ? enM[1].split(',').map(Number) : [1]).forEach((l) => bondAt(l, 2));
    const ynM = tail.match(/(?:^|a|-)(?:(\d+(?:,\d+)*)-)?(?:di|tri)?yn(?:e|\b|-)/);
    if (ynM) (ynM[1] ? ynM[1].split(',').map(Number) : [1]).forEach((l) => bondAt(l, 3));

    const suffixLocs = (sfxRe, defLoc) => {
      const m = tail.match(sfxRe);
      return m && m[1] ? m[1].split(',').map(Number) : defLoc;
    };

    let primaryNId = null;
    const acylM = tail.match(/oyl\s+(fluoride|chloride|bromide|iodide)$/);
    if (/dioic acid$/.test(tail)) {
      g.addBond(cIds[0], g.addAtom('O', 2), 2); g.addBond(cIds[0], g.addAtom('O', 2), 1);
      if (len >= 2) { g.addBond(cIds[len - 1], g.addAtom('O', 2), 2); g.addBond(cIds[len - 1], g.addAtom('O', 2), 1); }
    } else if (/oic acid$/.test(tail)) {
      g.addBond(cIds[0], g.addAtom('O', 2), 2); g.addBond(cIds[0], g.addAtom('O', 2), 1);
    } else if (/sulfonic acid$/.test(tail)) {
      const locs = suffixLocs(/-(\d+(?:,\d+)*)-(?:di|tri)?sulfonic acid$/, [1]);
      locs.forEach((l) => { if (cIds[l - 1] !== undefined) addSulfonic(g, cIds[l - 1]); });
    } else if (acylM) {
      const hMap = { fluoride:'F', chloride:'Cl', bromide:'Br', iodide:'I' };
      g.addBond(cIds[0], g.addAtom('O', 2), 2); g.addBond(cIds[0], g.addAtom(hMap[acylM[1]], 1), 1);
    } else if (/diamide$/.test(tail)) {
      g.addBond(cIds[0], g.addAtom('O', 2), 2); primaryNId = g.addAtom('N', 3); g.addBond(cIds[0], primaryNId, 1);
      if (len >= 2) { g.addBond(cIds[len - 1], g.addAtom('O', 2), 2); g.addBond(cIds[len - 1], g.addAtom('N', 3), 1); }
    } else if (/amide$/.test(tail)) {
      g.addBond(cIds[0], g.addAtom('O', 2), 2); primaryNId = g.addAtom('N', 3); g.addBond(cIds[0], primaryNId, 1);
    } else if (/dinitrile$/.test(tail)) {
      g.addBond(cIds[0], g.addAtom('N', 3), 3);
      if (len >= 2) g.addBond(cIds[len - 1], g.addAtom('N', 3), 3);
    } else if (/nitrile$/.test(tail)) {
      g.addBond(cIds[0], g.addAtom('N', 3), 3);
    } else if (/dial$/.test(tail)) {
      g.addBond(cIds[0], g.addAtom('O', 2), 2);
      if (len >= 2) g.addBond(cIds[len - 1], g.addAtom('O', 2), 2);
    } else if (/al$/.test(tail)) {
      g.addBond(cIds[0], g.addAtom('O', 2), 2);
    } else if (/one$/.test(tail)) {
      suffixLocs(/-(\d+(?:,\d+)*)-(?:di|tri|tetra)?one$/, [Math.min(2, len)]).forEach((l) => {
        if (cIds[l - 1] !== undefined) g.addBond(cIds[l - 1], g.addAtom('O', 2), 2);
      });
    } else if (/peroxol$/.test(tail)) {
      suffixLocs(/-(\d+(?:,\d+)*)-(?:di|tri)?peroxol$/, [1]).forEach((l) => {
        if (cIds[l - 1] !== undefined) { const o1 = g.addAtom('O', 2), o2 = g.addAtom('O', 2); g.addBond(cIds[l - 1], o1, 1); g.addBond(o1, o2, 1); }
      });
    } else if (/thiol$/.test(tail)) {
      suffixLocs(/-(\d+(?:,\d+)*)-(?:di|tri|tetra)?thiol$/, [1]).forEach((l) => {
        if (cIds[l - 1] !== undefined) g.addBond(cIds[l - 1], g.addAtom('S', 2), 1);
      });
    } else if (/ol$/.test(tail)) {
      suffixLocs(/-(\d+(?:,\d+)*)-(?:di|tri|tetra)?ol$/, [1]).forEach((l) => {
        if (cIds[l - 1] !== undefined) g.addBond(cIds[l - 1], g.addAtom('O', 2), 1);
      });
    } else if (/amine$/.test(tail)) {
      suffixLocs(/-(\d+(?:,\d+)*)-(?:di|tri|tetra)?amine$/, [1]).forEach((l) => {
        if (cIds[l - 1] !== undefined) { const n = g.addAtom('N', 3); if (primaryNId === null) primaryNId = n; g.addBond(cIds[l - 1], n, 1); }
      });
    } else if (/imine$/.test(tail)) {
      suffixLocs(/-(\d+(?:,\d+)*)-(?:di|tri)?imine$/, [1]).forEach((l) => {
        if (cIds[l - 1] !== undefined) { const n = g.addAtom('N', 3); if (primaryNId === null) primaryNId = n; g.addBond(cIds[l - 1], n, 2); }
      });
    }

    if (pref) {
      // Handle N-alkyl substituents on amines/amides (e.g. N-methylmethanamine, N,N-dimethylethanamide)
      if (primaryNId !== null) {
        const nSubRe = /(n(?:,n)?)-(di)?(methyl|ethyl|propyl)/g;
        let nm;
        while ((nm = nSubRe.exec(pref)) !== null) {
          const cnt = nm[2] === 'di' || nm[1] === 'n,n' ? 2 : 1;
          for (let k = 0; k < cnt; k++) attachGroupToAtom(g, primaryNId, SUB_TO_GRP[nm[3]]);
        }
        pref = pref.replace(/(?:^|-)n(?:,n)?-(?:di)?(?:methyl|ethyl|propyl)/g, '');
      }

      const subRe = /(?:(\d+(?:,\d+)*)-)?(?:(di|tri|tetra))?(tert-butyl|isopropyl|butyl|methyl|ethyl|propyl|fluoro|chloro|bromo|iodo|hydroxy|amino|nitro|oxo|sulfanyl|methoxy|ethoxy|cyano|phenyl)/g;
      let sm;
      while ((sm = subRe.exec(pref)) !== null) {
        const mult = sm[2] ? GREEK_NUM[sm[2]] : 1;
        const locs = sm[1] ? sm[1].split(',').map(Number) : Array(mult).fill(1);
        for (const l of locs) {
          const cid = cIds[l - 1];
          if (cid === undefined) continue;
          if (sm[3] === 'oxo') g.addBond(cid, g.addAtom('O', 2), 2);
          else if (sm[3] === 'butyl') {
            const c1 = g.addAtom('C', 4), c2 = g.addAtom('C', 4), c3 = g.addAtom('C', 4);
            g.addBond(cid, c1, 1); g.addBond(c1, c2, 1); g.addBond(c2, c3, 1); g.addBond(c3, g.addAtom('C', 4), 1);
          } else if (SUB_TO_GRP[sm[3]]) {
            attachGroupToAtom(g, cid, SUB_TO_GRP[sm[3]]);
          }
        }
      }
    }
    return layoutMoleculeOnGrid(g.fillHydrogens());
  }

  /** Universal resolver for React Mode "Type Any Compound": Name (EN/ไทย) → Spec → Condensed → Formula */
  function resolveAnyToLayout(rawStr) {
    const s = String(rawStr || '').trim();
    if (!s) return null;
    return parseNameToLayout(s)
      || buildFromSpec(s)
      || layoutMoleculeOnGrid(parseCondensedToGraph(s))
      || buildAllIsomersFromMolecularFormula(s)[0]
      || null;
  }

  global.ChemBuilder = {
    buildFromSpec,
    buildFromName: parseNameToLayout,
    buildFromCondensed: (s) => layoutMoleculeOnGrid(parseCondensedToGraph(s)),
    buildFromMolecularFormula: (s) => buildAllIsomersFromMolecularFormula(s)[0] || null,
    buildAllIsomersFromMolecularFormula,
    buildFromDrawing: (st, sp) => layoutMoleculeOnGrid(parseDrawingToGraph(st, sp)),
    analyzeDrawingPreview,
    buildFromImage: (img) => layoutMoleculeOnGrid(scanImageToGraph(img)),
    beautifySkeletalCoords,
    layoutMoleculeOnGrid,
    resolveAnyToLayout,
    parseCondensedToGraph,
    makeGraph,
    version: '4.1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);