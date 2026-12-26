/**
 * subj_moles_energy.js v3.0 — Pre-Organic Foundation #4:
 * Formula/Equation Molar Mass & Ratios, % w/w • % v/v • % w/v • Molarity & Dilution,
 * Limiting Reagent, Reaction Energy, Le Chatelier & Guided Step-by-Step Balancer.
 * Registers cleanly via ChemSubjects (order: 40). 100% offline & Paper/Dark theme aware.
 */
(function (global) {
  'use strict';

  function gcd(a, b) { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); return b ? gcd(b, a % b) : a; }
  function lcm(a, b) { return (!a || !b) ? 0 : Math.abs((a / gcd(a, b)) * b); }

  function toSup(str) {
    const map = { '0':'⁰', '1':'¹', '2':'²', '3':'³', '4':'⁴', '5':'⁵', '6':'⁶', '7':'⁷', '8':'⁸', '9':'⁹', '-':'⁻', '+':'' };
    return String(str).split('').map((c) => map[c] ?? c).join('');
  }
  function toSub(str) {
    const map = { '0':'₀', '1':'₁', '2':'₂', '3':'₃', '4':'₄', '5':'₅', '6':'₆', '7':'₇', '8':'₈', '9':'₉' };
    return String(str).replace(/\d/g, (d) => map[d] || d);
  }
  function formatParticles(moles) {
    const val = Math.max(0, Number(moles) || 0) * 6.02214076e23;
    if (val === 0) return '0';
    const [mant, exp] = val.toExponential(2).split('e');
    return `${mant} × 10${toSup(Number(exp))}`;
  }

  // Standard IUPAC Atomic Weights (g/mol)
  const AW = {
    H:1.008, He:4.003, Li:6.94, Be:9.012, B:10.81, C:12.011, N:14.007, O:15.999, F:18.998, Ne:20.18,
    Na:22.99, Mg:24.305, Al:26.982, Si:28.085, P:30.974, S:32.06, Cl:35.45, Ar:39.948,
    K:39.098, Ca:40.078, Sc:44.956, Ti:47.867, V:50.942, Cr:51.996, Mn:54.938, Fe:55.845,
    Co:58.933, Ni:58.693, Cu:63.546, Zn:65.38, Ga:69.723, Ge:72.63, As:74.922, Se:78.971,
    Br:79.904, Kr:83.798, Rb:85.468, Sr:87.62, Ag:107.87, Cd:112.41, Sn:118.71, Sb:121.76,
    I:126.90, Xe:131.29, Cs:132.91, Ba:137.33, Pt:195.08, Au:196.97, Hg:200.59, Pb:207.2, Bi:208.98, U:238.03
  };

  /* --- CHEMICAL FORMULA & EQUATION PARSER (SUPPORTS PARENTHESES & RATIOS) --- */
  function normalizeChemText(s) {
    const subMap = { '₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9' };
    return String(s || '')
      .replace(/[₀-₉]/g, (c) => subMap[c] || c)
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseFormula(raw) {
    const s = normalizeChemText(raw).replace(/\s+/g, '');
    if (!s) return null;
    const stack = [{}];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '(' || ch === '[') {
        stack.push({});
        i++;
      } else if (ch === ')' || ch === ']') {
        if (stack.length <= 1) return null;
        i++;
        let numStr = '';
        while (i < s.length && /\d/.test(s[i])) numStr += s[i++];
        const mult = numStr ? Number(numStr) : 1;
        const grp = stack.pop();
        const top = stack[stack.length - 1];
        for (const [el, cnt] of Object.entries(grp)) top[el] = (top[el] || 0) + cnt * mult;
      } else if (/[A-Z]/.test(ch)) {
        let el = ch;
        i++;
        if (i < s.length && /[a-z]/.test(s[i])) el += s[i++];
        if (!AW[el]) return null;
        let numStr = '';
        while (i < s.length && /\d/.test(s[i])) numStr += s[i++];
        const cnt = numStr ? Number(numStr) : 1;
        const top = stack[stack.length - 1];
        top[el] = (top[el] || 0) + cnt;
      } else {
        return null;
      }
    }
    if (stack.length !== 1) return null;
    const counts = stack[0];
    const els = Object.keys(counts);
    if (!els.length) return null;
    let mw = 0;
    for (const el of els) mw += AW[el] * counts[el];
    const pcts = els.map((el) => ({ el, count: counts[el], pct: (AW[el] * counts[el] / mw) * 100 }));
    return { raw: s, display: toSub(s), counts, mw, pcts };
  }

  function parseEquationText(raw) {
    const clean = normalizeChemText(raw);
    if (!clean) return null;
    const arrowRe = /\s*(?:<=>|⇌|->|→|=)\s*/;
    if (!arrowRe.test(clean)) {
      const f = parseFormula(clean);
      return f ? { kind: 'formula', formula: f } : null;
    }
    const sides = clean.split(arrowRe);
    if (sides.length !== 2) return null;
    const parseSide = (txt) => txt.split(/\s*\+\s*/).filter(Boolean).map((tok) => {
      const m = tok.trim().match(/^(\d+)?\s*([A-Za-z0-9()[\]]+)$/);
      if (!m) return null;
      const pf = parseFormula(m[2]);
      if (!pf) return null;
      return { coeff: m[1] ? Number(m[1]) : 1, f: pf.display, rawF: pf.raw, c: pf.counts, mw: pf.mw };
    });
    const reactants = parseSide(sides[0]);
    const products = parseSide(sides[1]);
    if (!reactants.length || !products.length || reactants.includes(null) || products.includes(null)) return null;
    return { kind: 'equation', reactants, products, all: [...reactants, ...products] };
  }

  /* --- EXACT RATIONAL-MATRIX EQUATION BALANCER (FOR BUILT-IN & CUSTOM EQUATIONS) --- */
  function solveEquationCoeffs(reactants, products) {
    const species = [...reactants, ...products];
    const nCol = species.length;
    const elSet = new Set();
    species.forEach((sp) => Object.keys(sp.c).forEach((el) => elSet.add(el)));
    const els = [...elSet];
    const nRow = els.length;

    const mkF = (n, d = 1) => {
      if (n === 0) return [0, 1];
      if (d < 0) { n = -n; d = -d; }
      const g = gcd(n, d);
      return [n / g, d / g];
    };
    const subF = (a, b) => mkF(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
    const mulF = (a, b) => mkF(a[0] * b[0], a[1] * b[1]);
    const divF = (a, b) => mkF(a[0] * b[1], a[1] * b[0]);

    const M = els.map((el) =>
      species.map((sp, idx) => mkF((idx < reactants.length ? 1 : -1) * (sp.c[el] || 0), 1))
    );

    let r = 0;
    const pivotCols = [];
    for (let c = 0; c < nCol && r < nRow; c++) {
      let piv = r;
      while (piv < nRow && M[piv][c][0] === 0) piv++;
      if (piv === nRow) continue;
      [M[r], M[piv]] = [M[piv], M[r]];
      const pv = M[r][c];
      for (let j = c; j < nCol; j++) M[r][j] = divF(M[r][j], pv);
      for (let i = 0; i < nRow; i++) {
        if (i !== r && M[i][c][0] !== 0) {
          const f = M[i][c];
          for (let j = c; j < nCol; j++) M[i][j] = subF(M[i][j], mulF(f, M[r][j]));
        }
      }
      pivotCols.push(c);
      r++;
    }

    const freeCols = [];
    for (let c = 0; c < nCol; c++) if (!pivotCols.includes(c)) freeCols.push(c);
    if (freeCols.length !== 1) return null;
    const fCol = freeCols[0];
    const vec = Array(nCol).fill(null).map(() => [0, 1]);
    vec[fCol] = [1, 1];
    pivotCols.forEach((pCol, rowIdx) => {
      vec[pCol] = mkF(-M[rowIdx][fCol][0], M[rowIdx][fCol][1]);
    });

    let mult = 1;
    for (const v of vec) mult = lcm(mult, v[1]);
    let ints = vec.map((v) => Math.round((v[0] * mult) / v[1]));
    if (ints.every((x) => x < 0)) ints = ints.map((x) => -x);
    if (ints.some((x) => x <= 0 || !Number.isFinite(x))) return null;
    const gAll = ints.reduce((acc, v) => gcd(acc, v));
    return ints.map((x) => x / gAll);
  }

  /* --- STEP-BY-STEP GUIDED BALANCER COACH --- */
  function computeNextBalanceHint(eq, coeffs) {
    const target = eq.ans || solveEquationCoeffs(eq.reactants, eq.products);
    const allSp = [...eq.reactants, ...eq.products];
    const nR = eq.reactants.length;

    const sumSide = (arr, off) => {
      const tot = {};
      arr.forEach((sp, i) => {
        const k = coeffs[off + i] || 1;
        for (const [el, cnt] of Object.entries(sp.c)) tot[el] = (tot[el] || 0) + cnt * k;
      });
      return tot;
    };
    const L = sumSide(eq.reactants, 0), R = sumSide(eq.products, nR);
    const allEls = [...new Set([...Object.keys(L), ...Object.keys(R)])];
    const isBalanced = allEls.every((el) => (L[el] || 0) === (R[el] || 0));

    if (isBalanced) {
      const activeC = allSp.map((_, i) => coeffs[i] || 1);
      const g = activeC.reduce((a, b) => gcd(a, b));
      if (g > 1) return { done: true, highlightIdx: -1, msg: `✓ Balanced! Divide every coefficient by ${g} to get the simplest whole-number ratio.` };
      return { done: true, highlightIdx: -1, msg: '🎉 Perfectly balanced in lowest whole-number ratio!' };
    }

    // Standard chemistry balancing priority: Metals/Other → C → H → O last
    const prio = (el) => (el === 'O' ? 3 : el === 'H' ? 2 : el === 'C' ? 1 : 0);
    const orderedEls = allEls.slice().sort((a, b) => prio(a) - prio(b) || a.localeCompare(b));

    for (const el of orderedEls) {
      const lVal = L[el] || 0, rVal = R[el] || 0;
      if (lVal === rVal) continue;
      // Find a species containing this element whose current coeff != target coeff
      let pickIdx = -1;
      if (target) {
        for (let i = 0; i < allSp.length; i++) {
          if (allSp[i].c[el] && (coeffs[i] || 1) !== target[i]) { pickIdx = i; break; }
        }
      }
      if (pickIdx === -1) {
        // Fallback: pick species on the deficient side
        const wantRight = rVal < lVal;
        for (let i = 0; i < allSp.length; i++) {
          if (((i >= nR) === wantRight) && allSp[i].c[el]) { pickIdx = i; break; }
        }
      }
      const sp = allSp[pickIdx];
      const goalVal = target ? target[pickIdx] : null;
      const curVal = coeffs[pickIdx] || 1;
      const dirWord = goalVal !== null ? (goalVal > curVal ? `increase to ${goalVal}` : `reduce to ${goalVal}`) : (rVal < lVal ? 'increase' : 'adjust');
      const ruleTip = el === 'O' ? '(Save Oxygen for last!)' : el === 'H' ? '(Balance H after C/metals)' : '(Balance C & metals first)';
      return {
        done: false,
        highlightIdx: pickIdx,
        msg: `💡 Step: Balance <b>${el}</b> ${ruleTip} — Left has <b>${lVal}</b> vs Right has <b>${rVal}</b>. Try <b>${sp.f}</b>: <b>${dirWord}</b>.`
      };
    }

    // If element counts happen to need a global multiplier (e.g. fractional O2)
    if (target) {
      const diffIdx = allSp.findIndex((_, i) => (coeffs[i] || 1) !== target[i]);
      if (diffIdx >= 0) {
        return {
          done: false,
          highlightIdx: diffIdx,
          msg: `💡 Tip: To avoid fractions, set <b>${allSp[diffIdx].f}</b> to <b>${target[diffIdx]}</b>.`
        };
      }
    }
    return { done: false, highlightIdx: -1, msg: 'Adjust coefficients until every element matches Left = Right.' };
  }

  /* --- DATASETS --- */
  const EQ_BANK = [
    { name:'Methane Combustion', reactants:[{f:'CH₄', c:{C:1,H:4}}, {f:'O₂', c:{O:2}}], products:[{f:'CO₂', c:{C:1,O:2}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,2,1,2] },
    { name:'Haber Ammonia Synthesis', reactants:[{f:'N₂', c:{N:2}}, {f:'H₂', c:{H:2}}], products:[{f:'NH₃', c:{N:1,H:3}}], ans:[1,3,2] },
    { name:'Hydrogen Peroxide Decomposition', reactants:[{f:'H₂O₂', c:{H:2,O:2}}], products:[{f:'H₂O', c:{H:2,O:1}}, {f:'O₂', c:{O:2}}], ans:[2,2,1] },
    { name:'Propane (LPG) Combustion', reactants:[{f:'C₃H₈', c:{C:3,H:8}}, {f:'O₂', c:{O:2}}], products:[{f:'CO₂', c:{C:1,O:2}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,5,3,4] },
    { name:'Ethanol Biofuel Combustion', reactants:[{f:'C₂H₅OH', c:{C:2,H:6,O:1}}, {f:'O₂', c:{O:2}}], products:[{f:'CO₂', c:{C:1,O:2}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,3,2,3] },
    { name:'Iron Rusting (Fraction Trick)', reactants:[{f:'Fe', c:{Fe:1}}, {f:'O₂', c:{O:2}}], products:[{f:'Fe₂O₃', c:{Fe:2,O:3}}], ans:[4,3,2] },
    { name:'Acid–Base Neutralization', reactants:[{f:'H₂SO₄', c:{H:2,S:1,O:4}}, {f:'NaOH', c:{Na:1,O:1,H:1}}], products:[{f:'Na₂SO₄', c:{Na:2,S:1,O:4}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,2,1,2] }
  ];

  const LIMITING_RXNS = [
    {
      id:'aspirin', name:'Aspirin Synthesis (Organic Lab)',
      eq:'1 Salicylic Acid + 1 Acetic Anhydride → 1 Aspirin + 1 Acetic Acid',
      a:{ name:'Salicylic Acid', mw:138.12, coeff:1, defG:10.0 },
      b:{ name:'Acetic Anhydride', mw:102.09, coeff:1, defG:10.0 },
      p:{ name:'Aspirin', mw:180.16, coeff:1, defAct:11.2, open:'Aspirin' },
      tip:'Even with equal 10 g masses, Salicylic Acid has a larger molar mass (138.1 vs 102.1 g/mol), so it has FEWER moles and runs out first!'
    },
    {
      id:'ester', name:'Fischer Esterification (Ethyl Acetate)',
      eq:'1 Acetic Acid + 1 Ethanol ⇌ 1 Ethyl Acetate + 1 H₂O',
      a:{ name:'Acetic Acid', mw:60.05, coeff:1, defG:12.0 },
      b:{ name:'Ethanol', mw:46.07, coeff:1, defG:15.0 },
      p:{ name:'Ethyl Acetate', mw:88.11, coeff:1, defAct:14.0, open:'Ethyl acetate' },
      tip:'Chemists intentionally add excess Ethanol (cheap reagent) to push this reversible reaction forward and consume the limiting Acetic Acid.'
    },
    {
      id:'haber', name:'Haber Ammonia Process (1 : 3 → 2)',
      eq:'1 N₂ + 3 H₂ ⇌ 2 NH₃',
      a:{ name:'Nitrogen (N₂)', mw:28.01, coeff:1, defG:28.0 },
      b:{ name:'Hydrogen (H₂)', mw:2.016, coeff:3, defG:5.0 },
      p:{ name:'Ammonia (NH₃)', mw:17.03, coeff:2, defAct:24.0, open:'Ammonia' },
      tip:'Always divide moles by stoichiometric coefficient! 1 mol N₂ needs 3 full moles of H₂.'
    },
    {
      id:'etoh', name:'Ethanol Combustion (1 : 3 → 2 CO₂)',
      eq:'1 C₂H₅OH + 3 O₂ → 2 CO₂ + 3 H₂O',
      a:{ name:'Ethanol', mw:46.07, coeff:1, defG:23.0 },
      b:{ name:'Oxygen (O₂)', mw:32.00, coeff:3, defG:40.0 },
      p:{ name:'CO₂ Produced', mw:44.01, coeff:2, defAct:35.0, open:'Ethanol' },
      tip:'Incomplete oxygen supply makes O₂ the limiting reagent — causing incomplete combustion (soot/CO) in engines.'
    }
  ];

  const EQ_SYSTEMS = {
    ester: {
      name: 'Fischer Esterification (Organic Synthesis)', th: 'เอสเทอริฟิเคชัน',
      eq: 'CH₃COOH (l) + C₂H₅OH (l) ⇌ CH₃COOC₂H₅ (l) + H₂O (l)',
      deltaH: 'ΔH ≈ 0 kJ (Thermoneutral, Liquid Phase)',
      stresses: {
        none:  { dir:0,  keq:'Unchanged', msg:'System at dynamic equilibrium: Forward rate = Reverse rate.' },
        addR:  { dir:1,  keq:'Unchanged', msg:'Adding excess Ethanol/Acid increases reactant collisions → shifts RIGHT (→) to make more Ethyl Acetate!' },
        remP:  { dir:1,  keq:'Unchanged', msg:'Removing H₂O (Dean–Stark trap / molecular sieves) prevents reverse hydrolysis → shifts RIGHT (→)!' },
        addP:  { dir:-1, keq:'Unchanged', msg:'Adding extra Water favors reverse hydrolysis → shifts LEFT (←), breaking Ethyl Acetate back into acid + alcohol.' },
        heat:  { dir:0,  keq:'Nearly Unchanged', msg:'Because ΔH ≈ 0, heating speeds up reaching equilibrium (kinetics) but barely shifts final yield.' },
        press: { dir:0,  keq:'Unchanged', msg:'All species are liquids (0 gas moles on both sides) → Pressure has virtually NO effect.' },
        cat:   { dir:0,  keq:'Unchanged', msg:'H₂SO₄ catalyst lowers Eₐ for BOTH forward and reverse equally — faster equilibrium, zero shift!' }
      }
    },
    haber: {
      name: 'Haber Ammonia Synthesis (Exothermic Gas)', th: 'กระบวนการฮาเบอร์',
      eq: 'N₂ (g) + 3 H₂ (g) ⇌ 2 NH₃ (g) + 92 kJ Heat',
      deltaH: 'ΔH = −92 kJ/mol (Exothermic) • 4 mol gas ⇌ 2 mol gas',
      stresses: {
        none:  { dir:0,  keq:'Unchanged', msg:'System at dynamic equilibrium: Rate of N₂ + 3H₂ → 2NH₃ equals reverse decomposition.' },
        addR:  { dir:1,  keq:'Unchanged', msg:'Pumping in more N₂ or H₂ relieves stress by consuming reactants → shifts RIGHT (→)!' },
        remP:  { dir:1,  keq:'Unchanged', msg:'Condensing and draining liquid NH₃ pulls the reaction RIGHT (→) continuously!' },
        addP:  { dir:-1, keq:'Unchanged', msg:'Injecting extra NH₃ forces decomposition back into N₂ + 3H₂ → shifts LEFT (←).' },
        heat:  { dir:-1, keq:'Decreases ↓', msg:'Heat is a PRODUCT (exothermic). Raising temperature shifts LEFT (←) and lowers K_eq!' },
        press: { dir:1,  keq:'Unchanged', msg:'4 gas moles (left) → 2 gas moles (right). Higher pressure shifts RIGHT (→) toward fewer gas molecules!' },
        cat:   { dir:0,  keq:'Unchanged', msg:'Iron (Fe) catalyst speeds up BOTH forward and reverse rates identically — NO equilibrium shift!' }
      }
    }
  };

  const mState = {
    subTab: 'moles', // 'moles' | 'limiting' | 'energy' | 'eq' | 'balance'
    // Formula / Equation Analyzer
    chemInput: '2H2 + O2 -> 2H2O',
    ratioAIdx: 0, ratioBIdx: 2,
    // Mole Triangle
    mw: 18.015, moles: 1.0,
    // Concentration & Dilution Suite: 'dilution' | 'molarity' | 'ww' | 'vv' | 'wv'
    concMode: 'dilution',
    m1: 2.0, v1: 50, v2: 200,
    soluteAmt: 10.0, totalAmt: 100.0,
    // Limiting Reagent
    limIdx: 0, limA: 10.0, limB: 10.0, limAct: 11.2,
    // Energy & Equilibrium
    eReact: 60, eProd: 25, eaBarrier: 40, catalyst: false,
    eqSys: 'ester', eqStress: 'none',
    // Guided Balancer
    eqIdx: 0, coeffs: [1, 1, 1, 1, 1],
    customBalStr: '', customBalEq: null,
    guideMsg: '', guideHighlightIdx: -1,
    tabsVisited: new Set(['moles'])
  };

  let screenEl = null;

  /* --- FORMULA / EQUATION ANALYZER HTML --- */
  function renderChemAnalyzerHTML() {
    const parsed = parseEquationText(mState.chemInput);
    if (!parsed) {
      return '<div class="hint-text" style="color:#f87171;">⚠️ Type a valid formula (e.g. <code>H2SO4</code>, <code>Ca(OH)2</code>) or equation (e.g. <code>C3H8 + 5O2 -> 3CO2 + 4H2O</code>).</div>';
    }
    if (parsed.kind === 'formula') {
      const f = parsed.formula;
      return `
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-family:var(--font-mono);font-size:14px;font-weight:900;color:var(--accent);">${f.display} &nbsp;•&nbsp; MW = ${f.mw.toFixed(3)} g/mol</span>
          <button type="button" class="btn xs emerald" data-usemw="${f.mw.toFixed(3)}">↓ Use in Mole &amp; Conc Calc</button>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          ${f.pcts.map((p) => `<span class="fg-pill" style="font-size:10.5px;">${p.el}${p.count > 1 ? toSub(p.count) : ''}: <b>${p.pct.toFixed(1)}%</b> w/w</span>`).join('')}
        </div>`;
    }

    // Equation mode: Show Molar Mass chips + Stoichiometric Molar & Mass Ratio between Species A & B
    const all = parsed.all;
    if (mState.ratioAIdx >= all.length) mState.ratioAIdx = 0;
    if (mState.ratioBIdx >= all.length) mState.ratioBIdx = all.length - 1;
    const spA = all[mState.ratioAIdx], spB = all[mState.ratioBIdx];
    const gRatio = gcd(spA.coeff, spB.coeff) || 1;
    const molRatioStr = `${spA.coeff / gRatio} : ${spB.coeff / gRatio}`;
    const massA = spA.coeff * spA.mw, massB = spB.coeff * spB.mw;
    const massPer1gA = massA > 0 ? (massB / massA) : 0;
    const pctMassA = (massA / Math.max(0.0001, massA + massB)) * 100;

    return `
      <div style="display:flex;gap:5px;flex-wrap:wrap;">
        ${all.map((sp) => `<button type="button" class="btn xs" data-usemw="${sp.mw.toFixed(3)}" title="Tap to load MW into calculator">${sp.coeff > 1 ? sp.coeff + ' ' : ''}${sp.f} <small style="color:var(--muted);">(${sp.mw.toFixed(2)} g/mol)</small></button>`).join('')}
      </div>
      <div class="bond-lab-grid" style="margin-top:4px;">
        <div class="formula-box">
          <span class="formula-label">Compare Species A</span>
          <select id="meRatioA" class="ctrl-select" style="max-width:none;">
            ${all.map((sp, i) => `<option value="${i}" ${i === mState.ratioAIdx ? 'selected' : ''}>${sp.coeff} ${sp.f} (${i < parsed.reactants.length ? 'Reactant' : 'Product'})</option>`).join('')}
          </select>
        </div>
        <div class="formula-box">
          <span class="formula-label">Compare Species B</span>
          <select id="meRatioB" class="ctrl-select" style="max-width:none;">
            ${all.map((sp, i) => `<option value="${i}" ${i === mState.ratioBIdx ? 'selected' : ''}>${sp.coeff} ${sp.f} (${i < parsed.reactants.length ? 'Reactant' : 'Product'})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="math-grid">
        <div class="stat-tile"><span class="stat-k">Molar Ratio (A : B)</span><span class="stat-v ok">${molRatioStr}</span></div>
        <div class="stat-tile"><span class="stat-k">Mass Ratio (g A : g B)</span><span class="stat-v" style="font-size:11.5px;">${massA.toFixed(1)} : ${massB.toFixed(1)}</span></div>
        <div class="stat-tile"><span class="stat-k">Per 1 g ${spA.f}</span><span class="stat-v" style="font-size:11.5px;">${massPer1gA.toFixed(2)} g ${spB.f} (${pctMassA.toFixed(0)}% w/w)</span></div>
      </div>`;
  }

  /* --- CONCENTRATION SUITE LIVE OUTPUT --- */
  function computeConcOutputText() {
    if (mState.concMode === 'dilution') {
      if (mState.v2 < mState.v1) {
        return { err: true, text: `⚠️ Final V₂ (${mState.v2} mL) must be ≥ Initial V₁ (${mState.v1} mL) to dilute!` };
      }
      const m2 = (mState.m1 * mState.v1) / Math.max(0.001, mState.v2);
      return { err: false, text: `Final M₂ = ${m2.toFixed(3)} M  |  Add ${(mState.v2 - mState.v1).toFixed(1)} mL of Solvent` };
    }
    const sol = Math.max(0, mState.soluteAmt);
    const tot = Math.max(0.0001, mState.totalAmt);
    if (mState.concMode === 'molarity') {
      const mol = sol / Math.max(0.1, mState.mw);
      const M = mol / (tot / 1000);
      return { err: false, text: `Molarity = ${M.toFixed(3)} mol/L (M)  |  ${mol.toFixed(3)} mol in ${tot.toFixed(1)} mL (MW ${mState.mw.toFixed(2)})` };
    }
    if (mState.concMode === 'ww') {
      const pct = (sol / tot) * 100;
      const solv = Math.max(0, tot - sol);
      return { err: sol > tot, text: sol > tot ? '⚠️ Solute mass cannot exceed total solution mass!' : `Concentration = ${pct.toFixed(2)} % w/w  |  Solvent Mass = ${solv.toFixed(2)} g` };
    }
    if (mState.concMode === 'vv') {
      const pct = (sol / tot) * 100;
      return { err: sol > tot, text: sol > tot ? '⚠️ Solute volume cannot exceed total solution volume!' : `Concentration = ${pct.toFixed(2)} % v/v  |  Ratio 1 : ${(tot / Math.max(0.001, sol)).toFixed(1)}` };
    }
    // w/v
    const pct = (sol / tot) * 100;
    return { err: false, text: `Concentration = ${pct.toFixed(2)} % w/v  (${(pct * 10).toFixed(1)} g/L)` };
  }

  function updateMoleOutputs() {
    if (!screenEl) return;
    const gEl = screenEl.querySelector('#meMassOut');
    const pEl = screenEl.querySelector('#mePartOut');
    const vEl = screenEl.querySelector('#meVolOut');
    const dEl = screenEl.querySelector('#meConcOut');
    if (gEl) gEl.textContent = `${(mState.moles * mState.mw).toFixed(2)} g`;
    if (pEl) pEl.textContent = formatParticles(mState.moles);
    if (vEl) vEl.textContent = `${(mState.moles * 22.41).toFixed(2)} L`;
    if (dEl) {
      const res = computeConcOutputText();
      dEl.style.color = res.err ? '#f87171' : 'var(--accent)';
      dEl.textContent = res.text;
    }
  }

  function computeLimitingStats() {
    const rxn = LIMITING_RXNS[mState.limIdx] || LIMITING_RXNS[0];
    const nA = Math.max(0, mState.limA) / rxn.a.mw;
    const nB = Math.max(0, mState.limB) / rxn.b.mw;
    const extA = nA / rxn.a.coeff, extB = nB / rxn.b.coeff;
    const xi = Math.min(extA, extB);
    const isStoich = Math.abs(extA - extB) < 0.0005 && xi > 0;
    const limIsA = extA < extB;
    const leftA = Math.max(0, (nA - xi * rxn.a.coeff) * rxn.a.mw);
    const leftB = Math.max(0, (nB - xi * rxn.b.coeff) * rxn.b.mw);
    const theoG = xi * rxn.p.coeff * rxn.p.mw;
    const pctYield = theoG > 0.0001 ? (Math.max(0, mState.limAct) / theoG) * 100 : 0;
    const pctUsedA = nA > 0 ? Math.min(100, Math.round(((xi * rxn.a.coeff) / nA) * 100)) : 0;
    const pctUsedB = nB > 0 ? Math.min(100, Math.round(((xi * rxn.b.coeff) / nB) * 100)) : 0;
    return { rxn, nA, nB, xi, isStoich, limIsA, leftA, leftB, theoG, pctYield, pctUsedA, pctUsedB };
  }

  function renderLimitingResultHTML() {
    const s = computeLimitingStats(), { rxn } = s;
    const limLabel = s.xi <= 0 ? 'Enter reactant masses > 0' :
      s.isStoich ? '⚖️ Exact Stoichiometric Ratio (Both Used Up!)' :
      `🎯 Limiting Reagent: ${s.limIsA ? rxn.a.name : rxn.b.name}`;
    const yieldOver = s.pctYield > 100.05;
    return `
      <div class="pt-config-box" style="color:${s.isStoich ? '#10b981' : 'var(--amber)'};">${limLabel}</div>
      <div class="bond-lab-grid">
        <div class="formula-box">
          <span class="formula-label">${rxn.a.name}: <b>${s.nA.toFixed(3)} mol</b> (${s.pctUsedA}% used)</span>
          <div class="acc-xp-bar"><div class="acc-xp-fill" style="width:${s.pctUsedA}%;background:${!s.isStoich && s.limIsA ? '#ef4444' : '#38bdf8'};"></div></div>
          <span class="hint-text">${!s.isStoich && s.limIsA ? '🔴 Runs out first (0.00 g left)' : `Excess leftover: <b>${s.leftA.toFixed(2)} g</b>`}</span>
        </div>
        <div class="formula-box">
          <span class="formula-label">${rxn.b.name}: <b>${s.nB.toFixed(3)} mol</b> (${s.pctUsedB}% used)</span>
          <div class="acc-xp-bar"><div class="acc-xp-fill" style="width:${s.pctUsedB}%;background:${!s.isStoich && !s.limIsA ? '#ef4444' : '#38bdf8'};"></div></div>
          <span class="hint-text">${!s.isStoich && !s.limIsA ? '🔴 Runs out first (0.00 g left)' : `Excess leftover: <b>${s.leftB.toFixed(2)} g</b>`}</span>
        </div>
      </div>
      <div class="math-grid">
        <div class="stat-tile"><span class="stat-k">Theoretical Yield</span><span class="stat-v ok">${s.theoG.toFixed(2)} g</span></div>
        <div class="stat-tile"><span class="stat-k">Actual Yield</span><span class="stat-v">${Number(mState.limAct).toFixed(2)} g</span></div>
        <div class="stat-tile"><span class="stat-k">Percent Yield</span><span class="stat-v ${yieldOver ? 'warn' : 'ok'}">${s.pctYield.toFixed(1)}%${yieldOver ? ' ⚠️' : ''}</span></div>
      </div>
      ${yieldOver ? '<span class="hint-text" style="color:#f87171;">⚠️ >100% yield usually means wet/impure product.</span>' : ''}
      <p style="margin:0;font-size:12px;line-height:1.45;">💡 ${rxn.tip}</p>`;
  }

  function renderEnergySVG() {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#e2e8f0';
    const bg = isPaper ? '#f8fafc' : '#070d19';
    const eR = mState.eReact, eP = mState.eProd;
    const peakBase = Math.max(eR, eP) + mState.eaBarrier;
    const peakCat = Math.max(eR, eP) + Math.max(6, Math.round(mState.eaBarrier * 0.52));
    const toY = (val) => Math.max(20, Math.min(182, 184 - (val / 160) * 158));
    const yR = toY(eR), yP = toY(eP), yPk = toY(peakBase), yCat = toY(peakCat);
    const dH = eP - eR, isExo = dH < 0;
    const activePeak = mState.catalyst ? peakCat : peakBase;
    const eaFwd = activePeak - eR, eaRev = activePeak - eP;

    return `<svg viewBox="0 0 380 212" style="width:100%;max-width:500px;height:210px;display:block;margin:0 auto;border:1px solid var(--border-dim);border-radius:10px;">
      <rect width="380" height="212" rx="10" fill="${bg}"/>
      <line x1="36" y1="14" x2="36" y2="188" stroke="${txt}" stroke-width="1.8"/>
      <line x1="36" y1="188" x2="366" y2="188" stroke="${txt}" stroke-width="1.8"/>
      <text x="14" y="102" transform="rotate(-90 14 102)" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">Potential Energy (kJ)</text>
      <text x="200" y="204" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">Reaction Coordinate →</text>

      <line x1="42" y1="${yR.toFixed(1)}" x2="115" y2="${yR.toFixed(1)}" stroke="#38bdf8" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="265" y1="${yP.toFixed(1)}" x2="350" y2="${yP.toFixed(1)}" stroke="#10b981" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="115" y1="${yR.toFixed(1)}" x2="265" y2="${yR.toFixed(1)}" stroke="rgba(148,163,184,0.4)" stroke-dasharray="4 4"/>

      <path d="M 115 ${yR.toFixed(1)} C 155 ${yR.toFixed(1)}, 158 ${yPk.toFixed(1)}, 190 ${yPk.toFixed(1)} C 222 ${yPk.toFixed(1)}, 225 ${yP.toFixed(1)}, 265 ${yP.toFixed(1)}"
            fill="none" stroke="#f97316" stroke-width="${mState.catalyst ? 2 : 3.4}" stroke-dasharray="${mState.catalyst ? '5 4' : 'none'}"/>
      ${mState.catalyst ? `<path d="M 115 ${yR.toFixed(1)} C 155 ${yR.toFixed(1)}, 158 ${yCat.toFixed(1)}, 190 ${yCat.toFixed(1)} C 222 ${yCat.toFixed(1)}, 225 ${yP.toFixed(1)}, 265 ${yP.toFixed(1)}" fill="none" stroke="#a855f7" stroke-width="3.4"/>` : ''}

      <line x1="190" y1="${yR.toFixed(1)}" x2="190" y2="${(mState.catalyst ? yCat : yPk).toFixed(1)}" stroke="${mState.catalyst ? '#c084fc' : '#fb923c'}" stroke-width="1.8" stroke-dasharray="3 3"/>
      <line x1="255" y1="${yR.toFixed(1)}" x2="255" y2="${yP.toFixed(1)}" stroke="${isExo ? '#ef4444' : '#38bdf8'}" stroke-width="2.6"/>
      <text x="262" y="${((yR + yP) / 2 + 4).toFixed(1)}" fill="${isExo ? '#f87171' : '#38bdf8'}" font-size="11" font-weight="800">ΔH = ${dH > 0 ? '+' : ''}${dH} kJ</text>

      <text x="190" y="${Math.max(13, (mState.catalyst ? yCat : yPk) - 6).toFixed(1)}" text-anchor="middle" fill="${mState.catalyst ? '#c084fc' : '#fb923c'}" font-size="10.5" font-weight="800">
        Eₐ(fwd) = ${eaFwd} kJ | Eₐ(rev) = ${eaRev} kJ
      </text>
      <text x="78" y="${(yR - 6).toFixed(1)}" text-anchor="middle" fill="#38bdf8" font-size="10.5" font-weight="800">Reactants (${eR})</text>
      <text x="308" y="${(yP - 6).toFixed(1)}" text-anchor="middle" fill="#10b981" font-size="10.5" font-weight="800">Products (${eP})</text>
    </svg>`;
  }

  function updateEnergyOutputs() {
    if (!screenEl) return;
    const dH = mState.eProd - mState.eReact;
    const badge = screenEl.querySelector('#meEnergyBadge');
    if (badge) badge.textContent = dH < 0 ? '🔥 Exothermic (ΔH < 0)' : dH > 0 ? '❄️ Endothermic (ΔH > 0)' : '⚖️ Thermoneutral (ΔH = 0)';
    const wrap = screenEl.querySelector('#meEnergySvgWrap');
    if (wrap) wrap.innerHTML = renderEnergySVG();
    const lR = screenEl.querySelector('#meERLbl'), lP = screenEl.querySelector('#meEPLbl'), lA = screenEl.querySelector('#meEALbl');
    if (lR) lR.textContent = `Reactants Energy: ${mState.eReact} kJ`;
    if (lP) lP.textContent = `Products Energy: ${mState.eProd} kJ`;
    if (lA) lA.textContent = `Transition State Barrier: +${mState.eaBarrier} kJ`;
    const catBtn = screenEl.querySelector('#meCatBtn');
    if (catBtn) {
      catBtn.className = `btn sm ${mState.catalyst ? 'purple active' : ''}`;
      catBtn.textContent = `⚙️ ${mState.catalyst ? 'Catalyst ON (Lower Eₐ!)' : 'Add Catalyst'}`;
    }
  }

  function renderLeChatelierSVG(dir) {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#f8fafc';
    const bg = isPaper ? '#f8fafc' : '#070d19';
    const col = dir > 0 ? '#10b981' : dir < 0 ? '#f59e0b' : '#38bdf8';
    const tilt = dir > 0 ? 7 : dir < 0 ? -7 : 0;
    const label = dir > 0 ? 'SHIFTS RIGHT → (More Products!)' : dir < 0 ? '← SHIFTS LEFT (More Reactants)' : '⚖️ NO SHIFT (Dynamic Balance)';
    return `<svg viewBox="0 0 360 118" style="width:100%;max-width:440px;height:116px;display:block;margin:0 auto;border:1px solid var(--border-dim);border-radius:10px;">
      <rect width="360" height="118" rx="10" fill="${bg}"/>
      <polygon points="180,70 166,104 194,104" fill="#475569"/>
      <g transform="rotate(${tilt} 180 70)">
        <line x1="65" y1="70" x2="295" y2="70" stroke="${col}" stroke-width="4.5" stroke-linecap="round"/>
        <rect x="44" y="36" width="84" height="30" rx="8" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="1.8"/>
        <text x="86" y="55" text-anchor="middle" fill="${txt}" font-size="11.5" font-weight="800">Reactants</text>
        <rect x="232" y="36" width="84" height="30" rx="8" fill="rgba(16,185,129,0.22)" stroke="#10b981" stroke-width="1.8"/>
        <text x="274" y="55" text-anchor="middle" fill="${txt}" font-size="11.5" font-weight="800">Products</text>
      </g>
      <text x="180" y="21" text-anchor="middle" fill="${col}" font-size="12.5" font-weight="900">${label}</text>
    </svg>`;
  }

  function renderMolesScreen() {
    if (!screenEl) return;
    let body = '';

    if (mState.subTab === 'moles') {
      const concRes = computeConcOutputText();
      const concInputs = mState.concMode === 'dilution'
        ? `<div class="formula-box"><span class="formula-label">M₁ (mol/L)</span><input type="number" step="0.1" id="meM1" class="formula-input" value="${mState.m1}"/></div>
           <div class="formula-box"><span class="formula-label">V₁ (mL)</span><input type="number" step="5" id="meV1" class="formula-input" value="${mState.v1}"/></div>
           <div class="formula-box"><span class="formula-label">Final V₂ (mL)</span><input type="number" step="10" id="meV2" class="formula-input" value="${mState.v2}"/></div>`
        : `<div class="formula-box"><span class="formula-label">${mState.concMode === 'vv' ? 'Solute Volume (mL)' : 'Solute Mass (g)'}</span><input type="number" step="0.5" id="meSolAmt" class="formula-input" value="${mState.soluteAmt}"/></div>
           <div class="formula-box"><span class="formula-label">${mState.concMode === 'ww' ? 'Total Solution Mass (g)' : 'Total Solution Vol (mL)'}</span><input type="number" step="10" id="meTotAmt" class="formula-input" value="${mState.totalAmt}"/></div>
           <div class="formula-box"><span class="formula-label">Active MW (g/mol)</span><input type="number" step="0.1" id="meMwMirror" class="formula-input" value="${mState.mw}" disabled/></div>`;

      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">🔬 Formula &amp; Equation Analyzer (MW &amp; Ratios)</span>
            <button type="button" class="vh-info-btn" data-meinfo="analyzer" title="How to use">i</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <input type="text" id="meChemEqInp" class="formula-input" value="${mState.chemInput}" placeholder="e.g. H2SO4, Ca(OH)2, or 2H2 + O2 -> 2H2O"/>
            <button type="button" class="btn xs" data-eqpre="H2SO4">H₂SO₄</button>
            <button type="button" class="btn xs" data-eqpre="C6H12O6">Glucose</button>
            <button type="button" class="btn xs" data-eqpre="C3H8 + 5O2 -> 3CO2 + 4H2O">Propane Rxn</button>
          </div>
          <div id="meAnalyzerOut" style="display:flex;flex-direction:column;gap:7px;">${renderChemAnalyzerHTML()}</div>
        </div>

        <div class="card">
          <div class="card-header">
            <span class="card-title">⚖️ Bidirectional Mole Triangle (n = g / MW)</span>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              <button type="button" class="btn xs" data-mw="18.015">H₂O</button>
              <button type="button" class="btn xs" data-mw="44.01">CO₂</button>
              <button type="button" class="btn xs" data-mw="46.07">Ethanol</button>
              <button type="button" class="btn xs" data-mw="98.08">H₂SO₄</button>
              <button type="button" class="btn xs" data-mw="180.16">Aspirin</button>
            </div>
          </div>
          <div class="math-grid">
            <div class="formula-box"><span class="formula-label">Molar Mass (g/mol)</span><input type="number" step="0.01" id="meMwInp" class="formula-input" value="${mState.mw}" /></div>
            <div class="formula-box"><span class="formula-label">Moles (n)</span><input type="number" step="0.1" id="meMolInp" class="formula-input" value="${Number(mState.moles).toFixed(3)}" /></div>
            <div class="formula-box"><span class="formula-label">Mass (g)</span><input type="number" step="0.5" id="meMassInp" class="formula-input" value="${(mState.moles * mState.mw).toFixed(2)}" /></div>
          </div>
          <div class="math-grid">
            <div class="stat-tile"><span class="stat-k">Mass (g)</span><span class="stat-v ok" id="meMassOut">${(mState.moles * mState.mw).toFixed(2)} g</span></div>
            <div class="stat-tile"><span class="stat-k">Particles (N = n·Nₐ)</span><span class="stat-v" id="mePartOut">${formatParticles(mState.moles)}</span></div>
            <div class="stat-tile"><span class="stat-k">Gas Vol (STP)</span><span class="stat-v" id="meVolOut">${(mState.moles * 22.41).toFixed(2)} L</span></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <span class="card-title">🧪 Solutions &amp; Concentrations (% w/w • % v/v • % w/v • M)</span>
            <button type="button" class="vh-info-btn" data-meinfo="conc" title="Concentration Formulas">i</button>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="btn xs ${mState.concMode === 'dilution' ? 'active primary' : ''}" data-cmode="dilution">M₁V₁ = M₂V₂</button>
            <button type="button" class="btn xs ${mState.concMode === 'molarity' ? 'active primary' : ''}" data-cmode="molarity">Molarity (M)</button>
            <button type="button" class="btn xs ${mState.concMode === 'ww' ? 'active primary' : ''}" data-cmode="ww">% w/w</button>
            <button type="button" class="btn xs ${mState.concMode === 'vv' ? 'active primary' : ''}" data-cmode="vv">% v/v</button>
            <button type="button" class="btn xs ${mState.concMode === 'wv' ? 'active primary' : ''}" data-cmode="wv">% w/v</button>
          </div>
          <div class="math-grid">${concInputs}</div>
          <div class="pt-config-box" id="meConcOut" style="color:${concRes.err ? '#f87171' : 'var(--accent)'};">${concRes.text}</div>
        </div>`;
    } else if (mState.subTab === 'limiting') {
      const rxn = LIMITING_RXNS[mState.limIdx] || LIMITING_RXNS[0];
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">📦 Limiting Reagent &amp; Percent Yield Lab</span>
            <div style="display:flex;gap:5px;align-items:center;">
              ${rxn.p.open ? `<button type="button" class="btn xs emerald" data-meopen="${rxn.p.open}">🧊 Open ${rxn.p.open} in 3D</button>` : ''}
              <button type="button" class="vh-info-btn" data-meinfo="limiting" title="How Limiting Reagent Works">i</button>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${LIMITING_RXNS.map((r, i) => `<button type="button" class="btn xs ${i === mState.limIdx ? 'active' : ''}" data-limrxn="${i}">${r.name.split(' (')[0]}</button>`).join('')}
          </div>
          <div style="font-family:var(--font-mono);font-size:12.5px;font-weight:800;color:var(--accent);padding:4px 0;">${rxn.eq}</div>
          <div class="math-grid">
            <div class="formula-box"><span class="formula-label">${rxn.a.name} (g) <small>MW ${rxn.a.mw}</small></span><input type="number" step="0.5" id="meLimA" class="formula-input" value="${mState.limA}"/></div>
            <div class="formula-box"><span class="formula-label">${rxn.b.name} (g) <small>MW ${rxn.b.mw}</small></span><input type="number" step="0.5" id="meLimB" class="formula-input" value="${mState.limB}"/></div>
            <div class="formula-box"><span class="formula-label">Actual ${rxn.p.name} (g)</span><input type="number" step="0.5" id="meLimAct" class="formula-input" value="${mState.limAct}"/></div>
          </div>
          <div id="meLimResults" style="display:flex;flex-direction:column;gap:8px;">${renderLimitingResultHTML()}</div>
        </div>`;
    } else if (mState.subTab === 'energy') {
      const dH = mState.eProd - mState.eReact;
      const label = dH < 0 ? '🔥 Exothermic (ΔH < 0)' : dH > 0 ? '❄️ Endothermic (ΔH > 0)' : '⚖️ Thermoneutral (ΔH = 0)';
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">🔥 Reaction Energy Profile &amp; Catalysis</span>
            <div style="display:flex;gap:6px;align-items:center;">
              <span class="fg-pill" id="meEnergyBadge">${label}</span>
              <button type="button" class="vh-info-btn" data-meinfo="energy" title="Explain Energy Diagrams">i</button>
            </div>
          </div>
          <div id="meEnergySvgWrap">${renderEnergySVG()}</div>
          <div class="bond-lab-grid">
            <label class="formula-box"><span class="formula-label" id="meERLbl">Reactants Energy: ${mState.eReact} kJ</span><input type="range" min="10" max="90" value="${mState.eReact}" id="meER" /></label>
            <label class="formula-box"><span class="formula-label" id="meEPLbl">Products Energy: ${mState.eProd} kJ</span><input type="range" min="10" max="90" value="${mState.eProd}" id="meEP" /></label>
            <label class="formula-box"><span class="formula-label" id="meEALbl">Transition State Barrier: +${mState.eaBarrier} kJ</span><input type="range" min="15" max="65" value="${mState.eaBarrier}" id="meEA" /></label>
            <div class="formula-box" style="justify-content:center;">
              <button type="button" class="btn sm ${mState.catalyst ? 'purple active' : ''}" id="meCatBtn">⚙️ ${mState.catalyst ? 'Catalyst ON (Lower Eₐ!)' : 'Add Catalyst'}</button>
            </div>
          </div>
        </div>`;
    } else if (mState.subTab === 'eq') {
      const sys = EQ_SYSTEMS[mState.eqSys] || EQ_SYSTEMS.ester;
      const st = sys.stresses[mState.eqStress] || sys.stresses.none;
      const stressBtns = [
        ['none','↺ Reset'], ['addR','➕ Add Reactant'],
        ['remP', mState.eqSys === 'ester' ? '💧 Remove H₂O' : '➖ Remove NH₃'],
        ['addP','➕ Add Product'], ['heat','🔥 Heat Up'], ['press','🗜️ Pressure'], ['cat','⚙️ Catalyst']
      ];
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚖️ Le Chatelier’s Principle — ${sys.name} <span class="th-lbl">• ${sys.th}</span></span>
            <div style="display:flex;gap:4px;align-items:center;">
              <button type="button" class="btn xs ${mState.eqSys === 'ester' ? 'active' : ''}" data-eqsys="ester">🧪 Esterification</button>
              <button type="button" class="btn xs ${mState.eqSys === 'haber' ? 'active' : ''}" data-eqsys="haber">🏭 Haber (NH₃)</button>
              <button type="button" class="vh-info-btn" data-meinfo="eq" title="Le Chatelier Guide">i</button>
            </div>
          </div>
          <div class="pt-config-box" style="text-align:center;">${sys.eq}</div>
          <div class="hint-text" style="text-align:center;">${sys.deltaH}</div>
          ${renderLeChatelierSVG(st.dir)}
          <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center;">
            ${stressBtns.map(([k, lbl]) => `<button type="button" class="btn xs ${mState.eqStress === k ? 'active primary' : ''}" data-eqstress="${k}">${lbl}</button>`).join('')}
          </div>
          <div class="math-grid">
            <div class="stat-tile"><span class="stat-k">Shift Direction</span><span class="stat-v ${st.dir > 0 ? 'ok' : st.dir < 0 ? 'warn' : ''}">${st.dir > 0 ? 'Right (→)' : st.dir < 0 ? 'Left (←)' : 'No Shift'}</span></div>
            <div class="stat-tile"><span class="stat-k">Equilibrium Constant</span><span class="stat-v">${st.keq}</span></div>
            <div class="stat-tile"><span class="stat-k">Changes K_eq?</span><span class="stat-v" style="font-size:12px;">Temp Only!</span></div>
          </div>
          <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${st.msg}</p>
        </div>`;
    } else {
      const eq = mState.customBalEq || EQ_BANK[mState.eqIdx];
      const nTotal = eq.reactants.length + eq.products.length;
      const activeCoeffs = Array.from({ length: nTotal }, (_, i) => mState.coeffs[i] || 1);
      const ratioGcd = activeCoeffs.reduce((acc, v) => gcd(acc, v));

      const sumSide = (arr, offset) => {
        const tot = {};
        arr.forEach((sp, i) => {
          const k = mState.coeffs[offset + i] || 1;
          for (const [el, cnt] of Object.entries(sp.c)) tot[el] = (tot[el] || 0) + cnt * k;
        });
        return tot;
      };
      const L = sumSide(eq.reactants, 0), R = sumSide(eq.products, eq.reactants.length);
      const els = [...new Set([...Object.keys(L), ...Object.keys(R)])];
      const balanced = els.every((el) => (L[el] || 0) === (R[el] || 0));

      const sideHtml = (arr, offset) => arr.map((sp, i) => {
        const idx = offset + i, val = mState.coeffs[idx] || 1;
        const isHi = mState.guideHighlightIdx === idx;
        return `<span style="display:inline-flex;align-items:center;gap:4px;background:${isHi ? 'rgba(245,158,11,0.18)' : 'var(--panel-deep)'};padding:5px 8px;border-radius:9px;border:${isHi ? '2px solid #f59e0b' : '1.5px solid var(--ui-border)'};">
          <button type="button" class="btn xs" data-eqstep="${idx}:-1">−</button>
          <b style="font-family:var(--font-mono);color:var(--accent);min-width:16px;text-align:center;">${val}</b>
          <button type="button" class="btn xs" data-eqstep="${idx}:1">+</button>
          <span style="font-family:var(--font-mono);font-weight:800;font-size:14px;">${sp.f}</span>
        </span>`;
      }).join(' <b style="color:var(--muted);">+</b> ');

      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚖️ Guided Balancer — ${eq.name}</span>
            <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn xs amber" id="meGuideStepBtn">💡 Next Step</button>
              <button type="button" class="btn xs emerald" id="meSolveEqBtn">✨ Auto-Balance</button>
              <button type="button" class="btn xs primary" id="meNextEqBtn">Next →</button>
              <button type="button" class="vh-info-btn" data-meinfo="balance" title="Balancing Strategy">i</button>
            </div>
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <input type="text" id="meCustomBalInp" class="formula-input" value="${mState.customBalStr}" placeholder="Or type ANY equation: e.g. Al + HCl -> AlCl3 + H2"/>
            <button type="button" class="btn xs primary" id="meLoadCustomBalBtn">Load</button>
          </div>

          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;padding:12px 4px;">
            ${sideHtml(eq.reactants, 0)} <b style="font-size:18px;color:var(--purple);">→</b> ${sideHtml(eq.products, eq.reactants.length)}
          </div>

          ${mState.guideMsg ? `<div class="qs-hint-banner show">${mState.guideMsg}</div>` : ''}

          <div class="math-grid">
            ${els.map((el) => {
              const ok = (L[el] || 0) === (R[el] || 0);
              return `<div class="stat-tile"><span class="stat-k">${el} Atoms</span><span class="stat-v ${ok ? 'ok' : 'warn'}">${L[el] || 0} → ${R[el] || 0} ${ok ? '✓' : '✗'}</span></div>`;
            }).join('')}
          </div>
          <div class="pt-config-box" style="text-align:center;color:${balanced ? '#10b981' : 'var(--amber)'};">
            ${balanced
              ? (ratioGcd > 1
                  ? `✓ Balanced! Divide every coefficient by ${ratioGcd} for the lowest whole-number ratio.`
                  : '🎉 Perfectly Balanced in Lowest Whole-Number Ratio!')
              : 'Tap 💡 Next Step for a guided hint, or adjust coefficients until Left = Right.'}
          </div>
        </div>`;
    }

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${mState.subTab === 'moles' ? 'active' : ''}" data-metab="moles">⚖️ Moles &amp; Solutions</button>
          <button type="button" class="btn sm ${mState.subTab === 'limiting' ? 'active' : ''}" data-metab="limiting">📦 Limiting &amp; Yield</button>
          <button type="button" class="btn sm ${mState.subTab === 'energy' ? 'active' : ''}" data-metab="energy">🔥 Energy</button>
          <button type="button" class="btn sm ${mState.subTab === 'eq' ? 'active' : ''}" data-metab="eq">🔄 Le Chatelier</button>
          <button type="button" class="btn sm ${mState.subTab === 'balance' ? 'active' : ''}" data-metab="balance">🧪 Guided Balancer</button>
        </div>
      </div>
      ${body}`;
  }

  function mount() {
    if (!global.ChemSubjects) return;
    screenEl = global.ChemSubjects.register({
      id: 'moles',
      order: 40,
      icon: '⚖️',
      label: 'Moles & Energy',
      th: 'โมลและพลังงาน',
      render: renderMolesScreen
    });
    if (!screenEl) return;

    screenEl.addEventListener('click', (ev) => {
      const infoBtn = ev.target.closest('[data-meinfo]');
      if (infoBtn && global.ChemInfoPop) {
        const k = infoBtn.dataset.meinfo;
        const map = {
          analyzer: ['Formula & Equation Analyzer', 'Enter any formula (like <code>Ca(OH)2</code>) for exact Molar Mass &amp; % composition, or enter a balanced equation (like <code>2H2 + O2 -> 2H2O</code>) to inspect stoichiometric molar and mass ratios between any two species.'],
          conc: ['Concentration Formulas', '• <b>Dilution:</b> M₁V₁ = M₂V₂<br>• <b>Molarity (M):</b> moles solute ÷ L solution<br>• <b>% w/w:</b> (g solute ÷ g total solution) × 100<br>• <b>% v/v:</b> (mL solute ÷ mL total solution) × 100<br>• <b>% w/v:</b> (g solute ÷ mL solution) × 100'],
          limiting: ['Limiting Reagent & % Yield', 'Convert both reactant masses to moles, divide each by its stoichiometric coefficient, and the <b>smaller value runs out first</b>. Percent Yield = (Actual ÷ Theoretical) × 100%.'],
          energy: ['Reaction Energy Profile', '<b>ΔH = E(Products) − E(Reactants) = Eₐ(fwd) − Eₐ(rev)</b>. A catalyst provides an alternate pathway with lower Eₐ for both forward and reverse directions, but <b>never changes ΔH</b>.'],
          eq: ['Le Chatelier’s Principle', 'When a system at equilibrium is stressed, it shifts to oppose the stress. Concentration &amp; pressure shift the position, whereas <b>only temperature changes K_eq</b>.'],
          balance: ['Guided Balancing Order', 'Always balance in this order:<br>1. <b>Metals &amp; other elements</b> (Fe, Na, S, Cl)<br>2. <b>Carbon (C)</b><br>3. <b>Hydrogen (H)</b><br>4. <b>Oxygen (O) last!</b><br>If you hit a half-integer like 1.5 O₂, double every coefficient.']
        };
        const [title, html] = map[k] || ['Info', ''];
        global.ChemInfoPop.show(infoBtn, title, html);
        return;
      }

      const tab = ev.target.closest('[data-metab]');
      if (tab) {
        mState.subTab = tab.dataset.metab;
        mState.tabsVisited.add(mState.subTab);
        global.ChemSubjects.awardStar('moles', Math.min(3, mState.tabsVisited.size));
        renderMolesScreen(); return;
      }
      const eqPre = ev.target.closest('[data-eqpre]');
      if (eqPre) { mState.chemInput = eqPre.dataset.eqpre; mState.ratioAIdx = 0; mState.ratioBIdx = 2; renderMolesScreen(); return; }
      const useMw = ev.target.closest('[data-usemw]');
      if (useMw) { mState.mw = Number(useMw.dataset.usemw) || 18.015; renderMolesScreen(); return; }
      const cm = ev.target.closest('[data-cmode]');
      if (cm) { mState.concMode = cm.dataset.cmode; renderMolesScreen(); return; }
      const mwBtn = ev.target.closest('[data-mw]');
      if (mwBtn) { mState.mw = Number(mwBtn.dataset.mw); renderMolesScreen(); return; }
      const limBtn = ev.target.closest('[data-limrxn]');
      if (limBtn) {
        mState.limIdx = Number(limBtn.dataset.limrxn);
        const r = LIMITING_RXNS[mState.limIdx];
        mState.limA = r.a.defG; mState.limB = r.b.defG; mState.limAct = r.p.defAct;
        renderMolesScreen(); return;
      }
      const openBtn = ev.target.closest('[data-meopen]');
      if (openBtn && global.ChemSubjects) { global.ChemSubjects.openInOrganicBuilder(openBtn.dataset.meopen); return; }
      if (ev.target.id === 'meCatBtn') { mState.catalyst = !mState.catalyst; updateEnergyOutputs(); return; }
      const sysBtn = ev.target.closest('[data-eqsys]');
      if (sysBtn) { mState.eqSys = sysBtn.dataset.eqsys; mState.eqStress = 'none'; renderMolesScreen(); return; }
      const strBtn = ev.target.closest('[data-eqstress]');
      if (strBtn) { mState.eqStress = strBtn.dataset.eqstress; renderMolesScreen(); return; }

      if (ev.target.id === 'meLoadCustomBalBtn') {
        const inp = screenEl.querySelector('#meCustomBalInp');
        const txt = inp ? inp.value.trim() : '';
        const parsed = parseEquationText(txt);
        if (!parsed || parsed.kind !== 'equation') {
          mState.guideMsg = '⚠️ Enter a full equation with <code>-></code> (e.g. <code>Fe + O2 -> Fe2O3</code>).';
          mState.guideHighlightIdx = -1;
          renderMolesScreen(); return;
        }
        const ans = solveEquationCoeffs(parsed.reactants, parsed.products);
        if (!ans) {
          mState.guideMsg = '⚠️ Could not find a unique whole-number balance — check that both sides contain the exact same elements.';
          mState.guideHighlightIdx = -1;
          renderMolesScreen(); return;
        }
        mState.customBalStr = txt;
        mState.customBalEq = { name: 'Custom Equation', reactants: parsed.reactants, products: parsed.products, ans };
        mState.coeffs = Array(parsed.all.length).fill(1);
        mState.guideMsg = '✓ Loaded! Tap <b>💡 Next Step</b> for a guided hint.';
        mState.guideHighlightIdx = -1;
        renderMolesScreen(); return;
      }
      if (ev.target.id === 'meGuideStepBtn') {
        const eq = mState.customBalEq || EQ_BANK[mState.eqIdx];
        const hint = computeNextBalanceHint(eq, mState.coeffs);
        mState.guideMsg = hint.msg;
        mState.guideHighlightIdx = hint.highlightIdx;
        global.ChemSubjects.bumpMission('explore', 1);
        renderMolesScreen(); return;
      }
      if (ev.target.id === 'meNextEqBtn') {
        mState.customBalEq = null; mState.customBalStr = '';
        mState.eqIdx = (mState.eqIdx + 1) % EQ_BANK.length;
        mState.coeffs = [1, 1, 1, 1, 1]; mState.guideMsg = ''; mState.guideHighlightIdx = -1;
        renderMolesScreen(); return;
      }
      if (ev.target.id === 'meSolveEqBtn') {
        const eq = mState.customBalEq || EQ_BANK[mState.eqIdx];
        if (eq.ans) mState.coeffs = eq.ans.slice();
        mState.guideMsg = ''; mState.guideHighlightIdx = -1;
        renderMolesScreen(); return;
      }
      const eqBtn = ev.target.closest('[data-eqstep]');
      if (eqBtn) {
        const [idx, d] = eqBtn.dataset.eqstep.split(':').map(Number);
        mState.coeffs[idx] = Math.max(1, Math.min(20, (mState.coeffs[idx] || 1) + d));
        mState.guideHighlightIdx = -1;
        renderMolesScreen();
      }
    });

    screenEl.addEventListener('change', (ev) => {
      if (ev.target.id === 'meRatioA') {
        mState.ratioAIdx = Number(ev.target.value);
        const box = screenEl.querySelector('#meAnalyzerOut');
        if (box) box.innerHTML = renderChemAnalyzerHTML();
      } else if (ev.target.id === 'meRatioB') {
        mState.ratioBIdx = Number(ev.target.value);
        const box = screenEl.querySelector('#meAnalyzerOut');
        if (box) box.innerHTML = renderChemAnalyzerHTML();
      }
    });

    screenEl.addEventListener('input', (ev) => {
      const t = ev.target;
      if (t.id === 'meChemEqInp') {
        mState.chemInput = t.value;
        const box = screenEl.querySelector('#meAnalyzerOut');
        if (box) box.innerHTML = renderChemAnalyzerHTML();
      } else if (t.id === 'meMwInp') {
        mState.mw = Math.max(0.1, Number(t.value) || 0.1);
        const mInp = screenEl.querySelector('#meMassInp');
        if (mInp) mInp.value = (mState.moles * mState.mw).toFixed(2);
        const mir = screenEl.querySelector('#meMwMirror');
        if (mir) mir.value = mState.mw;
        updateMoleOutputs();
      } else if (t.id === 'meMolInp') {
        mState.moles = Math.max(0, Number(t.value) || 0);
        const mInp = screenEl.querySelector('#meMassInp');
        if (mInp) mInp.value = (mState.moles * mState.mw).toFixed(2);
        updateMoleOutputs();
      } else if (t.id === 'meMassInp') {
        const g = Math.max(0, Number(t.value) || 0);
        mState.moles = g / Math.max(0.1, mState.mw);
        const nInp = screenEl.querySelector('#meMolInp');
        if (nInp) nInp.value = mState.moles.toFixed(3);
        updateMoleOutputs();
      } else if (t.id === 'meM1') { mState.m1 = Math.max(0, Number(t.value) || 0); updateMoleOutputs(); }
      else if (t.id === 'meV1') { mState.v1 = Math.max(0.1, Number(t.value) || 0.1); updateMoleOutputs(); }
      else if (t.id === 'meV2') { mState.v2 = Math.max(0.1, Number(t.value) || 0.1); updateMoleOutputs(); }
      else if (t.id === 'meSolAmt') { mState.soluteAmt = Math.max(0, Number(t.value) || 0); updateMoleOutputs(); }
      else if (t.id === 'meTotAmt') { mState.totalAmt = Math.max(0.1, Number(t.value) || 0.1); updateMoleOutputs(); }
      else if (t.id === 'meLimA' || t.id === 'meLimB' || t.id === 'meLimAct') {
        if (t.id === 'meLimA') mState.limA = Math.max(0, Number(t.value) || 0);
        if (t.id === 'meLimB') mState.limB = Math.max(0, Number(t.value) || 0);
        if (t.id === 'meLimAct') mState.limAct = Math.max(0, Number(t.value) || 0);
        const box = screenEl.querySelector('#meLimResults');
        if (box) box.innerHTML = renderLimitingResultHTML();
      } else if (t.id === 'meER' || t.id === 'meEP' || t.id === 'meEA') {
        if (t.id === 'meER') mState.eReact = Number(t.value);
        if (t.id === 'meEP') mState.eProd = Number(t.value);
        if (t.id === 'meEA') mState.eaBarrier = Number(t.value);
        updateEnergyOutputs();
      }
    });

    if (typeof MutationObserver !== 'undefined' && document.body) {
      let lastPaper = document.body.classList.contains('paper-theme');
      new MutationObserver(() => {
        const nowPaper = document.body.classList.contains('paper-theme');
        if (nowPaper !== lastPaper) {
          lastPaper = nowPaper;
          if (screenEl && screenEl.classList.contains('show')) renderMolesScreen();
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', mount);
  else mount();

  global.ChemMolesEnergy = { version: '3.0.0', parseFormula, parseEquationText, solveEquationCoeffs };
})(typeof window !== 'undefined' ? window : globalThis);