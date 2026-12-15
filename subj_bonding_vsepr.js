/**
 * subj_bonding_vsepr.js v1.1 — Pre-Organic Foundation #2: VSEPR Shapes, Formal Charge & σ/π Bonds
 * Registers cleanly via ChemSubjects (order: 20). 100% offline & Paper/Dark theme aware.
 * Upgrades in v1.1:
 *  - Smooth in-place slider updates for σ vs. π rotation (no innerHTML rebuild / thumb lag)
 *  - Live Paper/Dark theme observer to refresh SVGs immediately on theme toggle
 *  - Smarter VSEPR +/- domain stepper (steps cleanly across SN 6) & proper AXₙEₘ subscripts
 */
(function (global) {
  'use strict';

  const toSub = (n) => String(n).split('').map((c) => '₀₁₂₃₄₅₆₇₈₉'[Number(c)] || c).join('');

  const VSEPR_TABLE = {
    '2-0': { name:'Linear', th:'เส้นตรง', hyb:'sp', angle:'180°', eGeom:'Linear', ex:'CO₂, C₂H₂, BeCl₂', mol:'CO2',
      note:'Two electron domains repel to opposite sides (180°). Every alkyne carbon (–C≡C–) has this linear sp geometry.' },
    '3-0': { name:'Trigonal Planar', th:'สามเหลี่ยมแบนราบ', hyb:'sp²', angle:'120°', eGeom:'Trigonal Planar', ex:'BF₃, C₂H₄, H₂CO', mol:'Ethene',
      note:'Flat 120° triangle. Every alkene (C=C), carbonyl (C=O), and carbocation (R₃C⁺) adopts this trigonal planar shape.' },
    '2-1': { name:'Bent (V-Shaped)', th:'มุมงอ', hyb:'sp²', angle:'~119°', eGeom:'Trigonal Planar', ex:'SO₂, O₃, NO₂⁻', mol:'Ozone',
      note:'One lone pair pushes the two bonds slightly closer than 120° because lone pairs occupy wider space than bonding pairs.' },
    '4-0': { name:'Tetrahedral', th:'ทรงสี่หน้า', hyb:'sp³', angle:'109.5°', eGeom:'Tetrahedral', ex:'CH₄, CCl₄, NH₄⁺', mol:'Methane',
      note:'3D tetrahedron — the foundation of all saturated alkanes! That is why carbon chains zig-zag instead of lying flat.' },
    '3-1': { name:'Trigonal Pyramidal', th:'พีระมิดฐานสามเหลี่ยม', hyb:'sp³', angle:'~107°', eGeom:'Tetrahedral', ex:'NH₃, R–NH₂, H₃O⁺', mol:'Ammonia',
      note:'1 lone pair on N compresses the H–N–H angle from 109.5° down to 107° (all amines R–NH₂ share this pyramid shape).' },
    '2-2': { name:'Bent (Angular)', th:'มุมงอ', hyb:'sp³', angle:'~104.5°', eGeom:'Tetrahedral', ex:'H₂O, R–OH, R–O–R', mol:'Water',
      note:'2 lone pairs squeeze the angle down to 104.5° — making water, alcohols (–OH), and ethers bent and polar!' },
    '5-0': { name:'Trigonal Bipyramidal', th:'พีระมิดคู่ฐานสามเหลี่ยม', hyb:'sp³d', angle:'90° / 120°', eGeom:'Trigonal Bipyramidal', ex:'PCl₅, PF₅', mol:'',
      note:'Expanded octet (Period 3+): 3 equatorial bonds at 120° and 2 axial bonds at 90°.' },
    '4-1': { name:'Seesaw', th:'ทรงกระดานหก', hyb:'sp³d', angle:'<90° / <120°', eGeom:'Trigonal Bipyramidal', ex:'SF₄', mol:'',
      note:'The lone pair always enters an equatorial position (120° room) to minimize 90° electron-pair repulsions.' },
    '3-2': { name:'T-Shaped', th:'รูปตัวที', hyb:'sp³d', angle:'<90°', eGeom:'Trigonal Bipyramidal', ex:'ClF₃, BrF₃', mol:'',
      note:'Two equatorial lone pairs leave the three remaining bonds in a tight T-shape.' },
    '2-3': { name:'Linear', th:'เส้นตรง', hyb:'sp³d', angle:'180°', eGeom:'Trigonal Bipyramidal', ex:'XeF₂, I₃⁻', mol:'',
      note:'Three equatorial lone pairs form a symmetric ring around the waist, forcing the 2 bonds straight apart (180°).' },
    '6-0': { name:'Octahedral', th:'ทรงแปดหน้า', hyb:'sp³d²', angle:'90°', eGeom:'Octahedral', ex:'SF₆, PF₆⁻', mol:'',
      note:'Highly symmetric 90° arrangement common in Period 3+ fluorides and transition-metal complexes.' },
    '5-1': { name:'Square Pyramidal', th:'พีระมิดฐานสี่เหลี่ยม', hyb:'sp³d²', angle:'~89°', eGeom:'Octahedral', ex:'BrF₅, IF₅', mol:'',
      note:'One lone pair at the base pushes the four equatorial bonds slightly upward (<90°).' },
    '4-2': { name:'Square Planar', th:'สี่เหลี่ยมแบนราบ', hyb:'sp³d²', angle:'90°', eGeom:'Octahedral', ex:'XeF₄, [PtCl₄]²⁻', mol:'',
      note:'Two lone pairs sit 180° apart (top & bottom), leaving 4 bonds flat in a 90° square.' }
  };

  const FC_ELEMENTS = {
    B:  { v:3, p2:true,  name:'Boron' },
    C:  { v:4, p2:true,  name:'Carbon' },
    N:  { v:5, p2:true,  name:'Nitrogen' },
    O:  { v:6, p2:true,  name:'Oxygen' },
    F:  { v:7, p2:true,  name:'Fluorine' },
    P:  { v:5, p2:false, name:'Phosphorus' },
    S:  { v:6, p2:false, name:'Sulfur' },
    Cl: { v:7, p2:false, name:'Chlorine' }
  };

  const FC_PRESETS = [
    { label:'CH₄ (Neutral C)', el:'C', bonds:4, lp:0, note:'Standard neutral carbon: 4 bonds, 0 LP → FC = 0, full octet (8 e⁻).' },
    { label:'CH₃⁺ (Carbocation)', el:'C', bonds:3, lp:0, note:'Electron-deficient carbon (6 e⁻ sextet, FC = +1) — strong electrophile in Sₙ1/E1 reactions!' },
    { label:'CH₃⁻ (Carbanion)', el:'C', bonds:3, lp:1, note:'Electron-rich carbon (8 e⁻, FC = −1) — strong nucleophile & base (like Grignard reagents).' },
    { label:'NH₄⁺ (Ammonium)', el:'N', bonds:4, lp:0, note:'Nitrogen uses its lone pair to grab H⁺ → 4 bonds, 0 LP, FC = +1 (still a valid 8 e⁻ octet!).' },
    { label:'H₃O⁺ (Hydronium)', el:'O', bonds:3, lp:1, note:'Protonated water/alcohol: O has 3 bonds + 1 LP → FC = +1, making –OH₂⁺ a great leaving group!' },
    { label:'OH⁻ (Hydroxide)', el:'O', bonds:1, lp:3, note:'Oxygen with 1 bond + 3 LP → FC = −1. Classic strong base & nucleophile.' },
    { label:'BH₄⁻ (Borohydride)', el:'B', bonds:4, lp:0, note:'Boron accepts a 4th bond (H⁻) → FC = −1, turning NaBH₄ into a selective C=O reducer!' }
  ];

  const BOND_MODES = {
    single: {
      title:'Single Bond (C–C) — 1 σ Bond', th:'พันธะเดี่ยว (1 ซิกมา)',
      len:'154 pm', energy:'347 kJ/mol', hyb:'sp³ – sp³',
      freeRot:true,
      desc:'Head-on orbital overlap along the internuclear axis stays 100% intact at any twist angle → FREE rotation around C–C!'
    },
    double: {
      title:'Double Bond (C=C) — 1 σ + 1 π Bond', th:'พันธะคู่ (1 ซิกมา + 1 พาย)',
      len:'134 pm', energy:'614 kJ/mol', hyb:'sp² – sp²',
      freeRot:false,
      desc:'Side-by-side p-orbital overlap (π bond) requires parallel p-orbitals. Twisting to 90° breaks the π bond (~264 kJ/mol) → LOCKED geometry (cis/trans isomers)!'
    },
    triple: {
      title:'Triple Bond (C≡C) — 1 σ + 2 π Bonds', th:'พันธะสาม (1 ซิกมา + 2 พาย)',
      len:'120 pm', energy:'839 kJ/mol', hyb:'sp – sp',
      freeRot:false,
      desc:'Two perpendicular π clouds wrap a tight cylinder around the linear sp–sp σ bond → shortest, strongest carbon-carbon bond.'
    }
  };

  const bState = {
    subTab: 'vsepr', // 'vsepr' | 'fc' | 'sigmapi'
    x: 4, e: 0,
    fcEl: 'C', fcBonds: 4, fcLP: 0, fcNote: FC_PRESETS[0].note,
    bondKind: 'double', rotDeg: 0
  };

  let screenEl = null;

  function renderVseprSVG(x, e) {
    const isPaper = document.body.classList.contains('paper-theme');
    const bondCol = isPaper ? '#1e293b' : '#cbd5e1';
    const txtCol = isPaper ? '#0f172a' : '#f8fafc';
    const cx = 130, cy = 110, R = 64;
    const sn = x + e;

    const SLOTS = {
      2: [{ dx:-1, dy:0, d:'plane' }, { dx:1, dy:0, d:'plane' }],
      3: [{ dx:0, dy:-1, d:'plane' }, { dx:-0.866, dy:0.5, d:'plane' }, { dx:0.866, dy:0.5, d:'plane' }],
      4: [{ dx:0, dy:-1, d:'plane' }, { dx:-0.92, dy:0.38, d:'plane' }, { dx:0.62, dy:0.74, d:'wedge' }, { dx:0.72, dy:-0.12, d:'dash' }],
      5: [{ dx:0, dy:-1, d:'plane' }, { dx:0, dy:1, d:'plane' }, { dx:0.95, dy:0, d:'plane' }, { dx:-0.65, dy:0.42, d:'wedge' }, { dx:-0.62, dy:-0.36, d:'dash' }],
      6: [{ dx:0, dy:-1, d:'plane' }, { dx:0, dy:1, d:'plane' }, { dx:-0.92, dy:0.25, d:'wedge' }, { dx:0.92, dy:0.25, d:'wedge' }, { dx:-0.78, dy:-0.28, d:'dash' }, { dx:0.78, dy:-0.28, d:'dash' }]
    };

    const lpOrder = sn === 5 ? [2, 3, 4, 0, 1] : sn === 6 ? [0, 1, 2, 3, 4, 5] : [0, 3, 2, 1];
    const lpSet = new Set(lpOrder.slice(0, e));
    const slots = SLOTS[sn] || SLOTS[4];
    const out = [];

    slots.forEach((s, i) => {
      const tx = cx + s.dx * R, ty = cy + s.dy * R;
      if (lpSet.has(i)) {
        const ang = Math.atan2(s.dy, s.dx) * (180 / Math.PI);
        out.push(`<g transform="translate(${cx},${cy}) rotate(${ang.toFixed(1)})">
          <path d="M 12 0 C 34 -22, 66 -18, 66 0 C 66 18, 34 22, 12 0 Z" fill="rgba(250,204,21,0.25)" stroke="#eab308" stroke-width="1.6" stroke-dasharray="4 3"/>
          <circle cx="48" cy="-5.5" r="3.4" fill="#eab308" stroke="#0f172a" stroke-width="0.9"/>
          <circle cx="48" cy="5.5" r="3.4" fill="#eab308" stroke="#0f172a" stroke-width="0.9"/>
        </g>`);
      } else {
        if (s.d === 'wedge') {
          const len = Math.hypot(tx - cx, ty - cy) || 1, nx = -(ty - cy) / len, ny = (tx - cx) / len;
          out.push(`<polygon points="${cx},${cy} ${(tx + nx * 7).toFixed(1)},${(ty + ny * 7).toFixed(1)} ${(tx - nx * 7).toFixed(1)},${(ty - ny * 7).toFixed(1)}" fill="${bondCol}" opacity="0.92"/>`);
        } else if (s.d === 'dash') {
          out.push(`<line x1="${cx}" y1="${cy}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${bondCol}" stroke-width="5.5" stroke-dasharray="3.5 4"/>`);
        } else {
          out.push(`<line x1="${cx}" y1="${cy}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${bondCol}" stroke-width="3.4" stroke-linecap="round"/>`);
        }
        out.push(`<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="15" fill="#10b981" stroke="#a7f3d0" stroke-width="2"/>`);
        out.push(`<text x="${tx.toFixed(1)}" y="${(ty + 5).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-weight="900" font-size="13">X</text>`);
      }
    });

    const axLbl = `AX${toSub(x)}${e > 0 ? 'E' + (e > 1 ? toSub(e) : '') : ''}`;
    out.push(`<circle cx="${cx}" cy="${cy}" r="20" fill="#0284c7" stroke="#7dd3fc" stroke-width="2.2"/>`);
    out.push(`<text x="${cx}" y="${cy + 5.5}" text-anchor="middle" fill="#ffffff" font-weight="900" font-size="15">A</text>`);
    out.push(`<text x="${cx}" y="210" text-anchor="middle" fill="${txtCol}" font-size="11" font-weight="700">${axLbl} • SN = ${sn} • Wedge = front, Dash = back</text>`);
    return `<svg viewBox="0 0 260 220" style="width:240px;height:205px;display:block;margin:0 auto;">${out.join('')}</svg>`;
  }

  function renderFormalChargeSVG(el, bonds, lp, fc) {
    const isPaper = document.body.classList.contains('paper-theme');
    const bondCol = isPaper ? '#1e293b' : '#cbd5e1';
    const cx = 110, cy = 100, out = [];
    const totalSlots = Math.max(1, bonds + lp);
    const items = [];
    for (let i = 0; i < bonds; i++) items.push('bond');
    for (let i = 0; i < lp; i++) items.push('lp');

    items.forEach((kind, idx) => {
      const a = -Math.PI / 2 + (idx * Math.PI * 2) / totalSlots;
      if (kind === 'bond') {
        const x1 = cx + Math.cos(a) * 24, y1 = cy + Math.sin(a) * 24;
        const x2 = cx + Math.cos(a) * 68, y2 = cy + Math.sin(a) * 68;
        out.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${bondCol}" stroke-width="3.6" stroke-linecap="round"/>`);
        out.push(`<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="7" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="1.5"/>`);
      } else {
        const lx = cx + Math.cos(a) * 38, ly = cy + Math.sin(a) * 38;
        const tx = -Math.sin(a) * 5.5, ty = Math.cos(a) * 5.5;
        out.push(`<circle cx="${(lx + tx).toFixed(1)}" cy="${(ly + ty).toFixed(1)}" r="4" fill="#fbbf24" stroke="#0f172a" stroke-width="1"/>`);
        out.push(`<circle cx="${(lx - tx).toFixed(1)}" cy="${(ly - ty).toFixed(1)}" r="4" fill="#fbbf24" stroke="#0f172a" stroke-width="1"/>`);
      }
    });

    const ringCol = fc === 0 ? '#10b981' : fc > 0 ? '#ef4444' : '#3b82f6';
    out.push(`<circle cx="${cx}" cy="${cy}" r="24" fill="#1e293b" stroke="${ringCol}" stroke-width="3"/>`);
    out.push(`<text x="${cx}" y="${cy + 6}" text-anchor="middle" fill="#ffffff" font-size="18" font-weight="900">${el}</text>`);
    if (fc !== 0) {
      const qTxt = (Math.abs(fc) > 1 ? Math.abs(fc) : '') + (fc > 0 ? '+' : '−');
      out.push(`<circle cx="${cx + 22}" cy="${cy - 20}" r="12" fill="${fc > 0 ? '#dc2626' : '#2563eb'}" stroke="#ffffff" stroke-width="1.5"/>`);
      out.push(`<text x="${cx + 22}" y="${cy - 16}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="900">${qTxt}</text>`);
    }
    return `<svg viewBox="0 0 220 200" style="width:205px;height:185px;display:block;margin:0 auto;">${out.join('')}</svg>`;
  }

  function renderSigmaPiSVG(kind, deg) {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#e2e8f0';
    const rad = (deg * Math.PI) / 180;
    const overlap = Math.abs(Math.cos(rad));
    const broken = kind !== 'single' && overlap < 0.35;
    const piCol = broken ? '#ef4444' : '#a855f7';
    const rightScaleY = Math.max(0.24, Math.abs(Math.cos(rad)));
    const rightSkewX = Math.sin(rad) * 18;

    const out = [];
    out.push(`<ellipse cx="180" cy="95" rx="68" ry="15" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="2"/>`);
    out.push(`<text x="180" y="99" text-anchor="middle" fill="#38bdf8" font-size="11" font-weight="900">σ (Head-On)</text>`);

    if (kind === 'double' || kind === 'triple') {
      out.push(`<ellipse cx="115" cy="56" rx="14" ry="26" fill="rgba(168,85,247,0.32)" stroke="${piCol}" stroke-width="1.8"/>`);
      out.push(`<ellipse cx="115" cy="134" rx="14" ry="26" fill="rgba(168,85,247,0.18)" stroke="${piCol}" stroke-width="1.8"/>`);
      out.push(`<g transform="translate(245,95)">
        <ellipse cx="${rightSkewX.toFixed(1)}" cy="${(-39 * rightScaleY).toFixed(1)}" rx="${(14 + Math.abs(Math.sin(rad)) * 10).toFixed(1)}" ry="${(26 * rightScaleY).toFixed(1)}" fill="rgba(168,85,247,0.32)" stroke="${piCol}" stroke-width="1.8"/>
        <ellipse cx="${(-rightSkewX).toFixed(1)}" cy="${(39 * rightScaleY).toFixed(1)}" rx="${(14 + Math.abs(Math.sin(rad)) * 10).toFixed(1)}" ry="${(26 * rightScaleY).toFixed(1)}" fill="rgba(168,85,247,0.18)" stroke="${piCol}" stroke-width="1.8"/>
      </g>`);
      out.push(`<path d="M 128 46 Q 180 34 232 46" fill="none" stroke="${piCol}" stroke-width="${(1.5 + overlap * 3).toFixed(1)}" opacity="${(0.2 + overlap * 0.8).toFixed(2)}" stroke-dasharray="${broken ? '4 5' : 'none'}"/>`);
      out.push(`<path d="M 128 144 Q 180 156 232 144" fill="none" stroke="${piCol}" stroke-width="${(1.5 + overlap * 3).toFixed(1)}" opacity="${(0.2 + overlap * 0.8).toFixed(2)}" stroke-dasharray="${broken ? '4 5' : 'none'}"/>`);
      out.push(`<text x="180" y="24" text-anchor="middle" fill="${piCol}" font-size="11" font-weight="800">${broken ? '⚠️ π-Overlap Broken at ' + deg + '°!' : 'π Overlap: ' + Math.round(overlap * 100) + '%'}</text>`);
    } else {
      const hy = Math.cos(rad) * 44, hx = Math.sin(rad) * 16;
      out.push(`<line x1="115" y1="95" x2="88" y2="52" stroke="${txt}" stroke-width="2.6"/><circle cx="88" cy="52" r="8" fill="#1e3a8a"/><text x="88" y="55" text-anchor="middle" fill="#fff" font-size="9" font-weight="800">H</text>`);
      out.push(`<line x1="245" y1="95" x2="${(268 + hx).toFixed(1)}" y2="${(95 - hy).toFixed(1)}" stroke="${txt}" stroke-width="2.6"/><circle cx="${(268 + hx).toFixed(1)}" cy="${(95 - hy).toFixed(1)}" r="8" fill="#1e3a8a"/><text x="${(268 + hx).toFixed(1)}" y="${(98 - hy).toFixed(1)}" text-anchor="middle" fill="#fff" font-size="9" font-weight="800">H</text>`);
      out.push(`<text x="180" y="24" text-anchor="middle" fill="#10b981" font-size="11" font-weight="800">✓ σ-Overlap 100% Intact — Free Rotation (${deg}°)</text>`);
    }

    if (kind === 'triple') {
      out.push(`<path d="M 124 78 Q 180 68 236 78" fill="none" stroke="#f97316" stroke-width="2.4" stroke-dasharray="5 3"/>`);
      out.push(`<path d="M 124 112 Q 180 122 236 112" fill="none" stroke="#f97316" stroke-width="2.4" stroke-dasharray="5 3"/>`);
      out.push(`<text x="180" y="178" text-anchor="middle" fill="#fb923c" font-size="10.5" font-weight="800">+ 2nd Perpendicular π Bond (Front/Back)</text>`);
    }

    out.push(`<circle cx="115" cy="95" r="18" fill="#15803d" stroke="#86efac" stroke-width="2"/><text x="115" y="100" text-anchor="middle" fill="#fff" font-size="14" font-weight="900">C</text>`);
    out.push(`<circle cx="245" cy="95" r="18" fill="#15803d" stroke="#86efac" stroke-width="2"/><text x="245" y="100" text-anchor="middle" fill="#fff" font-size="14" font-weight="900">C</text>`);

    return `<svg viewBox="0 0 360 190" style="width:100%;max-width:440px;height:185px;display:block;margin:0 auto;">${out.join('')}</svg>`;
  }

  function updateSigmaPiLive() {
    if (!screenEl) return;
    const bm = BOND_MODES[bState.bondKind] || BOND_MODES.double;
    const wrap = screenEl.querySelector('#bvSigmaWrap');
    if (wrap) wrap.innerHTML = renderSigmaPiSVG(bState.bondKind, bState.rotDeg);
    const lbl = screenEl.querySelector('#bvRotLbl');
    if (lbl) lbl.innerHTML = `Twist Right Carbon: <b>${bState.rotDeg}°</b> ${bm.freeRot ? '(Free Rotation!)' : '(Try twisting to 90° to test π overlap)'}`;
  }

  function setVseprDomain(nx, ne, changed) {
    let x = Math.max(2, Math.min(6, nx));
    let e = Math.max(0, Math.min(3, ne));
    if (changed === 'e') {
      while (x + e > 6 && x > 2) x--;
    } else {
      while (x + e > 6 && e > 0) e--;
    }
    if (!VSEPR_TABLE[`${x}-${e}`]) return;
    bState.x = x; bState.e = e;
    render();
  }

  function render() {
    if (!screenEl) return;
    let body = '';

    if (bState.subTab === 'vsepr') {
      const info = VSEPR_TABLE[`${bState.x}-${bState.e}`] || VSEPR_TABLE['4-0'];
      const presets = [
        ['CO₂',2,0], ['BF₃',3,0], ['SO₂',2,1], ['CH₄',4,0], ['NH₃',3,1],
        ['H₂O',2,2], ['PCl₅',5,0], ['SF₄',4,1], ['ClF₃',3,2], ['SF₆',6,0], ['XeF₄',4,2]
      ];
      body = `
        <div class="pt-detail-grid">
          <div class="bohr-card">
            <span class="card-title">📐 3D VSEPR Geometry</span>
            ${renderVseprSVG(bState.x, bState.e)}
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;">
              <span class="hint-text">Bonds (X):</span>
              <button type="button" class="btn xs" data-vx="-1">−</button>
              <b>${bState.x}</b>
              <button type="button" class="btn xs" data-vx="1">+</button>
              <span class="hint-text" style="margin-left:6px;">Lone Pairs (E):</span>
              <button type="button" class="btn xs" data-ve="-1">−</button>
              <b>${bState.e}</b>
              <button type="button" class="btn xs" data-ve="1">+</button>
            </div>
          </div>
          <div class="pt-info-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div>
                <h3 style="margin:0;font-size:18px;">${info.name} <span class="th-lbl">• ${info.th}</span></h3>
                <span class="fg-pill" style="margin-top:4px;">e⁻ Geometry: ${info.eGeom}</span>
              </div>
              ${info.mol ? `<button type="button" class="btn xs emerald" data-open3d="${info.mol}">🧊 Open ${info.mol} in 3D</button>` : ''}
            </div>
            <div class="math-grid">
              <div class="stat-tile"><span class="stat-k">Hybridization</span><span class="stat-v ok">${info.hyb}</span></div>
              <div class="stat-tile"><span class="stat-k">Bond Angle</span><span class="stat-v">${info.angle}</span></div>
              <div class="stat-tile"><span class="stat-k">Examples</span><span class="stat-v" style="font-size:12px;">${info.ex}</span></div>
            </div>
            <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${info.note}</p>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
              ${presets.map(([lbl, px, pe]) => `<button type="button" class="btn xs ${bState.x === px && bState.e === pe ? 'active' : ''}" data-vpre="${px}:${pe}">${lbl}</button>`).join('')}
            </div>
          </div>
        </div>`;
    } else if (bState.subTab === 'fc') {
      const meta = FC_ELEMENTS[bState.fcEl] || FC_ELEMENTS.C;
      const nonBondE = bState.fcLP * 2;
      const fc = meta.v - nonBondE - bState.fcBonds;
      const totalE = bState.fcBonds * 2 + nonBondE;
      const octetMsg =
        totalE === 8 ? '✓ Full Octet (8 e⁻ — Stable!)' :
        totalE < 8 ? `⚠️ Incomplete Octet (${totalE} e⁻ — Electron-Deficient)` :
        meta.p2 ? `🚫 Octet Violation (${totalE} e⁻! Period 2 atoms cannot exceed 8 e⁻)` :
        `✨ Expanded Octet (${totalE} e⁻ — Allowed for Period 3+)`;
      const octetCol = totalE === 8 ? '#10b981' : (meta.p2 && totalE > 8) ? '#ef4444' : '#f59e0b';

      body = `
        <div class="pt-detail-grid">
          <div class="bohr-card">
            <span class="card-title">⚡ Lewis Atom &amp; Charge</span>
            ${renderFormalChargeSVG(bState.fcEl, bState.fcBonds, bState.fcLP, fc)}
            <span style="font-size:11.5px;font-weight:800;color:${octetCol};text-align:center;">${octetMsg}</span>
          </div>
          <div class="pt-info-card">
            <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
              <span class="hint-text">Element:</span>
              ${Object.keys(FC_ELEMENTS).map((sym) => `<button type="button" class="btn xs ${bState.fcEl === sym ? 'active' : ''}" data-fcel="${sym}">${sym}</button>`).join('')}
            </div>
            <div class="bond-lab-grid">
              <div class="formula-box" style="flex-direction:row;align-items:center;justify-content:space-between;">
                <span class="formula-label">Bonds (B): <b>${bState.fcBonds}</b></span>
                <div style="display:flex;gap:4px;">
                  <button type="button" class="btn xs" data-fcb="-1">−</button>
                  <button type="button" class="btn xs" data-fcb="1">+</button>
                </div>
              </div>
              <div class="formula-box" style="flex-direction:row;align-items:center;justify-content:space-between;">
                <span class="formula-label">Lone Pairs (LP): <b>${bState.fcLP}</b></span>
                <div style="display:flex;gap:4px;">
                  <button type="button" class="btn xs" data-fclp="-1">−</button>
                  <button type="button" class="btn xs" data-fclp="1">+</button>
                </div>
              </div>
            </div>
            <div class="pt-config-box">
              FC = V (${meta.v}) − Nonbonding e⁻ (${nonBondE}) − Bonds (${bState.fcBonds}) = <b style="color:${fc === 0 ? '#10b981' : fc > 0 ? '#f87171' : '#38bdf8'};font-size:15px;">${fc > 0 ? '+' + fc : fc}</b>
            </div>
            <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${bState.fcNote}</p>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${FC_PRESETS.map((p, i) => `<button type="button" class="btn xs" data-fcpre="${i}">${p.label}</button>`).join('')}
            </div>
          </div>
        </div>`;
    } else {
      const bm = BOND_MODES[bState.bondKind] || BOND_MODES.double;
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">🔄 ${bm.title} <span class="th-lbl">• ${bm.th}</span></span>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              <button type="button" class="btn xs ${bState.bondKind === 'single' ? 'active' : ''}" data-bkind="single">C–C Single (σ)</button>
              <button type="button" class="btn xs ${bState.bondKind === 'double' ? 'active' : ''}" data-bkind="double">C=C Double (σ+π)</button>
              <button type="button" class="btn xs ${bState.bondKind === 'triple' ? 'active' : ''}" data-bkind="triple">C≡C Triple (σ+2π)</button>
            </div>
          </div>
          <div id="bvSigmaWrap">${renderSigmaPiSVG(bState.bondKind, bState.rotDeg)}</div>
          <label class="formula-box">
            <span id="bvRotLbl" class="formula-label">Twist Right Carbon: <b>${bState.rotDeg}°</b> ${bm.freeRot ? '(Free Rotation!)' : '(Try twisting to 90° to test π overlap)'}</span>
            <input type="range" min="0" max="180" step="5" value="${bState.rotDeg}" id="bvRotSlider" />
          </label>
          <div class="math-grid">
            <div class="stat-tile"><span class="stat-k">Bond Length</span><span class="stat-v">${bm.len}</span></div>
            <div class="stat-tile"><span class="stat-k">Bond Energy</span><span class="stat-v ok">${bm.energy}</span></div>
            <div class="stat-tile"><span class="stat-k">Hybridization</span><span class="stat-v">${bm.hyb}</span></div>
          </div>
          <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${bm.desc}</p>
        </div>`;
    }

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${bState.subTab === 'vsepr' ? 'active' : ''}" data-bvtab="vsepr">📐 VSEPR &amp; Hybridization</button>
          <button type="button" class="btn sm ${bState.subTab === 'fc' ? 'active' : ''}" data-bvtab="fc">⚡ Formal Charge Lab</button>
          <button type="button" class="btn sm ${bState.subTab === 'sigmapi' ? 'active' : ''}" data-bvtab="sigmapi">🔄 σ vs. π Rotation</button>
        </div>
      </div>
      ${body}`;
  }

  function mount() {
    if (!global.ChemSubjects) return;
    screenEl = global.ChemSubjects.register({
      id: 'bonding',
      order: 20,
      icon: '🔗',
      label: 'Bonding & VSEPR',
      th: 'พันธะและรูปร่าง',
      render
    });
    if (!screenEl) return;

    screenEl.addEventListener('click', (ev) => {
      const tab = ev.target.closest('[data-bvtab]');
      if (tab) { bState.subTab = tab.dataset.bvtab; render(); return; }
      const vx = ev.target.closest('[data-vx]');
      if (vx) { setVseprDomain(bState.x + Number(vx.dataset.vx), bState.e, 'x'); return; }
      const ve = ev.target.closest('[data-ve]');
      if (ve) { setVseprDomain(bState.x, bState.e + Number(ve.dataset.ve), 'e'); return; }
      const vp = ev.target.closest('[data-vpre]');
      if (vp) { const [px, pe] = vp.dataset.vpre.split(':').map(Number); setVseprDomain(px, pe, 'pre'); return; }
      const o3 = ev.target.closest('[data-open3d]');
      if (o3 && global.ChemSubjects) { global.ChemSubjects.openInOrganicBuilder(o3.dataset.open3d); return; }

      const fce = ev.target.closest('[data-fcel]');
      if (fce) { bState.fcEl = fce.dataset.fcel; bState.fcNote = `Custom ${FC_ELEMENTS[bState.fcEl].name} atom — adjust Bonds and Lone Pairs to inspect Formal Charge.`; render(); return; }
      const fcb = ev.target.closest('[data-fcb]');
      if (fcb) { bState.fcBonds = Math.max(0, Math.min(6, bState.fcBonds + Number(fcb.dataset.fcb))); render(); return; }
      const fcl = ev.target.closest('[data-fclp]');
      if (fcl) { bState.fcLP = Math.max(0, Math.min(4, bState.fcLP + Number(fcl.dataset.fclp))); render(); return; }
      const fcp = ev.target.closest('[data-fcpre]');
      if (fcp) {
        const p = FC_PRESETS[Number(fcp.dataset.fcpre)];
        if (p) { bState.fcEl = p.el; bState.fcBonds = p.bonds; bState.fcLP = p.lp; bState.fcNote = p.note; render(); }
        return;
      }

      const bk = ev.target.closest('[data-bkind]');
      if (bk) { bState.bondKind = bk.dataset.bkind; bState.rotDeg = 0; render(); }
    });

    screenEl.addEventListener('input', (ev) => {
      if (ev.target.id === 'bvRotSlider') {
        bState.rotDeg = Number(ev.target.value);
        updateSigmaPiLive();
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

  global.ChemBondingVSEPR = { version: '1.1.0' };
})(typeof window !== 'undefined' ? window : globalThis);