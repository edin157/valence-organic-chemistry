/**
 * subj_acidbase.js v2.0 — Pre-Organic Foundation #5:
 * Interactive pH & Titration Curves, ARIO Organic Acidity Ladder & Lewis Acid–Base / Nucleophile Lab.
 * Registers cleanly via ChemSubjects (order: 50). 100% offline & Paper/Dark theme aware.
 */
(function (global) {
  'use strict';

  const PK_A_ACETIC = 4.76;

  function calcTitrationPH(kind, vb) {
    const va = 25.0, ca = 0.10, cb = 0.10;
    const vTot = va + vb;
    if (kind === 'strong') {
      if (Math.abs(vb - va) < 0.02) return 7.00;
      if (vb < va) return Math.max(0.5, -Math.log10(((va - vb) * ca) / vTot));
      return Math.min(13.5, 14 + Math.log10(((vb - va) * cb) / vTot));
    }
    // Weak Acid (CH3COOH, pKa 4.76) + Strong Base (NaOH)
    const Ka = Math.pow(10, -PK_A_ACETIC);
    if (vb <= 0.01) return -Math.log10(Math.sqrt(Ka * ca)); // ~2.88
    if (Math.abs(vb - va) < 0.02) {
      const cConj = (va * ca) / vTot; // 0.05 M
      const Kb = 1e-14 / Ka;
      const pOH = -Math.log10(Math.sqrt(Kb * cConj));
      return 14 - pOH; // ~8.73
    }
    if (vb < va) {
      const pH = PK_A_ACETIC + Math.log10(vb / (va - vb));
      return Math.max(2.88, Math.min(8.5, pH));
    }
    return Math.min(13.5, 14 + Math.log10(((vb - va) * cb) / vTot));
  }

  function indicatorAppearance(ind, pH) {
    if (ind === 'phen') {
      if (pH < 8.2) return { col: 'rgba(226,232,240,0.32)', lbl: 'Colorless (Acidic/Neutral)' };
      if (pH < 10.0) return { col: 'rgba(244,114,182,0.55)', lbl: 'Pale Pink — Endpoint Reached! ✓' };
      return { col: 'rgba(219,39,119,0.85)', lbl: 'Bright Magenta (Basic)' };
    }
    if (ind === 'btb') {
      if (pH < 6.0) return { col: 'rgba(250,204,21,0.78)', lbl: 'Yellow (pH < 6.0)' };
      if (pH <= 7.6) return { col: 'rgba(34,197,94,0.78)', lbl: 'Green — Neutral Endpoint! ✓' };
      return { col: 'rgba(37,99,235,0.82)', lbl: 'Blue (pH > 7.6)' };
    }
    // Methyl Orange
    if (pH < 3.1) return { col: 'rgba(239,68,68,0.82)', lbl: 'Red (Strongly Acidic)' };
    if (pH <= 4.4) return { col: 'rgba(249,115,22,0.82)', lbl: 'Orange (Transition 3.1–4.4)' };
    return { col: 'rgba(250,204,21,0.78)', lbl: 'Yellow (pH > 4.4)' };
  }

  const ARIO_LADDER = [
    { name:'Hydrochloric Acid', f:'HCl', pka:-7, rule:'A — Atom (Size)', base:'Cl⁻', open:'HCl',
      why:'Large Chlorine atom (3p shell) easily disperses the negative charge of Cl⁻ → strong mineral acid.' },
    { name:'Trifluoroacetic Acid (TFA)', f:'CF₃COOH', pka:0.23, rule:'I — Induction + Resonance', base:'CF₃COO⁻', open:'Trifluoroacetic acid',
      why:'Three highly electronegative Fluorines pull electron density away through σ bonds, making TFA ~30,000× stronger than Acetic Acid!' },
    { name:'Acetic Acid', f:'CH₃COOH', pka:4.76, rule:'R — Resonance (2 Equal O)', base:'CH₃COO⁻', open:'Acetic acid',
      why:'Negative charge splits 50/50 across TWO electronegative Oxygens in the carboxylate resonance hybrid.' },
    { name:'Ammonium Ion', f:'NH₄⁺', pka:9.25, rule:'A — Neutral Conj. Base', base:'NH₃', open:'Ammonia',
      why:'Losing H⁺ relieves the +1 formal charge on Nitrogen, forming neutral Ammonia (:NH₃).' },
    { name:'Phenol', f:'C₆H₅OH', pka:10.0, rule:'R — Aromatic Resonance', base:'C₆H₅O⁻', open:'Phenol',
      why:'Phenoxide lone pair delocalizes into the ortho/para positions of the benzene ring (~1,000,000× more acidic than Ethanol!).' },
    { name:'Ethanol (Alcohol)', f:'CH₃CH₂OH', pka:16.0, rule:'A — Electronegative O', base:'CH₃CH₂O⁻', open:'Ethanol',
      why:'Negative charge sits localized on a single Oxygen atom (no resonance stabilization).' },
    { name:'Acetone (α-Carbon H)', f:'CH₃COCH₃', pka:19.2, rule:'R — Enolate Resonance', base:'CH₂=C(O⁻)CH₃', open:'Propan-2-one',
      why:'Deprotonating the α-carbon yields an Enolate ion stabilized by sharing negative charge onto the carbonyl Oxygen.' },
    { name:'Acetylene (Terminal Alkyne)', f:'HC≡CH', pka:25.0, rule:'O — Orbital (sp, 50% s)', base:'HC≡C⁻', open:'Acetylene',
      why:'sp orbitals have 50% s-character, holding the conjugate base lone pair tightly near the positively charged nucleus!' },
    { name:'Ammonia', f:'NH₃', pka:38.0, rule:'A — Less EN than O', base:'NH₂⁻', open:'Ammonia',
      why:'Nitrogen is less electronegative than Oxygen, so NH₂⁻ is a very strong base and NH₃ is a very weak acid.' },
    { name:'Ethene (Alkene)', f:'H₂C=CH₂', pka:44.0, rule:'O — Orbital (sp², 33% s)', base:'H₂C=CH⁻', open:'Ethene',
      why:'sp² Carbon holds negative charge more tightly than sp³ alkanes, but far less than sp alkynes.' },
    { name:'Methane (Alkane)', f:'CH₄', pka:50.0, rule:'O — Orbital (sp³, 25% s)', base:'CH₃⁻', open:'Methane',
      why:'Least acidic C–H bond: sp³ Carbon with only 25% s-character makes CH₃⁻ an extraordinarily strong base.' }
  ];

  const LEWIS_CASES = [
    {
      title:'Classic Lewis Adduct: Ammonia + Borane',
      nuc:':NH₃', nucRole:'Lewis Base (e⁻ Donor)', elec:'BH₃', elecRole:'Lewis Acid (Empty 2p)',
      prod:'H₃N⁺–BH₃⁻', open:'Ammonia',
      note:'Ammonia donates its lone pair directly into Boron’s empty 2p orbital, completing Boron’s octet without any H⁺ transfer!'
    },
    {
      title:'Organic Sₙ2 Substitution: Hydroxide + Bromomethane',
      nuc:'HO⁻', nucRole:'Nucleophile (Lewis Base)', elec:'CH₃–Br', elecRole:'Electrophile (δ⁺ C)',
      prod:'CH₃–OH + Br⁻', open:'Methanol',
      note:'Every Nucleophile is a Lewis Base! HO⁻ donates a lone pair to electrophilic δ⁺ Carbon, kicking out Br⁻ as a leaving group.'
    },
    {
      title:'Carbonyl Addition: Cyanide + Formaldehyde',
      nuc:'⁻:C≡N', nucRole:'Nucleophile (Lewis Base)', elec:'H₂C=O', elecRole:'Electrophile (C=O)',
      prod:'N≡C–CH₂–O⁻', open:'Formaldehyde',
      note:'Cyanide attacks the electron-poor carbonyl carbon while the C=O π bond breaks up onto Oxygen.'
    },
    {
      title:'Friedel–Crafts Catalyst Activation',
      nuc:'Cl–Cl', nucRole:'Lewis Base (Donor)', elec:'AlCl₃', elecRole:'Lewis Acid Catalyst',
      prod:'Cl⁺ + AlCl₄⁻', open:'',
      note:'Electron-deficient AlCl₃ accepts a Cl⁻ lone pair, generating a super-electrophile for aromatic substitution.'
    },
    {
      title:'Brønsted–Lowry Overlap: Water + Proton',
      nuc:'H₂O:', nucRole:'Lewis & Brønsted Base', elec:'H⁺', elecRole:'Lewis & Brønsted Acid',
      prod:'H₃O⁺ (Hydronium)', open:'Water',
      note:'All Brønsted–Lowry acid–base reactions are a subset of Lewis theory: the base always donates an electron pair to H⁺!'
    }
  ];

  const aState = {
    subTab: 'titration', // 'titration' | 'ario' | 'lewis'
    acidKind: 'weak',    // 'weak' | 'strong'
    volBase: 12.5,
    indicator: 'phen',   // 'phen' | 'btb' | 'mo'
    arioIdx: 2,
    lewisIdx: 0,
    tabsVisited: new Set(['titration'])
  };

  let screenEl = null;

  function renderTitrationSVG() {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#e2e8f0';
    const grid = isPaper ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.16)';
    const bg = isPaper ? '#f8fafc' : '#070d19';

    const W = 380, H = 220, padL = 42, padR = 16, padT = 16, padB = 34;
    const xOf = (v) => padL + (v / 50) * (W - padL - padR);
    const yOf = (ph) => H - padB - (ph / 14) * (H - padT - padB);

    const pts = [];
    for (let v = 0; v <= 50; v += 0.5) {
      pts.push(`${xOf(v).toFixed(1)},${yOf(calcTitrationPH(aState.acidKind, v)).toFixed(1)}`);
    }

    const curPH = calcTitrationPH(aState.acidKind, aState.volBase);
    const eqPH = aState.acidKind === 'weak' ? 8.73 : 7.00;
    const indBand = aState.indicator === 'phen' ? [8.2, 10.0, 'rgba(244,114,182,0.18)']
      : aState.indicator === 'btb' ? [6.0, 7.6, 'rgba(34,197,94,0.18)']
      : [3.1, 4.4, 'rgba(249,115,22,0.2)'];

    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:500px;height:218px;display:block;margin:0 auto;border:1px solid var(--border-dim);border-radius:10px;">
      <rect width="${W}" height="${H}" rx="10" fill="${bg}"/>
      <!-- Indicator Color-Change Band -->
      <rect x="${padL}" y="${yOf(indBand[1]).toFixed(1)}" width="${W - padL - padR}" height="${(yOf(indBand[0]) - yOf(indBand[1])).toFixed(1)}" fill="${indBand[2]}"/>
      <!-- Grid lines -->
      ${[0, 4, 7, 10, 14].map((ph) => `
        <line x1="${padL}" y1="${yOf(ph).toFixed(1)}" x2="${W - padR}" y2="${yOf(ph).toFixed(1)}" stroke="${grid}" stroke-dasharray="${ph === 7 ? '4 3' : 'none'}"/>
        <text x="${padL - 6}" y="${(yOf(ph) + 3.5).toFixed(1)}" text-anchor="end" fill="${txt}" font-size="9.5" font-weight="700">${ph}</text>
      `).join('')}
      ${[0, 12.5, 25, 37.5, 50].map((v) => `
        <line x1="${xOf(v).toFixed(1)}" y1="${padT}" x2="${xOf(v).toFixed(1)}" y2="${H - padB}" stroke="${grid}"/>
        <text x="${xOf(v).toFixed(1)}" y="${H - padB + 13}" text-anchor="middle" fill="${txt}" font-size="9.5" font-weight="700">${v}</text>
      `).join('')}
      <!-- Axes -->
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="${txt}" stroke-width="1.8"/>
      <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="${txt}" stroke-width="1.8"/>
      <text x="14" y="${H / 2}" transform="rotate(-90 14 ${H / 2})" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="800">pH</text>
      <text x="${(padL + W - padR) / 2}" y="${H - 6}" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="800">Volume 0.10 M NaOH Added (mL)</text>

      <!-- Titration Curve -->
      <polyline points="${pts.join(' ')}" fill="none" stroke="#38bdf8" stroke-width="3.2" stroke-linejoin="round"/>

      <!-- Key Markers -->
      ${aState.acidKind === 'weak' ? `
        <circle cx="${xOf(12.5).toFixed(1)}" cy="${yOf(PK_A_ACETIC).toFixed(1)}" r="4.5" fill="#10b981"/>
        <text x="${(xOf(12.5) + 6).toFixed(1)}" y="${(yOf(PK_A_ACETIC) + 12).toFixed(1)}" fill="#10b981" font-size="9.5" font-weight="800">½-Eq (pH = pKₐ 4.76)</text>
      ` : ''}
      <circle cx="${xOf(25).toFixed(1)}" cy="${yOf(eqPH).toFixed(1)}" r="4.8" fill="#a855f7"/>
      <text x="${(xOf(25) + 7).toFixed(1)}" y="${(yOf(eqPH) + 4).toFixed(1)}" fill="#c084fc" font-size="9.5" font-weight="800">Eq Pt (${eqPH.toFixed(2)})</text>

      <!-- Live Cursor Dot -->
      <circle cx="${xOf(aState.volBase).toFixed(1)}" cy="${yOf(curPH).toFixed(1)}" r="7" fill="#f59e0b" stroke="#ffffff" stroke-width="2"/>
    </svg>`;
  }

  function renderLewisSVG(lc) {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#f8fafc';
    const bg = isPaper ? '#f8fafc' : '#070d19';
    return `<svg viewBox="0 0 380 142" style="width:100%;max-width:480px;height:142px;display:block;margin:0 auto;border:1px solid var(--border-dim);border-radius:10px;">
      <rect width="380" height="142" rx="10" fill="${bg}"/>
      <defs><marker id="lewArr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b"/></marker></defs>
      <rect x="14" y="48" width="96" height="46" rx="10" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="2"/>
      <text x="62" y="70" text-anchor="middle" fill="${txt}" font-size="14" font-weight="900">${lc.nuc}</text>
      <text x="62" y="86" text-anchor="middle" fill="#38bdf8" font-size="9" font-weight="800">${lc.nucRole}</text>

      <rect x="142" y="48" width="96" height="46" rx="10" fill="rgba(244,63,94,0.16)" stroke="#f43f5e" stroke-width="2"/>
      <text x="190" y="70" text-anchor="middle" fill="${txt}" font-size="14" font-weight="900">${lc.elec}</text>
      <text x="190" y="86" text-anchor="middle" fill="#fb7185" font-size="9" font-weight="800">${lc.elecRole}</text>

      <path d="M 78 44 Q 126 10 174 44" fill="none" stroke="#f59e0b" stroke-width="2.8" marker-end="url(#lewArr)"/>
      <text x="126" y="20" text-anchor="middle" fill="#fbbf24" font-size="10.5" font-weight="800">e⁻ Pair Attack</text>

      <text x="253" y="76" text-anchor="middle" fill="#a855f7" font-size="20" font-weight="900">→</text>

      <rect x="268" y="48" width="98" height="46" rx="10" fill="rgba(16,185,129,0.18)" stroke="#10b981" stroke-width="2"/>
      <text x="317" y="74" text-anchor="middle" fill="#10b981" font-size="12.5" font-weight="900">${lc.prod}</text>
    </svg>`;
  }

  function updateTitrationLive() {
    if (!screenEl) return;
    const pH = calcTitrationPH(aState.acidKind, aState.volBase);
    const ind = indicatorAppearance(aState.indicator, pH);
    const svgWrap = screenEl.querySelector('#abTitSvgWrap');
    if (svgWrap) svgWrap.innerHTML = renderTitrationSVG();
    const volLbl = screenEl.querySelector('#abVolLbl');
    if (volLbl) volLbl.textContent = `Volume NaOH Added: ${aState.volBase.toFixed(1)} mL`;
    const phOut = screenEl.querySelector('#abPhOut');
    if (phOut) phOut.textContent = pH.toFixed(2);
    const indPill = screenEl.querySelector('#abIndPill');
    if (indPill) { indPill.textContent = ind.lbl; indPill.style.background = ind.col; }
    const regOut = screenEl.querySelector('#abRegionOut');
    if (regOut) {
      regOut.textContent = aState.volBase < 0.1 ? 'Initial Acid'
        : Math.abs(aState.volBase - 12.5) < 0.6 && aState.acidKind === 'weak' ? 'Max Buffer (pH = pKₐ!)'
        : aState.volBase < 24.5 ? (aState.acidKind === 'weak' ? 'Buffer Region' : 'Excess Strong Acid')
        : Math.abs(aState.volBase - 25) <= 0.5 ? 'Equivalence Point!'
        : 'Excess Strong Base (OH⁻)';
    }
  }

  function render() {
    if (!screenEl) return;
    let body = '';

    if (aState.subTab === 'titration') {
      const pH = calcTitrationPH(aState.acidKind, aState.volBase);
      const ind = indicatorAppearance(aState.indicator, pH);
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">📈 Interactive Titration Curve (25 mL 0.10 M Acid + NaOH)</span>
            <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn xs ${aState.acidKind === 'weak' ? 'active primary' : ''}" data-abkind="weak">Weak (CH₃COOH)</button>
              <button type="button" class="btn xs ${aState.acidKind === 'strong' ? 'active primary' : ''}" data-abkind="strong">Strong (HCl)</button>
              <button type="button" class="vh-info-btn" data-abinfo="titration" title="Explain Titration Curve">i</button>
            </div>
          </div>
          <div id="abTitSvgWrap">${renderTitrationSVG()}</div>
          <label class="formula-box">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="formula-label" id="abVolLbl">Volume NaOH Added: ${aState.volBase.toFixed(1)} mL</span>
              <div style="display:flex;gap:4px;">
                <button type="button" class="btn xs" data-abv="0">0 mL</button>
                <button type="button" class="btn xs emerald" data-abv="12.5">½-Eq</button>
                <button type="button" class="btn xs purple" data-abv="25">Eq (25)</button>
                <button type="button" class="btn xs" data-abv="35">35 mL</button>
              </div>
            </div>
            <input type="range" min="0" max="50" step="0.5" value="${aState.volBase}" id="abVolSlider"/>
          </label>
          <div class="math-grid">
            <div class="stat-tile"><span class="stat-k">Live pH</span><span class="stat-v ok" id="abPhOut">${pH.toFixed(2)}</span></div>
            <div class="stat-tile"><span class="stat-k">Zone</span><span class="stat-v" id="abRegionOut" style="font-size:11.5px;">—</span></div>
            <div class="stat-tile"><span class="stat-k">Flask Color</span><span id="abIndPill" style="padding:2px 6px;border-radius:6px;font-size:10.5px;font-weight:800;background:${ind.col};">${ind.lbl}</span></div>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
            <span class="hint-text">Indicator:</span>
            <button type="button" class="btn xs ${aState.indicator === 'phen' ? 'active' : ''}" data-abind="phen">Phenolphthalein (8.2–10)</button>
            <button type="button" class="btn xs ${aState.indicator === 'btb' ? 'active' : ''}" data-abind="btb">Bromothymol Blue (6–7.6)</button>
            <button type="button" class="btn xs ${aState.indicator === 'mo' ? 'active' : ''}" data-abind="mo">Methyl Orange (3.1–4.4)</button>
          </div>
        </div>`;
    } else if (aState.subTab === 'ario') {
      const sel = ARIO_LADDER[aState.arioIdx] || ARIO_LADDER[2];
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">🪜 ARIO Organic pKₐ Ladder (Strongest → Weakest Acid)</span>
            <div style="display:flex;gap:5px;align-items:center;">
              ${sel.open ? `<button type="button" class="btn xs emerald" data-abopen="${sel.open}">🧊 Open in 3D</button>` : ''}
              <button type="button" class="vh-info-btn" data-abinfo="ario" title="Explain ARIO Rules">i</button>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${ARIO_LADDER.map((item, i) => `
              <button type="button" class="btn xs ${i === aState.arioIdx ? 'active primary' : ''}" data-ario="${i}">
                ${item.f} <small style="opacity:0.8;">(${item.pka})</small>
              </button>`).join('')}
          </div>
          <div class="math-grid">
            <div class="stat-tile"><span class="stat-k">Acid</span><span class="stat-v" style="font-size:12px;">${sel.name}</span></div>
            <div class="stat-tile"><span class="stat-k">pKₐ (Lower = Stronger)</span><span class="stat-v ${sel.pka < 6 ? 'warn' : 'ok'}">${sel.pka}</span></div>
            <div class="stat-tile"><span class="stat-k">Conjugate Base</span><span class="stat-v" style="font-size:12px;">${sel.base}</span></div>
          </div>
          <div class="pt-config-box">Key ARIO Factor: <b>${sel.rule}</b></div>
          <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${sel.why}</p>
        </div>`;
    } else {
      const lc = LEWIS_CASES[aState.lewisIdx] || LEWIS_CASES[0];
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚡ Lewis Acid–Base &amp; Nucleophile Lab</span>
            <div style="display:flex;gap:5px;align-items:center;">
              ${lc.open ? `<button type="button" class="btn xs emerald" data-abopen="${lc.open}">🧊 Open in 3D</button>` : ''}
              <button type="button" class="vh-info-btn" data-abinfo="lewis" title="Lewis vs Brønsted">i</button>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${LEWIS_CASES.map((c, i) => `<button type="button" class="btn xs ${i === aState.lewisIdx ? 'active primary' : ''}" data-lew="${i}">${c.nuc} + ${c.elec}</button>`).join('')}
          </div>
          <div style="font-size:13.5px;font-weight:800;color:var(--accent);">${lc.title}</div>
          ${renderLewisSVG(lc)}
          <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${lc.note}</p>
        </div>`;
    }

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${aState.subTab === 'titration' ? 'active' : ''}" data-abtab="titration">📈 pH &amp; Titration</button>
          <button type="button" class="btn sm ${aState.subTab === 'ario' ? 'active' : ''}" data-abtab="ario">🪜 ARIO pKₐ Ladder</button>
          <button type="button" class="btn sm ${aState.subTab === 'lewis' ? 'active' : ''}" data-abtab="lewis">⚡ Lewis &amp; Nucleophiles</button>
        </div>
      </div>
      ${body}`;

    if (aState.subTab === 'titration') updateTitrationLive();
  }

  function mount() {
    if (!global.ChemSubjects) return;
    screenEl = global.ChemSubjects.register({
      id: 'acidbase',
      order: 50,
      icon: '💧',
      label: 'Acid–Base & pKₐ',
      th: 'กรด-เบส',
      render
    });
    if (!screenEl) return;

    screenEl.addEventListener('click', (ev) => {
      const infoBtn = ev.target.closest('[data-abinfo]');
      if (infoBtn && global.ChemInfoPop) {
        const k = infoBtn.dataset.abinfo;
        const map = {
          titration: ['Titration & Buffer Math', 'For a weak acid (CH₃COOH), the <b>half-equivalence point</b> (12.5 mL) gives maximum buffer capacity where <b>pH = pKₐ = 4.76</b>. Because the conjugate base CH₃COO⁻ is weakly basic, the equivalence point sits at <b>pH 8.73</b> (Phenolphthalein range!).'],
          ario: ['How to Use ARIO', 'Compare conjugate base stability in order:<br><b>A</b>tom (electronegativity across row, size down column)<br><b>R</b>esonance (delocalization across atoms)<br><b>I</b>nduction (nearby F/Cl pulling e⁻)<br><b>O</b>rbital (% s-character: sp &gt; sp² &gt; sp³).'],
          lewis: ['Lewis Theory → Organic Mechanisms', 'Curved arrows in organic chemistry ALWAYS start at an electron-rich <b>Lewis Base / Nucleophile</b> (lone pair or π bond) and point toward an electron-poor <b>Lewis Acid / Electrophile</b>.']
        };
        const [title, html] = map[k] || ['Info', ''];
        global.ChemInfoPop.show(infoBtn, title, html);
        return;
      }

      const tab = ev.target.closest('[data-abtab]');
      if (tab) {
        aState.subTab = tab.dataset.abtab;
        aState.tabsVisited.add(aState.subTab);
        global.ChemSubjects.awardStar('acidbase', aState.tabsVisited.size);
        render(); return;
      }
      const kind = ev.target.closest('[data-abkind]');
      if (kind) { aState.acidKind = kind.dataset.abkind; render(); return; }
      const vBtn = ev.target.closest('[data-abv]');
      if (vBtn) {
        aState.volBase = Number(vBtn.dataset.abv);
        const sl = screenEl.querySelector('#abVolSlider');
        if (sl) sl.value = aState.volBase;
        updateTitrationLive(); return;
      }
      const ind = ev.target.closest('[data-abind]');
      if (ind) { aState.indicator = ind.dataset.abind; render(); return; }
      const ar = ev.target.closest('[data-ario]');
      if (ar) { aState.arioIdx = Number(ar.dataset.ario); global.ChemSubjects.bumpMission('explore', 1); render(); return; }
      const lw = ev.target.closest('[data-lew]');
      if (lw) { aState.lewisIdx = Number(lw.dataset.lew); global.ChemSubjects.bumpMission('explore', 1); render(); return; }
      const op = ev.target.closest('[data-abopen]');
      if (op && global.ChemSubjects) global.ChemSubjects.openInOrganicBuilder(op.dataset.abopen);
    });

    screenEl.addEventListener('input', (ev) => {
      if (ev.target.id === 'abVolSlider') {
        aState.volBase = Number(ev.target.value);
        updateTitrationLive();
      }
    });

    if (typeof MutationObserver !== 'undefined' && document.body) {
      let lastPaper = document.body.classList.contains('paper-theme');
      new MutationObserver(() => {
        const nowPaper = document.body.classList.contains('paper-theme');
        if (nowPaper !== lastPaper) {
          lastPaper = nowPaper;
          if (screenEl && screenEl.classList.contains('show')) render();
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', mount);
  else mount();

  global.ChemAcidBase = { version: '2.0.0', calcTitrationPH };
})(typeof window !== 'undefined' ? window : globalThis);