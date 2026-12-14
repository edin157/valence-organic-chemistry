/**
 * subj_acidbase.js v1.0 — General Chemistry Subject #3: Acid–Base pH Titration & Indicator Lab
 * Plugs into the .subject-bar created by subj_periodic.js.
 */
(function (global) {
  'use strict';

  const ACIDS = {
    hcl:    { name: 'HCl (Strong Acid)',           th: 'กรดไฮโดรคลอริก (กรดแก่)',   strong: true,  pKa: -6.3 },
    acetic: { name: 'CH₃COOH (Acetic Acid)',       th: 'กรดแอซีติก (กรดอ่อน)',      strong: false, pKa: 4.76 },
    formic: { name: 'HCOOH (Formic Acid)',         th: 'กรดฟอร์มิก (กรดอ่อน)',       strong: false, pKa: 3.75 }
  };

  const INDICATORS = {
    phen: {
      name: 'Phenolphthalein', range: [8.2, 10.0],
      colorAt: (pH) => pH < 8.2 ? 'rgba(226,232,240,0.22)' : pH < 9.2 ? 'rgba(244,114,182,0.55)' : 'rgba(219,39,119,0.88)',
      labelAt: (pH) => pH < 8.2 ? 'Colorless' : pH < 9.2 ? 'Pale Pink (Endpoint!)' : 'Deep Magenta'
    },
    btb: {
      name: 'Bromothymol Blue', range: [6.0, 7.6],
      colorAt: (pH) => pH < 6.0 ? 'rgba(250,204,21,0.82)' : pH <= 7.6 ? 'rgba(16,185,129,0.82)' : 'rgba(37,99,235,0.85)',
      labelAt: (pH) => pH < 6.0 ? 'Yellow (Acidic)' : pH <= 7.6 ? 'Green (Neutral)' : 'Blue (Basic)'
    },
    mo: {
      name: 'Methyl Orange', range: [3.1, 4.4],
      colorAt: (pH) => pH < 3.1 ? 'rgba(239,68,68,0.85)' : pH <= 4.4 ? 'rgba(249,115,22,0.85)' : 'rgba(250,204,21,0.82)',
      labelAt: (pH) => pH < 3.1 ? 'Red' : pH <= 4.4 ? 'Orange' : 'Yellow'
    },
    univ: {
      name: 'Universal Indicator', range: [6.5, 7.5],
      colorAt: (pH) => pH < 3 ? '#ef4444' : pH < 5 ? '#f97316' : pH < 6.5 ? '#eab308' : pH <= 7.5 ? '#10b981' : pH < 9.5 ? '#06b6d4' : pH < 11.5 ? '#3b82f6' : '#7c3aed',
      labelAt: (pH) => pH < 3 ? 'Strong Acid (Red)' : pH < 6.5 ? 'Weak Acid (Orange/Yellow)' : pH <= 7.5 ? 'Neutral (Green)' : pH < 11 ? 'Weak Base (Blue)' : 'Strong Base (Violet)'
    }
  };

  const aState = {
    acidKey: 'acetic',
    indKey: 'phen',
    volNaOH: 12.5 // mL of 0.10 M NaOH added to 25.0 mL of 0.10 M Acid
  };

  // Calculate pH for 25.0 mL of 0.10 M Acid + Vb mL of 0.10 M NaOH
  function calcPH(acidKey, vb) {
    const acid = ACIDS[acidKey] || ACIDS.acetic;
    const va = 25.0, ca = 0.10, cb = 0.10;
    const na = va * ca * 1e-3, nb = vb * cb * 1e-3, vTot = (va + vb) * 1e-3;

    if (acid.strong) {
      if (Math.abs(vb - va) < 0.02) return 7.0;
      if (vb < va) return Math.max(0, -Math.log10((na - nb) / vTot));
      return Math.min(14, 14 + Math.log10((nb - na) / vTot));
    }

    const Ka = Math.pow(10, -acid.pKa);
    if (vb <= 0.01) {
      const h = (-Ka + Math.sqrt(Ka * Ka + 4 * Ka * ca)) / 2;
      return -Math.log10(Math.max(1e-14, h));
    }
    if (vb < va - 0.15) {
      return acid.pKa + Math.log10(vb / (va - vb));
    }
    if (Math.abs(vb - va) <= 0.15) {
      const Kb = 1e-14 / Ka, cSalt = na / vTot;
      const oh = Math.sqrt(Kb * cSalt);
      return 14 + Math.log10(Math.max(1e-14, oh));
    }
    return Math.min(14, 14 + Math.log10((nb - na) / vTot));
  }

  let screenEl = null;

  function renderTitrationSVG(pH) {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#e2e8f0';
    const grid = isPaper ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.16)';
    const ind = INDICATORS[aState.indKey];
    const acid = ACIDS[aState.acidKey];

    const toX = (v) => 42 + (v / 50) * 316;
    const toY = (p) => 190 - (Math.max(0, Math.min(14, p)) / 14) * 172;

    const pts = [];
    for (let v = 0; v <= 50; v += 0.5) pts.push(`${toX(v).toFixed(1)},${toY(calcPH(aState.acidKey, v)).toFixed(1)}`);

    const bandY1 = toY(ind.range[1]), bandY2 = toY(ind.range[0]);
    const eqPH = calcPH(aState.acidKey, 25);
    const curX = toX(aState.volNaOH), curY = toY(pH);

    return `<svg viewBox="0 0 380 212" style="width:100%;max-width:480px;height:212px;display:block;margin:0 auto;">
      <!-- Indicator Transition Band -->
      <rect x="42" y="${bandY1.toFixed(1)}" width="316" height="${Math.max(4, bandY2 - bandY1).toFixed(1)}" fill="rgba(168,85,247,0.18)" />
      <text x="355" y="${(bandY1 + 10).toFixed(1)}" text-anchor="end" fill="#c084fc" font-size="8.5" font-weight="700">${ind.name} (${ind.range[0]}–${ind.range[1]})</text>

      <!-- Grid & Axes -->
      <line x1="42" y1="${toY(7).toFixed(1)}" x2="358" y2="${toY(7).toFixed(1)}" stroke="${grid}" stroke-dasharray="4 4"/>
      <line x1="${toX(25).toFixed(1)}" y1="18" x2="${toX(25).toFixed(1)}" y2="190" stroke="${grid}" stroke-dasharray="4 4"/>
      <line x1="42" y1="18" x2="42" y2="190" stroke="${txt}" stroke-width="1.5"/>
      <line x1="42" y1="190" x2="358" y2="190" stroke="${txt}" stroke-width="1.5"/>
      <text x="14" y="106" transform="rotate(-90 14 106)" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">pH (0 – 14)</text>
      <text x="200" y="206" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">Volume of 0.10 M NaOH Added (mL)</text>
      <text x="36" y="${(toY(7) + 3).toFixed(1)}" text-anchor="end" fill="${txt}" font-size="9">7</text>
      <text x="36" y="22" text-anchor="end" fill="${txt}" font-size="9">14</text>
      <text x="${toX(25).toFixed(1)}" y="200" text-anchor="middle" fill="${txt}" font-size="8.5">25</text>

      <!-- Curve -->
      <polyline points="${pts.join(' ')}" fill="none" stroke="#38bdf8" stroke-width="2.8" stroke-linejoin="round"/>

      <!-- Half-Equivalence Buffer Marker (Weak Acids) -->
      ${!acid.strong ? `<circle cx="${toX(12.5).toFixed(1)}" cy="${toY(acid.pKa).toFixed(1)}" r="4" fill="#fbbf24"/>
        <text x="${(toX(12.5) + 6).toFixed(1)}" y="${(toY(acid.pKa) + 12).toFixed(1)}" fill="#fbbf24" font-size="8.5" font-weight="800">pH = pKₐ (${acid.pKa})</text>` : ''}

      <!-- Equivalence Point Marker -->
      <circle cx="${toX(25).toFixed(1)}" cy="${toY(eqPH).toFixed(1)}" r="4.5" fill="#10b981"/>
      <text x="${(toX(25) + 6).toFixed(1)}" y="${(toY(eqPH) - 4).toFixed(1)}" fill="#34d399" font-size="8.5" font-weight="800">Eq. Pt (pH ${eqPH.toFixed(1)})</text>

      <!-- Current Live Dot -->
      <circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="6.5" fill="#f43f5e" stroke="#ffffff" stroke-width="2"/>
    </svg>`;
  }

  function renderFlaskSVG(pH) {
    const ind = INDICATORS[aState.indKey];
    const fill = ind.colorAt(pH);
    const isPaper = document.body.classList.contains('paper-theme');
    const glass = isPaper ? '#334155' : '#cbd5e1';
    return `<svg viewBox="0 0 120 130" style="width:110px;height:120px;display:block;margin:0 auto;">
      <path d="M 46 14 L 46 42 L 18 106 Q 14 116 26 116 L 94 116 Q 106 116 102 106 L 74 42 L 74 14" fill="none" stroke="${glass}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 33 74 L 87 74 L 100 105 Q 103 113 93 113 L 27 113 Q 17 113 20 105 Z" fill="${fill}"/>
      <line x1="40" y1="14" x2="80" y2="14" stroke="${glass}" stroke-width="3.5" stroke-linecap="round"/>
      <text x="60" y="99" text-anchor="middle" fill="#ffffff" stroke="#0f172a" stroke-width="2.2" paint-order="stroke" font-size="13" font-weight="900">pH ${pH.toFixed(2)}</text>
    </svg>`;
  }

  function renderAcidBaseScreen() {
    if (!screenEl) return;
    const acid = ACIDS[aState.acidKey], ind = INDICATORS[aState.indKey];
    const pH = calcPH(aState.acidKey, aState.volNaOH);
    const region =
      aState.volNaOH < 0.1 ? 'Initial Acid Solution' :
      Math.abs(aState.volNaOH - 25) <= 0.25 ? '🎯 Equivalence Point!' :
      !acid.strong && Math.abs(aState.volNaOH - 12.5) <= 0.5 ? '⚖️ Half-Equivalence Buffer (pH = pKₐ)' :
      aState.volNaOH < 25 ? (acid.strong ? 'Excess Strong Acid' : 'Buffer Region (HA / A⁻)') :
      'Excess Strong Base (OH⁻)';

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <span class="hint-text">Acid (25 mL, 0.10 M):</span>
          ${Object.entries(ACIDS).map(([k, a]) => `<button type="button" class="btn xs ${aState.acidKey === k ? 'active' : ''}" data-abacid="${k}">${a.name.split(' ')[0]}</button>`).join('')}
        </div>
        <div class="pt-tab-group">
          <span class="hint-text">Indicator:</span>
          ${Object.entries(INDICATORS).map(([k, i]) => `<button type="button" class="btn xs ${aState.indKey === k ? 'active' : ''}" data-abind="${k}">${i.name.split(' ')[0]}</button>`).join('')}
        </div>
      </div>

      <div class="pt-detail-grid">
        <div class="bohr-card">
          <span class="card-title">🧪 Titration Flask</span>
          ${renderFlaskSVG(pH)}
          <span style="font-size:12px;font-weight:800;color:var(--accent);">${ind.labelAt(pH)}</span>
          <span class="fg-pill">${region}</span>
        </div>

        <div class="pt-info-card">
          <div class="card-header">
            <span class="card-title">📈 pH Titration Curve — ${acid.name}</span>
            <span style="font-family:var(--font-mono);font-size:12px;font-weight:800;color:#10b981;">pH ${pH.toFixed(2)}</span>
          </div>
          ${renderTitrationSVG(pH)}
          <label class="formula-box">
            <span class="formula-label">0.10 M NaOH Added: <b>${aState.volNaOH.toFixed(1)} mL</b> (Equivalence = 25.0 mL)</span>
            <input type="range" min="0" max="50" step="0.5" value="${aState.volNaOH}" id="abVolSlider" />
          </label>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="btn xs" data-abvol="0">0 mL (Start)</button>
            <button type="button" class="btn xs amber" data-abvol="12.5">12.5 mL (Half-Eq)</button>
            <button type="button" class="btn xs emerald" data-abvol="25">25.0 mL (Equivalence)</button>
            <button type="button" class="btn xs" data-abvol="40">40.0 mL (Excess Base)</button>
          </div>
        </div>
      </div>`;
  }

  function mountAcidBaseSubject() {
    const pills = document.querySelector('.subject-pills');
    const shell = document.querySelector('.app-shell');
    if (!pills || !shell) return;

    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'subj-btn'; btn.dataset.subj = 'acidbase';
    btn.innerHTML = '💧 Acid–Base <span class="th-lbl">กรด-เบส</span>';
    pills.appendChild(btn);

    screenEl = document.createElement('section');
    screenEl.id = 'acidBaseScreen';
    screenEl.className = 'genchem-screen';
    shell.appendChild(screenEl);

    document.querySelector('.subject-bar').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-subj]');
      if (!b) return;
      const isAB = b.dataset.subj === 'acidbase';
      screenEl.classList.toggle('show', isAB);
      if (isAB) {
        const ptScr = document.getElementById('genChemScreen');
        const meScr = document.getElementById('molesEnergyScreen');
        if (ptScr) ptScr.classList.remove('show');
        if (meScr) meScr.classList.remove('show');
        renderAcidBaseScreen();
      }
    });

    screenEl.addEventListener('click', (ev) => {
      const aBtn = ev.target.closest('[data-abacid]');
      if (aBtn) { aState.acidKey = aBtn.dataset.abacid; renderAcidBaseScreen(); return; }
      const iBtn = ev.target.closest('[data-abind]');
      if (iBtn) { aState.indKey = iBtn.dataset.abind; renderAcidBaseScreen(); return; }
      const vBtn = ev.target.closest('[data-abvol]');
      if (vBtn) { aState.volNaOH = Number(vBtn.dataset.abvol); renderAcidBaseScreen(); return; }
    });

    screenEl.addEventListener('input', (ev) => {
      if (ev.target.id === 'abVolSlider') {
        aState.volNaOH = Number(ev.target.value);
        renderAcidBaseScreen();
      }
    });
  }

  window.addEventListener('DOMContentLoaded', () => setTimeout(mountAcidBaseSubject, 50));
  global.ChemAcidBase = { version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);