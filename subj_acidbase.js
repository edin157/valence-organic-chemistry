/**
 * subj_acidbase.js v2.1 — Pre-Organic Foundation #5: Titration, ARIO pKₐ & Lewis Nucleophile/Electrophile Lab
 * Registers cleanly via ChemSubjects (order: 50). 100% offline & Paper/Dark theme aware.
 * Upgrades in v2.1:
 *  - Live Paper/Dark theme observer so Titration, Flask & Lewis SVGs re-render immediately on theme toggle
 *  - Fixed truncated byproduct display in Lewis Curved-Arrow product box (two-line layout)
 *  - Aligned Acetylene/Ethyne PIN labels & exact acetic acid equivalence-point pH (8.73)
 */
(function (global) {
  'use strict';

  const ACIDS = {
    hcl:    { name:'HCl (Strong Acid)',      th:'กรดไฮโดรคลอริก (กรดแก่)', strong:true,  pKa:-6.3, ha:'HCl',      a:'Cl⁻',      open:'',             note:'100% ionized in water; equivalence point is strictly neutral (pH 7.00).' },
    formic: { name:'HCOOH (Formic Acid)',    th:'กรดฟอร์มิก (กรดอ่อน)',     strong:false, pKa:3.75, ha:'HCOOH',    a:'HCOO⁻',    open:'Formic acid',  note:'Strongest simple carboxylic acid (pKₐ 3.75); equivalence salt HCOO⁻ is mildly basic (pH 8.23).' },
    acetic: { name:'CH₃COOH (Acetic Acid)',  th:'กรดแอซีติก (กรดอ่อน)',     strong:false, pKa:4.76, ha:'CH₃COOH',  a:'CH₃COO⁻',  open:'Acetic acid',  note:'Vinegar acid; forms a classic buffer around pH 4.76 ± 1 and reaches equivalence at pH 8.73.' },
    phenol: { name:'C₆H₅OH (Phenol)',        th:'ฟีนอล (กรดอินทรีย์อ่อนมาก)', strong:false, pKa:9.95, ha:'C₆H₅OH',   a:'C₆H₅O⁻',   open:'Phenol',       note:'Much weaker than –COOH (pKₐ 9.95): reacts with strong base NaOH, but NOT with weak NaHCO₃!' }
  };

  const INDICATORS = {
    phen: {
      name:'Phenolphthalein', range:[8.2, 10.0],
      colorAt:(pH) => pH < 8.2 ? 'rgba(226,232,240,0.22)' : pH < 9.2 ? 'rgba(244,114,182,0.58)' : 'rgba(219,39,119,0.88)',
      labelAt:(pH) => pH < 8.2 ? 'Colorless' : pH < 9.2 ? 'Pale Pink (Endpoint!)' : 'Deep Magenta'
    },
    btb: {
      name:'Bromothymol Blue', range:[6.0, 7.6],
      colorAt:(pH) => pH < 6.0 ? 'rgba(250,204,21,0.82)' : pH <= 7.6 ? 'rgba(16,185,129,0.82)' : 'rgba(37,99,235,0.85)',
      labelAt:(pH) => pH < 6.0 ? 'Yellow (Acidic)' : pH <= 7.6 ? 'Green (Neutral)' : 'Blue (Basic)'
    },
    mo: {
      name:'Methyl Orange', range:[3.1, 4.4],
      colorAt:(pH) => pH < 3.1 ? 'rgba(239,68,68,0.85)' : pH <= 4.4 ? 'rgba(249,115,22,0.85)' : 'rgba(250,204,21,0.82)',
      labelAt:(pH) => pH < 3.1 ? 'Red' : pH <= 4.4 ? 'Orange' : 'Yellow'
    },
    univ: {
      name:'Universal Indicator', range:[6.5, 7.5],
      colorAt:(pH) => pH < 3 ? '#ef4444' : pH < 5 ? '#f97316' : pH < 6.5 ? '#eab308' : pH <= 7.5 ? '#10b981' : pH < 9.5 ? '#06b6d4' : pH < 11.5 ? '#3b82f6' : '#7c3aed',
      labelAt:(pH) => pH < 3 ? 'Strong Acid (Red)' : pH < 6.5 ? 'Weak Acid (Orange/Yellow)' : pH <= 7.5 ? 'Neutral (Green)' : pH < 11 ? 'Weak Base (Blue)' : 'Strong Base (Violet)'
    }
  };

  const ARIO_PILLARS = {
    A: {
      title:'A — Atom Holding the Negative Charge',
      th:'ชนิดและขนาดของอะตอม',
      rule:'Across a row → higher Electronegativity stabilizes A⁻. Down a column → LARGER Atomic Size spreads out charge better!',
      items:[
        { f:'CH₄', conj:'CH₃⁻', pKa:50,  note:'C (EN 2.55) hates holding negative charge → super weak acid.' },
        { f:'NH₃', conj:'NH₂⁻', pKa:38,  note:'N (EN 3.04) stabilizes charge better than C.' },
        { f:'H₂O', conj:'OH⁻',  pKa:15.7, note:'O (EN 3.44) holds negative charge comfortably.' },
        { f:'HF',  conj:'F⁻',   pKa:3.2, note:'F (EN 3.98) is most electronegative in Period 2.' },
        { f:'HCl', conj:'Cl⁻',  pKa:-7,  note:'Cl is much larger than F → charge spread over bigger shell!' },
        { f:'HI',  conj:'I⁻',   pKa:-10, note:'Huge I⁻ shell stabilizes charge best → strongest hydrohalic acid.' }
      ]
    },
    R: {
      title:'R — Resonance Delocalization of A⁻',
      th:'การกระจายประจุด้วยเรโซแนนซ์',
      rule:'The more atoms share the negative charge of the conjugate base (A⁻), the stronger the acid (lower pKₐ)!',
      items:[
        { f:'CH₃CH₂OH', conj:'CH₃CH₂O⁻ (0 res.)', pKa:16.0, note:'Negative charge is trapped on 1 single Oxygen atom.' },
        { f:'C₆H₅OH',   conj:'Phenoxide (4 res.)', pKa:9.95, note:'Charge delocalizes into the benzene ring (3 carbons + 1 O) → 1,000,000× more acidic than ethanol!' },
        { f:'CH₃COOH',  conj:'CH₃COO⁻ (2 eq. O)',  pKa:4.76, note:'Charge splits 50/50 across TWO electronegative Oxygens → very stable!' }
      ]
    },
    I: {
      title:'I — Inductive Electron Withdrawal',
      th:'ผลเหนี่ยวนำผ่านพันธะเดี่ยว',
      rule:'Nearby electronegative atoms (F, Cl) pull electron density through σ bonds, stabilizing the conjugate base.',
      items:[
        { f:'CH₃COOH',    conj:'CH₃COO⁻',    pKa:4.76, note:'Baseline acetic acid (no halogen pull).' },
        { f:'ClCH₂COOH',  conj:'ClCH₂COO⁻',  pKa:2.87, note:'1 Chlorine pulls electron density away → 78× stronger!' },
        { f:'Cl₂CHCOOH',  conj:'Cl₂CHCOO⁻',  pKa:1.29, note:'2 Chlorines stabilize the carboxylate even further.' },
        { f:'CF₃COOH',    conj:'CF₃COO⁻',    pKa:0.23, note:'3 Fluorines pull intensely → nearly as strong as mineral acids!' }
      ]
    },
    O: {
      title:'O — Hybrid Orbital (% s-Character)',
      th:'ชนิดของออร์บิทัลลูกผสม',
      rule:'Higher % s-character holds the conjugate base lone pair closer to the positive nucleus → lower pKₐ!',
      items:[
        { f:'CH₃–CH₃ (sp³)', conj:'25% s-char', pKa:50, note:'Alkane C–H is essentially non-acidic.' },
        { f:'CH₂=CH₂ (sp²)', conj:'33% s-char', pKa:44, note:'Alkene C–H holds lone pair closer than sp³.' },
        { f:'HC≡CH (sp)',    conj:'50% s-char', pKa:25, note:'Terminal alkyne (Acetylene) C–H can be deprotonated by NaNH₂ (pKₐ 38) to make C–C bonds!' }
      ]
    }
  };

  const EQ_ACIDS = [
    { label:'CH₃COOH (pKₐ 4.8)', pKa:4.76, conj:'CH₃COO⁻' },
    { label:'Phenol (pKₐ 10.0)', pKa:9.95, conj:'C₆H₅O⁻' },
    { label:'Ethanol (pKₐ 16.0)', pKa:16.0, conj:'CH₃CH₂O⁻' },
    { label:'Acetylene / Ethyne (pKₐ 25.0)', pKa:25.0, conj:'HC≡C⁻' }
  ];
  const EQ_BASES = [
    { label:'HCO₃⁻ (conj. H₂CO₃, pKₐ 6.4)', conjAcid:'H₂CO₃', conjPKa:6.35 },
    { label:'OH⁻ (conj. H₂O, pKₐ 15.7)',    conjAcid:'H₂O',   conjPKa:15.7 },
    { label:'NH₂⁻ (conj. NH₃, pKₐ 38.0)',   conjAcid:'NH₃',   conjPKa:38.0 }
  ];

  const LEWIS_CASES = [
    {
      id:'proton', title:'Brønsted Acid–Base (H⁺ Transfer)',
      nu:'HO⁻', nuName:'Hydroxide (Lewis Base / Nucleophile)', nuRole:'Donates lone pair on O',
      el:'H–Cl', elName:'Hydrochloric Acid (Lewis Acid / Electrophile)', elRole:'Accepts e⁻ at δ⁺ H; Cl⁻ leaves',
      prod:'H₂O + Cl⁻', prodMain:'H₂O', prodSub:'+ Cl⁻',
      why:'Every Brønsted acid–base reaction is also a Lewis reaction: the curved arrow ALWAYS starts at the electron-rich lone pair (HO⁻) and points to the electron-poor H atom!'
    },
    {
      id:'boron', title:'Classic Lewis Adduct (No H⁺ Needed!)',
      nu:':NH₃', nuName:'Ammonia (Lewis Base)', nuRole:'Donates N lone pair',
      el:'BH₃', elName:'Borane (Lewis Acid)', elRole:'Empty 2p orbital on B accepts e⁻',
      prod:'H₃N⁺–BH₃⁻', prodMain:'H₃N⁺–BH₃⁻', prodSub:'Adduct',
      why:'No proton is transferred at all! Boron has only 6 valence electrons (an empty p orbital), so Ammonia donates its lone pair to form a coordinate covalent bond.'
    },
    {
      id:'sn2', title:'Organic Sₙ2 Nucleophilic Substitution',
      nu:'HO⁻', nuName:'Hydroxide (Nucleophile)', nuRole:'Attacks δ⁺ Carbon from backside',
      el:'CH₃–Br', elName:'Bromomethane (Electrophile)', elRole:'Polar C–Br bond; Br⁻ leaves',
      prod:'CH₃–OH + Br⁻', prodMain:'CH₃–OH', prodSub:'+ Br⁻',
      why:'Electronegative Br pulls electrons away from Carbon, leaving Carbon δ⁺ (electrophilic). HO⁻ donates a lone pair to Carbon while kicking out the Br⁻ leaving group.'
    },
    {
      id:'carbonyl', title:'Nucleophilic Addition to Carbonyl (C=O)',
      nu:'H⁻ (NaBH₄)', nuName:'Hydride Nucleophile', nuRole:'Attacks δ⁺ Carbonyl Carbon',
      el:'H₂C=O', elName:'Formaldehyde (Electrophile)', elRole:'π bond breaks onto O⁻',
      prod:'CH₃–O⁻ (→ CH₃OH)', prodMain:'CH₃–O⁻', prodSub:'→ CH₃OH',
      why:'In aldehydes and ketones, Oxygen pulls π electrons strongly, making the C=O carbon a prime electrophile for nucleophilic addition!'
    },
    {
      id:'alkene', title:'Alkene π-Bond as a Nucleophile',
      nu:'CH₂=CH₂', nuName:'Ethene π Bond (Nucleophile)', nuRole:'Exposed π cloud attacks H⁺',
      el:'H–Br', elName:'Hydrogen Bromide (Electrophile)', elRole:'H⁺ adds; Br⁻ attacks carbocation',
      prod:'CH₃–CH₂–Br', prodMain:'CH₃CH₂Br', prodSub:'Addition',
      why:'In Organic Chemistry, π bonds themselves act as Lewis bases! The loose π electron cloud of an alkene reaches out to grab H⁺ from HBr.'
    }
  ];

  const aState = {
    subTab: 'titration', // 'titration' | 'ario' | 'lewis'
    acidKey: 'acetic',
    indKey: 'phen',
    volNaOH: 12.5,
    arioKey: 'R',
    eqAcidIdx: 0,
    eqBaseIdx: 0,
    lewisIdx: 0
  };

  let screenEl = null;

  /* --- EXACT MONOPROTIC CHARGE-BALANCE pH SOLVER --- */
  function calcPH(acidKey, vb) {
    const acid = ACIDS[acidKey] || ACIDS.acetic;
    const va = 25.0, ca = 0.10, cb = 0.10;
    const vTot = va + Math.max(0, vb);
    const caEff = (va * ca) / vTot;
    const cbEff = (Math.max(0, vb) * cb) / vTot;
    const Ka = Math.pow(10, -acid.pKa);

    let lo = 0, hi = 14;
    for (let i = 0; i < 42; i++) {
      const mid = (lo + hi) * 0.5;
      const h = Math.pow(10, -mid);
      const aMinus = acid.strong ? caEff : (caEff * Ka) / (h + Ka);
      const f = h + cbEff - (1e-14 / h) - aMinus;
      if (f > 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) * 0.5;
  }

  function calcSpeciesFractions(acidKey, pH) {
    const acid = ACIDS[acidKey] || ACIDS.acetic;
    if (acid.strong) return { haPct: 0, aPct: 100 };
    const h = Math.pow(10, -pH);
    const Ka = Math.pow(10, -acid.pKa);
    const aFrac = Ka / (h + Ka);
    const aPct = Math.round(aFrac * 100);
    return { haPct: 100 - aPct, aPct };
  }

  function getIndicatorMatch(acidKey, indKey) {
    const eqPH = calcPH(acidKey, 25);
    const ind = INDICATORS[indKey];
    const steepLo = calcPH(acidKey, 24.5);
    const steepHi = calcPH(acidKey, 25.5);
    const midInd = (ind.range[0] + ind.range[1]) * 0.5;
    if (indKey === 'univ') return { ok: true, text: 'Rainbow pH readout across 1–14' };
    if (midInd >= steepLo - 0.3 && midInd <= steepHi + 0.3) {
      return { ok: true, text: `✓ Ideal Indicator! Range (${ind.range[0]}–${ind.range[1]}) hits Eq. Pt (pH ${eqPH.toFixed(1)}).` };
    }
    return { ok: false, text: `⚠️ Poor Endpoint Match: ${ind.name} (${ind.range[0]}–${ind.range[1]}) misses Eq. Pt (pH ${eqPH.toFixed(1)}).` };
  }

  function getRegionLabel(acid, vol) {
    if (vol < 0.1) return 'Initial Acid Solution';
    if (Math.abs(vol - 25) <= 0.25) return '🎯 Equivalence Point!';
    if (!acid.strong && Math.abs(vol - 12.5) <= 0.5) return '⚖️ Half-Equivalence Buffer (pH = pKₐ)';
    if (vol < 25) return acid.strong ? 'Excess Strong Acid' : 'Buffer Region (HA / A⁻)';
    return 'Excess Strong Base (OH⁻)';
  }

  function renderTitrationSVG(pH) {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#e2e8f0';
    const grid = isPaper ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.16)';
    const ind = INDICATORS[aState.indKey];
    const acid = ACIDS[aState.acidKey];

    const toX = (v) => 42 + (v / 50) * 316;
    const toY = (p) => 190 - (Math.max(0, Math.min(14, p)) / 14) * 172;

    const pts = [];
    for (let v = 0; v <= 50; v += 0.5) {
      pts.push(`${toX(v).toFixed(1)},${toY(calcPH(aState.acidKey, v)).toFixed(1)}`);
    }

    const bandY1 = toY(ind.range[1]), bandY2 = toY(ind.range[0]);
    const eqPH = calcPH(aState.acidKey, 25);
    const halfPH = calcPH(aState.acidKey, 12.5);
    const curX = toX(aState.volNaOH), curY = toY(pH);

    return `<svg viewBox="0 0 380 212" style="width:100%;max-width:480px;height:212px;display:block;margin:0 auto;">
      <rect x="42" y="${bandY1.toFixed(1)}" width="316" height="${Math.max(4, bandY2 - bandY1).toFixed(1)}" fill="rgba(168,85,247,0.18)" />
      <text x="355" y="${(bandY1 + 10).toFixed(1)}" text-anchor="end" fill="#c084fc" font-size="8.5" font-weight="700">${ind.name} (${ind.range[0]}–${ind.range[1]})</text>

      <line x1="42" y1="${toY(7).toFixed(1)}" x2="358" y2="${toY(7).toFixed(1)}" stroke="${grid}" stroke-dasharray="4 4"/>
      <line x1="${toX(25).toFixed(1)}" y1="18" x2="${toX(25).toFixed(1)}" y2="190" stroke="${grid}" stroke-dasharray="4 4"/>
      <line x1="42" y1="18" x2="42" y2="190" stroke="${txt}" stroke-width="1.5"/>
      <line x1="42" y1="190" x2="358" y2="190" stroke="${txt}" stroke-width="1.5"/>
      <text x="14" y="106" transform="rotate(-90 14 106)" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">pH (0 – 14)</text>
      <text x="200" y="206" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="700">Volume of 0.10 M NaOH Added (mL)</text>
      <text x="36" y="${(toY(7) + 3).toFixed(1)}" text-anchor="end" fill="${txt}" font-size="9">7</text>
      <text x="36" y="22" text-anchor="end" fill="${txt}" font-size="9">14</text>
      <text x="${toX(25).toFixed(1)}" y="200" text-anchor="middle" fill="${txt}" font-size="8.5">25</text>

      <polyline points="${pts.join(' ')}" fill="none" stroke="#38bdf8" stroke-width="2.8" stroke-linejoin="round"/>

      ${!acid.strong ? `<circle cx="${toX(12.5).toFixed(1)}" cy="${toY(halfPH).toFixed(1)}" r="4" fill="#fbbf24"/>
        <text x="${(toX(12.5) + 6).toFixed(1)}" y="${(toY(halfPH) + 12).toFixed(1)}" fill="#fbbf24" font-size="8.5" font-weight="800">pH = pKₐ (${acid.pKa})</text>` : ''}

      <circle cx="${toX(25).toFixed(1)}" cy="${toY(eqPH).toFixed(1)}" r="4.5" fill="#10b981"/>
      <text x="${(toX(25) + 6).toFixed(1)}" y="${(toY(eqPH) - 4).toFixed(1)}" fill="#34d399" font-size="8.5" font-weight="800">Eq. Pt (pH ${eqPH.toFixed(1)})</text>

      <circle id="abLiveDot" cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="6.5" fill="#f43f5e" stroke="#ffffff" stroke-width="2"/>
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

  function renderLewisSVG(lc) {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#f8fafc';
    return `<svg viewBox="0 0 392 140" style="width:100%;max-width:480px;height:138px;display:block;margin:0 auto;">
      <defs><marker id="lewArr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#c084fc"/></marker></defs>
      <path d="M 98 48 Q 164 10 220 48" fill="none" stroke="#c084fc" stroke-width="2.8" marker-end="url(#lewArr)"/>
      <text x="160" y="20" text-anchor="middle" fill="#c084fc" font-size="11" font-weight="900">e⁻ Pair Flow (Nu: → E⁺)</text>

      <rect x="18" y="54" width="110" height="44" rx="12" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2"/>
      <text x="73" y="81" text-anchor="middle" fill="${txt}" font-size="14" font-weight="900">${lc.nu}</text>
      <text x="73" y="114" text-anchor="middle" fill="#38bdf8" font-size="10" font-weight="800">Nucleophile / Base</text>

      <text x="148" y="81" text-anchor="middle" fill="${txt}" font-size="16" font-weight="900">+</text>

      <rect x="166" y="54" width="100" height="44" rx="12" fill="rgba(239,68,68,0.20)" stroke="#f87171" stroke-width="2"/>
      <text x="216" y="81" text-anchor="middle" fill="${txt}" font-size="14" font-weight="900">${lc.el}</text>
      <text x="216" y="114" text-anchor="middle" fill="#f87171" font-size="10" font-weight="800">Electrophile / Acid</text>

      <text x="282" y="81" text-anchor="middle" fill="#10b981" font-size="16" font-weight="900">→</text>

      <rect x="298" y="54" width="82" height="44" rx="10" fill="rgba(16,185,129,0.20)" stroke="#10b981" stroke-width="1.8"/>
      <text x="339" y="73" text-anchor="middle" fill="${txt}" font-size="10.5" font-weight="900">${lc.prodMain}</text>
      <text x="339" y="89" text-anchor="middle" fill="#10b981" font-size="9.5" font-weight="800">${lc.prodSub}</text>
    </svg>`;
  }

  /* --- SMOOTH IN-PLACE UPDATER FOR SLIDER DRAGS --- */
  function updateTitrationLive() {
    if (!screenEl) return;
    const acid = ACIDS[aState.acidKey];
    const ind = INDICATORS[aState.indKey];
    const pH = calcPH(aState.acidKey, aState.volNaOH);
    const sp = calcSpeciesFractions(aState.acidKey, pH);
    const toX = (v) => 42 + (v / 50) * 316;
    const toY = (p) => 190 - (Math.max(0, Math.min(14, p)) / 14) * 172;

    const dot = screenEl.querySelector('#abLiveDot');
    if (dot) { dot.setAttribute('cx', toX(aState.volNaOH).toFixed(1)); dot.setAttribute('cy', toY(pH).toFixed(1)); }
    const flask = screenEl.querySelector('#abFlaskWrap');
    if (flask) flask.innerHTML = renderFlaskSVG(pH);
    const indLbl = screenEl.querySelector('#abIndLbl');
    if (indLbl) indLbl.textContent = ind.labelAt(pH);
    const regLbl = screenEl.querySelector('#abRegionPill');
    if (regLbl) regLbl.textContent = getRegionLabel(acid, aState.volNaOH);
    const phTop = screenEl.querySelector('#abPhReadout');
    if (phTop) phTop.textContent = `pH ${pH.toFixed(2)}`;
    const volLbl = screenEl.querySelector('#abVolLbl');
    if (volLbl) volLbl.innerHTML = `0.10 M NaOH Added: <b>${aState.volNaOH.toFixed(1)} mL</b> (Equivalence = 25.0 mL)`;
    const spLbl = screenEl.querySelector('#abSpeciesLbl');
    if (spLbl) spLbl.innerHTML = `${acid.ha}: <b>${sp.haPct}%</b> • ${acid.a}: <b>${sp.aPct}%</b>`;
    const spFill = screenEl.querySelector('#abSpeciesFill');
    if (spFill) spFill.style.width = `${sp.aPct}%`;
  }

  function renderAcidBaseScreen() {
    if (!screenEl) return;
    let body = '';

    if (aState.subTab === 'titration') {
      const acid = ACIDS[aState.acidKey];
      const ind = INDICATORS[aState.indKey];
      const pH = calcPH(aState.acidKey, aState.volNaOH);
      const sp = calcSpeciesFractions(aState.acidKey, pH);
      const match = getIndicatorMatch(aState.acidKey, aState.indKey);

      body = `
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
            <div id="abFlaskWrap">${renderFlaskSVG(pH)}</div>
            <span id="abIndLbl" style="font-size:12px;font-weight:800;color:var(--accent);">${ind.labelAt(pH)}</span>
            <span id="abRegionPill" class="fg-pill">${getRegionLabel(acid, aState.volNaOH)}</span>
            <div style="width:100%;margin-top:4px;">
              <div id="abSpeciesLbl" class="hint-text" style="text-align:center;margin-bottom:3px;">${acid.ha}: <b>${sp.haPct}%</b> • ${acid.a}: <b>${sp.aPct}%</b></div>
              <div class="acc-xp-bar" style="background:rgba(56,189,248,0.3);"><div id="abSpeciesFill" class="acc-xp-fill" style="width:${sp.aPct}%;background:#f43f5e;"></div></div>
            </div>
            ${acid.open ? `<button type="button" class="btn xs emerald" data-abopen="${acid.open}" style="margin-top:4px;">🧊 Inspect ${acid.open} in 3D</button>` : ''}
          </div>

          <div class="pt-info-card">
            <div class="card-header">
              <span class="card-title">📈 pH Titration Curve — ${acid.name} <span class="th-lbl">• ${acid.th}</span></span>
              <span id="abPhReadout" style="font-family:var(--font-mono);font-size:12.5px;font-weight:800;color:#10b981;">pH ${pH.toFixed(2)}</span>
            </div>
            ${renderTitrationSVG(pH)}
            <label class="formula-box">
              <span id="abVolLbl" class="formula-label">0.10 M NaOH Added: <b>${aState.volNaOH.toFixed(1)} mL</b> (Equivalence = 25.0 mL)</span>
              <input type="range" min="0" max="50" step="0.5" value="${aState.volNaOH}" id="abVolSlider" />
            </label>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button type="button" class="btn xs" data-abvol="0">0 mL (Start)</button>
              <button type="button" class="btn xs amber" data-abvol="12.5">12.5 mL (Half-Eq)</button>
              <button type="button" class="btn xs emerald" data-abvol="25">25.0 mL (Equivalence)</button>
              <button type="button" class="btn xs" data-abvol="40">40.0 mL (Excess Base)</button>
            </div>
            <div class="pt-config-box" style="font-family:inherit;font-size:12px;color:${match.ok ? '#10b981' : '#f59e0b'};">${match.text}</div>
            <p style="margin:0;font-size:12px;line-height:1.45;">💡 ${acid.note}</p>
          </div>
        </div>`;
    } else if (aState.subTab === 'ario') {
      const pil = ARIO_PILLARS[aState.arioKey] || ARIO_PILLARS.R;
      const eqA = EQ_ACIDS[aState.eqAcidIdx] || EQ_ACIDS[0];
      const eqB = EQ_BASES[aState.eqBaseIdx] || EQ_BASES[0];
      const dPKa = eqB.conjPKa - eqA.pKa;
      const favorsRight = dPKa > 0;
      const keqStr = Math.abs(dPKa) > 25 ? `10^${dPKa.toFixed(1)}` : Math.pow(10, dPKa).toExponential(1);

      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">📊 ARIO Organic Acidity Ranker — ${pil.title} <span class="th-lbl">• ${pil.th}</span></span>
            <div style="display:flex;gap:4px;">
              ${Object.keys(ARIO_PILLARS).map((k) => `<button type="button" class="btn xs ${aState.arioKey === k ? 'active primary' : ''}" data-ario="${k}">${k}</button>`).join('')}
            </div>
          </div>
          <p style="margin:0;font-size:12.5px;color:var(--accent);font-weight:700;">💡 ${pil.rule}</p>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${pil.items.map((it) => {
              const barPct = Math.max(8, Math.min(100, Math.round(((60 - it.pKa) / 72) * 100)));
              const strongCol = it.pKa < 5 ? '#ef4444' : it.pKa < 18 ? '#f59e0b' : '#38bdf8';
              return `<div class="formula-box" style="gap:4px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span><b style="font-family:var(--font-mono);font-size:13.5px;">${it.f}</b> <span class="hint-text">→ ${it.conj}</span></span>
                  <span style="font-family:var(--font-mono);font-weight:900;color:${strongCol};">pKₐ = ${it.pKa}</span>
                </div>
                <div class="acc-xp-bar"><div class="acc-xp-fill" style="width:${barPct}%;background:${strongCol};"></div></div>
                <span class="hint-text">${it.note}</span>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header"><span class="card-title">⚖️ Predict Acid–Base Reaction Direction (Lower pKₐ Donates H⁺!)</span></div>
          <div class="bond-lab-grid">
            <div class="formula-box"><span class="formula-label">Organic Acid (Left)</span><select id="abEqAcid" class="ctrl-select" style="max-width:none;">${EQ_ACIDS.map((a, i) => `<option value="${i}" ${i === aState.eqAcidIdx ? 'selected' : ''}>${a.label}</option>`).join('')}</select></div>
            <div class="formula-box"><span class="formula-label">Base Added</span><select id="abEqBase" class="ctrl-select" style="max-width:none;">${EQ_BASES.map((b, i) => `<option value="${i}" ${i === aState.eqBaseIdx ? 'selected' : ''}>${b.label}</option>`).join('')}</select></div>
          </div>
          <div class="pt-config-box" style="color:${favorsRight ? '#10b981' : '#f87171'};">
            ${favorsRight ? '✅ Reaction Proceeds Forward (→)!' : '❌ Equilibrium Favors Reactants (←) — Base Too Weak!'} &nbsp;|&nbsp; K_eq ≈ ${keqStr}
          </div>
          <p class="hint-text" style="margin:0;">Equilibrium ALWAYS favors the side with the <b>WEAKER acid (HIGHER pKₐ)</b>: comparing pKₐ ${eqA.pKa} vs. ${eqB.conjAcid} (pKₐ ${eqB.conjPKa}).</p>
        </div>`;
    } else {
      const lc = LEWIS_CASES[aState.lewisIdx] || LEWIS_CASES[0];
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">🎯 Lewis Acid–Base &amp; Organic Curved-Arrow Flow</span>
            <span class="fg-pill">${lc.title}</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${LEWIS_CASES.map((c, i) => `<button type="button" class="btn xs ${i === aState.lewisIdx ? 'active' : ''}" data-lewis="${i}">${c.nu} + ${c.el}</button>`).join('')}
          </div>
          ${renderLewisSVG(lc)}
          <div class="bond-lab-grid">
            <div class="formula-box" style="border-color:rgba(56,189,248,0.5);">
              <span class="formula-label" style="color:#38bdf8;">🔵 ${lc.nuName}</span>
              <span style="font-size:12.5px;">${lc.nuRole}</span>
            </div>
            <div class="formula-box" style="border-color:rgba(248,113,113,0.5);">
              <span class="formula-label" style="color:#f87171;">🔴 ${lc.elName}</span>
              <span style="font-size:12.5px;">${lc.elRole}</span>
            </div>
          </div>
          <div class="pt-config-box">Products: ${lc.prod}</div>
          <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${lc.why}</p>
        </div>`;
    }

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${aState.subTab === 'titration' ? 'active' : ''}" data-abtab="titration">📈 pH Titration Curve</button>
          <button type="button" class="btn sm ${aState.subTab === 'ario' ? 'active' : ''}" data-abtab="ario">📊 ARIO &amp; pKₐ Predictor</button>
          <button type="button" class="btn sm ${aState.subTab === 'lewis' ? 'active' : ''}" data-abtab="lewis">🎯 Nucleophile / Electrophile</button>
        </div>
      </div>
      ${body}`;
  }

  function mount() {
    if (!global.ChemSubjects) return;
    screenEl = global.ChemSubjects.register({
      id: 'acidbase',
      order: 50,
      icon: '💧',
      label: 'Acid–Base & pKₐ',
      th: 'กรด-เบส',
      render: renderAcidBaseScreen
    });
    if (!screenEl) return;

    screenEl.addEventListener('click', (ev) => {
      const tab = ev.target.closest('[data-abtab]');
      if (tab) { aState.subTab = tab.dataset.abtab; renderAcidBaseScreen(); return; }
      const aBtn = ev.target.closest('[data-abacid]');
      if (aBtn) { aState.acidKey = aBtn.dataset.abacid; renderAcidBaseScreen(); return; }
      const iBtn = ev.target.closest('[data-abind]');
      if (iBtn) { aState.indKey = iBtn.dataset.abind; renderAcidBaseScreen(); return; }
      const vBtn = ev.target.closest('[data-abvol]');
      if (vBtn) {
        aState.volNaOH = Number(vBtn.dataset.abvol);
        const sl = screenEl.querySelector('#abVolSlider');
        if (sl) sl.value = aState.volNaOH;
        updateTitrationLive();
        return;
      }
      const openBtn = ev.target.closest('[data-abopen]');
      if (openBtn && global.ChemSubjects) { global.ChemSubjects.openInOrganicBuilder(openBtn.dataset.abopen); return; }
      const arioBtn = ev.target.closest('[data-ario]');
      if (arioBtn) { aState.arioKey = arioBtn.dataset.ario; renderAcidBaseScreen(); return; }
      const lewBtn = ev.target.closest('[data-lewis]');
      if (lewBtn) { aState.lewisIdx = Number(lewBtn.dataset.lewis); renderAcidBaseScreen(); }
    });

    screenEl.addEventListener('input', (ev) => {
      if (ev.target.id === 'abVolSlider') {
        aState.volNaOH = Number(ev.target.value);
        updateTitrationLive();
      }
    });

    screenEl.addEventListener('change', (ev) => {
      if (ev.target.id === 'abEqAcid') { aState.eqAcidIdx = Number(ev.target.value); renderAcidBaseScreen(); }
      else if (ev.target.id === 'abEqBase') { aState.eqBaseIdx = Number(ev.target.value); renderAcidBaseScreen(); }
    });

    if (typeof MutationObserver !== 'undefined' && document.body) {
      let lastPaper = document.body.classList.contains('paper-theme');
      new MutationObserver(() => {
        const nowPaper = document.body.classList.contains('paper-theme');
        if (nowPaper !== lastPaper) {
          lastPaper = nowPaper;
          if (screenEl && screenEl.classList.contains('show')) renderAcidBaseScreen();
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', mount);
  else mount();

  global.ChemAcidBase = { version: '2.1.0' };
})(typeof window !== 'undefined' ? window : globalThis);