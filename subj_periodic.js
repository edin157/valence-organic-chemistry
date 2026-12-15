/**
 * subj_periodic.js v2.1 — Pre-Organic Foundation #1: Periodic Table, Bohr Shells, Orbital Boxes & Bonding
 * Registers cleanly via ChemSubjects (order: 10). 100% offline & Paper/Dark theme aware.
 * Upgrades in v2.1:
 *  - Live Paper/Dark theme observer so Bohr, Bonding & Periodic heatmap refresh immediately on theme toggle
 *  - Proper superscript ion charges (Mg²⁺, Al³⁺, O²⁻) in Electron Transfer Lab
 *  - Keyboard accessibility (tabindex + Enter/Space) on Periodic Table element cells
 */
(function (global) {
  'use strict';

  function toSub(n) {
    const s = '₀₁₂₃₄₅₆₇₈₉';
    return String(n).split('').map((c) => s[Number(c)] || c).join('');
  }
  function toSup(n) {
    const s = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    return String(n).split('').map((c) => s[Number(c)] || c).join('');
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  // [Z, sym, name, th, row, col, fam, mass, en, radiusPm, shells, cfg, nobleCfg, bondsOrIon, ionQ, note]
  const ELS = [
    [1,'H','Hydrogen','ไฮโดรเจน',1,1,'nonmetal',1.008,2.20,53,[1],'1s¹','1s¹','1 bond (H⁺/H⁻)',1,'Lightest element; forms 1 covalent bond (or H⁺ acid proton / H⁻ hydride).'],
    [2,'He','Helium','ฮีเลียม',1,18,'noble',4.003,null,31,[2],'1s²','1s²','0 (Inert)',0,'Full 1s² duet shell — chemically inert noble gas.'],
    [3,'Li','Lithium','ลิเทียม',2,1,'alkali',6.94,0.98,167,[2,1],'1s² 2s¹','[He] 2s¹','Li⁺',1,'Loses 1e⁻ easily to form Li⁺; used in batteries & organolithium (RLi) bases.'],
    [4,'Be','Beryllium','เบริลเลียม',2,2,'alkaline',9.012,1.57,112,[2,2],'1s² 2s²','[He] 2s²','Be²⁺ / 2 bonds',2,'Small Group 2 metal; forms linear sp covalent compounds like BeCl₂.'],
    [5,'B','Boron','โบรอน',2,13,'metalloid',10.81,2.04,87,[2,3],'1s² 2s² 2p¹','[He] 2s² 2p¹','3 bonds (BH₄⁻)',3,'Electron-deficient Lewis acid (BH₃, BF₃); accepts e⁻ pairs into its empty p-orbital.'],
    [6,'C','Carbon','คาร์บอน',2,14,'nonmetal',12.011,2.55,67,[2,4],'1s² 2s² 2p²','[He] 2s² 2p²','4 bonds',0,'Backbone of all organic chemistry — promotes 2s→2p to form 4 strong covalent bonds!'],
    [7,'N','Nitrogen','ไนโตรเจน',2,15,'nonmetal',14.007,3.04,56,[2,5],'1s² 2s² 2p³','[He] 2s² 2p³','3 bonds + 1 LP',-3,'Forms 3 bonds + 1 basic lone pair (amines, amides, pyridine, NH₃) or 4 bonds in NH₄⁺.'],
    [8,'O','Oxygen','ออกซิเจน',2,16,'nonmetal',15.999,3.44,48,[2,6],'1s² 2s² 2p⁴','[He] 2s² 2p⁴','2 bonds + 2 LP',-2,'Highly electronegative; forms 2 bonds + 2 lone pairs (H₂O, –OH, C=O) and H-bonds.'],
    [9,'F','Fluorine','ฟลูออรีน',2,17,'halogen',18.998,3.98,42,[2,7],'1s² 2s² 2p⁵','[He] 2s² 2p⁵','1 bond / F⁻',-1,'Highest EN (3.98) & smallest halogen — strongly pulls electrons by induction (CF₃COOH).'],
    [10,'Ne','Neon','นีออน',2,18,'noble',20.18,null,38,[2,8],'1s² 2s² 2p⁶','[He] 2s² 2p⁶','0 (Inert)',0,'Complete octet (8 valence e⁻); glows bright red-orange in neon signs.'],
    [11,'Na','Sodium','โซเดียม',3,1,'alkali',22.99,0.93,190,[2,8,1],'1s² 2s² 2p⁶ 3s¹','[Ne] 3s¹','Na⁺',1,'Reactive alkali metal; transfers 1e⁻ to Cl to make table salt (NaCl) & NaOH base.'],
    [12,'Mg','Magnesium','แมกนีเซียม',3,2,'alkaline',24.305,1.31,145,[2,8,2],'1s² 2s² 2p⁶ 3s²','[Ne] 3s²','Mg²⁺',2,'Loses 2e⁻ → Mg²⁺; central atom in chlorophyll & key to Grignard reagents (RMgBr).'],
    [13,'Al','Aluminium','อะลูมิเนียม',3,13,'post',26.982,1.61,118,[2,8,3],'1s² 2s² 2p⁶ 3s² 3p¹','[Ne] 3s² 3p¹','Al³⁺',3,'Forms Al³⁺ ions and strong Lewis-acid catalyst AlCl₃ (Friedel–Crafts reactions).'],
    [14,'Si','Silicon','ซิลิคอน',3,14,'metalloid',28.085,1.90,111,[2,8,4],'1s² 2s² 2p⁶ 3s² 3p²','[Ne] 3s² 3p²','4 bonds',0,'Semiconductor in microchips; forms 4 tetrahedral bonds like carbon (SiH₄, SiO₂).'],
    [15,'P','Phosphorus','ฟอสฟอรัส',3,15,'nonmetal',30.974,2.19,98,[2,8,5],'1s² 2s² 2p⁶ 3s² 3p³','[Ne] 3s² 3p³','3 or 5 bonds',-3,'Forms 3 bonds (PH₃) or expanded 5 bonds (H₃PO₄, ATP, DNA phosphate backbone).'],
    [16,'S','Sulfur','กำมะถัน',3,16,'nonmetal',32.06,2.58,88,[2,8,6],'1s² 2s² 2p⁶ 3s² 3p⁴','[Ne] 3s² 3p⁴','2 or 6 bonds',-2,'Larger & more polarizable than O; forms thiols (–SH), H₂S, and expanded H₂SO₄.'],
    [17,'Cl','Chlorine','คลอรีน',3,17,'halogen',35.45,3.16,79,[2,8,7],'1s² 2s² 2p⁶ 3s² 3p⁵','[Ne] 3s² 3p⁵','1 bond / Cl⁻',-1,'Gains 1e⁻ → Cl⁻ in ionic salts or forms 1 covalent bond (PVC, HCl, haloalkanes).'],
    [18,'Ar','Argon','อาร์กอน',3,18,'noble',39.948,null,71,[2,8,8],'1s² 2s² 2p⁶ 3s² 3p⁶','[Ne] 3s² 3p⁶','0 (Inert)',0,'Inert noble gas (~0.93% of Earth’s atmosphere); used as an oxygen-free lab blanket.'],
    [19,'K','Potassium','โพแทสเซียม',4,1,'alkali',39.098,0.82,243,[2,8,8,1],'[Ar] 4s¹','[Ar] 4s¹','K⁺',1,'Essential nerve-signal ion (K⁺) and counter-ion in KMnO₄ & KOH reagents.'],
    [20,'Ca','Calcium','แคลเซียม',4,2,'alkaline',40.078,1.00,194,[2,8,8,2],'[Ar] 4s²','[Ar] 4s²','Ca²⁺',2,'Loses 2e⁻ → Ca²⁺; builds bones, teeth, and chalk/limestone (CaCO₃).'],
    [21,'Sc','Scandium','สแกนเดียม',4,3,'trans',44.956,1.36,184,[2,8,9,2],'[Ar] 3d¹ 4s²','[Ar] 3d¹ 4s²','Sc³⁺',3,'First 3d transition metal; loses 4s² + 3d¹ to form colorless Sc³⁺.'],
    [22,'Ti','Titanium','ไทเทเนียม',4,4,'trans',47.867,1.54,176,[2,8,10,2],'[Ar] 3d² 4s²','[Ar] 3d² 4s²','Ti⁴⁺ / Ti³⁺',4,'Strong, corrosion-resistant metal; TiO₂ is bright white pigment & sunscreen filter.'],
    [23,'V','Vanadium','วาเนเดียม',4,5,'trans',50.942,1.63,171,[2,8,11,2],'[Ar] 3d³ 4s²','[Ar] 3d³ 4s²','V²⁺ to V⁵⁺',3,'Famous for vivid rainbow oxidation states (+2 violet, +3 green, +4 blue, +5 yellow).'],
    [24,'Cr','Chromium','โครเมียม',4,6,'trans',51.996,1.66,166,[2,8,13,1],'[Ar] 3d⁵ 4s¹','[Ar] 3d⁵ 4s¹','Cr³⁺ / Cr⁶⁺',3,'Exam exception! Promotes 1 4s e⁻ for a stable half-filled 3d⁵ subshell (6 unpaired e⁻).'],
    [25,'Mn','Manganese','แมงกานีส',4,7,'trans',54.938,1.55,161,[2,8,13,2],'[Ar] 3d⁵ 4s²','[Ar] 3d⁵ 4s²','Mn²⁺ / Mn⁷⁺',2,'Core metal in purple KMnO₄ (+7) oxidizer used in Baeyer’s alkene test!'],
    [26,'Fe','Iron','เหล็ก',4,8,'trans',55.845,1.83,156,[2,8,14,2],'[Ar] 3d⁶ 4s²','[Ar] 3d⁶ 4s²','Fe²⁺ / Fe³⁺',3,'Carries O₂ in hemoglobin & catalyzes benzene halogenation (FeCl₃ / FeBr₃).'],
    [27,'Co','Cobalt','โคบอลต์',4,9,'trans',58.933,1.88,152,[2,8,15,2],'[Ar] 3d⁷ 4s²','[Ar] 3d⁷ 4s²','Co²⁺ / Co³⁺',2,'Found at the center of Vitamin B₁₂ and in lithium-ion battery cathodes.'],
    [28,'Ni','Nickel','นิกเกิล',4,10,'trans',58.693,1.91,149,[2,8,16,2],'[Ar] 3d⁸ 4s²','[Ar] 3d⁸ 4s²','Ni²⁺',2,'Classic metal catalyst for alkene hydrogenation (C=C + H₂ → C–C).'],
    [29,'Cu','Copper','ทองแดง',4,11,'trans',63.546,1.90,145,[2,8,18,1],'[Ar] 3d¹⁰ 4s¹','[Ar] 3d¹⁰ 4s¹','Cu⁺ / Cu²⁺',2,'Exam exception! Promotes 1 4s e⁻ for a stable full 3d¹⁰ subshell; used in Benedict’s test.'],
    [30,'Zn','Zinc','สังกะสี',4,12,'trans',65.38,1.65,142,[2,8,18,2],'[Ar] 3d¹⁰ 4s²','[Ar] 3d¹⁰ 4s²','Zn²⁺',2,'Always forms Zn²⁺ (full 3d¹⁰); used in galvanizing steel & ozonolysis workup (Zn/H₂O).'],
    [31,'Ga','Gallium','แกลเลียม',4,13,'post',69.723,1.81,136,[2,8,18,3],'[Ar] 3d¹⁰ 4s² 4p¹','[Ar] 3d¹⁰ 4s² 4p¹','Ga³⁺',3,'Soft metal that melts right in your hand (MP 29.8 °C)!'],
    [32,'Ge','Germanium','เจอร์เมเนียม',4,14,'metalloid',72.63,2.01,125,[2,8,18,4],'[Ar] 3d¹⁰ 4s² 4p²','[Ar] 3d¹⁰ 4s² 4p²','4 bonds',0,'Group 14 metalloid semiconductor used in fiber optics and infrared lenses.'],
    [33,'As','Arsenic','สารหนู',4,15,'metalloid',74.922,2.18,114,[2,8,18,5],'[Ar] 3d¹⁰ 4s² 4p³','[Ar] 3d¹⁰ 4s² 4p³','3 or 5 bonds',-3,'Group 15 metalloid; forms arsane (AsH₃) and GaAs semiconductors.'],
    [34,'Se','Selenium','ซีลีเนียม',4,16,'nonmetal',78.971,2.55,103,[2,8,18,6],'[Ar] 3d¹⁰ 4s² 4p⁴','[Ar] 3d¹⁰ 4s² 4p⁴','2 bonds',-2,'Group 16 nonmetal essential in trace antioxidant enzymes.'],
    [35,'Br','Bromine','โบรมีน',4,17,'halogen',79.904,2.96,94,[2,8,18,7],'[Ar] 3d¹⁰ 4s² 4p⁵','[Ar] 3d¹⁰ 4s² 4p⁵','1 bond / Br⁻',-1,'Only liquid nonmetal at room temp; orange Br₂ water decolorizes on C=C alkenes!'],
    [36,'Kr','Krypton','คริปทอน',4,18,'noble',83.798,3.00,88,[2,8,18,8],'[Ar] 3d¹⁰ 4s² 4p⁶','[Ar] 3d¹⁰ 4s² 4p⁶','0 (Rare KrF₂)',0,'Noble gas used in high-speed camera flashes.'],
    [47,'Ag','Silver','เงิน',5,11,'trans',107.87,1.93,165,[2,8,18,18,1],'[Kr] 4d¹⁰ 5s¹','[Kr] 4d¹⁰ 5s¹','Ag⁺',1,'Forms Ag⁺; deposits the shiny silver mirror in Tollens’ aldehyde test!'],
    [50,'Sn','Tin','ดีบุก',5,14,'post',118.71,1.96,145,[2,8,18,18,4],'[Kr] 4d¹⁰ 5s² 5p²','[Kr] 4d¹⁰ 5s² 5p²','Sn²⁺ / Sn⁴⁺',2,'Forms Sn²⁺/Sn⁴⁺; used in electronics solder & reducing nitrobenzene to aniline (Sn/HCl).'],
    [53,'I','Iodine','ไอโอดีน',5,17,'halogen',126.90,2.66,115,[2,8,18,18,7],'[Kr] 4d¹⁰ 5s² 5p⁵','[Kr] 4d¹⁰ 5s² 5p⁵','1 bond / I⁻',-1,'Large, polarizable halogen (115 pm vs F 42 pm) — top Sₙ2 leaving group & nucleophile!'],
    [54,'Xe','Xenon','ซีนอน',5,18,'noble',131.29,2.60,108,[2,8,18,18,8],'[Kr] 4d¹⁰ 5s² 5p⁶','[Kr] 4d¹⁰ 5s² 5p⁶','0 (XeF₄)',0,'Heavy noble gas used in spacecraft ion thrusters; forms square planar XeF₄.'],
    [56,'Ba','Barium','แบเรียม',6,2,'alkaline',137.33,0.89,253,[2,8,18,18,8,2],'[Xe] 6s²','[Xe] 6s²','Ba²⁺',2,'Large Group 2 metal; insoluble BaSO₄ is used as a medical X-ray contrast meal.'],
    [79,'Au','Gold','ทองคำ',6,11,'trans',196.97,2.54,174,[2,8,18,32,18,1],'[Xe] 4f¹⁴ 5d¹⁰ 6s¹','[Xe] 4f¹⁴ 5d¹⁰ 6s¹','Au⁺ / Au³⁺',1,'Unreactive noble metal with high electrical conductivity.'],
    [80,'Hg','Mercury','ปรอท',6,12,'trans',200.59,2.00,171,[2,8,18,32,18,2],'[Xe] 4f¹⁴ 5d¹⁰ 6s²','[Xe] 4f¹⁴ 5d¹⁰ 6s²','Hg²⁺',2,'Only metal that is liquid at room temperature.'],
    [82,'Pb','Lead','ตะกั่ว',6,14,'post',207.2,2.33,154,[2,8,18,32,18,4],'[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²','[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²','Pb²⁺ / Pb⁴⁺',2,'Dense post-transition metal used in car lead-acid batteries (with H₂SO₄).']
  ].map((e) => ({
    z:e[0], sym:e[1], name:e[2], th:e[3], r:e[4], c:e[5], fam:e[6],
    mass:e[7], en:e[8], radius:e[9], shells:e[10], outer:e[10][e[10].length - 1],
    cfg:e[11], noble:e[12], bonds:e[13], ionQ:e[14], note:e[15]
  }));

  const FAM_LABEL = {
    alkali:'Alkali Metal', alkaline:'Alkaline Earth', trans:'Transition Metal',
    post:'Post-Transition', metalloid:'Metalloid', nonmetal:'Reactive Nonmetal',
    halogen:'Halogen', noble:'Noble Gas'
  };

  const HEAVY_ORBITALS = {
    47: { core:'[Kr]', subs:[{ l:'5s', b:1, e:1 }, { l:'4d', b:5, e:10 }] },
    50: { core:'[Kr]', subs:[{ l:'5s', b:1, e:2 }, { l:'4d', b:5, e:10 }, { l:'5p', b:3, e:2 }] },
    53: { core:'[Kr]', subs:[{ l:'5s', b:1, e:2 }, { l:'4d', b:5, e:10 }, { l:'5p', b:3, e:5 }] },
    54: { core:'[Kr]', subs:[{ l:'5s', b:1, e:2 }, { l:'4d', b:5, e:10 }, { l:'5p', b:3, e:6 }] },
    56: { core:'[Xe]', subs:[{ l:'6s', b:1, e:2 }] },
    79: { core:'[Xe] 4f¹⁴', subs:[{ l:'6s', b:1, e:1 }, { l:'5d', b:5, e:10 }] },
    80: { core:'[Xe] 4f¹⁴', subs:[{ l:'6s', b:1, e:2 }, { l:'5d', b:5, e:10 }] },
    82: { core:'[Xe] 4f¹⁴', subs:[{ l:'6s', b:1, e:2 }, { l:'5d', b:5, e:10 }, { l:'6p', b:3, e:2 }] }
  };

  const pState = {
    subTab: 'table',    // 'table' | 'orbitals' | 'bond'
    trend: 'family',    // 'family' | 'en' | 'radius' | 'outer'
    selectedZ: 6,       // Carbon default
    carbonPromoted: false,
    bondA: 11,          // Na
    bondB: 17           // Cl
  };

  let screenEl = null;

  function elByZ(z) { return ELS.find((e) => e.z === Number(z)) || ELS[0]; }

  function buildOrbitalData(el, promotedC) {
    if (el.z === 6 && promotedC) {
      return {
        core: '',
        subs: [
          { l:'1s', b:1, e:2 },
          { l:'sp³ (4 Equal Hybrids)', b:4, e:4, highlight:true }
        ],
        unpaired: 4,
        summary: 'Promoted & Hybridized Carbon (sp³): 4 unpaired electrons → explains why Carbon ALWAYS forms 4 equal covalent bonds (109.5° tetrahedral in CH₄)!'
      };
    }

    if (HEAVY_ORBITALS[el.z]) {
      const h = HEAVY_ORBITALS[el.z];
      let unpaired = 0;
      h.subs.forEach((s) => { unpaired += s.e <= s.b ? s.e : Math.max(0, 2 * s.b - s.e); });
      return {
        core: h.core,
        subs: h.subs,
        unpaired,
        summary: `Valence subshells beyond ${h.core}: ${unpaired} unpaired electron${unpaired === 1 ? '' : 's'}.`
      };
    }

    const order = [
      { l:'1s', b:1 }, { l:'2s', b:1 }, { l:'2p', b:3 },
      { l:'3s', b:1 }, { l:'3p', b:3 }, { l:'4s', b:1 },
      { l:'3d', b:5 }, { l:'4p', b:3 }
    ];
    let rem = el.z;
    const subs = [];
    for (const o of order) {
      if (rem <= 0) break;
      const take = Math.min(rem, o.b * 2);
      subs.push({ l: o.l, b: o.b, e: take });
      rem -= take;
    }
    if (el.z === 24) {
      const s4 = subs.find((x) => x.l === '4s'), d3 = subs.find((x) => x.l === '3d');
      if (s4 && d3) { s4.e = 1; d3.e = 5; d3.highlight = true; }
    } else if (el.z === 29) {
      const s4 = subs.find((x) => x.l === '4s'), d3 = subs.find((x) => x.l === '3d');
      if (s4 && d3) { s4.e = 1; d3.e = 10; d3.highlight = true; }
    }

    let unpaired = 0;
    subs.forEach((s) => { unpaired += s.e <= s.b ? s.e : Math.max(0, 2 * s.b - s.e); });
    const summary =
      el.z === 6 ? 'Ground-state Carbon (2s² 2p²) has only 2 unpaired e⁻! Tap "Promote to sp³" to see how Carbon unlocks 4 covalent bonds.' :
      el.z === 24 ? 'Chromium Exception: 1 electron shifts from 4s → 3d to reach a half-filled 3d⁵ subshell (6 unpaired e⁻ — strongly paramagnetic!).' :
      el.z === 29 ? 'Copper Exception: 1 electron shifts from 4s → 3d to reach a completely full 3d¹⁰ subshell (1 unpaired 4s e⁻).' :
      `Hund’s Rule fills empty orbitals with parallel spins (↑) before pairing (↑↓). Unpaired electrons: ${unpaired}.`;

    return { core: '', subs, unpaired, summary };
  }

  function renderOrbitalBoxesHTML(orb) {
    const coreBadge = orb.core
      ? `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;"><div style="padding:7px 10px;border-radius:7px;border:1.5px dashed var(--ui-border-strong);font-family:var(--font-mono);font-weight:800;font-size:12px;color:var(--muted);">${orb.core}</div><span style="font-size:10px;color:var(--muted);">Core</span></div>`
      : '';

    const groups = orb.subs.map((s) => {
      const boxes = [];
      for (let i = 0; i < s.b; i++) {
        const hasUp = s.e > i;
        const hasDn = s.e > s.b + i;
        const borderCol = s.highlight ? '#10b981' : hasUp ? 'var(--accent)' : 'var(--ui-border)';
        const bg = s.highlight ? 'rgba(16,185,129,0.16)' : hasUp ? 'rgba(56,189,248,0.10)' : 'var(--panel-deep)';
        boxes.push(`<div style="width:32px;height:32px;border-radius:6px;border:1.5px solid ${borderCol};background:${bg};display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:900;letter-spacing:-2px;">
          ${hasUp ? '<span style="color:#38bdf8;">↑</span>' : ''}${hasDn ? '<span style="color:#f59e0b;">↓</span>' : ''}
        </div>`);
      }
      return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
        <div style="display:flex;gap:3px;">${boxes.join('')}</div>
        <span style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:${s.highlight ? '#10b981' : 'var(--muted)'};">${s.l}</span>
      </div>`;
    }).join('');

    return `<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;padding:10px 6px;">${coreBadge}${groups}</div>`;
  }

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
        desc: `${a.fam === 'noble' ? a.name : b.name} already has a complete valence shell, so it does not readily gain, lose, or share electrons under standard conditions.`,
        svg: `<svg class="bond-visual-svg" viewBox="0 0 360 140"><circle cx="110" cy="70" r="28" fill="#4f46e5"/><text x="110" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="16">${a.sym}</text><circle cx="250" cy="70" r="28" fill="#4f46e5"/><text x="250" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="16">${b.sym}</text><text x="180" y="74" text-anchor="middle" fill="#94a3b8" font-size="13" font-weight="800">No Rxn</text></svg>`
      };
    }

    const isMetalFam = (f) => f === 'alkali' || f === 'alkaline' || f === 'trans' || f === 'post';
    const bothMetals = isMetalFam(a.fam) && isMetalFam(b.fam);
    if (bothMetals) {
      return {
        type: `Metallic Bonding / Alloy (${a.sym} + ${b.sym})`,
        badge: '⚙️ Metallic Sea',
        desc: `Both ${a.name} and ${b.name} are metals with low electronegativity — their valence electrons delocalize into a shared "electron sea" that conducts electricity and heat.`,
        svg: `<svg class="bond-visual-svg" viewBox="0 0 360 140"><rect x="46" y="34" width="268" height="72" rx="18" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" stroke-dasharray="5 4"/><circle cx="115" cy="70" r="24" fill="#ca8a04"/><text x="115" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="14">${a.sym}⁺</text><circle cx="245" cy="70" r="24" fill="#ca8a04"/><text x="245" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="14">${b.sym}⁺</text><text x="180" y="74" text-anchor="middle" fill="#38bdf8" font-size="11.5" font-weight="800">Delocalized e⁻ Sea</text></svg>`
      };
    }

    const isIonic = (dEN !== null && dEN >= 1.7) || (isMetalFam(a.fam) !== isMetalFam(b.fam) && dEN !== null && dEN >= 1.5);
    const isPolar = dEN !== null && dEN >= 0.4 && !isIonic;

    if (isIonic) {
      const donor = a.en < b.en ? a : b;
      const acc = a.en < b.en ? b : a;
      const lose = donor.ionQ > 0 ? Math.min(3, donor.ionQ) : Math.max(1, Math.min(3, donor.outer));
      const gain = acc.z === 1 ? 1 : (acc.ionQ < 0 ? Math.abs(acc.ionQ) : Math.max(1, Math.min(3, 8 - acc.outer)));
      const g = gcd(lose, gain);
      const nDonor = gain / g;
      const nAcc = lose / g;
      const formula = `${donor.sym}${nDonor > 1 ? toSub(nDonor) : ''}${acc.sym}${nAcc > 1 ? toSub(nAcc) : ''}`;
      const catLbl = `${donor.sym}${lose > 1 ? toSup(lose) : ''}⁺`;
      const anLbl = `${acc.sym}${gain > 1 ? toSup(gain) : ''}⁻`;

      return {
        type: `Ionic Bond → ${formula} (ΔEN = ${dEN.toFixed(2)})`,
        badge: '⚡ Ionic Transfer',
        desc: `${donor.name} (EN ${donor.en}) loses ${lose}e⁻ → ${catLbl}, while ${acc.name} (EN ${acc.en}) gains ${gain}e⁻ → ${anLbl}. Balancing charges gives ${nDonor > 1 ? nDonor + ' ' : ''}${catLbl} + ${nAcc > 1 ? nAcc + ' ' : ''}${anLbl} → ${formula}.`,
        svg: `<svg class="bond-visual-svg" viewBox="0 0 360 145">
          <defs><marker id="arrE" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24"/></marker></defs>
          <path d="M 118 44 Q 180 12 240 44" fill="none" stroke="#fbbf24" stroke-width="2.6" stroke-dasharray="5 4" marker-end="url(#arrE)"/>
          <text x="180" y="22" text-anchor="middle" fill="#fbbf24" font-size="11.5" font-weight="800">Transfers ${lose * nDonor}e⁻ → Formula: ${formula}</text>
          <circle cx="96" cy="84" r="30" fill="#dc2626" stroke="#fca5a5" stroke-width="2"/>
          <text x="96" y="89" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${nDonor > 1 ? nDonor + '× ' : ''}${catLbl}</text>
          <circle cx="264" cy="84" r="32" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/>
          <text x="264" y="89" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${nAcc > 1 ? nAcc + '× ' : ''}${anLbl}</text>
          <text x="180" y="92" text-anchor="middle" fill="${txtCol}" font-size="11" font-weight="700">Electrostatic Lattice</text>
        </svg>`
      };
    }

    const rich = a.en >= b.en ? a : b;
    const poor = a.en >= b.en ? b : a;
    return {
      type: `${isPolar ? 'Polar Covalent' : 'Nonpolar Covalent'} — Electron Sharing (ΔEN = ${dEN !== null ? dEN.toFixed(2) : '0.00'})`,
      badge: isPolar ? '🧲 Polar Covalent' : '🤝 Nonpolar Covalent',
      desc: isPolar
        ? `${rich.name} (EN ${rich.en}) pulls the shared bonding pair closer than ${poor.name} (EN ${poor.en}), creating a polar bond (${poor.sym} δ⁺ — ${rich.sym} δ⁻).`
        : `${a.name} (EN ${a.en}) and ${b.name} (EN ${b.en}) have ΔEN < 0.4, so they share electrons nearly evenly — just like nonpolar C–C and C–H bonds in alkanes!`,
      svg: `<svg class="bond-visual-svg" viewBox="0 0 360 145">
        <circle cx="132" cy="76" r="46" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="1.6"/>
        <circle cx="228" cy="76" r="46" fill="rgba(16,185,129,0.12)" stroke="#10b981" stroke-width="1.6"/>
        <circle cx="132" cy="76" r="22" fill="#15803d" stroke="#86efac" stroke-width="2"/>
        <text x="132" y="81" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${poor.sym}</text>
        <circle cx="228" cy="76" r="22" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/>
        <text x="228" y="81" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${rich.sym}</text>
        <circle cx="${isPolar ? 192 : 180}" cy="68" r="4.5" fill="#fbbf24" stroke="#0f172a"/>
        <circle cx="${isPolar ? 192 : 180}" cy="84" r="4.5" fill="#fbbf24" stroke="#0f172a"/>
        ${isPolar ? `<text x="132" y="24" text-anchor="middle" fill="#38bdf8" font-size="12" font-weight="900">δ+ (Electrophilic)</text><text x="228" y="24" text-anchor="middle" fill="#f87171" font-size="12" font-weight="900">δ− (e⁻ Rich)</text>` : `<text x="180" y="24" text-anchor="middle" fill="#34d399" font-size="11.5" font-weight="800">Equal Electron Sharing (Nonpolar)</text>`}
      </svg>`
    };
  }

  function renderPeriodicScreen() {
    if (!screenEl) return;
    const sel = elByZ(pState.selectedZ);
    const isPaper = document.body.classList.contains('paper-theme');

    let bodyHtml = '';
    if (pState.subTab === 'table') {
      const cells = ELS.map((e) => {
        let extraStyle = '', subVal = e.mass.toFixed(e.mass < 10 ? 2 : 1);
        if (pState.trend === 'en') {
          subVal = e.en !== null ? `EN ${e.en}` : '—';
          if (e.en !== null) {
            const alpha = Math.min(isPaper ? 0.48 : 0.65, Math.max(0.12, ((e.en - 0.7) / 3.5) * 0.62));
            extraStyle = `background:rgba(239,68,68,${alpha.toFixed(2)});border-color:rgba(248,113,113,0.75);`;
          }
        } else if (pState.trend === 'radius') {
          subVal = `${e.radius} pm`;
          const alpha = Math.min(isPaper ? 0.48 : 0.65, Math.max(0.12, (e.radius / 260) * 0.65));
          extraStyle = `background:rgba(168,85,247,${alpha.toFixed(2)});border-color:rgba(192,132,252,0.78);`;
        } else if (pState.trend === 'outer') {
          subVal = `${e.outer} e⁻`;
          const alpha = Math.min(isPaper ? 0.45 : 0.62, 0.12 + (e.outer / 8) * 0.48);
          extraStyle = `background:rgba(56,189,248,${alpha.toFixed(2)});border-color:rgba(56,189,248,0.75);`;
        }
        return `<div class="pt-cell ${pState.trend === 'family' ? 'fam-' + e.fam : ''} ${e.z === sel.z ? 'selected' : ''}"
          style="grid-row:${e.r};grid-column:${e.c};${extraStyle}" data-z="${e.z}" tabindex="0" role="button" aria-label="${e.name} (${e.sym})">
          <span class="pt-num">${e.z}</span>
          <span class="pt-sym">${e.sym}</span>
          <span class="pt-sub">${subVal}</span>
        </div>`;
      }).join('');

      const trendCaption =
        pState.trend === 'en' ? '🌡️ Electronegativity increases ↗ toward Fluorine (3.98) — governs bond polarity & inductive acidity.' :
        pState.trend === 'radius' ? '📏 Atomic Radius & Polarizability increase ↙ down a group (F 42 pm → I 115 pm) — larger halides make better leaving groups!' :
        pState.trend === 'outer' ? '🔵 Outer-Shell Electrons determine how many bonds an atom forms to reach a stable octet (or duet).' :
        '🎨 Tap any element to inspect its Bohr shells, radius, electronegativity, and role in Organic Chemistry.';

      bodyHtml = `
        <div class="pt-scroll">
          <div class="pt-grid">${cells}</div>
          <div class="hint-text" style="margin-top:6px;font-size:11px;">${trendCaption}</div>
        </div>
        <div class="pt-detail-grid">
          <div class="bohr-card">
            <span class="card-title">⚛️ Bohr Shell Model</span>
            ${renderBohrSVG(sel)}
            <span class="hint-text">Shells: <b>${sel.shells.join(' – ')}</b> (Gold = Outer e⁻)</span>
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
              <div class="stat-tile"><span class="stat-k">Typical Bonds / Ion</span><span class="stat-v ok" style="font-size:12.5px;">${sel.bonds}</span></div>
              <div class="stat-tile"><span class="stat-k">Electronegativity</span><span class="stat-v">${sel.en ?? '—'}</span></div>
              <div class="stat-tile"><span class="stat-k">Atomic Radius</span><span class="stat-v">${sel.radius} pm</span></div>
            </div>
            <p style="margin:0;font-size:12.5px;line-height:1.45;color:var(--text);">💡 ${sel.note}</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;">
              <button type="button" class="btn xs primary" data-pttab="orbitals">📦 View ${sel.sym} Orbital Boxes</button>
              ${sel.z === 6 ? `<button type="button" class="btn xs emerald" id="ptCarbonPromoQuick">✨ Why Carbon Makes 4 Bonds</button>` : ''}
            </div>
          </div>
        </div>`;
    } else if (pState.subTab === 'orbitals') {
      const orb = buildOrbitalData(sel, pState.carbonPromoted);
      const quickEls = [1, 5, 6, 7, 8, 9, 15, 16, 17, 24, 29, 35, 53];
      bodyHtml = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">📦 Aufbau &amp; Hund Orbital Boxes — ${sel.z}. ${sel.name} (${sel.sym})</span>
            <span class="fg-pill">${orb.unpaired} Unpaired e⁻</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
            <span class="hint-text">Quick Pick:</span>
            ${quickEls.map((qz) => {
              const qe = elByZ(qz);
              return `<button type="button" class="btn xs ${qz === sel.z ? 'active' : ''}" data-z="${qz}">${qe.sym}${qz === 24 || qz === 29 ? ' ★' : ''}</button>`;
            }).join('')}
          </div>
          ${sel.z === 6 ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px 10px;border-radius:9px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.45);">
              <span style="font-size:12px;font-weight:700;">Carbon Organic Bonding Bridge:</span>
              <button type="button" class="btn xs ${!pState.carbonPromoted ? 'active' : ''}" data-cpromo="0">Ground (2s² 2p²)</button>
              <button type="button" class="btn xs emerald ${pState.carbonPromoted ? 'active' : ''}" data-cpromo="1">✨ Promote → 4× sp³ Hybrids</button>
            </div>` : ''}
          ${renderOrbitalBoxesHTML(orb)}
          <div class="pt-config-box">${sel.z === 6 && pState.carbonPromoted ? '1s² (sp³)¹ (sp³)¹ (sp³)¹ (sp³)¹' : sel.cfg}</div>
          <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${orb.summary}</p>
        </div>`;
    } else {
      const elA = elByZ(pState.bondA), elB = elByZ(pState.bondB);
      const res = renderBondVisual(elA, elB);
      const optsA = ELS.map((e) => `<option value="${e.z}" ${e.z === elA.z ? 'selected' : ''}>${e.z}. ${e.sym} — ${e.name} (EN ${e.en ?? '—'})</option>`).join('');
      const optsB = ELS.map((e) => `<option value="${e.z}" ${e.z === elB.z ? 'selected' : ''}>${e.z}. ${e.sym} — ${e.name} (EN ${e.en ?? '—'})</option>`).join('');
      const pairs = [['Na + Cl (Ionic)',11,17], ['Mg + O (Ionic)',12,8], ['Al + O (Al₂O₃)',13,8], ['C + O (Polar)',6,8], ['O + H (H-Bond)',8,1], ['C + H (Nonpolar)',6,1], ['Cl + Cl (Nonpolar)',17,17]];

      bodyHtml = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚡ Electron Transfer &amp; Bonding Simulator</span>
            <span class="fg-pill">${res.badge}</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${pairs.map(([lbl, za, zb]) => `<button type="button" class="btn xs ${elA.z === za && elB.z === zb ? 'active' : ''}" data-bpair="${za}:${zb}">${lbl}</button>`).join('')}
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

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${pState.subTab === 'table' ? 'active' : ''}" data-pttab="table">⚛️ Periodic Table &amp; Bohr</button>
          <button type="button" class="btn sm ${pState.subTab === 'orbitals' ? 'active' : ''}" data-pttab="orbitals">📦 Orbital Boxes</button>
          <button type="button" class="btn sm ${pState.subTab === 'bond' ? 'active' : ''}" data-pttab="bond">⚡ Bonding &amp; ΔEN</button>
        </div>
        ${pState.subTab === 'table' ? `<div class="pt-tab-group">
          <span class="hint-text">Trend:</span>
          <button type="button" class="btn xs ${pState.trend === 'family' ? 'active' : ''}" data-pttrend="family">Family</button>
          <button type="button" class="btn xs ${pState.trend === 'en' ? 'active' : ''}" data-pttrend="en">🌡️ EN</button>
          <button type="button" class="btn xs ${pState.trend === 'radius' ? 'active' : ''}" data-pttrend="radius">📏 Radius</button>
          <button type="button" class="btn xs ${pState.trend === 'outer' ? 'active' : ''}" data-pttrend="outer">Outer e⁻</button>
        </div>` : ''}
      </div>
      ${bodyHtml}`;
  }

  function mount() {
    if (!global.ChemSubjects) return;
    screenEl = global.ChemSubjects.register({
      id: 'periodic',
      order: 10,
      icon: '⚛️',
      label: 'Atoms & Periodic',
      th: 'อะตอมและตารางธาตุ',
      render: renderPeriodicScreen
    });
    if (!screenEl) return;

    screenEl.addEventListener('click', (ev) => {
      if (ev.target.id === 'ptCarbonPromoQuick') {
        pState.selectedZ = 6; pState.subTab = 'orbitals'; pState.carbonPromoted = true;
        renderPeriodicScreen(); return;
      }
      const cell = ev.target.closest('[data-z]');
      if (cell) {
        pState.selectedZ = Number(cell.dataset.z);
        if (pState.selectedZ !== 6) pState.carbonPromoted = false;
        renderPeriodicScreen(); return;
      }
      const tab = ev.target.closest('[data-pttab]');
      if (tab) { pState.subTab = tab.dataset.pttab; renderPeriodicScreen(); return; }
      const tr = ev.target.closest('[data-pttrend]');
      if (tr) { pState.trend = tr.dataset.pttrend; renderPeriodicScreen(); return; }
      const cp = ev.target.closest('[data-cpromo]');
      if (cp) { pState.carbonPromoted = cp.dataset.cpromo === '1'; renderPeriodicScreen(); return; }
      const bp = ev.target.closest('[data-bpair]');
      if (bp) {
        const [za, zb] = bp.dataset.bpair.split(':').map(Number);
        pState.bondA = za; pState.bondB = zb; renderPeriodicScreen();
      }
    });

    screenEl.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      const cell = ev.target.closest('.pt-cell[data-z]');
      if (!cell) return;
      ev.preventDefault();
      pState.selectedZ = Number(cell.dataset.z);
      if (pState.selectedZ !== 6) pState.carbonPromoted = false;
      renderPeriodicScreen();
    });

    screenEl.addEventListener('change', (ev) => {
      if (ev.target.id === 'ptBondSelA') { pState.bondA = Number(ev.target.value); renderPeriodicScreen(); }
      else if (ev.target.id === 'ptBondSelB') { pState.bondB = Number(ev.target.value); renderPeriodicScreen(); }
    });

    if (typeof MutationObserver !== 'undefined' && document.body) {
      let lastPaper = document.body.classList.contains('paper-theme');
      new MutationObserver(() => {
        const nowPaper = document.body.classList.contains('paper-theme');
        if (nowPaper !== lastPaper) {
          lastPaper = nowPaper;
          if (screenEl && screenEl.classList.contains('show')) renderPeriodicScreen();
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', mount);
  else mount();

  global.ChemPeriodic = {
    setSubject: (id) => global.ChemSubjects && global.ChemSubjects.switchTo(id),
    version: '2.1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);