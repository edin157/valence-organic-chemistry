/**
 * subj_periodic.js v1.0 — Subject Switcher & Interactive Periodic Table / Atomic Structure Module
 * Plugs cleanly into Valence Organic Chemistry without modifying Organic Lab code.
 * Features:
 *  - Subject Switcher: 🧪 Organic Lab ⇄ ⚛️ Atoms & Periodic
 *  - Interactive Periodic Table (Z = 1–36 + key M.4–M.6 heavy elements) with EN/ไทย & Trend Heatmaps
 *  - Live Animated Bohr Shell SVG + Full/Noble-Gas Electron Config (incl. Cr & Cu exceptions)
 *  - Interactive Electron Transfer & Bonding Lab (ΔEN → Ionic / Polar Covalent / Nonpolar Covalent)
 */
(function (global) {
  'use strict';

  // [Z, sym, name, th, row, col, fam, mass, en, valence, shells, cfg, nobleCfg, note]
  const ELS = [
    [1,'H','Hydrogen','ไฮโดรเจน',1,1,'nonmetal',1.008,2.20,1,[1],'1s¹','1s¹','Lightest element; forms 1 covalent bond (or H⁺/H⁻ ions).'],
    [2,'He','Helium','ฮีเลียม',1,18,'noble',4.003,null,2,[2],'1s²','1s²','Full 1s shell — chemically inert noble gas.'],
    [3,'Li','Lithium','ลิเทียม',2,1,'alkali',6.94,0.98,1,[2,1],'1s² 2s¹','[He] 2s¹','Loses 1e⁻ easily to form Li⁺; powers rechargeable batteries.'],
    [4,'Be','Beryllium','เบริลเลียม',2,2,'alkaline',9.012,1.57,2,[2,2],'1s² 2s²','[He] 2s²','Small Group 2 metal; forms linear covalent compounds like BeCl₂.'],
    [5,'B','Boron','โบรอน',2,13,'metalloid',10.81,2.04,3,[2,3],'1s² 2s² 2p¹','[He] 2s² 2p¹','Metalloid with 3 valence e⁻; forms trigonal planar BH₃.'],
    [6,'C','Carbon','คาร์บอน',2,14,'nonmetal',12.011,2.55,4,[2,4],'1s² 2s² 2p²','[He] 2s² 2p²','Backbone of all organic chemistry — forms 4 strong covalent bonds!'],
    [7,'N','Nitrogen','ไนโตรเจน',2,15,'nonmetal',14.007,3.04,5,[2,5],'1s² 2s² 2p³','[He] 2s² 2p³','Forms 3 bonds + 1 lone pair (amines, amides, pyridine, N₂).'],
    [8,'O','Oxygen','ออกซิเจน',2,16,'nonmetal',15.999,3.44,6,[2,6],'1s² 2s² 2p⁴','[He] 2s² 2p⁴','Highly electronegative; forms 2 bonds + 2 lone pairs (H₂O, –OH, C=O).'],
    [9,'F','Fluorine','ฟลูออรีน',2,17,'halogen',18.998,3.98,7,[2,7],'1s² 2s² 2p⁵','[He] 2s² 2p⁵','Highest electronegativity (3.98) of all elements; gains 1e⁻ → F⁻.'],
    [10,'Ne','Neon','นีออน',2,18,'noble',20.18,null,8,[2,8],'1s² 2s² 2p⁶','[He] 2s² 2p⁶','Complete octet (8 valence e⁻); glows bright red-orange in neon signs.'],
    [11,'Na','Sodium','โซเดียม',3,1,'alkali',22.99,0.93,1,[2,8,1],'1s² 2s² 2p⁶ 3s¹','[Ne] 3s¹','Reactive alkali metal; transfers 1e⁻ to Cl to make table salt (NaCl).'],
    [12,'Mg','Magnesium','แมกนีเซียม',3,2,'alkaline',24.305,1.31,2,[2,8,2],'1s² 2s² 2p⁶ 3s²','[Ne] 3s²','Loses 2e⁻ → Mg²⁺; central atom in plant chlorophyll!'],
    [13,'Al','Aluminium','อะลูมิเนียม',3,13,'post',26.982,1.61,3,[2,8,3],'1s² 2s² 2p⁶ 3s² 3p¹','[Ne] 3s² 3p¹','Lightweight metal; loses 3e⁻ → Al³⁺ (also forms alumane AlH₃).'],
    [14,'Si','Silicon','ซิลิคอน',3,14,'metalloid',28.085,1.90,4,[2,8,4],'1s² 2s² 2p⁶ 3s² 3p²','[Ne] 3s² 3p²','Semiconductor in microchips; forms 4 bonds like carbon (SiH₄, SiO₂).'],
    [15,'P','Phosphorus','ฟอสฟอรัส',3,15,'nonmetal',30.974,2.19,5,[2,8,5],'1s² 2s² 2p⁶ 3s² 3p³','[Ne] 3s² 3p³','Forms 3 bonds (PH₃) or expanded 5 bonds (H₃PO₄, DNA backbone).'],
    [16,'S','Sulfur','กำมะถัน',3,16,'nonmetal',32.06,2.58,6,[2,8,6],'1s² 2s² 2p⁶ 3s² 3p⁴','[Ne] 3s² 3p⁴','Forms 2 bonds (thiols, H₂S) or expanded 6 bonds (H₂SO₄, –SO₃H).'],
    [17,'Cl','Chlorine','คลอรีน',3,17,'halogen',35.45,3.16,7,[2,8,7],'1s² 2s² 2p⁶ 3s² 3p⁵','[Ne] 3s² 3p⁵','Gains 1e⁻ → Cl⁻ in ionic salts or forms 1 covalent bond (PVC, HCl).'],
    [18,'Ar','Argon','อาร์กอน',3,18,'noble',39.948,null,8,[2,8,8],'1s² 2s² 2p⁶ 3s² 3p⁶','[Ne] 3s² 3p⁶','Inert noble gas (~0.93% of Earth’s atmosphere).'],
    [19,'K','Potassium','โพแทสเซียม',4,1,'alkali',39.098,0.82,1,[2,8,8,1],'[Ar] 4s¹','[Ar] 4s¹','Essential nerve-signal ion (K⁺); reacts vigorously with water.'],
    [20,'Ca','Calcium','แคลเซียม',4,2,'alkaline',40.078,1.00,2,[2,8,8,2],'[Ar] 4s²','[Ar] 4s²','Loses 2e⁻ → Ca²⁺; builds bones, teeth, and chalk (CaCO₃).'],
    [21,'Sc','Scandium','สแกนเดียม',4,3,'trans',44.956,1.36,3,[2,8,9,2],'[Ar] 3d¹ 4s²','[Ar] 3d¹ 4s²','First 3d transition metal; forms Sc³⁺.'],
    [22,'Ti','Titanium','ไทเทเนียม',4,4,'trans',47.867,1.54,4,[2,8,10,2],'[Ar] 3d² 4s²','[Ar] 3d² 4s²','Strong, corrosion-resistant metal used in aerospace & implants.'],
    [23,'V','Vanadium','วาเนเดียม',4,5,'trans',50.942,1.63,5,[2,8,11,2],'[Ar] 3d³ 4s²','[Ar] 3d³ 4s²','Famous for colorful oxidation states (+2, +3, +4, +5).'],
    [24,'Cr','Chromium','โครเมียม',4,6,'trans',51.996,1.66,6,[2,8,13,1],'[Ar] 3d⁵ 4s¹','[Ar] 3d⁵ 4s¹','Exam exception! Promotes 1 4s e⁻ to achieve a stable half-filled 3d⁵ subshell.'],
    [25,'Mn','Manganese','แมงกานีส',4,7,'trans',54.938,1.55,7,[2,8,13,2],'[Ar] 3d⁵ 4s²','[Ar] 3d⁵ 4s²','Core metal in purple KMnO₄ (+7) oxidizer used in Organic Lab!'],
    [26,'Fe','Iron','เหล็ก',4,8,'trans',55.845,1.83,2,[2,8,14,2],'[Ar] 3d⁶ 4s²','[Ar] 3d⁶ 4s²','Forms Fe²⁺/Fe³⁺; carries O₂ in hemoglobin & catalyzes benzene chlorination (FeCl₃).'],
    [27,'Co','Cobalt','โคบอลต์',4,9,'trans',58.933,1.88,2,[2,8,15,2],'[Ar] 3d⁷ 4s²','[Ar] 3d⁷ 4s²','Found in Vitamin B₁₂ and lithium-ion battery cathodes.'],
    [28,'Ni','Nickel','นิกเกิล',4,10,'trans',58.693,1.91,2,[2,8,16,2],'[Ar] 3d⁸ 4s²','[Ar] 3d⁸ 4s²','Classic metal catalyst for alkene hydrogenation (C=C + H₂).'],
    [29,'Cu','Copper','ทองแดง',4,11,'trans',63.546,1.90,1,[2,8,18,1],'[Ar] 3d¹⁰ 4s¹','[Ar] 3d¹⁰ 4s¹','Exam exception! Promotes 1 4s e⁻ to achieve a stable full 3d¹⁰ subshell.'],
    [30,'Zn','Zinc','สังกะสี',4,12,'trans',65.38,1.65,2,[2,8,18,2],'[Ar] 3d¹⁰ 4s²','[Ar] 3d¹⁰ 4s²','Always forms Zn²⁺; used in galvanizing steel & ozonolysis workup (Zn/H₂O).'],
    [31,'Ga','Gallium','แกลเลียม',4,13,'post',69.723,1.81,3,[2,8,18,3],'[Ar] 3d¹⁰ 4s² 4p¹','[Ar] 3d¹⁰ 4s² 4p¹','Metal that melts right in your hand (MP 29.8 °C)!'],
    [32,'Ge','Germanium','เจอร์เมเนียม',4,14,'metalloid',72.63,2.01,4,[2,8,18,4],'[Ar] 3d¹⁰ 4s² 4p²','[Ar] 3d¹⁰ 4s² 4p²','Group 14 metalloid semiconductor used in fiber optics.'],
    [33,'As','Arsenic','สารหนู',4,15,'metalloid',74.922,2.18,5,[2,8,18,5],'[Ar] 3d¹⁰ 4s² 4p³','[Ar] 3d¹⁰ 4s² 4p³','Group 15 metalloid; forms arsane (AsH₃).'],
    [34,'Se','Selenium','ซีลีเนียม',4,16,'nonmetal',78.971,2.55,6,[2,8,18,6],'[Ar] 3d¹⁰ 4s² 4p⁴','[Ar] 3d¹⁰ 4s² 4p⁴','Group 16 nonmetal essential in trace antioxidant enzymes.'],
    [35,'Br','Bromine','โบรมีน',4,17,'halogen',79.904,2.96,7,[2,8,18,7],'[Ar] 3d¹⁰ 4s² 4p⁵','[Ar] 3d¹⁰ 4s² 4p⁵','Only liquid nonmetal at room temp; orange Br₂ water tests for C=C alkenes!'],
    [36,'Kr','Krypton','คริปทอน',4,18,'noble',83.798,3.00,8,[2,8,18,8],'[Ar] 3d¹⁰ 4s² 4p⁶','[Ar] 3d¹⁰ 4s² 4p⁶','Noble gas used in high-speed camera flashes.'],
    [47,'Ag','Silver','เงิน',5,11,'trans',107.87,1.93,1,[2,8,18,18,1],'[Kr] 4d¹⁰ 5s¹','[Kr] 4d¹⁰ 5s¹','Forms Ag⁺; deposits the shiny silver mirror in Tollens’ aldehyde test!'],
    [50,'Sn','Tin','ดีบุก',5,14,'post',118.71,1.96,4,[2,8,18,18,4],'[Kr] 4d¹⁰ 5s² 5p²','[Kr] 4d¹⁰ 5s² 5p²','Forms Sn²⁺/Sn⁴⁺; used in electronics solder & bronze alloys.'],
    [53,'I','Iodine','ไอโอดีน',5,17,'halogen',126.90,2.66,7,[2,8,18,18,7],'[Kr] 4d¹⁰ 5s² 5p⁵','[Kr] 4d¹⁰ 5s² 5p⁵','Purple solid halogen; essential for thyroid hormones & great Sₙ2 leaving group.'],
    [54,'Xe','Xenon','ซีนอน',5,18,'noble',131.29,2.60,8,[2,8,18,18,8],'[Kr] 4d¹⁰ 5s² 5p⁶','[Kr] 4d¹⁰ 5s² 5p⁶','Heavy noble gas used in spacecraft ion thrusters.'],
    [56,'Ba','Barium','แบเรียม',6,2,'alkaline',137.33,0.89,2,[2,8,18,18,8,2],'[Xe] 6s²','[Xe] 6s²','Forms Ba²⁺; BaSO₄ is used as a medical X-ray contrast meal.'],
    [79,'Au','Gold','ทองคำ',6,11,'trans',196.97,2.54,1,[2,8,18,32,18,1],'[Xe] 4f¹⁴ 5d¹⁰ 6s¹','[Xe] 4f¹⁴ 5d¹⁰ 6s¹','Unreactive noble metal with high electrical conductivity.'],
    [80,'Hg','Mercury','ปรอท',6,12,'trans',200.59,2.00,2,[2,8,18,32,18,2],'[Xe] 4f¹⁴ 5d¹⁰ 6s²','[Xe] 4f¹⁴ 5d¹⁰ 6s²','Only metal that is liquid at room temperature.'],
    [82,'Pb','Lead','ตะกั่ว',6,14,'post',207.2,2.33,4,[2,8,18,32,18,4],'[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²','[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²','Dense post-transition metal used in car lead-acid batteries (with H₂SO₄).']
  ].map((e) => ({
    z:e[0], sym:e[1], name:e[2], th:e[3], r:e[4], c:e[5], fam:e[6],
    mass:e[7], en:e[8], val:e[9], shells:e[10], cfg:e[11], noble:e[12], note:e[13]
  }));

  const FAM_LABEL = {
    alkali:'Alkali Metal', alkaline:'Alkaline Earth', trans:'Transition Metal',
    post:'Post-Transition', metalloid:'Metalloid', nonmetal:'Reactive Nonmetal',
    halogen:'Halogen', noble:'Noble Gas'
  };

  const pState = {
    subject: 'organic',
    subTab: 'table',   // 'table' | 'bond'
    trend: 'family',   // 'family' | 'en' | 'val'
    selectedZ: 6,      // Carbon default
    bondA: 11,         // Na
    bondB: 17          // Cl
  };

  function elByZ(z) { return ELS.find((e) => e.z === Number(z)) || ELS[0]; }

  function renderBohrSVG(el) {
    const cx = 110, cy = 110, nS = el.shells.length;
    const isPaper = document.body.classList.contains('paper-theme');
    const ringCol = isPaper ? 'rgba(15,23,42,0.22)' : 'rgba(148,163,184,0.34)';
    const out = [
      `<circle cx="${cx}" cy="${cy}" r="18" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/>`,
      `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="13" font-weight="900" fill="#ffffff">${el.sym}</text>`
    ];
    el.shells.forEach((cnt, idx) => {
      const rad = 28 + idx * (74 / Math.max(1, nS));
      out.push(`<circle cx="${cx}" cy="${cy}" r="${rad.toFixed(1)}" fill="none" stroke="${ringCol}" stroke-width="1.3" stroke-dasharray="${idx === nS - 1 ? 'none' : '3 3'}"/>`);
      const isOuter = idx === nS - 1;
      const eCol = isOuter ? '#fbbf24' : '#38bdf8';
      const dots = [];
      for (let k = 0; k < cnt; k++) {
        const a = -Math.PI / 2 + (k * Math.PI * 2) / cnt;
        const ex = cx + Math.cos(a) * rad, ey = cy + Math.sin(a) * rad;
        dots.push(`<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${isOuter ? 4.2 : 3.1}" fill="${eCol}" stroke="#0f172a" stroke-width="0.9"/>`);
      }
      out.push(`<g class="bohr-orbit-grp ${idx % 2 ? 'rev' : ''}">${dots.join('')}</g>`);
    });
    return `<svg class="bohr-svg" viewBox="0 0 220 220">${out.join('')}</svg>`;
  }

  function renderBondVisual(a, b) {
    const isPaper = document.body.classList.contains('paper-theme');
    const txtCol = isPaper ? '#0f172a' : '#f8fafc';
    const hasEN = a.en !== null && b.en !== null;
    const dEN = hasEN ? Math.abs(a.en - b.en) : null;

    if (a.fam === 'noble' || b.fam === 'noble') {
      return {
        type: 'No Standard Bond (Noble Gas)',
        badge: 'Inert Octet',
        desc: `${a.fam === 'noble' ? a.name : b.name} already has a complete valence shell, so it does not readily gain, lose, or share electrons.`,
        svg: `<svg class="bond-visual-svg" viewBox="0 0 360 140"><circle cx="110" cy="70" r="28" fill="#4f46e5"/><text x="110" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="16">${a.sym}</text><circle cx="250" cy="70" r="28" fill="#4f46e5"/><text x="250" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="16">${b.sym}</text><text x="180" y="74" text-anchor="middle" fill="#94a3b8" font-size="13" font-weight="800">No Rxn</text></svg>`
      };
    }

    const isIonic = dEN !== null && dEN >= 1.7;
    const isPolar = dEN !== null && dEN >= 0.4 && dEN < 1.7;
    if (isIonic) {
      const donor = a.en < b.en ? a : b, acc = a.en < b.en ? b : a;
      const lose = Math.min(3, donor.shells[donor.shells.length - 1] || 1);
      return {
        type: `Ionic Bond — Electron Transfer (ΔEN = ${dEN.toFixed(2)})`,
        badge: '⚡ Ionic Transfer',
        desc: `${donor.name} (EN ${donor.en}) transfers ${lose} valence e⁻ to electronegative ${acc.name} (EN ${acc.en}), forming oppositely charged ions (${donor.sym}${lose > 1 ? lose : ''}⁺ and ${acc.sym}⁻) held by strong electrostatic attraction.`,
        svg: `<svg class="bond-visual-svg" viewBox="0 0 360 145">
          <defs><marker id="arrE" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24"/></marker></defs>
          <path d="M 118 44 Q 180 12 240 44" fill="none" stroke="#fbbf24" stroke-width="2.6" stroke-dasharray="5 4" marker-end="url(#arrE)"/>
          <text x="180" y="22" text-anchor="middle" fill="#fbbf24" font-size="11.5" font-weight="800">e⁻ Transfer →</text>
          <circle cx="96" cy="82" r="30" fill="#dc2626" stroke="#fca5a5" stroke-width="2"/>
          <text x="96" y="87" text-anchor="middle" fill="#fff" font-weight="900" font-size="16">${donor.sym}${lose > 1 ? lose : ''}⁺</text>
          <circle cx="264" cy="82" r="32" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/>
          <text x="264" y="87" text-anchor="middle" fill="#fff" font-weight="900" font-size="16">${acc.sym}⁻</text>
          <text x="180" y="92" text-anchor="middle" fill="${txtCol}" font-size="11" font-weight="700">Electrostatic Attraction</text>
        </svg>`
      };
    }

    const rich = a.en >= b.en ? a : b, poor = a.en >= b.en ? b : a;
    return {
      type: `${isPolar ? 'Polar Covalent' : 'Nonpolar Covalent'} — Electron Sharing (ΔEN = ${dEN !== null ? dEN.toFixed(2) : '0.00'})`,
      badge: isPolar ? '🧲 Polar Covalent' : '🤝 Nonpolar Covalent',
      desc: isPolar
        ? `${rich.name} (EN ${rich.en}) pulls the shared electron pair closer than ${poor.name} (EN ${poor.en}), creating partial charges (${poor.sym} δ⁺ — ${rich.sym} δ⁻).`
        : `${a.name} and ${b.name} have nearly equal electronegativity, so they share valence electrons evenly between both nuclei.`,
      svg: `<svg class="bond-visual-svg" viewBox="0 0 360 145">
        <circle cx="132" cy="76" r="46" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="1.6"/>
        <circle cx="228" cy="76" r="46" fill="rgba(16,185,129,0.12)" stroke="#10b981" stroke-width="1.6"/>
        <circle cx="132" cy="76" r="22" fill="#15803d" stroke="#86efac" stroke-width="2"/>
        <text x="132" y="81" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${poor.sym}</text>
        <circle cx="228" cy="76" r="22" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/>
        <text x="228" y="81" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${rich.sym}</text>
        <circle cx="${isPolar ? 190 : 180}" cy="68" r="4.5" fill="#fbbf24" stroke="#0f172a"/>
        <circle cx="${isPolar ? 190 : 180}" cy="84" r="4.5" fill="#fbbf24" stroke="#0f172a"/>
        ${isPolar ? `<text x="132" y="24" text-anchor="middle" fill="#38bdf8" font-size="12" font-weight="900">δ+</text><text x="228" y="24" text-anchor="middle" fill="#f87171" font-size="12" font-weight="900">δ−</text>` : `<text x="180" y="24" text-anchor="middle" fill="#34d399" font-size="11.5" font-weight="800">Equal Electron Sharing</text>`}
      </svg>`
    };
  }

  let genScreen = null;

  function renderPeriodicScreen() {
    if (!genScreen) return;
    const sel = elByZ(pState.selectedZ);

    let bodyHtml = '';
    if (pState.subTab === 'table') {
      const cells = ELS.map((e) => {
        let extraStyle = '', subVal = e.mass.toFixed(e.mass < 10 ? 2 : 1);
        if (pState.trend === 'en') {
          subVal = e.en !== null ? `EN ${e.en}` : '—';
          if (e.en !== null) {
            const alpha = Math.min(0.65, Math.max(0.12, (e.en - 0.7) / 3.5 * 0.65));
            extraStyle = `background:rgba(239,68,68,${alpha.toFixed(2)});border-color:rgba(248,113,113,0.75);`;
          }
        } else if (pState.trend === 'val') {
          subVal = `${e.val} e⁻`;
          const alpha = Math.min(0.62, 0.14 + (e.val / 8) * 0.48);
          extraStyle = `background:rgba(56,189,248,${alpha.toFixed(2)});border-color:rgba(56,189,248,0.75);`;
        }
        return `<div class="pt-cell ${pState.trend === 'family' ? 'fam-' + e.fam : ''} ${e.z === sel.z ? 'selected' : ''}"
          style="grid-row:${e.r};grid-column:${e.c};${extraStyle}" data-z="${e.z}">
          <span class="pt-num">${e.z}</span>
          <span class="pt-sym">${e.sym}</span>
          <span class="pt-sub">${subVal}</span>
        </div>`;
      }).join('');

      bodyHtml = `
        <div class="pt-scroll"><div class="pt-grid">${cells}</div></div>
        <div class="pt-detail-grid">
          <div class="bohr-card">
            <span class="card-title">⚛️ Bohr Shell Model</span>
            ${renderBohrSVG(sel)}
            <span class="hint-text">Shells: <b>${sel.shells.join(' – ')}</b> (Gold = Valence e⁻)</span>
          </div>
          <div class="pt-info-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div>
                <h3 style="margin:0;font-size:18px;">${sel.z}. ${sel.name} (${sel.sym}) <span class="th-lbl">• ${sel.th}</span></h3>
                <span class="fg-pill" style="margin-top:4px;">${FAM_LABEL[sel.fam] || sel.fam}</span>
              </div>
              <span style="font-family:var(--font-mono);font-size:13px;font-weight:800;color:var(--muted);">${sel.mass} g/mol</span>
            </div>
            <div class="pt-config-box">e⁻ Config: ${sel.cfg} &nbsp;|&nbsp; Short: ${sel.noble}</div>
            <div class="math-grid">
              <div class="stat-tile"><span class="stat-k">Valence e⁻</span><span class="stat-v">${sel.val}</span></div>
              <div class="stat-tile"><span class="stat-k">Electronegativity</span><span class="stat-v">${sel.en ?? '—'}</span></div>
              <div class="stat-tile"><span class="stat-k">Shells (Period)</span><span class="stat-v">${sel.shells.length}</span></div>
            </div>
            <p style="margin:0;font-size:12.5px;line-height:1.45;color:var(--text);">💡 ${sel.note}</p>
          </div>
        </div>`;
    } else {
      const elA = elByZ(pState.bondA), elB = elByZ(pState.bondB);
      const res = renderBondVisual(elA, elB);
      const optsA = ELS.map((e) => `<option value="${e.z}" ${e.z === elA.z ? 'selected' : ''}>${e.z}. ${e.sym} — ${e.name} (EN ${e.en ?? '—'})</option>`).join('');
      const optsB = ELS.map((e) => `<option value="${e.z}" ${e.z === elB.z ? 'selected' : ''}>${e.z}. ${e.sym} — ${e.name} (EN ${e.en ?? '—'})</option>`).join('');
      bodyHtml = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚡ Electron Transfer &amp; Bonding Simulator</span>
            <span class="fg-pill">${res.badge}</span>
          </div>
          <div class="bond-lab-grid">
            <div class="formula-box"><span class="formula-label">Atom A</span><select id="ptBondSelA" class="ctrl-select" style="max-width:none;">${optsA}</select></div>
            <div class="formula-box"><span class="formula-label">Atom B</span><select id="ptBondSelB" class="ctrl-select" style="max-width:none;">${optsB}</select></div>
          </div>
          <div class="bond-result-box">
            <div style="font-size:14px;font-weight:800;color:var(--accent);">${res.type}</div>
            ${res.svg}
            <p style="margin:0;font-size:12.5px;line-height:1.45;">${res.desc}</p>
          </div>
        </div>`;
    }

    genScreen.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${pState.subTab === 'table' ? 'active' : ''}" data-pttab="table">⚛️ Periodic Table &amp; Bohr</button>
          <button type="button" class="btn sm ${pState.subTab === 'bond' ? 'active' : ''}" data-pttab="bond">⚡ Electron Transfer Lab</button>
        </div>
        ${pState.subTab === 'table' ? `<div class="pt-tab-group">
          <span class="hint-text">Color by:</span>
          <button type="button" class="btn xs ${pState.trend === 'family' ? 'active' : ''}" data-pttrend="family">Family</button>
          <button type="button" class="btn xs ${pState.trend === 'en' ? 'active' : ''}" data-pttrend="en">🌡️ EN</button>
          <button type="button" class="btn xs ${pState.trend === 'val' ? 'active' : ''}" data-pttrend="val">Valence e⁻</button>
        </div>` : ''}
      </div>
      ${bodyHtml}`;
  }

  function setSubject(subj) {
    pState.subject = subj;
    const isOrg = subj === 'organic';
    document.querySelectorAll('.subj-btn').forEach((b) => b.classList.toggle('active', b.dataset.subj === subj));

    // Toggle Organic Lab UI vs General Chemistry Screen cleanly
    const orgEls = [
      document.querySelector('.mode-tabs'),
      document.getElementById('subbar'),
      document.getElementById('stampBar'),
      document.getElementById('mainWorkspace'),
      document.getElementById('reactScreen'),
      document.getElementById('quizScreen')
    ];
    orgEls.forEach((el) => {
      if (!el) return;
      if (!isOrg) {
        if (el.dataset.prevDisp === undefined) el.dataset.prevDisp = el.style.display;
        el.style.display = 'none';
      } else {
        el.style.display = el.dataset.prevDisp || '';
        delete el.dataset.prevDisp;
      }
    });

    if (genScreen) {
      genScreen.classList.toggle('show', !isOrg);
      if (!isOrg) renderPeriodicScreen();
    }
  }

  function mountSubjectSwitcher() {
    const shell = document.querySelector('.app-shell');
    const topbar = document.querySelector('.topbar');
    if (!shell || !topbar) return;

    const bar = document.createElement('div');
    bar.className = 'subject-bar';
    bar.innerHTML = `
      <div class="subject-pills">
        <button type="button" class="subj-btn active" data-subj="organic">🧪 Organic Lab <span class="th-lbl">เคมีอินทรีย์</span></button>
        <button type="button" class="subj-btn" data-subj="periodic">⚛️ Atoms &amp; Periodic <span class="th-lbl">อะตอมและตารางธาตุ</span></button>
      </div>
      <span class="hint-text" style="font-size:11px;">More subjects coming soon (Moles, Energy, Acid–Base)</span>`;
    shell.insertBefore(bar, topbar);

    genScreen = document.createElement('section');
    genScreen.id = 'genChemScreen';
    genScreen.className = 'genchem-screen';
    shell.appendChild(genScreen);

    bar.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-subj]');
      if (btn && btn.dataset.subj !== pState.subject) setSubject(btn.dataset.subj);
    });

    genScreen.addEventListener('click', (ev) => {
      const cell = ev.target.closest('[data-z]');
      if (cell) { pState.selectedZ = Number(cell.dataset.z); renderPeriodicScreen(); return; }
      const tab = ev.target.closest('[data-pttab]');
      if (tab) { pState.subTab = tab.dataset.pttab; renderPeriodicScreen(); return; }
      const tr = ev.target.closest('[data-pttrend]');
      if (tr) { pState.trend = tr.dataset.pttrend; renderPeriodicScreen(); return; }
    });

    genScreen.addEventListener('change', (ev) => {
      if (ev.target.id === 'ptBondSelA') { pState.bondA = Number(ev.target.value); renderPeriodicScreen(); }
      else if (ev.target.id === 'ptBondSelB') { pState.bondB = Number(ev.target.value); renderPeriodicScreen(); }
    });
  }

  window.addEventListener('DOMContentLoaded', mountSubjectSwitcher);
  global.ChemPeriodic = { setSubject, version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);