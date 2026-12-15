/**
 * subj_moles_energy.js v2.1 — Pre-Organic Foundation #4: Moles, Limiting Reagent, Energy, Equilibrium & Balancer
 * Registers cleanly via ChemSubjects (order: 40). 100% offline & Paper/Dark theme aware.
 * Upgrades in v2.1:
 *  - Normalized scientific notation for Avogadro particle count (e.g., 6.02 × 10²⁴ instead of 60.22 × 10²³)
 *  - Live Paper/Dark theme observer so Energy Profile & Le Chatelier SVGs refresh immediately on theme toggle
 *  - In-place Catalyst button update without full subtab DOM rebuild
 */
(function (global) {
  'use strict';

  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); return b ? gcd(b, a % b) : a; }

  function toSup(str) {
    const map = { '0':'⁰', '1':'¹', '2':'²', '3':'³', '4':'⁴', '5':'⁵', '6':'⁶', '7':'⁷', '8':'⁸', '9':'⁹', '-':'⁻', '+':'' };
    return String(str).split('').map((c) => map[c] ?? c).join('');
  }

  function formatParticles(moles) {
    const val = Math.max(0, Number(moles) || 0) * 6.02214076e23;
    if (val === 0) return '0';
    const [mant, exp] = val.toExponential(2).split('e');
    return `${mant} × 10${toSup(Number(exp))}`;
  }

  const EQ_BANK = [
    { name:'Methane Combustion', reactants:[{f:'CH₄', c:{C:1,H:4}}, {f:'O₂', c:{O:2}}], products:[{f:'CO₂', c:{C:1,O:2}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,2,1,2] },
    { name:'Haber Ammonia Synthesis', reactants:[{f:'N₂', c:{N:2}}, {f:'H₂', c:{H:2}}], products:[{f:'NH₃', c:{N:1,H:3}}], ans:[1,3,2] },
    { name:'Hydrogen Peroxide Decomposition', reactants:[{f:'H₂O₂', c:{H:2,O:2}}], products:[{f:'H₂O', c:{H:2,O:1}}, {f:'O₂', c:{O:2}}], ans:[2,2,1] },
    { name:'Propane (LPG) Combustion', reactants:[{f:'C₃H₈', c:{C:3,H:8}}, {f:'O₂', c:{O:2}}], products:[{f:'CO₂', c:{C:1,O:2}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,5,3,4] },
    { name:'Ethanol Biofuel Combustion', reactants:[{f:'C₂H₅OH', c:{C:2,H:6,O:1}}, {f:'O₂', c:{O:2}}], products:[{f:'CO₂', c:{C:1,O:2}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,3,2,3] },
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
      name: 'Fischer Esterification (Organic Synthesis)',
      th: 'เอสเทอริฟิเคชัน',
      eq: 'CH₃COOH (l) + C₂H₅OH (l) ⇌ CH₃COOC₂H₅ (l) + H₂O (l)',
      deltaH: 'ΔH ≈ 0 kJ (Thermoneutral, Liquid Phase)',
      stresses: {
        none:    { dir:0,  keq:'Unchanged', msg:'System at dynamic equilibrium: Forward rate = Reverse rate.' },
        addR:    { dir:1,  keq:'Unchanged', msg:'Adding excess Ethanol/Acid increases reactant collisions → shifts RIGHT (→) to make more Ethyl Acetate!' },
        remP:    { dir:1,  keq:'Unchanged', msg:'Removing H₂O (e.g. with molecular sieves or Dean–Stark trap) prevents reverse hydrolysis → shifts RIGHT (→) to maximize ester yield!' },
        addP:    { dir:-1, keq:'Unchanged', msg:'Adding extra Water favors reverse hydrolysis → shifts LEFT (←), breaking Ethyl Acetate back into acid + alcohol.' },
        heat:    { dir:0,  keq:'Nearly Unchanged', msg:'Because esterification has ΔH ≈ 0, heating speeds up reaching equilibrium (kinetics) but barely shifts final yield.' },
        press:   { dir:0,  keq:'Unchanged', msg:'All species are liquids (0 gas moles on both sides) → Pressure has virtually NO effect on this equilibrium.' },
        cat:     { dir:0,  keq:'Unchanged', msg:'H₂SO₄ catalyst lowers Eₐ for BOTH forward and reverse equally — reaches equilibrium faster, zero shift!' }
      }
    },
    haber: {
      name: 'Haber Ammonia Synthesis (Exothermic Gas)',
      th: 'กระบวนการฮาเบอร์',
      eq: 'N₂ (g) + 3 H₂ (g) ⇌ 2 NH₃ (g) + 92 kJ Heat',
      deltaH: 'ΔH = −92 kJ/mol (Exothermic) • 4 mol gas ⇌ 2 mol gas',
      stresses: {
        none:    { dir:0,  keq:'Unchanged', msg:'System at dynamic equilibrium: Rate of N₂ + 3H₂ → 2NH₃ equals reverse decomposition.' },
        addR:    { dir:1,  keq:'Unchanged', msg:'Pumping in more N₂ or H₂ relieves the stress by consuming reactants → shifts RIGHT (→) to make more NH₃!' },
        remP:    { dir:1,  keq:'Unchanged', msg:'Condensing and draining liquid NH₃ continuously pulls the reaction RIGHT (→) to replace lost product!' },
        addP:    { dir:-1, keq:'Unchanged', msg:'Injecting extra NH₃ forces decomposition back into N₂ + 3H₂ → shifts LEFT (←).' },
        heat:    { dir:-1, keq:'Decreases ↓', msg:'Heat is a PRODUCT (exothermic). Raising temperature shifts LEFT (←) to absorb extra heat — and lowers K_eq!' },
        press:   { dir:1,  keq:'Unchanged', msg:'4 gas moles (left) → 2 gas moles (right). Higher pressure shifts RIGHT (→) toward fewer gas molecules!' },
        cat:     { dir:0,  keq:'Unchanged', msg:'Iron (Fe) catalyst speeds up BOTH forward and reverse rates identically — faster production, NO shift in equilibrium!' }
      }
    }
  };

  const mState = {
    subTab: 'moles', // 'moles' | 'limiting' | 'energy' | 'eq' | 'balance'
    mw: 18.015,
    moles: 1.0,
    massG: 18.02,
    m1: 2.0, v1: 50, v2: 200,
    limIdx: 0, limA: 10.0, limB: 10.0, limAct: 11.2,
    eReact: 60, eProd: 25, eaBarrier: 40, catalyst: false,
    eqSys: 'ester', eqStress: 'none',
    eqIdx: 0, coeffs: [1, 1, 1, 1]
  };

  let screenEl = null;

  /* --- LIVE PARTIAL UPDATERS (KEEP MOBILE INPUT FOCUS SMOOTH) --- */
  function updateMoleOutputs() {
    if (!screenEl) return;
    const gEl = screenEl.querySelector('#meMassOut');
    const pEl = screenEl.querySelector('#mePartOut');
    const vEl = screenEl.querySelector('#meVolOut');
    const dEl = screenEl.querySelector('#meDilOut');
    if (gEl) gEl.textContent = `${(mState.moles * mState.mw).toFixed(2)} g`;
    if (pEl) pEl.textContent = formatParticles(mState.moles);
    if (vEl) vEl.textContent = `${(mState.moles * 22.41).toFixed(2)} L`;
    if (dEl) {
      if (mState.v2 < mState.v1) {
        dEl.style.color = '#f87171';
        dEl.textContent = `⚠️ Final V₂ (${mState.v2} mL) must be ≥ Initial V₁ (${mState.v1} mL) to dilute!`;
      } else {
        const m2 = (mState.m1 * mState.v1) / Math.max(0.001, mState.v2);
        dEl.style.color = 'var(--accent)';
        dEl.textContent = `Final Concentration M₂ = ${m2.toFixed(3)} M  |  Add ${(mState.v2 - mState.v1).toFixed(1)} mL of Water`;
      }
    }
  }

  function computeLimitingStats() {
    const rxn = LIMITING_RXNS[mState.limIdx] || LIMITING_RXNS[0];
    const nA = Math.max(0, mState.limA) / rxn.a.mw;
    const nB = Math.max(0, mState.limB) / rxn.b.mw;
    const extA = nA / rxn.a.coeff;
    const extB = nB / rxn.b.coeff;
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
    const s = computeLimitingStats();
    const { rxn } = s;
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
      ${yieldOver ? `<span class="hint-text" style="color:#f87171;">⚠️ >100% yield usually means wet/impure product (still contains solvent or unreacted starting material).</span>` : ''}
      <p style="margin:0;font-size:12px;line-height:1.45;">💡 ${rxn.tip}</p>`;
  }

  function renderEnergySVG() {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#e2e8f0';
    const eR = mState.eReact, eP = mState.eProd;
    const peakBase = Math.max(eR, eP) + mState.eaBarrier;
    const peakCat = Math.max(eR, eP) + Math.max(6, Math.round(mState.eaBarrier * 0.52));
    const toY = (val) => Math.max(20, Math.min(182, 184 - (val / 160) * 158));
    const yR = toY(eR), yP = toY(eP), yPk = toY(peakBase), yCat = toY(peakCat);
    const dH = eP - eR;
    const isExo = dH < 0;
    const activePeak = mState.catalyst ? peakCat : peakBase;
    const eaFwd = activePeak - eR;
    const eaRev = activePeak - eP;

    return `<svg viewBox="0 0 380 210" style="width:100%;max-width:490px;height:208px;display:block;margin:0 auto;">
      <line x1="36" y1="14" x2="36" y2="188" stroke="${txt}" stroke-width="1.6"/>
      <line x1="36" y1="188" x2="366" y2="188" stroke="${txt}" stroke-width="1.6"/>
      <text x="14" y="102" transform="rotate(-90 14 102)" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">Potential Energy (kJ)</text>
      <text x="200" y="203" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">Reaction Coordinate →</text>

      <line x1="42" y1="${yR.toFixed(1)}" x2="115" y2="${yR.toFixed(1)}" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
      <line x1="265" y1="${yP.toFixed(1)}" x2="350" y2="${yP.toFixed(1)}" stroke="#10b981" stroke-width="3" stroke-linecap="round"/>
      <line x1="115" y1="${yR.toFixed(1)}" x2="265" y2="${yR.toFixed(1)}" stroke="rgba(148,163,184,0.38)" stroke-dasharray="4 4"/>

      <path d="M 115 ${yR.toFixed(1)} C 155 ${yR.toFixed(1)}, 158 ${yPk.toFixed(1)}, 190 ${yPk.toFixed(1)} C 222 ${yPk.toFixed(1)}, 225 ${yP.toFixed(1)}, 265 ${yP.toFixed(1)}"
            fill="none" stroke="#f97316" stroke-width="${mState.catalyst ? 2 : 3.2}" stroke-dasharray="${mState.catalyst ? '5 4' : 'none'}"/>

      ${mState.catalyst ? `<path d="M 115 ${yR.toFixed(1)} C 155 ${yR.toFixed(1)}, 158 ${yCat.toFixed(1)}, 190 ${yCat.toFixed(1)} C 222 ${yCat.toFixed(1)}, 225 ${yP.toFixed(1)}, 265 ${yP.toFixed(1)}" fill="none" stroke="#a855f7" stroke-width="3.2"/>` : ''}

      <line x1="190" y1="${yR.toFixed(1)}" x2="190" y2="${(mState.catalyst ? yCat : yPk).toFixed(1)}" stroke="${mState.catalyst ? '#c084fc' : '#fb923c'}" stroke-width="1.8" stroke-dasharray="3 3"/>

      <line x1="255" y1="${yR.toFixed(1)}" x2="255" y2="${yP.toFixed(1)}" stroke="${isExo ? '#ef4444' : '#38bdf8'}" stroke-width="2.5"/>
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
    const col = dir > 0 ? '#10b981' : dir < 0 ? '#f59e0b' : '#38bdf8';
    const tilt = dir > 0 ? 7 : dir < 0 ? -7 : 0;
    const label = dir > 0 ? 'SHIFTS RIGHT → (More Products!)' : dir < 0 ? '← SHIFTS LEFT (More Reactants)' : '⚖️ NO SHIFT (Dynamic Balance)';
    return `<svg viewBox="0 0 360 115" style="width:100%;max-width:420px;height:112px;display:block;margin:0 auto;">
      <polygon points="180,68 166,102 194,102" fill="#475569"/>
      <g transform="rotate(${tilt} 180 68)">
        <line x1="65" y1="68" x2="295" y2="68" stroke="${col}" stroke-width="4.5" stroke-linecap="round"/>
        <rect x="44" y="34" width="84" height="30" rx="8" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="1.8"/>
        <text x="86" y="53" text-anchor="middle" fill="${txt}" font-size="11.5" font-weight="800">Reactants</text>
        <rect x="232" y="34" width="84" height="30" rx="8" fill="rgba(16,185,129,0.22)" stroke="#10b981" stroke-width="1.8"/>
        <text x="274" y="53" text-anchor="middle" fill="${txt}" font-size="11.5" font-weight="800">Products</text>
      </g>
      <text x="180" y="20" text-anchor="middle" fill="${col}" font-size="12.5" font-weight="900">${label}</text>
    </svg>`;
  }

  function renderMolesScreen() {
    if (!screenEl) return;
    let body = '';

    if (mState.subTab === 'moles') {
      const m2 = ((mState.m1 * mState.v1) / Math.max(0.001, mState.v2)).toFixed(3);
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚖️ Bidirectional Mole Triangle (n = g / MW)</span>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              <button type="button" class="btn xs" data-mw="18.015">H₂O (18)</button>
              <button type="button" class="btn xs" data-mw="44.01">CO₂ (44)</button>
              <button type="button" class="btn xs" data-mw="46.07">Ethanol (46.1)</button>
              <button type="button" class="btn xs" data-mw="60.05">Acetic Acid (60.1)</button>
              <button type="button" class="btn xs" data-mw="180.16">Aspirin / Glucose (180.2)</button>
            </div>
          </div>
          <div class="math-grid">
            <div class="formula-box">
              <span class="formula-label">Molar Mass (g/mol)</span>
              <input type="number" step="0.01" id="meMwInp" class="formula-input" value="${mState.mw}" />
            </div>
            <div class="formula-box">
              <span class="formula-label">Moles (n)</span>
              <input type="number" step="0.1" id="meMolInp" class="formula-input" value="${Number(mState.moles).toFixed(3)}" />
            </div>
            <div class="formula-box">
              <span class="formula-label">Mass (g)</span>
              <input type="number" step="0.5" id="meMassInp" class="formula-input" value="${(mState.moles * mState.mw).toFixed(2)}" />
            </div>
          </div>
          <div class="math-grid">
            <div class="stat-tile"><span class="stat-k">Mass (g)</span><span class="stat-v ok" id="meMassOut">${(mState.moles * mState.mw).toFixed(2)} g</span></div>
            <div class="stat-tile"><span class="stat-k">Particles (N = n·Nₐ)</span><span class="stat-v" id="mePartOut">${formatParticles(mState.moles)}</span></div>
            <div class="stat-tile"><span class="stat-k">Gas Vol (0°C, 1 atm)</span><span class="stat-v" id="meVolOut">${(mState.moles * 22.41).toFixed(2)} L</span></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><span class="card-title">🧪 Dilution Calculator (M₁V₁ = M₂V₂)</span></div>
          <div class="math-grid">
            <div class="formula-box"><span class="formula-label">M₁ (mol/L)</span><input type="number" step="0.1" id="meM1" class="formula-input" value="${mState.m1}"/></div>
            <div class="formula-box"><span class="formula-label">V₁ (mL)</span><input type="number" step="5" id="meV1" class="formula-input" value="${mState.v1}"/></div>
            <div class="formula-box"><span class="formula-label">Final V₂ (mL)</span><input type="number" step="10" id="meV2" class="formula-input" value="${mState.v2}"/></div>
          </div>
          <div class="pt-config-box" id="meDilOut">Final Concentration M₂ = ${m2} M  |  Add ${Math.max(0, mState.v2 - mState.v1).toFixed(1)} mL of Water</div>
        </div>`;
    } else if (mState.subTab === 'limiting') {
      const rxn = LIMITING_RXNS[mState.limIdx] || LIMITING_RXNS[0];
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">📦 Limiting Reagent &amp; Percent Yield Lab</span>
            ${rxn.p.open ? `<button type="button" class="btn xs emerald" data-meopen="${rxn.p.open}">🧊 Open ${rxn.p.open} in 3D</button>` : ''}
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
            <span class="fg-pill" id="meEnergyBadge">${label}</span>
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
          <p class="hint-text" style="margin:0;">Key Rule: <b>ΔH = Eₐ(fwd) − Eₐ(rev)</b>. A catalyst lowers BOTH forward and reverse Eₐ equally for a faster rate, but <b>never changes ΔH</b>!</p>
        </div>`;
    } else if (mState.subTab === 'eq') {
      const sys = EQ_SYSTEMS[mState.eqSys] || EQ_SYSTEMS.ester;
      const st = sys.stresses[mState.eqStress] || sys.stresses.none;
      const stressBtns = [
        ['none','↺ Reset'],
        ['addR','➕ Add Reactant'],
        ['remP', mState.eqSys === 'ester' ? '💧 Remove H₂O' : '➖ Remove NH₃'],
        ['addP','➕ Add Product'],
        ['heat','🔥 Heat Up'],
        ['press','🗜️ Increase Pressure'],
        ['cat','⚙️ Add Catalyst']
      ];
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚖️ Le Chatelier’s Principle — ${sys.name} <span class="th-lbl">• ${sys.th}</span></span>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn xs ${mState.eqSys === 'ester' ? 'active' : ''}" data-eqsys="ester">🧪 Esterification</button>
              <button type="button" class="btn xs ${mState.eqSys === 'haber' ? 'active' : ''}" data-eqsys="haber">🏭 Haber (NH₃)</button>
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
            <div class="stat-tile"><span class="stat-k">Equilibrium Constant (K_eq)</span><span class="stat-v">${st.keq}</span></div>
            <div class="stat-tile"><span class="stat-k">Only Changes K_eq?</span><span class="stat-v" style="font-size:12px;">Temperature Only!</span></div>
          </div>
          <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${st.msg}</p>
        </div>`;
    } else {
      const eq = EQ_BANK[mState.eqIdx];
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
        return `<span style="display:inline-flex;align-items:center;gap:4px;background:var(--panel-deep);padding:4px 8px;border-radius:8px;border:1px solid var(--ui-border);">
          <button type="button" class="btn xs" data-eqstep="${idx}:-1">−</button>
          <b style="font-family:var(--font-mono);color:var(--accent);min-width:16px;text-align:center;">${val}</b>
          <button type="button" class="btn xs" data-eqstep="${idx}:1">+</button>
          <span style="font-family:var(--font-mono);font-weight:800;font-size:14px;">${sp.f}</span>
        </span>`;
      }).join(' <b style="color:var(--muted);">+</b> ');

      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚖️ Equation Balancer (${mState.eqIdx + 1}/${EQ_BANK.length}) — ${eq.name}</span>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn xs emerald" id="meSolveEqBtn">✨ Solve</button>
              <button type="button" class="btn xs primary" id="meNextEqBtn">Next →</button>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;padding:12px 4px;">
            ${sideHtml(eq.reactants, 0)} <b style="font-size:18px;color:var(--purple);">→</b> ${sideHtml(eq.products, eq.reactants.length)}
          </div>
          <div class="math-grid">
            ${els.map((el) => {
              const ok = (L[el] || 0) === (R[el] || 0);
              return `<div class="stat-tile"><span class="stat-k">${el} Atoms</span><span class="stat-v ${ok ? 'ok' : 'warn'}">${L[el] || 0} → ${R[el] || 0} ${ok ? '✓' : '✗'}</span></div>`;
            }).join('')}
          </div>
          <div class="pt-config-box" style="text-align:center;color:${balanced ? '#10b981' : 'var(--amber)'};">
            ${balanced
              ? (ratioGcd > 1
                  ? `✓ Balanced! Tip: divide every coefficient by ${ratioGcd} for the simplest whole-number ratio.`
                  : '🎉 Perfectly Balanced in Lowest Whole-Number Ratio!')
              : 'Adjust coefficients until Left = Right for every element.'}
          </div>
        </div>`;
    }

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${mState.subTab === 'moles' ? 'active' : ''}" data-metab="moles">⚖️ Moles &amp; Dilution</button>
          <button type="button" class="btn sm ${mState.subTab === 'limiting' ? 'active' : ''}" data-metab="limiting">📦 Limiting &amp; % Yield</button>
          <button type="button" class="btn sm ${mState.subTab === 'energy' ? 'active' : ''}" data-metab="energy">🔥 Energy &amp; Catalyst</button>
          <button type="button" class="btn sm ${mState.subTab === 'eq' ? 'active' : ''}" data-metab="eq">🔄 Le Chatelier</button>
          <button type="button" class="btn sm ${mState.subTab === 'balance' ? 'active' : ''}" data-metab="balance">🧪 Balancer</button>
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
      const tab = ev.target.closest('[data-metab]');
      if (tab) { mState.subTab = tab.dataset.metab; renderMolesScreen(); return; }
      const mwBtn = ev.target.closest('[data-mw]');
      if (mwBtn) { mState.mw = Number(mwBtn.dataset.mw); mState.massG = mState.moles * mState.mw; renderMolesScreen(); return; }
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
      if (ev.target.id === 'meNextEqBtn') { mState.eqIdx = (mState.eqIdx + 1) % EQ_BANK.length; mState.coeffs = [1, 1, 1, 1, 1]; renderMolesScreen(); return; }
      if (ev.target.id === 'meSolveEqBtn') { mState.coeffs = EQ_BANK[mState.eqIdx].ans.slice(); renderMolesScreen(); return; }
      const eqBtn = ev.target.closest('[data-eqstep]');
      if (eqBtn) {
        const [idx, d] = eqBtn.dataset.eqstep.split(':').map(Number);
        mState.coeffs[idx] = Math.max(1, Math.min(12, (mState.coeffs[idx] || 1) + d));
        renderMolesScreen();
      }
    });

    screenEl.addEventListener('input', (ev) => {
      const t = ev.target;
      if (t.id === 'meMwInp') {
        mState.mw = Math.max(0.1, Number(t.value) || 0.1);
        const mInp = screenEl.querySelector('#meMassInp');
        if (mInp) mInp.value = (mState.moles * mState.mw).toFixed(2);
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

  global.ChemMolesEnergy = { version: '2.1.0' };
})(typeof window !== 'undefined' ? window : globalThis);