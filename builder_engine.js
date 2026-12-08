/**
 * builder_engine.js v3.2 — Modular Reverse Chemistry & Multi-Ring Layout Engine
 * Reads window.CUSTOM_COMPOUNDS from compounds.js.
 * New in v3.2:
 *  - Supports leading bracket multipliers like (CH3)3C(CH2)2COOH, (CH3)2CHOH, (CH3)4C
 *  - Supports ===/≡ & ==/= shortcuts, benzene:/alkane:/direct: specs, isomer cycler & sketch/scan
 */
(function (global) {
  'use strict';

  const DEFAULT_VALENCE = {
    H:1, He:0, Li:1, Be:2, B:3, C:4, N:3, O:2, F:1, Ne:0,
    Na:1, Mg:2, Al:3, Si:4, P:3, S:2, Cl:1, Ar:0,
    K:1, Ca:2, Sc:3, Ti:4, V:5, Cr:3, Mn:2, Fe:3, Co:2, Ni:2, Cu:2, Zn:2,
    Ga:3, Ge:4, As:3, Se:2, Br:1, Kr:0, Rb:1, Sr:2, Ag:1, Cd:2, Sn:4, I:1, Ba:2, Au:3, Hg:2, Pb:2
  };
  const NONMETALS = new Set(['H','C','N','O','F','P','S','Cl','Se','Br','I','He','Ne','Ar','Kr','Xe','Rn']);
  const METALLOIDS = new Set(['B','Si','Ge','As','Sb','Te','At']);
  const MONOVALENT = new Set(['H','F','Cl','Br','I']);
  const isMetal = (el) => !NONMETALS.has(el) && !METALLOIDS.has(el);

  const ROOTS = { meth:1,eth:2,prop:3,but:4,pent:5,hex:6,hept:7,oct:8,non:9,dec:10,undec:11,dodec:12,tridec:13,tetradec:14,pentadec:15,hexadec:16,heptadec:17,octadec:18,nonadec:19,icos:20,eicos:20 };
  const GREEK_NUM = { mono:1,di:2,tri:3,tetra:4,penta:5,hexa:6,hepta:7,octa:8,nona:9,deca:10 };
  const DIRS8 = [[0,1],[0,-1],[-1,0],[1,0],[-1,1],[1,1],[-1,-1],[1,-1]];

  function normalizeInput(raw) {
    const subs = '₀₁₂₃₄₅₆₇₈₉', sups = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    let s = String(raw || '').trim();
    for (let i = 0; i < 10; i++) s = s.split(subs[i]).join(String(i)).split(sups[i]).join(String(i));
    return s.replace(/⁺/g, '+').replace(/⁻/g, '-').replace(/[–—]/g, '-').replace(/===|≡/g, '#').replace(/==/g, '=').replace(/·/g, '');
  }

  function makeGraph() {
    const atoms = [], bonds = [];
    return {
      atoms, bonds,
      addAtom(el, val, charge = 0) { const id = atoms.length; atoms.push({ el, valence: val !== undefined ? val : (DEFAULT_VALENCE[el] ?? 1), charge }); return id; },
      addBond(a, b, order = 1) {
        if (a === b || a < 0 || b < 0 || a >= atoms.length || b >= atoms.length) return;
        const ex = bonds.find(e => (e.a === a && e.b === b) || (e.a === b && e.b === a));
        if (ex) { ex.order = Math.min(3, Math.max(ex.order, order)); return; }
        bonds.push({ a, b, order: Math.max(1, Math.min(3, order)) });
      },
      used(id) { let s = 0; for (const e of bonds) if (e.a === id || e.b === id) s += e.order; return s; },
      fillHydrogens() {
        const snap = atoms.length;
        for (let i = 0; i < snap; i++) {
          if (atoms[i].el === 'H' || isMetal(atoms[i].el)) continue;
          const rem = atoms[i].valence - this.used(i);
          for (let k = 0; k < rem; k++) this.addBond(i, this.addAtom('H', 1, 0), 1);
        }
        return this;
      }
    };
  }

  function addNitro(g, pid) { const n = g.addAtom('N', 4, 1); g.addBond(pid, n, 1); g.addBond(n, g.addAtom('O', 2, 0), 2); g.addBond(n, g.addAtom('O', 1, -1), 1); }

  function buildBenzeneGraph(subFn) {
    const g = makeGraph();
    for (let i = 0; i < 6; i++) g.addAtom('C', 4);
    for (let i = 0; i < 6; i++) g.addBond(i, (i + 1) % 6, i % 2 === 0 ? 2 : 1);
    if (typeof subFn === 'function') subFn(g);
    return g.fillHydrogens();
  }

  function buildFromBenzeneSpec(specStr) {
    const items = specStr.split(',').map(s => s.trim()).filter(Boolean);
    return buildBenzeneGraph((g) => {
      for (const item of items) {
        const m = item.match(/^(\d+)-(.+)$/); if (!m) continue;
        const idx = (Number(m[1]) - 1) % 6, grp = m[2];
        if (grp === 'CH3') g.addBond(idx, g.addAtom('C', 4), 1);
        else if (grp === 'CH2CH3') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('C', 4), 1); }
        else if (grp === 'CH=CH2') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('C', 4), 2); }
        else if (grp === 'OH') g.addBond(idx, g.addAtom('O', 2), 1);
        else if (grp === 'OCH3') { const o = g.addAtom('O', 2); g.addBond(idx, o, 1); g.addBond(o, g.addAtom('C', 4), 1); }
        else if (grp === 'NH2') g.addBond(idx, g.addAtom('N', 3), 1);
        else if (grp === 'NO2') addNitro(g, idx);
        else if (['F','Cl','Br','I'].includes(grp)) g.addBond(idx, g.addAtom(grp, 1), 1);
        else if (grp === 'CHO') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); }
        else if (grp === 'COOH') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, g.addAtom('O', 2), 1); }
        else if (grp === 'CN') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('N', 3), 3); }
        else if (grp === 'COCH3') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, g.addAtom('C', 4), 1); }
        else if (grp === 'CH2OH') { const c = g.addAtom('C', 4); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 1); }
        else if (grp === 'OCOCH3') { const o = g.addAtom('O', 2), ca = g.addAtom('C', 4); g.addBond(idx, o, 1); g.addBond(o, ca, 1); g.addBond(ca, g.addAtom('O', 2), 2); g.addBond(ca, g.addAtom('C', 4), 1); }
        else if (grp === 'COOCH3') { const c = g.addAtom('C', 4), o = g.addAtom('O', 2); g.addBond(idx, c, 1); g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, o, 1); g.addBond(o, g.addAtom('C', 4), 1); }
        else if (grp === 'NHCOCH3') { const n = g.addAtom('N', 3), ca = g.addAtom('C', 4); g.addBond(idx, n, 1); g.addBond(n, ca, 1); g.addBond(ca, g.addAtom('O', 2), 2); g.addBond(ca, g.addAtom('C', 4), 1); }
      }
    });
  }

  function buildStraightAlkaneLayout(N) {
    const nodes = [], edges = [];
    for (let i = 0; i < N; i++) nodes.push({ id:i, r:2, c:i+1, el:'C', valence:4, charge:0 });
    for (let i = 0; i < N - 1; i++) edges.push([i, i+1, 1]);
    const hL = nodes.length; nodes.push({ id:hL, r:2, c:0, el:'H', valence:1, charge:0 }); edges.push([0, hL, 1]);
    const hR = nodes.length; nodes.push({ id:hR, r:2, c:N+1, el:'H', valence:1, charge:0 }); edges.push([N-1, hR, 1]);
    for (let i = 0; i < N; i++) {
      const hU = nodes.length; nodes.push({ id:hU, r:1, c:i+1, el:'H', valence:1, charge:0 }); edges.push([i, hU, 1]);
      const hD = nodes.length; nodes.push({ id:hD, r:3, c:i+1, el:'H', valence:1, charge:0 }); edges.push([i, hD, 1]);
    }
    return { rows:5, cols:N+2, nodes, edges };
  }

  function buildDirectStereoLayout(key) {
    if (key === 'cis-but-2-ene') return { rows:6, cols:8, nodes:[{id:0,r:3,c:3,el:'C',valence:4},{id:1,r:3,c:4,el:'C',valence:4},{id:2,r:2,c:2,el:'C',valence:4},{id:3,r:2,c:5,el:'C',valence:4},{id:4,r:4,c:2,el:'H',valence:1},{id:5,r:4,c:5,el:'H',valence:1},{id:6,r:1,c:2,el:'H',valence:1},{id:7,r:2,c:1,el:'H',valence:1},{id:8,r:1,c:1,el:'H',valence:1},{id:9,r:1,c:5,el:'H',valence:1},{id:10,r:2,c:6,el:'H',valence:1},{id:11,r:1,c:6,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1],[2,6,1],[2,7,1],[2,8,1],[3,9,1],[3,10,1],[3,11,1]] };
    if (key === 'trans-but-2-ene') return { rows:7, cols:8, nodes:[{id:0,r:3,c:3,el:'C',valence:4},{id:1,r:3,c:4,el:'C',valence:4},{id:2,r:2,c:2,el:'C',valence:4},{id:3,r:4,c:5,el:'C',valence:4},{id:4,r:4,c:2,el:'H',valence:1},{id:5,r:2,c:5,el:'H',valence:1},{id:6,r:1,c:2,el:'H',valence:1},{id:7,r:2,c:1,el:'H',valence:1},{id:8,r:1,c:1,el:'H',valence:1},{id:9,r:5,c:5,el:'H',valence:1},{id:10,r:4,c:6,el:'H',valence:1},{id:11,r:5,c:6,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1],[2,6,1],[2,7,1],[2,8,1],[3,9,1],[3,10,1],[3,11,1]] };
    if (key === 'cis-1,2-dichloroethene') return { rows:5, cols:6, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:1,c:1,el:'Cl',valence:1},{id:3,r:1,c:4,el:'Cl',valence:1},{id:4,r:3,c:1,el:'H',valence:1},{id:5,r:3,c:4,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1]] };
    if (key === 'trans-1,2-dichloroethene') return { rows:5, cols:6, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:1,c:1,el:'Cl',valence:1},{id:3,r:3,c:4,el:'Cl',valence:1},{id:4,r:3,c:1,el:'H',valence:1},{id:5,r:1,c:4,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1]] };
    if (key === 'maleic acid') return { rows:6, cols:9, nodes:[{id:0,r:3,c:4,el:'C',valence:4},{id:1,r:3,c:5,el:'C',valence:4},{id:2,r:2,c:3,el:'C',valence:4},{id:3,r:2,c:6,el:'C',valence:4},{id:4,r:4,c:3,el:'H',valence:1},{id:5,r:4,c:6,el:'H',valence:1},{id:6,r:1,c:3,el:'O',valence:2},{id:7,r:2,c:2,el:'O',valence:2},{id:8,r:2,c:1,el:'H',valence:1},{id:9,r:1,c:6,el:'O',valence:2},{id:10,r:2,c:7,el:'O',valence:2},{id:11,r:2,c:8,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1],[2,6,2],[2,7,1],[7,8,1],[3,9,2],[3,10,1],[10,11,1]] };
    if (key === 'fumaric acid') return { rows:7, cols:9, nodes:[{id:0,r:3,c:4,el:'C',valence:4},{id:1,r:3,c:5,el:'C',valence:4},{id:2,r:2,c:3,el:'C',valence:4},{id:3,r:4,c:6,el:'C',valence:4},{id:4,r:4,c:3,el:'H',valence:1},{id:5,r:2,c:6,el:'H',valence:1},{id:6,r:1,c:3,el:'O',valence:2},{id:7,r:2,c:2,el:'O',valence:2},{id:8,r:2,c:1,el:'H',valence:1},{id:9,r:5,c:6,el:'O',valence:2},{id:10,r:4,c:7,el:'O',valence:2},{id:11,r:4,c:8,el:'H',valence:1}], edges:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1],[2,6,2],[2,7,1],[7,8,1],[3,9,2],[3,10,1],[10,11,1]] };
    return null;
  }

  function buildSpecialIonGraph(normKey) {
    const k = normKey.replace(/\s+/g, '').replace(/\^/g, '');
    if (k === 'NH4+' || k === 'ammonium') { const g = makeGraph(), n = g.addAtom('N', 4, 1); for (let i = 0; i < 4; i++) g.addBond(n, g.addAtom('H', 1), 1); return g; }
    if (k === 'H3O+' || k === 'hydronium') { const g = makeGraph(), o = g.addAtom('O', 3, 1); for (let i = 0; i < 3; i++) g.addBond(o, g.addAtom('H', 1), 1); return g; }
    if (k === 'OH-' || k === 'hydroxide') { const g = makeGraph(); g.addBond(g.addAtom('O', 1, -1), g.addAtom('H', 1), 1); return g; }
    if (k === 'CN-' || k === 'cyanide') { const g = makeGraph(); g.addBond(g.addAtom('C', 3, -1), g.addAtom('N', 3, 0), 3); return g; }
    if (k === 'NO3-' || k === 'nitrate') { const g = makeGraph(), n = g.addAtom('N', 4, 1); g.addBond(n, g.addAtom('O', 2, 0), 2); g.addBond(n, g.addAtom('O', 1, -1), 1); g.addBond(n, g.addAtom('O', 1, -1), 1); return g; }
    if (k === 'CO32-' || k === 'carbonate') { const g = makeGraph(), c = g.addAtom('C', 4, 0); g.addBond(c, g.addAtom('O', 2, 0), 2); g.addBond(c, g.addAtom('O', 1, -1), 1); g.addBond(c, g.addAtom('O', 1, -1), 1); return g; }
    if (k === 'CH3COO-' || k === 'acetate') { const g = makeGraph(), c1 = g.addAtom('C', 4), c2 = g.addAtom('C', 4); g.addBond(c1, c2, 1); g.addBond(c2, g.addAtom('O', 2, 0), 2); g.addBond(c2, g.addAtom('O', 1, -1), 1); return g.fillHydrogens(); }
    if (k === 'SO42-' || k === 'sulfate') { const g = makeGraph(), s = g.addAtom('S', 6, 0); g.addBond(s, g.addAtom('O', 2), 2); g.addBond(s, g.addAtom('O', 2), 2); g.addBond(s, g.addAtom('O', 1, -1), 1); g.addBond(s, g.addAtom('O', 1, -1), 1); return g; }
    if (k === 'H2SO4' || k === 'sulfuricacid') { const g = makeGraph(), s = g.addAtom('S', 6), o3 = g.addAtom('O', 2), o4 = g.addAtom('O', 2); g.addBond(s, g.addAtom('O', 2), 2); g.addBond(s, g.addAtom('O', 2), 2); g.addBond(s, o3, 1); g.addBond(s, o4, 1); g.addBond(o3, g.addAtom('H', 1), 1); g.addBond(o4, g.addAtom('H', 1), 1); return g; }
    return null;
  }

  function buildFromSpec(spec) {
    if (!spec) return null;
    if (spec.startsWith('direct:')) return buildDirectStereoLayout(spec.slice(7));
    if (spec.startsWith('alkane:')) return buildStraightAlkaneLayout(Number(spec.slice(7)) || 4);
    if (spec.startsWith('benzene:')) return layoutMoleculeOnGrid(buildFromBenzeneSpec(spec.slice(8)));
    const ion = buildSpecialIonGraph(normalizeInput(spec));
    if (ion) return layoutMoleculeOnGrid(ion);
    return layoutMoleculeOnGrid(parseCondensedToGraph(spec) || parseSingleFormulaToGraph(spec));
  }

  function findCustomCompoundByName(rawKey) {
    if (!Array.isArray(global.CUSTOM_COMPOUNDS)) return null;
    return global.CUSTOM_COMPOUNDS.find(item =>
      (item.iupac && item.iupac.toLowerCase() === rawKey) ||
      (item.display && item.display.toLowerCase() === rawKey) ||
      (Array.isArray(item.aliases) && item.aliases.some(a => a.toLowerCase() === rawKey))
    ) || null;
  }

  function parseCondensedToGraph(rawStr) {
    const ion = buildSpecialIonGraph(normalizeInput(rawStr)); if (ion) return ion;
    let s = normalizeInput(rawStr).replace(/\s+/g, ''); if (!s) return null;
    const cycM = s.match(/^cyclo-?\((.+)\)$/i), isRing = !!cycM; if (cycM) s = cycM[1];

    // Rewrite leading bracket multipliers like (CH3)3C(CH2)2COOH -> CH3C(CH3)(CH3)(CH2)2COOH
    const leadB = s.match(/^\(([^()]+)\)(\d+)([A-Z][a-z]?(?:H\d*)?)(.*)$/);
    if (leadB) {
      const grp = leadB[1], cnt = Number(leadB[2]), ctr = leadB[3], rest = leadB[4];
      const bgrp = grp.toUpperCase() === 'H3C' ? 'CH3' : (grp === 'CH3CH2' ? 'CH2CH3' : grp);
      if (cnt >= 2) s = grp + ctr + `(${bgrp})`.repeat(cnt - 1) + rest;
      else if (cnt === 1) s = grp + ctr + rest;
    }

    s = s.replace(/COOH\b/g, 'C(=O)OH').replace(/CHO\b/g, 'C(=O)H').replace(/CONH2/g, 'C(=O)NH2').replace(/CN\b/g, 'C#N');
    s = s.replace(/\(([^()]+)\)(\d+)/g, (_, inner, n) => { const k = Math.min(14, Number(n)); return k <= 1 ? `(${inner})` : /^CH2$/i.test(inner) ? inner.repeat(k) : `(${inner})`.repeat(k); });
    const tokens = []; let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if ('()-=#'.includes(ch)) { tokens.push({ type:'sym', val:ch }); i++; continue; }
      if (/[A-Z]/.test(ch)) {
        let el = ch; if (i+1<s.length && /[a-z]/.test(s[i+1]) && DEFAULT_VALENCE[ch+s[i+1]]!==undefined) { el=ch+s[i+1]; i+=2; } else i++;
        if (DEFAULT_VALENCE[el] === undefined) return null;
        let rep = 1, hCnt = 0;
        if (el !== 'H' && i < s.length && s[i] === 'H' && !(i+1<s.length && /[a-z]/.test(s[i+1]))) { i++; let num=''; while (i<s.length&&/\d/.test(s[i])) num+=s[i++]; hCnt=num?Number(num):1; }
        else if (i < s.length && /\d/.test(s[i])) { let num=''; while (i<s.length&&/\d/.test(s[i])) num+=s[i++]; rep=Math.min(14, Number(num)); }
        if (el === 'H' && rep > 1) tokens.push({ type:'hp', count:rep });
        else if (el === 'H' && !tokens.length && i < s.length && /[A-Z]/.test(s[i])) tokens.push({ type:'hp', count:1 });
        else for (let r = 0; r < rep; r++) tokens.push({ type:'atom', el, hCnt: r === 0 ? hCnt : 0 });
        continue;
      }
      return null;
    }
    if (!tokens.some(t => t.type === 'atom')) return null;
    const g = makeGraph(), stk = []; let cur = -1, first = -1, pOrd = 1, leadH = 0;
    for (const tk of tokens) {
      if (tk.type === 'sym') { if (tk.val==='-') pOrd=1; else if (tk.val==='=') pOrd=2; else if (tk.val==='#') pOrd=3; else if (tk.val==='(') { stk.push(cur); pOrd=1; } else if (tk.val===')') { if (stk.length) cur=stk.pop(); pOrd=1; } }
      else if (tk.type === 'hp') leadH += tk.count;
      else {
        const id = g.addAtom(tk.el, DEFAULT_VALENCE[tk.el]); if (first === -1) first = id;
        const hadP = cur !== -1; if (hadP) g.addBond(cur, id, pOrd); pOrd = 1;
        for (let k = 0; k < tk.hCnt + leadH; k++) g.addBond(id, g.addAtom('H', 1), 1); leadH = 0;
        if (!hadP || !MONOVALENT.has(tk.el)) cur = id;
      }
    }
    if (isRing && first !== -1 && cur !== -1 && first !== cur) g.addBond(cur, first, pOrd);
    for (const e of g.bonds) { const rA=g.atoms[e.a].valence-g.used(e.a), rB=g.atoms[e.b].valence-g.used(e.b); if (rA>0&&rB>0&&g.atoms[e.a].el!=='H'&&g.atoms[e.b].el!=='H') e.order+=Math.min(rA,rB,3-e.order); }
    g.fillHydrogens();
    return g.atoms.length >= 2 ? g : null;
  }

  function parseFormulaCounts(rawStr) {
    let s = normalizeInput(rawStr).replace(/\s+/g, '').replace(/\(([^()]+)\)(\d*)/g, (_, inn, m) => inn.repeat(m ? Number(m) : 1));
    if (!s) return null;
    const c = {}, re = /([A-Z][a-z]?)(\d*)/g; let m, len = 0;
    while ((m = re.exec(s)) !== null) { if (m.index !== len || DEFAULT_VALENCE[m[1]] === undefined) return null; len += m[0].length; c[m[1]] = (c[m[1]] || 0) + (m[2] ? Number(m[2]) : 1); }
    return len === s.length && Object.keys(c).length ? c : null;
  }
  function countsEq(a, b) { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(k => a[k] === b[k]); }

  function parseSingleFormulaToGraph(rawStr) {
    const ion = buildSpecialIonGraph(normalizeInput(rawStr)); if (ion) return ion;
    const c = parseFormulaCounts(rawStr); if (!c) return null;
    if (countsEq(c, {C:6,H:6})) return buildBenzeneGraph();
    if (countsEq(c, {C:1,O:2})) return parseCondensedToGraph('O=C=O');
    if (countsEq(c, {H:2,O:1})) return parseCondensedToGraph('H2O');
    if (countsEq(c, {N:1,H:3})) return parseCondensedToGraph('NH3');
    const els = Object.keys(c), metals = els.filter(isMetal);
    if (!metals.length && c.C) {
      const C = c.C, H = c.H || 0, O = c.O || 0, N = c.N || 0, S = c.S || 0;
      const hals = []; for (const h of ['F','Cl','Br','I']) for (let k = 0; k < (c[h]||0); k++) hals.push(h);
      const ihdRaw = C + 1 - (H + hals.length - N) / 2; if (!Number.isInteger(ihdRaw) || ihdRaw < 0) return null;
      let ihd = ihdRaw, g = makeGraph(), cIds = [];
      for (let i = 0; i < C; i++) cIds.push(g.addAtom('C', 4));
      for (let i = 0; i < C - 1; i++) g.addBond(cIds[i], cIds[i+1], 1);
      let rO = O, rN = N, rS = S, cc = C - 1;
      while (ihd > 0 && rO > 0 && cc >= 0) { if (g.atoms[cIds[cc]].valence - g.used(cIds[cc]) >= 2) { g.addBond(cIds[cc], g.addAtom('O', 2), 2); ihd--; rO--; } cc--; }
      if (ihd >= 2 && rN > 0 && g.atoms[cIds[C-1]].valence - g.used(cIds[C-1]) >= 3) { g.addBond(cIds[C-1], g.addAtom('N', 3), 3); ihd -= 2; rN--; }
      for (let p = 0; p < 2 && ihd > 0; p++) for (let i = 0; i < C - 1 && ihd > 0; i++) {
        const e = g.bonds.find(b => (b.a===cIds[i]&&b.b===cIds[i+1])||(b.a===cIds[i+1]&&b.b===cIds[i]));
        if (e && e.order < 3 && g.atoms[cIds[i]].valence-g.used(cIds[i])>=1 && g.atoms[cIds[i+1]].valence-g.used(cIds[i+1])>=1) { e.order++; ihd--; }
      }
      if (ihd > 0 && C >= 3) { g.addBond(cIds[0], cIds[C-1], 1); ihd--; }
      if (ihd !== 0) return null;
      const att = (el, v) => { for (let i = C-1; i >= 0; i--) if (g.atoms[cIds[i]].valence - g.used(cIds[i]) >= 1) { g.addBond(cIds[i], g.addAtom(el, v), 1); return true; } return false; };
      while (rO-- > 0) if (!att('O', 2)) return null;
      while (rS-- > 0) if (!att('S', 2)) return null;
      while (rN-- > 0) if (!att('N', 3)) return null;
      for (const h of hals) if (!att(h, 1)) return null;
      g.fillHydrogens();
      return g.atoms.filter(a => a.el === 'H').length === H ? g : null;
    }
    return null;
  }

  function buildAllIsomersFromMolecularFormula(rawStr) {
    const ion = buildSpecialIonGraph(normalizeInput(rawStr));
    if (ion) { const lay = layoutMoleculeOnGrid(ion); return lay ? [lay] : []; }
    const c = parseFormulaCounts(rawStr); if (!c) return [];
    const presets = [
      { c:{C:2,H:6,O:1}, specs:['CH3CH2OH','CH3OCH3'] },
      { c:{C:3,H:6,O:1}, specs:['CH3C(=O)CH3','CH3CH2C(=O)H','CH2=CHCH2OH'] },
      { c:{C:2,H:4,O:2}, specs:['CH3COOH','HC(=O)OCH3'] },
      { c:{C:4,H:8},     specs:['direct:cis-but-2-ene','direct:trans-but-2-ene','CH2=CHCH2CH3','CH2=C(CH3)2','cyclo-(CH2-CH2-CH2-CH2)'] },
      { c:{C:2,H:2,Cl:2},specs:['direct:cis-1,2-dichloroethene','direct:trans-1,2-dichloroethene'] },
      { c:{C:4,H:4,O:4}, specs:['direct:maleic acid','direct:fumaric acid'] },
      { c:{C:8,H:10},    specs:['benzene:1-CH3,2-CH3','benzene:1-CH3,3-CH3','benzene:1-CH3,4-CH3','benzene:1-CH2CH3'] },
      { c:{C:6,H:5,N:1,O:3}, specs:['benzene:1-OH,2-NO2','benzene:1-OH,3-NO2','benzene:1-OH,4-NO2'] },
      { c:{C:8,H:18},    specs:['alkane:8','CH3C(CH3)2CH2CH(CH3)CH3'] },
      { c:{C:12,H:26},   specs:['alkane:12'] },
      { c:{C:16,H:34},   specs:['alkane:16'] },
      { c:{C:4,H:10,O:1},specs:['HOCH2CH(CH3)CH3','CH3CH2CH2CH2OH','CH3CH(OH)CH2CH3','CH3C(OH)(CH3)CH3'] },
      { c:{C:5,H:12,O:1},specs:['HOCH2CH2CH(CH3)CH3','HOCH2CH(CH3)CH2CH3','CH3CH2CH2CH2CH2OH'] },
      { c:{C:7,H:6,O:3}, specs:['benzene:1-COOH,2-OH'] },
      { c:{C:9,H:8,O:4}, specs:['benzene:1-COOH,2-OCOCH3'] }
    ];
    const hit = presets.find(p => countsEq(c, p.c));
    if (hit) return hit.specs.map(buildFromSpec).filter(Boolean);
    const single = layoutMoleculeOnGrid(parseSingleFormulaToGraph(rawStr));
    return single ? [single] : [];
  }

  function parseNameToLayout(rawStr) {
    const key = String(rawStr || '').trim().toLowerCase().replace(/\s*\([^)]*\)\s*$/, '').trim();
    if (!key) return null;
    const custom = findCustomCompoundByName(key);
    if (custom && custom.build) return buildFromSpec(custom.build);
    const dir = buildDirectStereoLayout(key); if (dir) return dir;
    if (key === 'benzene') return layoutMoleculeOnGrid(buildBenzeneGraph());
    if (key === 'naphthalene') { const g = makeGraph(); for (let i=0;i<10;i++) g.addAtom('C',4); [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],[2,6,1],[6,7,2],[7,8,1],[8,9,2],[9,3,1]].forEach(([a,b,o])=>g.addBond(a,b,o)); return layoutMoleculeOnGrid(g.fillHydrogens()); }
    if (key === 'decalin') { const g = makeGraph(); for (let i=0;i<10;i++) g.addAtom('C',4); [[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[2,6],[6,7],[7,8],[8,9],[9,3]].forEach(([a,b])=>g.addBond(a,b,1)); return layoutMoleculeOnGrid(g.fillHydrogens()); }
    if (key === 'biphenyl') { const g = makeGraph(); for (let i=0;i<12;i++) g.addAtom('C',4); for (let i=0;i<6;i++) g.addBond(i,(i+1)%6,i%2===0?2:1); for (let i=0;i<6;i++) g.addBond(6+i,6+(i+1)%6,i%2===0?2:1); g.addBond(0,6,1); return layoutMoleculeOnGrid(g.fillHydrogens()); }
    if (key === 'dicyclohexylmethanol') { const g = makeGraph(); for (let i=0;i<13;i++) g.addAtom('C',4); g.addAtom('O',2); for (let i=0;i<6;i++) g.addBond(i,(i+1)%6,1); for (let i=0;i<6;i++) g.addBond(6+i,6+(i+1)%6,1); g.addBond(0,12,1); g.addBond(6,12,1); g.addBond(12,13,1); return layoutMoleculeOnGrid(g.fillHydrogens()); }

    const clean = key.replace(/^(cis|trans|e|z)-/i, '');
    const rm = clean.match(/^(.*?)(cyclo)?(hexadec|pentadec|tetradec|tridec|dodec|undec|meth|eth|prop|but|pent|hex|hept|oct|non|dec)(?=(?:a(?=-)|an|en|yn|-))(.*)$/);
    if (!rm) return null;
    let pref = rm[1].replace(/-$/, ''), isCyc = !!rm[2], len = ROOTS[rm[3]], tail = rm[4];
    if (!isCyc && !pref && tail === 'ane' && len >= 6) return buildStraightAlkaneLayout(len);

    const g = makeGraph(), cIds = [];
    for (let i = 0; i < len; i++) cIds.push(g.addAtom('C', 4));
    for (let i = 0; i < len - 1; i++) g.addBond(cIds[i], cIds[i+1], 1);
    if (isCyc && len >= 3) g.addBond(cIds[len-1], cIds[0], 1);
    const bondAt = (l, o) => { const i = l - 1; if (i >= 0 && i < len && (isCyc || i+1 < len)) g.addBond(cIds[i], cIds[(i+1)%len], o); };

    const enM = tail.match(/(?:^|a|-)(?:(\d+(?:,\d+)*)-)?(?:di|tri)?en(?:e|\b|-)/);
    if (enM) (enM[1] ? enM[1].split(',').map(Number) : [1]).forEach(l => bondAt(l, 2));
    const ynM = tail.match(/(?:^|a|-)(?:(\d+(?:,\d+)*)-)?(?:di|tri)?yn(?:e|\b|-)/);
    if (ynM) (ynM[1] ? ynM[1].split(',').map(Number) : [1]).forEach(l => bondAt(l, 3));

    if (/oic acid$/.test(tail)) { g.addBond(cIds[0], g.addAtom('O', 2), 2); g.addBond(cIds[0], g.addAtom('O', 2), 1); }
    else if (/amide$/.test(tail)) { g.addBond(cIds[0], g.addAtom('O', 2), 2); g.addBond(cIds[0], g.addAtom('N', 3), 1); }
    else if (/nitrile$/.test(tail)) g.addBond(cIds[0], g.addAtom('N', 3), 3);
    else if (/al$/.test(tail)) g.addBond(cIds[0], g.addAtom('O', 2), 2);
    else if (/one$/.test(tail)) { const m = tail.match(/-(\d+(?:,\d+)*)-/); (m ? m[1].split(',').map(Number) : [Math.min(2, len)]).forEach(l => { if (cIds[l-1]!==undefined) g.addBond(cIds[l-1], g.addAtom('O', 2), 2); }); }
    else if (/ol$/.test(tail)) { const m = tail.match(/-(\d+(?:,\d+)*)-/); (m ? m[1].split(',').map(Number) : [1]).forEach(l => { if (cIds[l-1]!==undefined) g.addBond(cIds[l-1], g.addAtom('O', 2), 1); }); }
    else if (/amine$/.test(tail)) { const m = tail.match(/-(\d+(?:,\d+)*)-/); (m ? m[1].split(',').map(Number) : [1]).forEach(l => { if (cIds[l-1]!==undefined) g.addBond(cIds[l-1], g.addAtom('N', 3), 1); }); }

    if (pref) {
      const subRe = /(?:(\d+(?:,\d+)*)-)?(?:(di|tri|tetra))?(methyl|ethyl|fluoro|chloro|bromo|iodo|hydroxy|amino|nitro)/g;
      let sm;
      while ((sm = subRe.exec(pref)) !== null) {
        const mult = sm[2] ? GREEK_NUM[sm[2]] : 1, locs = sm[1] ? sm[1].split(',').map(Number) : Array(mult).fill(1);
        for (const l of locs) {
          const cid = cIds[l - 1]; if (cid === undefined) continue;
          if (sm[3] === 'methyl') g.addBond(cid, g.addAtom('C', 4), 1);
          else if (sm[3] === 'ethyl') { const c = g.addAtom('C', 4); g.addBond(cid, c, 1); g.addBond(c, g.addAtom('C', 4), 1); }
          else if (['fluoro','chloro','bromo','iodo'].includes(sm[3])) g.addBond(cid, g.addAtom({fluoro:'F',chloro:'Cl',bromo:'Br',iodo:'I'}[sm[3]], 1), 1);
          else if (sm[3] === 'hydroxy') g.addBond(cid, g.addAtom('O', 2), 1);
          else if (sm[3] === 'amino') g.addBond(cid, g.addAtom('N', 3), 1);
          else if (sm[3] === 'nitro') addNitro(g, cid);
        }
      }
    }
    return layoutMoleculeOnGrid(g.fillHydrogens());
  }

  function ptLineDist(p, a, b) { const dx=b.x-a.x, dy=b.y-a.y, l2=dx*dx+dy*dy; if (!l2) return Math.hypot(p.x-a.x,p.y-a.y); const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l2)); return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy)); }
  function rdp(pts, eps) { if (pts.length<=2) return pts.slice(); let md=0, idx=0; for (let i=1;i<pts.length-1;i++) { const d=ptLineDist(pts[i],pts[0],pts[pts.length-1]); if (d>md) { md=d; idx=i; } } return md>eps ? rdp(pts.slice(0,idx+1),eps).slice(0,-1).concat(rdp(pts.slice(idx),eps)) : [pts[0],pts[pts.length-1]]; }

  function analyzeDrawingPreview(strokes, stamps = []) {
    if (!strokes || !strokes.length) return { vertices:[], edges:[] };
    const rawSegs = [];
    for (const st of strokes) {
      if (!st || st.length < 2) continue;
      const closed = Math.hypot(st[0].x-st[st.length-1].x, st[0].y-st[st.length-1].y) < 34 && st.length > 8;
      let simp;
      if (closed) { let fi=1, fd=0; for (let i=1;i<st.length;i++) { const d=Math.hypot(st[i].x-st[0].x,st[i].y-st[0].y); if (d>fd) { fd=d; fi=i; } } simp=rdp(st.slice(0,fi+1),16).slice(0,-1).concat(rdp(st.slice(fi),16)); }
      else simp = rdp(st, 16);
      for (let i = 0; i < simp.length - 1; i++) if (Math.hypot(simp[i+1].x-simp[i].x, simp[i+1].y-simp[i].y) >= 18) rawSegs.push({ a:simp[i], b:simp[i+1] });
    }
    if (!rawSegs.length) return { vertices:[], edges:[] };
    const med = rawSegs.map(s=>Math.hypot(s.b.x-s.a.x,s.b.y-s.a.y)).sort((a,b)=>a-b)[Math.floor(rawSegs.length/2)] || 50;
    const mergeR = Math.max(20, Math.min(34, med * 0.32)), verts = [], eMap = new Map();
    const getV = (p) => { let b=-1, bd=mergeR; for (let i=0;i<verts.length;i++) { const d=Math.hypot(verts[i].x-p.x,verts[i].y-p.y); if (d<bd) { bd=d; b=i; } } if (b!==-1) { const v=verts[b]; v.x=(v.x*v.cnt+p.x)/(v.cnt+1); v.y=(v.y*v.cnt+p.y)/(v.cnt+1); v.cnt++; return b; } verts.push({x:p.x,y:p.y,cnt:1,el:'C'}); return verts.length-1; };
    for (const seg of rawSegs) {
      const len = Math.hypot(seg.b.x-seg.a.x,seg.b.y-seg.a.y)||1, mid = {x:(seg.a.x+seg.b.x)/2,y:(seg.a.y+seg.b.y)/2}, pt = Math.max(18, Math.min(24, med*0.28));
      let pk = null;
      for (const [k] of eMap.entries()) {
        const [u,v] = k.split('-').map(Number), va = verts[u], vb = verts[v], el = Math.hypot(vb.x-va.x,vb.y-va.y)||1;
        if (ptLineDist(mid,va,vb)<pt && ptLineDist(seg.a,va,vb)<pt*1.2 && ptLineDist(seg.b,va,vb)<pt*1.2 && Math.abs(((seg.b.x-seg.a.x)*(vb.x-va.x)+(seg.b.y-seg.a.y)*(vb.y-va.y))/(len*el))>0.86 && len<=el*1.2) { pk=k; break; }
      }
      if (pk) eMap.set(pk, Math.min(3, eMap.get(pk)+1));
      else { const u=getV(seg.a), v=getV(seg.b); if (u!==v) { const k=u<v?`${u}-${v}`:`${v}-${u}`; eMap.set(k, Math.min(3, (eMap.get(k)||0)+1)); } }
    }
    verts.forEach(v => { let bd=38; for (const st of stamps) { const d=Math.hypot(v.x-st.x,v.y-st.y); if (d<bd) { bd=d; v.el=st.el; } } });
    return { vertices:verts, edges:[...eMap.entries()].map(([k,order])=>{ const [u,v]=k.split('-').map(Number); return {u,v,order}; }) };
  }

  function parseDrawingToGraph(strokes, stamps = []) {
    const prev = analyzeDrawingPreview(strokes, stamps); if (prev.vertices.length < 2 || !prev.edges.length) return null;
    const g = makeGraph(); prev.vertices.forEach(v => g.addAtom(v.el, DEFAULT_VALENCE[v.el] || 4));
    for (const e of prev.edges) { const mo = Math.min(e.order, g.atoms[e.u].valence-g.used(e.u), g.atoms[e.v].valence-g.used(e.v)); if (mo >= 1) g.addBond(e.u, e.v, mo); }
    return g.fillHydrogens();
  }

  function scanImageToGraph(imgEl) {
    if (!imgEl || !imgEl.naturalWidth) return null;
    const W=160, H=90, off=document.createElement('canvas'); off.width=W; off.height=H;
    const ctx=off.getContext('2d'); ctx.drawImage(imgEl,0,0,W,H); const d=ctx.getImageData(0,0,W,H).data;
    let bs=0, bc=0; for (let x=0;x<W;x++) for (const y of [0,H-1]) { const p=(y*W+x)*4; bs+=0.299*d[p]+0.587*d[p+1]+0.114*d[p+2]; bc++; }
    const bgL=(bs/bc)>128, mask=new Uint8Array(W*H);
    for (let i=0;i<W*H;i++) { const p=i*4, l=0.299*d[p]+0.587*d[p+1]+0.114*d[p+2]; if (d[p+3]>60 && (bgL?l<155:l>105)) mask[i]=1; }
    const seen=new Uint8Array(W*H), strokes=[], N8=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
    for (let y=1;y<H-1;y++) for (let x=1;x<W-1;x++) {
      const idx=y*W+x; if (!mask[idx]||seen[idx]) continue;
      const pts=[]; let cx=x, cy=y;
      while (true) { seen[cy*W+cx]=1; pts.push({x:cx*4,y:cy*4}); let f=false; for (const [dx,dy] of N8) { const nx=cx+dx, ny=cy+dy; if (nx>0&&nx<W-1&&ny>0&&ny<H-1&&mask[ny*W+nx]&&!seen[ny*W+nx]) { cx=nx; cy=ny; f=true; break; } } if (!f) break; }
      if (pts.length>=6) strokes.push(pts);
    }
    return parseDrawingToGraph(strokes, []);
  }

  function findSSSR(nodeIds, adjGetter) {
    const idSet = new Set(nodeIds), candMap = new Map(), edgeIndex = new Map(); let eCount = 0;
    for (const u of nodeIds) for (const nb of adjGetter(u)) {
      const v = nb.to; if (!idSet.has(v) || v <= u) continue; edgeIndex.set(`${u}-${v}`, eCount++);
      const q = [u], prev = new Map([[u, -1]]); let found = false;
      while (q.length && !found) { const c = q.shift(); for (const nx of adjGetter(c)) { const w = nx.to; if (!idSet.has(w)||prev.has(w)||(c===u&&w===v)||(c===v&&w===u)) continue; prev.set(w,c); if (w===v) { found=true; break; } q.push(w); } }
      if (found) { const p=[]; let cur=v; while (cur!==-1) { p.push(cur); cur=prev.get(cur); } if (p.length>=3&&p.length<=8) { const k=p.slice().sort((a,b)=>a-b).join(','); if (!candMap.has(k)) candMap.set(k,p); } }
    }
    const vis = new Set(); let comps = 0;
    for (const u of nodeIds) { if (vis.has(u)) continue; comps++; const q=[u]; vis.add(u); while (q.length) { const c=q.shift(); for (const nb of adjGetter(c)) if (idSet.has(nb.to)&&!vis.has(nb.to)) { vis.add(nb.to); q.push(nb.to); } } }
    const target = Math.max(0, eCount - nodeIds.length + comps); if (!target) return [];
    const pivots = new Map(), basis = [];
    for (const cyc of [...candMap.values()].sort((a,b)=>a.length-b.length)) {
      let mask = 0n; for (let i=0;i<cyc.length;i++) { const a=cyc[i], b=cyc[(i+1)%cyc.length], ix=edgeIndex.get(a<b?`${a}-${b}`:`${b}-${a}`); if (ix!==undefined) mask^=(1n<<BigInt(ix)); }
      let m = mask; while (m !== 0n) { const lsb = m & -m; if (pivots.has(lsb)) m ^= pivots.get(lsb); else { pivots.set(lsb, m); basis.push(cyc); break; } }
      if (basis.length >= target) break;
    }
    return basis;
  }

  function beautifySkeletalCoords(visibleNodes, info) {
    if (!visibleNodes || !visibleNodes.length) return new Map();
    const visIds = visibleNodes.map(n=>n.id), visSet = new Set(visIds), adj = new Map(visIds.map(id=>[id,[]]));
    for (const e of info.activeEdges) if (visSet.has(e.a)&&visSet.has(e.b)) { adj.get(e.a).push({to:e.b,order:e.order}); adj.get(e.b).push({to:e.a,order:e.order}); }
    const coords = new Map(), L = 1.0, rings = findSSSR(visIds, id=>adj.get(id)||[]).sort((a,b)=>b.length-a.length);
    const cenOf = () => { let sx=0, sy=0; for (const p of coords.values()) { sx+=p.x; sy+=p.y; } return { x:sx/Math.max(1,coords.size), y:sy/Math.max(1,coords.size) }; };
    const placeFromEdge = (seq, u, v, sgn) => {
      const N=seq.length, pu=coords.get(u), pv=coords.get(v), dx=pv.x-pu.x, dy=pv.y-pu.y, d=Math.hypot(dx,dy)||L, ap=(d/2)/Math.tan(Math.PI/N);
      const cx=(pu.x+pv.x)/2+(-dy/d)*sgn*ap, cy=(pu.y+pv.y)/2+(dx/d)*sgn*ap, R=Math.hypot(pu.x-cx,pu.y-cy), au=Math.atan2(pu.y-cy,pu.x-cx);
      let df=(Math.atan2(pv.y-cy,pv.x-cx)-au)%(2*Math.PI); if (df>Math.PI) df-=2*Math.PI; if (df<-Math.PI) df+=2*Math.PI;
      const sa=df>0?2*Math.PI/N:-2*Math.PI/N, iu=seq.indexOf(u), out=new Map();
      for (let k=0;k<N;k++) { const a=au+k*sa; out.set(seq[(iu+k)%N],{x:cx+R*Math.cos(a),y:cy+R*Math.sin(a)}); }
      return { map:out, center:{x:cx,y:cy} };
    };
    const placeFromAnc = (seq, anc, outA) => {
      const N=seq.length, pa=coords.get(anc), R=L/(2*Math.sin(Math.PI/N)), cx=pa.x+R*Math.cos(outA), cy=pa.y+R*Math.sin(outA), i0=seq.indexOf(anc);
      for (let k=0;k<N;k++) { const nid=seq[(i0+k)%N]; if (!coords.has(nid)) { const a=outA+Math.PI+k*(2*Math.PI/N); coords.set(nid,{x:cx+R*Math.cos(a),y:cy+R*Math.sin(a)}); } }
    };
    const unp = rings.slice();
    if (unp.length) { const r0=unp.shift(), N=r0.length, R=L/(2*Math.sin(Math.PI/N)); r0.forEach((id,i)=>{ const a=-Math.PI/2+i*(2*Math.PI/N); coords.set(id,{x:R*Math.cos(a),y:R*Math.sin(a)}); }); }
    while (unp.length) {
      let prog = false;
      for (let i=0;i<unp.length;i++) {
        const ring=unp[i], sh=ring.filter(u=>coords.has(u));
        if (sh.length>=2) {
          let u=null, v=null; for (let k=0;k<ring.length;k++) if (coords.has(ring[k])&&coords.has(ring[(k+1)%ring.length])) { u=ring[k]; v=ring[(k+1)%ring.length]; break; }
          if (u!==null) { const cen=cenOf(), cp=placeFromEdge(ring,u,v,1), cm=placeFromEdge(ring,u,v,-1), ch=Math.hypot(cp.center.x-cen.x,cp.center.y-cen.y)>=Math.hypot(cm.center.x-cen.x,cm.center.y-cen.y)?cp.map:cm.map; for (const [nid,pt] of ch) if (!coords.has(nid)) coords.set(nid,pt); unp.splice(i,1); prog=true; break; }
        } else if (sh.length===1) { const cen=cenOf(), pa=coords.get(sh[0]); placeFromAnc(ring,sh[0],Math.atan2(pa.y-cen.y,pa.x-cen.x)); unp.splice(i,1); prog=true; break; }
      }
      if (prog) continue;
      let bp=null, bi=-1;
      for (let i=0;i<unp.length;i++) { const rs=new Set(unp[i]), q=[...coords.keys()].map(u=>({u,p:[u]})), vis=new Set(coords.keys()); while (q.length) { const {u,p}=q.shift(); for (const nb of adj.get(u)) { if (rs.has(nb.to)) { const cp=p.concat(nb.to); if (!bp||cp.length<bp.length) { bp=cp; bi=i; } q.length=0; break; } if (!vis.has(nb.to)) { vis.add(nb.to); q.push({u:nb.to,p:p.concat(nb.to)}); } } } }
      if (!bp) break;
      const cen=cenOf(); for (let i=1;i<bp.length;i++) { const u=bp[i-1], v=bp[i], pu=coords.get(u), ang=i===1?(Math.hypot(pu.x-cen.x,pu.y-cen.y)>1e-4?Math.atan2(pu.y-cen.y,pu.x-cen.x):0):Math.atan2(coords.get(bp[i-2]).y-pu.y,coords.get(bp[i-2]).x-pu.x)+Math.PI+(i%2===0?Math.PI/3:-Math.PI/3); coords.set(v,{x:pu.x+L*Math.cos(ang),y:pu.y+L*Math.sin(ang)}); }
      placeFromAnc(unp.splice(bi,1)[0], bp[bp.length-1], Math.atan2(coords.get(bp[bp.length-1]).y-coords.get(bp[bp.length-2]).y, coords.get(bp[bp.length-1]).x-coords.get(bp[bp.length-2]).x));
    }
    let offX = coords.size ? 2.6 : 0;
    const expand = () => {
      const q=[...coords.keys()];
      while (q.length) {
        const u=q.shift(), pu=coords.get(u), un=adj.get(u).filter(nb=>!coords.has(nb.to)); if (!un.length) continue;
        const pl=adj.get(u).filter(nb=>coords.has(nb.to)), lin=(adj.get(u).some(x=>x.order===3)||adj.get(u).filter(x=>x.order===2).length>=2)&&adj.get(u).length<=2;
        if (pl.length===1 && un.length===1) { const pp=coords.get(pl[0].to), inA=Math.atan2(pp.y-pu.y,pp.x-pu.x), a=lin?inA+Math.PI:inA+Math.PI+((pu.y-pp.y)>=0?-Math.PI/3:Math.PI/3); coords.set(un[0].to,{x:pu.x+L*Math.cos(a),y:pu.y+L*Math.sin(a)}); q.push(un[0].to); }
        else { let ax=0, ay=0; pl.forEach(nb=>{ const a=Math.atan2(coords.get(nb.to).y-pu.y,coords.get(nb.to).x-pu.x); ax+=Math.cos(a); ay+=Math.sin(a); }); const away=Math.hypot(ax,ay)>1e-4?Math.atan2(-ay,-ax):-Math.PI/6, sp=un.length===2?2*Math.PI/3:Math.min(Math.PI*1.35,Math.max(0,un.length-1)*(Math.PI/2.2)); un.forEach((nb,i)=>{ const a=un.length===1?away:away-sp/2+(i*sp)/(un.length-1); coords.set(nb.to,{x:pu.x+L*Math.cos(a),y:pu.y+L*Math.sin(a)}); q.push(nb.to); }); }
      }
    };
    expand();
    for (const sN of visibleNodes) { if (coords.has(sN.id)) continue; const comp=[], vis=new Set([sN.id]), q0=[sN.id]; while (q0.length) { const u=q0.shift(); comp.push(u); for (const nb of adj.get(u)) if (!vis.has(nb.to)) { vis.add(nb.to); q0.push(nb.to); } } coords.set(comp.slice().sort((a,b)=>adj.get(a).length-adj.get(b).length)[0],{x:offX,y:0}); offX+=2.2; expand(); }
    return coords;
  }

  function getGridDir(a, b) { const dr=b.r-a.r, dc=b.c-a.c; if (!dr&&!dc) return null; if (!dr) return {dr:0,dc:Math.sign(dc),steps:Math.abs(dc)}; if (!dc) return {dr:Math.sign(dr),dc:0,steps:Math.abs(dr)}; if (Math.abs(dr)===Math.abs(dc)) return {dr:Math.sign(dr),dc:Math.sign(dc),steps:Math.abs(dr)}; return null; }
  function orient2D(ax,ay,bx,by,cx,cy) { return (bx-ax)*(cy-ay)-(by-ay)*(cx-ax); }
  function segsCross(p1,p2,q1,q2) { if ((p1.c===q1.c&&p1.r===q1.r)||(p1.c===q2.c&&p1.r===q2.r)||(p2.c===q1.c&&p2.r===q1.r)||(p2.c===q2.c&&p2.r===q2.r)) return false; const o1=orient2D(p1.c,p1.r,p2.c,p2.r,q1.c,q1.r),o2=orient2D(p1.c,p1.r,p2.c,p2.r,q2.c,q2.r),o3=orient2D(q1.c,q1.r,q2.c,q2.r,p1.c,p1.r),o4=orient2D(q1.c,q1.r,q2.c,q2.r,p2.c,p2.r); if (((o1>0&&o2<0)||(o1<0&&o2>0))&&((o3>0&&o4<0)||(o3<0&&o4>0))) return true; const bx=(a,b,p)=>p.c>=Math.min(a.c,b.c)&&p.c<=Math.max(a.c,b.c)&&p.r>=Math.min(a.r,b.r)&&p.r<=Math.max(a.r,b.r); return (o1===0&&bx(p1,p2,q1))||(o2===0&&bx(p1,p2,q2))||(o3===0&&bx(q1,q2,p1))||(o4===0&&bx(q1,q2,p2)); }

  const RING_CACHE = new Map();
  function getRingVars(N, s) {
    const k = `${N}-${s}`; if (RING_CACHE.has(k)) return RING_CACHE.get(k);
    const bases = N===3?[[[0,0],[s,s],[s,-s]]]:N===4?[[[0,0],[0,2*s],[2*s,2*s],[2*s,0]]]:N===5?[[[0,0],[s,s],[3*s,s],[3*s,-s],[s,-s]]]:N===6?[[[0,0],[s,s],[3*s,s],[4*s,0],[3*s,-s],[s,-s]],[[0,0],[0,2*s],[s,3*s],[2*s,2*s],[2*s,0],[s,-s]]]:[];
    const syms=[(r,c)=>[r,c],(r,c)=>[c,-r],(r,c)=>[-r,-c],(r,c)=>[-c,r],(r,c)=>[r,-c],(r,c)=>[-r,c],(r,c)=>[c,r],(r,c)=>[-c,-r]];
    const vars=[], seen=new Set();
    for (const base of bases) for (const sym of syms) { const pts=base.map(([r,c])=>sym(r,c)); for (let sh=0;sh<N;sh++) { const rot=pts.slice(sh).concat(pts.slice(0,sh)), [r0,c0]=rot[0], nm=rot.map(([r,c])=>[r-r0,c-c0]), sk=nm.map(p=>`${p[0]},${p[1]}`).join(';'); if (!seen.has(sk)) { seen.add(sk); vars.push(nm); } } }
    RING_CACHE.set(k, vars); return vars;
  }

  function layoutMoleculeOnGrid(graph) {
    if (!graph || !graph.atoms || !graph.atoms.length) return null;
    const { atoms, bonds } = graph, n = atoms.length, adj = Array.from({length:n},()=>[]);
    for (const e of bonds) { adj[e.a].push({to:e.b,order:e.order}); adj[e.b].push({to:e.a,order:e.order}); }
    const visC = new Set(); let bestComp = [];
    for (let i=0;i<n;i++) { if (visC.has(i)) continue; const c=[], q=[i]; visC.add(i); while (q.length) { const u=q.shift(); c.push(u); for (const nb of adj[u]) if (!visC.has(nb.to)) { visC.add(nb.to); q.push(nb.to); } } if (c.length>bestComp.length) bestComp=c; }
    let heavy = bestComp.filter(i=>atoms[i].el!=='H'); if (!heavy.length) heavy=bestComp.slice();
    const hSet = new Set(heavy), rings = findSSSR(heavy, id=>adj[id]).sort((a,b)=>b.length-a.length);
    const placed = new Map(), occ = new Set(), pe = [], exE = new Set(), rcK = (r,c)=>`${r},${c}`, eK = (a,b)=>a<b?`${a}-${b}`:`${b}-${a}`;
    const commit = (id,r,c)=>{ placed.set(id,{r,c}); occ.add(rcK(r,c)); };
    const addPE = (a,b,o)=>{ const k=eK(a,b); if (!exE.has(k)) { exE.add(k); pe.push([a,b,o]); } };
    const canEdge = (pa,pb,exO=null)=>{ const d=getGridDir(pa,pb); if (!d) return false; for (let s=1;s<d.steps;s++) { const k=rcK(pa.r+d.dr*s,pa.c+d.dc*s); if (occ.has(k)||(exO&&exO.has(k))) return false; } for (const [ea,eb] of pe) if (segsCross(pa,pb,placed.get(ea),placed.get(eb))) return false; return true; };
    const blocks = (r,c)=>{ for (const [ea,eb] of pe) { const pa=placed.get(ea), pb=placed.get(eb), d=getGridDir(pa,pb); if (!d) continue; for (let s=1;s<d.steps;s++) if (pa.r+d.dr*s===r&&pa.c+d.dc*s===c) return true; } return false; };

    function placeRing(rIds, ancMap, prefD, pSc) {
      const N = rIds.length; let best = null, bs = -1e9;
      for (const sc of (pSc>1?[pSc,1]:[1,2])) {
        for (const vp of getRingVars(N, sc)) for (const rev of [false, true]) {
          const seq = rev ? [rIds[0], ...rIds.slice(1).reverse()] : rIds; let oR=0, oC=0;
          if (ancMap.size) { const [aId,aP]=ancMap.entries().next().value, pi=seq.indexOf(aId); oR=aP.r-vp[pi][0]; oC=aP.c-vp[pi][1]; }
          const cs=new Map(), nO=new Set(); let ok=true;
          for (let k=0;k<N;k++) { const id=seq[k], rr=vp[k][0]+oR, cc=vp[k][1]+oC; if (placed.has(id)) { if (placed.get(id).r!==rr||placed.get(id).c!==cc) { ok=false; break; } } else { if (occ.has(rcK(rr,cc))||blocks(rr,cc)) { ok=false; break; } nO.add(rcK(rr,cc)); } cs.set(id,{r:rr,c:cc}); }
          if (!ok) continue;
          for (let k=0;k<N;k++) { const u=seq[k], v=seq[(k+1)%N]; if (!(placed.has(u)&&placed.has(v))&&!canEdge(cs.get(u),cs.get(v),nO)) { ok=false; break; } }
          if (!ok) continue;
          let cr=0, cc=0; for (const p of cs.values()) { cr+=p.r; cc+=p.c; } cr/=N; cc/=N;
          let score = sc*10 + (prefD?(cr*prefD.r+cc*prefD.c)*2:0);
          if (placed.size) { let er=0, ec=0; for (const p of placed.values()) { er+=p.r; ec+=p.c; } score += Math.hypot(cr-er/placed.size, cc-ec/placed.size)*1.5; }
          if (score > bs) { bs = score; best = { seq, cs }; }
        }
        if (best) break;
      }
      if (!best) return false;
      for (const id of best.seq) if (!placed.has(id)) commit(id, best.cs.get(id).r, best.cs.get(id).c);
      for (const id of best.seq) for (const nb of adj[id]) if (placed.has(nb.to)) addPE(id, nb.to, nb.order);
      return true;
    }

    const unpR = rings.slice();
    if (unpR.length) { const r0=unpR.shift(); placeRing(r0, new Map(), null, (rings.length>1||r0.some(u=>adj[u].some(x=>hSet.has(x.to)&&!r0.includes(x.to))))?2:1); }
    while (unpR.length) {
      let prog = false;
      for (let i=0;i<unpR.length;i++) {
        const ring=unpR[i], sh=new Map(); for (const u of ring) if (placed.has(u)) sh.set(u, placed.get(u));
        if (sh.size) { let er=0,ec=0,sr=0,sc=0; for (const p of placed.values()) { er+=p.r; ec+=p.c; } er/=placed.size; ec/=placed.size; for (const p of sh.values()) { sr+=p.r; sc+=p.c; } sr/=sh.size; sc/=sh.size; if (placeRing(ring,sh,{r:sr-er,c:sc-ec},2)) { unpR.splice(i,1); prog=true; break; } }
      }
      if (prog) continue;
      let bp=null, bi=-1;
      for (let i=0;i<unpR.length;i++) { const rs=new Set(unpR[i]), q=[...placed.keys()].filter(u=>hSet.has(u)).map(u=>({u,p:[u]})), vis=new Set(q.map(x=>x.u)); while (q.length) { const {u,p}=q.shift(); for (const nb of adj[u]) { if (!hSet.has(nb.to)) continue; if (rs.has(nb.to)) { const cp=p.concat(nb.to); if (!bp||cp.length<bp.length) { bp=cp; bi=i; } q.length=0; break; } if (!vis.has(nb.to)) { vis.add(nb.to); q.push({u:nb.to,p:p.concat(nb.to)}); } } } }
      if (!bp) break;
      let er=0, ec=0; for (const p of placed.values()) { er+=p.r; ec+=p.c; } er/=placed.size; ec/=placed.size;
      let lok=true;
      for (let i=1;i<bp.length;i++) {
        const u=bp[i-1], v=bp[i], pu=placed.get(u); let dr0=pu.r-er, dc0=pu.c-ec; if (!dr0&&!dc0) { dr0=-1; dc0=0; }
        const dirs=DIRS8.slice().sort((a,b)=>-((a[0]*dr0+a[1]*dc0)/Math.hypot(a[0],a[1]))+((b[0]*dr0+b[1]*dc0)/Math.hypot(b[0],b[1])));
        let ok=false; for (const st of [2,3,1,4]) { for (const [dr,dc] of dirs) { const nr=pu.r+dr*st, nc=pu.c+dc*st; if (occ.has(rcK(nr,nc))||blocks(nr,nc)) continue; if (canEdge(pu,{r:nr,c:nc})) { commit(v,nr,nc); addPE(u,v,(adj[u].find(x=>x.to===v)||{order:1}).order); ok=true; break; } } if (ok) break; }
        if (!ok) { lok=false; break; }
      }
      if (lok) { const ring=unpR[bi], anc=bp[bp.length-1], pa=placed.get(anc), pp=placed.get(bp[bp.length-2]); if (placeRing(ring,new Map([[anc,pa]]),{r:pa.r-pp.r,c:pa.c-pp.c},2)) { unpR.splice(bi,1); prog=true; } }
      if (!prog) break;
    }

    if (!placed.size) commit(heavy.slice().sort((a,b)=>adj[a].filter(x=>hSet.has(x.to)).length-adj[b].filter(x=>hSet.has(x.to)).length||a-b)[0], 0, 0);
    const q = [...placed.keys()];
    while (q.length) {
      const u=q.shift(), pu=placed.get(u);
      for (const nb of adj[u].filter(x=>hSet.has(x.to)&&!placed.has(x.to)).sort((a,b)=>adj[b.to].filter(x=>hSet.has(x.to)).length-adj[a.to].filter(x=>hSet.has(x.to)).length)) {
        const v=nb.to; if (placed.has(v)) continue;
        const ex=adj[u].filter(x=>placed.has(x.to)).map(x=>[placed.get(x.to).r-pu.r,placed.get(x.to).c-pu.c]);
        const avgR=ex.reduce((s,d)=>s+d[0],0)/Math.max(1,ex.length), avgC=ex.reduce((s,d)=>s+d[1],0)/Math.max(1,ex.length);
        const dirs=DIRS8.slice().sort((a,b)=>((a[0]*avgR+a[1]*avgC)/Math.hypot(a[0],a[1]))-((b[0]*avgR+b[1]*avgC)/Math.hypot(b[0],b[1])));
        let ok=false;
        for (const st of (atoms[v].el==='O'&&adj[v].filter(x=>hSet.has(x.to)).length===1?[1,2,3]:[2,1,3,4])) {
          for (const [dr,dc] of dirs) { const nr=pu.r+dr*st, nc=pu.c+dc*st; if (occ.has(rcK(nr,nc))||blocks(nr,nc)) continue; const cand={r:nr,c:nc}; if (!canEdge(pu,cand)) continue; const oth=adj[v].filter(x=>placed.has(x.to)&&x.to!==u); if (oth.every(o=>canEdge(cand,placed.get(o.to)))) { commit(v,nr,nc); addPE(u,v,nb.order); oth.forEach(o=>addPE(v,o.to,o.order)); q.push(v); ok=true; break; } }
          if (ok) break;
        }
      }
    }
    for (const hId of bestComp) {
      if (placed.has(hId)) continue; const nb=adj[hId].find(x=>placed.has(x.to)); if (!nb) continue;
      const par=nb.to, pp=placed.get(par), ex=adj[par].filter(x=>placed.has(x.to)).map(x=>[placed.get(x.to).r-pp.r,placed.get(x.to).c-pp.c]);
      const avgR=ex.reduce((s,d)=>s+d[0],0)/Math.max(1,ex.length), avgC=ex.reduce((s,d)=>s+d[1],0)/Math.max(1,ex.length);
      const dirs=DIRS8.slice().sort((a,b)=>((a[0]*avgR+a[1]*avgC)/Math.hypot(a[0],a[1])+(a[0]&&a[1]?0.05:0))-((b[0]*avgR+b[1]*avgC)/Math.hypot(b[0],b[1])+(b[0]&&b[1]?0.05:0)));
      let ok=false; for (const st of [1,2,3,4]) { for (const [dr,dc] of dirs) { const nr=pp.r+dr*st, nc=pp.c+dc*st; if (occ.has(rcK(nr,nc))||blocks(nr,nc)) continue; if (canEdge(pp,{r:nr,c:nc})) { commit(hId,nr,nc); addPE(par,hId,nb.order); ok=true; break; } } if (ok) break; }
    }
    if (!placed.size) return null;
    let minR=Infinity,maxR=-Infinity,minC=Infinity,maxC=-Infinity;
    for (const p of placed.values()) { if (p.r<minR) minR=p.r; if (p.r>maxR) maxR=p.r; if (p.c<minC) minC=p.c; if (p.c>maxC) maxC=p.c; }
    const rows=Math.max(5,(maxR-minR+1)+2), cols=Math.max(5,(maxC-minC+1)+2), oR=Math.floor((rows-(maxR-minR+1))/2)-minR, oC=Math.floor((cols-(maxC-minC+1))/2)-minC;
    const idMap=new Map(), outNodes=[];
    for (const [oid,pos] of placed.entries()) { const nid=outNodes.length; idMap.set(oid,nid); outNodes.push({id:nid,r:pos.r+oR,c:pos.c+oC,el:atoms[oid].el,valence:atoms[oid].valence,charge:atoms[oid].charge||0}); }
    return { rows, cols, nodes:outNodes, edges:pe.filter(([a,b])=>idMap.has(a)&&idMap.has(b)).map(([a,b,o])=>[idMap.get(a),idMap.get(b),o]) };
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
    version: '3.2.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);