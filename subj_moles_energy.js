/**
 * subj_moles_energy.js v1.0 — General Chemistry Subject #2: Moles, Energy Diagrams & Equation Balancer
 * Plugs into the .subject-bar created by subj_periodic.js.
 */
(function (global) {
  'use strict';

  const EQ_BANK = [
    { name:'Methane Combustion', reactants:[{f:'CH₄', c:{C:1,H:4}}, {f:'O₂', c:{O:2}}], products:[{f:'CO₂', c:{C:1,O:2}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,2,1,2] },
    { name:'Haber Ammonia Synthesis', reactants:[{f:'N₂', c:{N:2}}, {f:'H₂', c:{H:2}}], products:[{f:'NH₃', c:{N:1,H:3}}], ans:[1,3,2] },
    { name:'Hydrogen Peroxide Decomposition', reactants:[{f:'H₂O₂', c:{H:2,O:2}}], products:[{f:'H₂O', c:{H:2,O:1}}, {f:'O₂', c:{O:2}}], ans:[2,2,1] },
    { name:'Propane (LPG) Combustion', reactants:[{f:'C₃H₈', c:{C:3,H:8}}, {f:'O₂', c:{O:2}}], products:[{f:'CO₂', c:{C:1,O:2}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,5,3,4] },
    { name:'Acid–Base Neutralization', reactants:[{f:'H₂SO₄', c:{H:2,S:1,O:4}}, {f:'NaOH', c:{Na:1,O:1,H:1}}], products:[{f:'Na₂SO₄', c:{Na:2,S:1,O:4}}, {f:'H₂O', c:{H:2,O:1}}], ans:[1,2,1,2] }
  ];

  const mState = {
    subTab: 'moles', // 'moles' | 'energy' | 'balance'
    mw: 18.015,      // H2O default
    moles: 1.0,
    m1: 2.0, v1: 50, v2: 200,
    eReact: 60, eProd: 25, ea: 45, catalyst: false,
    eqIdx: 0, coeffs: [1, 1, 1, 1]
  };

  let screenEl = null;

  function renderEnergySVG() {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#e2e8f0';
    const eR = mState.eReact, eP = mState.eProd;
    const peakBase = Math.max(eR, eP) + mState.ea;
    const peakCat = Math.max(eR, eP) + Math.max(8, Math.round(mState.ea * 0.55));
    const toY = (val) => Math.max(18, Math.min(182, 190 - val * 1.15));
    const yR = toY(eR), yP = toY(eP), yPk = toY(peakBase), yCat = toY(peakCat);
    const dH = eP - eR;
    const isExo = dH < 0;

    return `<svg viewBox="0 0 380 205" style="width:100%;max-width:480px;height:205px;display:block;margin:0 auto;">
      <line x1="36" y1="15" x2="36" y2="188" stroke="${txt}" stroke-width="1.6"/>
      <line x1="36" y1="188" x2="365" y2="188" stroke="${txt}" stroke-width="1.6"/>
      <text x="14" y="105" transform="rotate(-90 14 105)" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">Potential Energy (kJ)</text>
      <text x="200" y="201" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">Reaction Progress →</text>

      <!-- Reactant & Product reference lines -->
      <line x1="42" y1="${yR}" x2="115" y2="${yR}" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
      <line x1="265" y1="${yP}" x2="345" y2="${yP}" stroke="#10b981" stroke-width="3" stroke-linecap="round"/>
      <line x1="115" y1="${yR}" x2="265" y2="${yR}" stroke="rgba(148,163,184,0.4)" stroke-dasharray="4 4"/>

      <!-- Uncatalyzed Curve -->
      <path d="M 115 ${yR} C 155 ${yR}, 158 ${yPk}, 190 ${yPk} C 222 ${yPk}, 225 ${yP}, 265 ${yP}"
            fill="none" stroke="#f97316" stroke-width="${mState.catalyst ? 2 : 3.2}" stroke-dasharray="${mState.catalyst ? '5 4' : 'none'}"/>

      <!-- Catalyzed Curve -->
      ${mState.catalyst ? `<path d="M 115 ${yR} C 155 ${yR}, 158 ${yCat}, 190 ${yCat} C 222 ${yCat}, 225 ${yP}, 265 ${yP}" fill="none" stroke="#a855f7" stroke-width="3.2"/>` : ''}

      <!-- ΔH Arrow -->
      <line x1="255" y1="${yR}" x2="255" y2="${yP}" stroke="${isExo ? '#ef4444' : '#38bdf8'}" stroke-width="2.4"/>
      <text x="262" y="${((yR + yP) / 2 + 4).toFixed(1)}" fill="${isExo ? '#f87171' : '#38bdf8'}" font-size="11" font-weight="800">ΔH = ${dH > 0 ? '+' : ''}${dH} kJ</text>

      <!-- Ea Label -->
      <text x="190" y="${Math.max(14, (mState.catalyst ? yCat : yPk) - 6)}" text-anchor="middle" fill="${mState.catalyst ? '#c084fc' : '#fb923c'}" font-size="11" font-weight="800">
        Eₐ = ${mState.catalyst ? Math.max(8, Math.round(mState.ea * 0.55)) : mState.ea} kJ ${mState.catalyst ? '(Catalyzed!)' : ''}
      </text>
      <text x="78" y="${yR - 6}" text-anchor="middle" fill="#38bdf8" font-size="10.5" font-weight="800">Reactants</text>
      <text x="305" y="${yP - 6}" text-anchor="middle" fill="#10b981" font-size="10.5" font-weight="800">Products</text>
    </svg>`;
  }

  function renderMolesScreen() {
    if (!screenEl) return;
    let body = '';

    if (mState.subTab === 'moles') {
      const g = (mState.moles * mState.mw).toFixed(2);
      const particles = (mState.moles * 6.022).toFixed(2);
      const volSTP = (mState.moles * 22.4).toFixed(2);
      const m2 = ((mState.m1 * mState.v1) / Math.max(1, mState.v2)).toFixed(3);
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚖️ Interactive Mole Triangle (n = g / MW)</span>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              <button type="button" class="btn xs" data-mw="18.015">H₂O (18)</button>
              <button type="button" class="btn xs" data-mw="44.01">CO₂ (44)</button>
              <button type="button" class="btn xs" data-mw="58.44">NaCl (58.4)</button>
              <button type="button" class="btn xs" data-mw="180.16">Glucose (180)</button>
            </div>
          </div>
          <div class="bond-lab-grid">
            <div class="formula-box">
              <span class="formula-label">Molar Mass (g/mol)</span>
              <input type="number" step="0.01" id="meMwInp" class="formula-input" value="${mState.mw}" />
            </div>
            <div class="formula-box">
              <span class="formula-label">Moles (n)</span>
              <input type="number" step="0.1" id="meMolInp" class="formula-input" value="${mState.moles}" />
            </div>
          </div>
          <div class="math-grid">
            <div class="stat-tile"><span class="stat-k">Mass (g)</span><span class="stat-v ok">${g} g</span></div>
            <div class="stat-tile"><span class="stat-k">Particles (N)</span><span class="stat-v">${particles} × 10²³</span></div>
            <div class="stat-tile"><span class="stat-k">Gas Vol (STP)</span><span class="stat-v">${volSTP} L</span></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><span class="card-title">🧪 Dilution Calculator (M₁V₁ = M₂V₂)</span></div>
          <div class="math-grid">
            <div class="formula-box"><span class="formula-label">M₁ (mol/L)</span><input type="number" step="0.1" id="meM1" class="formula-input" value="${mState.m1}"/></div>
            <div class="formula-box"><span class="formula-label">V₁ (mL)</span><input type="number" step="5" id="meV1" class="formula-input" value="${mState.v1}"/></div>
            <div class="formula-box"><span class="formula-label">Final V₂ (mL)</span><input type="number" step="10" id="meV2" class="formula-input" value="${mState.v2}"/></div>
          </div>
          <div class="pt-config-box">Final Concentration M₂ = ${m2} M &nbsp;|&nbsp; Add ${Math.max(0, mState.v2 - mState.v1)} mL of Water</div>
        </div>`;
    } else if (mState.subTab === 'energy') {
      const dH = mState.eProd - mState.eReact;
      const label = dH < 0 ? '🔥 Exothermic (Releases Heat, ΔH < 0)' : dH > 0 ? '❄️ Endothermic (Absorbs Heat, ΔH > 0)' : '⚖️ Thermoneutral (ΔH = 0)';
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">🔥 Reaction Energy Profile</span>
            <span class="fg-pill">${label}</span>
          </div>
          ${renderEnergySVG()}
          <div class="bond-lab-grid">
            <label class="formula-box"><span class="formula-label">Reactants Energy: ${mState.eReact} kJ</span><input type="range" min="10" max="90" value="${mState.eReact}" id="meER" /></label>
            <label class="formula-box"><span class="formula-label">Products Energy: ${mState.eProd} kJ</span><input type="range" min="10" max="90" value="${mState.eProd}" id="meEP" /></label>
            <label class="formula-box"><span class="formula-label">Activation Energy (Eₐ): ${mState.ea} kJ</span><input type="range" min="15" max="75" value="${mState.ea}" id="meEA" /></label>
            <div class="formula-box" style="justify-content:center;">
              <button type="button" class="btn sm ${mState.catalyst ? 'purple active' : ''}" id="meCatBtn">⚙️ ${mState.catalyst ? 'Catalyst ON (Lower Eₐ!)' : 'Add Catalyst'}</button>
            </div>
          </div>
          <p class="hint-text" style="margin:0;">Notice: A catalyst lowers Activation Energy (Eₐ) for a faster rate, but <b>never changes ΔH</b>!</p>
        </div>`;
    } else {
      const eq = EQ_BANK[mState.eqIdx];
      const all = [...eq.reactants, ...eq.products];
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
            <button type="button" class="btn xs primary" id="meNextEqBtn">Next Equation →</button>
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
            ${balanced ? '🎉 Perfectly Balanced! Conservation of Mass satisfied!' : 'Adjust coefficients until Left = Right for every element.'}
          </div>
        </div>`;
    }

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${mState.subTab === 'moles' ? 'active' : ''}" data-metab="moles">⚖️ Moles &amp; Dilution</button>
          <button type="button" class="btn sm ${mState.subTab === 'energy' ? 'active' : ''}" data-metab="energy">🔥 Endo / Exothermic</button>
          <button type="button" class="btn sm ${mState.subTab === 'balance' ? 'active' : ''}" data-metab="balance">🧪 Equation Balancer</button>
        </div>
      </div>
      ${body}`;
  }

  function mountMolesSubject() {
    const pills = document.querySelector('.subject-pills');
    const shell = document.querySelector('.app-shell');
    if (!pills || !shell) return;

    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'subj-btn'; btn.dataset.subj = 'moles';
    btn.innerHTML = '⚖️ Moles &amp; Energy <span class="th-lbl">โมลและพลังงาน</span>';
    pills.appendChild(btn);

    screenEl = document.createElement('section');
    screenEl.id = 'molesEnergyScreen';
    screenEl.className = 'genchem-screen';
    shell.appendChild(screenEl);

    // Coordinate visibility with Organic Lab & Periodic Table
    document.querySelector('.subject-bar').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-subj]');
      if (!b) return;
      const isMoles = b.dataset.subj === 'moles';
      screenEl.classList.toggle('show', isMoles);
      const ptScr = document.getElementById('genChemScreen');
      if (isMoles) {
        if (ptScr) ptScr.classList.remove('show');
        renderMolesScreen();
      }
    });

    screenEl.addEventListener('click', (ev) => {
      const tab = ev.target.closest('[data-metab]');
      if (tab) { mState.subTab = tab.dataset.metab; renderMolesScreen(); return; }
      const mwBtn = ev.target.closest('[data-mw]');
      if (mwBtn) { mState.mw = Number(mwBtn.dataset.mw); renderMolesScreen(); return; }
      if (ev.target.id === 'meCatBtn') { mState.catalyst = !mState.catalyst; renderMolesScreen(); return; }
      if (ev.target.id === 'meNextEqBtn') { mState.eqIdx = (mState.eqIdx + 1) % EQ_BANK.length; mState.coeffs = [1, 1, 1, 1, 1]; renderMolesScreen(); return; }
      const eqBtn = ev.target.closest('[data-eqstep]');
      if (eqBtn) {
        const [idx, d] = eqBtn.dataset.eqstep.split(':').map(Number);
        mState.coeffs[idx] = Math.max(1, Math.min(12, (mState.coeffs[idx] || 1) + d));
        renderMolesScreen();
      }
    });

    screenEl.addEventListener('input', (ev) => {
      const t = ev.target;
      if (t.id === 'meMwInp') { mState.mw = Math.max(1, Number(t.value) || 1); renderMolesScreen(); }
      else if (t.id === 'meMolInp') { mState.moles = Math.max(0, Number(t.value) || 0); renderMolesScreen(); }
      else if (t.id === 'meM1') { mState.m1 = Math.max(0, Number(t.value) || 0); renderMolesScreen(); }
      else if (t.id === 'meV1') { mState.v1 = Math.max(1, Number(t.value) || 1); renderMolesScreen(); }
      else if (t.id === 'meV2') { mState.v2 = Math.max(1, Number(t.value) || 1); renderMolesScreen(); }
      else if (t.id === 'meER') { mState.eReact = Number(t.value); renderMolesScreen(); }
      else if (t.id === 'meEP') { mState.eProd = Number(t.value); renderMolesScreen(); }
      else if (t.id === 'meEA') { mState.ea = Number(t.value); renderMolesScreen(); }
    });
  }

  window.addEventListener('DOMContentLoaded', () => setTimeout(mountMolesSubject, 30));
  global.ChemMolesEnergy = { version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);