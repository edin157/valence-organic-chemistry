/**
 * subj_periodic.js v3.0 — Complete 118-Element Periodic Table, Bohr Shells, Orbital Boxes & Bonding
 * Registers cleanly via ChemSubjects (order: 10). 100% offline & Paper/Dark theme aware.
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

  const FAM_LABEL = {
    alkali: 'Alkali Metal', alkaline: 'Alkaline Earth', trans: 'Transition Metal',
    post: 'Post-Transition', metalloid: 'Metalloid', nonmetal: 'Reactive Nonmetal',
    halogen: 'Halogen', noble: 'Noble Gas', lanth: 'Lanthanide', actin: 'Actinide'
  };

  const TH_MAP = {
    1:'ไฮโดรเจน',2:'ฮีเลียม',3:'ลิเทียม',4:'เบริลเลียม',5:'โบรอน',6:'คาร์บอน',7:'ไนโตรเจน',8:'ออกซิเจน',9:'ฟลูออรีน',10:'นีออน',
    11:'โซเดียม',12:'แมกนีเซียม',13:'อะลูมิเนียม',14:'ซิลิคอน',15:'ฟอสฟอรัส',16:'กำมะถัน',17:'คลอรีน',18:'อาร์กอน',19:'โพแทสเซียม',20:'แคลเซียม',
    24:'โครเมียม',25:'แมงกานีส',26:'เหล็ก',27:'โคบอลต์',28:'นิกเกิล',29:'ทองแดง',30:'สังกะสี',35:'โบรมีน',36:'คริปทอน',
    47:'เงิน',50:'ดีบุก',53:'ไอโอดีน',54:'ซีนอน',56:'แบเรียม',78:'แพลทินัม',79:'ทองคำ',80:'ปรอท',82:'ตะกั่ว',92:'ยูเรเนียม'
  };

  const SPECIAL_NOTES = {
    1:'Lightest element; forms 1 covalent bond (or H⁺ acid proton / H⁻ hydride).',
    6:'Backbone of all organic chemistry — promotes 2s→2p to form 4 strong covalent bonds!',
    7:'Forms 3 bonds + 1 basic lone pair (amines, amides, pyridine, NH₃) or 4 bonds in NH₄⁺.',
    8:'Highly electronegative; forms 2 bonds + 2 lone pairs (H₂O, –OH, C=O) and H-bonds.',
    9:'Highest EN (3.98) & smallest halogen — strongly pulls electrons by induction (CF₃COOH).',
    17:'Gains 1e⁻ → Cl⁻ in ionic salts or forms 1 covalent bond (PVC, HCl, haloalkanes).',
    24:'Exam exception! Promotes 1 4s e⁻ for a stable half-filled 3d⁵ subshell (6 unpaired e⁻).',
    29:'Exam exception! Promotes 1 4s e⁻ for a stable full 3d¹⁰ subshell; used in Benedict’s test.',
    35:'Only liquid nonmetal at room temp; orange Br₂ water decolorizes on C=C alkenes!',
    53:'Large, polarizable halogen (115 pm vs F 42 pm) — top Sₙ2 leaving group & nucleophile!'
  };

  function calcShells(z) {
    const order = [[0,2],[1,2],[1,6],[2,2],[2,6],[3,2],[2,10],[3,6],[4,2],[3,10],[4,6],[5,2],[3,14],[4,10],[5,6],[6,2],[4,14],[5,10],[6,6]];
    const sh = [0,0,0,0,0,0,0];
    let rem = z;
    for (const [s, cap] of order) {
      if (rem <= 0) break;
      const take = Math.min(rem, cap);
      sh[s] += take; rem -= take;
    }
    if (z === 24 || z === 29) { sh[2] += 1; sh[3] -= 1; }
    if (z === 47) { sh[3] += 1; sh[4] -= 1; }
    if (z === 79) { sh[4] += 1; sh[5] -= 1; }
    return sh.filter((v) => v > 0);
  }

  function calcNobleCfg(z) {
    const cores = [[86,'[Rn]'],[54,'[Xe]'],[36,'[Kr]'],[18,'[Ar]'],[10,'[Ne]'],[2,'[He]'],[0,'']];
    const [baseZ, core] = cores.find(([cz]) => z > cz) || [0, ''];
    const subOrder = [
      ['1s',2],['2s',2],['2p',6],['3s',2],['3p',6],['4s',2],['3d',10],['4p',6],
      ['5s',2],['4d',10],['5p',6],['6s',2],['4f',14],['5d',10],['6p',6],['7s',2],['5f',14],['6d',10],['7p',6]
    ];
    let rem = z, acc = 0;
    const parts = [];
    for (const [lbl, cap] of subOrder) {
      if (rem <= 0) break;
      const take = Math.min(rem, cap);
      if (acc + take > baseZ) parts.push(`${lbl}${toSup(take)}`);
      acc += take; rem -= take;
    }
    return (core ? core + ' ' : '') + parts.join(' ');
  }

  // All 118 Elements: [Z, sym, name, row, col, fam, mass, en, radiusPm, ionQ]
  const RAW_118 = [
    [1,'H','Hydrogen',1,1,'nonmetal',1.008,2.20,53,1],[2,'He','Helium',1,18,'noble',4.003,null,31,0],
    [3,'Li','Lithium',2,1,'alkali',6.94,0.98,167,1],[4,'Be','Beryllium',2,2,'alkaline',9.012,1.57,112,2],[5,'B','Boron',2,13,'metalloid',10.81,2.04,87,3],[6,'C','Carbon',2,14,'nonmetal',12.011,2.55,67,0],[7,'N','Nitrogen',2,15,'nonmetal',14.007,3.04,56,-3],[8,'O','Oxygen',2,16,'nonmetal',15.999,3.44,48,-2],[9,'F','Fluorine',2,17,'halogen',18.998,3.98,42,-1],[10,'Ne','Neon',2,18,'noble',20.18,null,38,0],
    [11,'Na','Sodium',3,1,'alkali',22.99,0.93,190,1],[12,'Mg','Magnesium',3,2,'alkaline',24.305,1.31,145,2],[13,'Al','Aluminium',3,13,'post',26.982,1.61,118,3],[14,'Si','Silicon',3,14,'metalloid',28.085,1.90,111,0],[15,'P','Phosphorus',3,15,'nonmetal',30.974,2.19,98,-3],[16,'S','Sulfur',3,16,'nonmetal',32.06,2.58,88,-2],[17,'Cl','Chlorine',3,17,'halogen',35.45,3.16,79,-1],[18,'Ar','Argon',3,18,'noble',39.948,null,71,0],
    [19,'K','Potassium',4,1,'alkali',39.098,0.82,243,1],[20,'Ca','Calcium',4,2,'alkaline',40.078,1.00,194,2],[21,'Sc','Scandium',4,3,'trans',44.956,1.36,184,3],[22,'Ti','Titanium',4,4,'trans',47.867,1.54,176,4],[23,'V','Vanadium',4,5,'trans',50.942,1.63,171,3],[24,'Cr','Chromium',4,6,'trans',51.996,1.66,166,3],[25,'Mn','Manganese',4,7,'trans',54.938,1.55,161,2],[26,'Fe','Iron',4,8,'trans',55.845,1.83,156,3],[27,'Co','Cobalt',4,9,'trans',58.933,1.88,152,2],[28,'Ni','Nickel',4,10,'trans',58.693,1.91,149,2],[29,'Cu','Copper',4,11,'trans',63.546,1.90,145,2],[30,'Zn','Zinc',4,12,'trans',65.38,1.65,142,2],[31,'Ga','Gallium',4,13,'post',69.723,1.81,136,3],[32,'Ge','Germanium',4,14,'metalloid',72.63,2.01,125,0],[33,'As','Arsenic',4,15,'metalloid',74.922,2.18,114,-3],[34,'Se','Selenium',4,16,'nonmetal',78.971,2.55,103,-2],[35,'Br','Bromine',4,17,'halogen',79.904,2.96,94,-1],[36,'Kr','Krypton',4,18,'noble',83.798,3.00,88,0],
    [37,'Rb','Rubidium',5,1,'alkali',85.468,0.82,265,1],[38,'Sr','Strontium',5,2,'alkaline',87.62,0.95,219,2],[39,'Y','Yttrium',5,3,'trans',88.906,1.22,212,3],[40,'Zr','Zirconium',5,4,'trans',91.224,1.33,206,4],[41,'Nb','Niobium',5,5,'trans',92.906,1.60,198,5],[42,'Mo','Molybdenum',5,6,'trans',95.95,2.16,190,4],[43,'Tc','Technetium',5,7,'trans',98,1.90,183,4],[44,'Ru','Ruthenium',5,8,'trans',101.07,2.20,178,3],[45,'Rh','Rhodium',5,9,'trans',102.91,2.28,173,3],[46,'Pd','Palladium',5,10,'trans',106.42,2.20,169,2],[47,'Ag','Silver',5,11,'trans',107.87,1.93,165,1],[48,'Cd','Cadmium',5,12,'trans',112.41,1.69,161,2],[49,'In','Indium',5,13,'post',114.82,1.78,156,3],[50,'Sn','Tin',5,14,'post',118.71,1.96,145,2],[51,'Sb','Antimony',5,15,'metalloid',121.76,2.05,133,3],[52,'Te','Tellurium',5,16,'metalloid',127.60,2.10,123,-2],[53,'I','Iodine',5,17,'halogen',126.90,2.66,115,-1],[54,'Xe','Xenon',5,18,'noble',131.29,2.60,108,0],
    [55,'Cs','Cesium',6,1,'alkali',132.91,0.79,298,1],[56,'Ba','Barium',6,2,'alkaline',137.33,0.89,253,2],
    [57,'La','Lanthanum',9,4,'lanth',138.91,1.10,195,3],[58,'Ce','Cerium',9,5,'lanth',140.12,1.12,185,3],[59,'Pr','Praseodymium',9,6,'lanth',140.91,1.13,247,3],[60,'Nd','Neodymium',9,7,'lanth',144.24,1.14,206,3],[61,'Pm','Promethium',9,8,'lanth',145,1.13,205,3],[62,'Sm','Samarium',9,9,'lanth',150.36,1.17,238,3],[63,'Eu','Europium',9,10,'lanth',151.96,1.20,231,3],[64,'Gd','Gadolinium',9,11,'lanth',157.25,1.20,233,3],[65,'Tb','Terbium',9,12,'lanth',158.93,1.20,225,3],[66,'Dy','Dysprosium',9,13,'lanth',162.50,1.22,228,3],[67,'Ho','Holmium',9,14,'lanth',164.93,1.23,226,3],[68,'Er','Erbium',9,15,'lanth',167.26,1.24,226,3],[69,'Tm','Thulium',9,16,'lanth',168.93,1.25,222,3],[70,'Yb','Ytterbium',9,17,'lanth',173.05,1.10,222,3],[71,'Lu','Lutetium',9,18,'lanth',174.97,1.27,217,3],
    [72,'Hf','Hafnium',6,4,'trans',178.49,1.30,208,4],[73,'Ta','Tantalum',6,5,'trans',180.95,1.50,200,5],[74,'W','Tungsten',6,6,'trans',183.84,2.36,193,6],[75,'Re','Rhenium',6,7,'trans',186.21,1.90,188,4],[76,'Os','Osmium',6,8,'trans',190.23,2.20,185,4],[77,'Ir','Iridium',6,9,'trans',192.22,2.20,180,3],[78,'Pt','Platinum',6,10,'trans',195.08,2.28,177,2],[79,'Au','Gold',6,11,'trans',196.97,2.54,174,1],[80,'Hg','Mercury',6,12,'trans',200.59,2.00,171,2],[81,'Tl','Thallium',6,13,'post',204.38,1.62,156,1],[82,'Pb','Lead',6,14,'post',207.2,2.33,154,2],[83,'Bi','Bismuth',6,15,'post',208.98,2.02,143,3],[84,'Po','Polonium',6,16,'post',209,2.00,135,2],[85,'At','Astatine',6,17,'halogen',210,2.20,127,-1],[86,'Rn','Radon',6,18,'noble',222,null,120,0],
    [87,'Fr','Francium',7,1,'alkali',223,0.70,348,1],[88,'Ra','Radium',7,2,'alkaline',226,0.90,283,2],
    [89,'Ac','Actinium',10,4,'actin',227,1.10,195,3],[90,'Th','Thorium',10,5,'actin',232.04,1.30,180,4],[91,'Pa','Protactinium',10,6,'actin',231.04,1.50,180,5],[92,'U','Uranium',10,7,'actin',238.03,1.38,175,6],[93,'Np','Neptunium',10,8,'actin',237,1.36,175,5],[94,'Pu','Plutonium',10,9,'actin',244,1.28,175,4],[95,'Am','Americium',10,10,'actin',243,1.30,175,3],[96,'Cm','Curium',10,11,'actin',247,1.30,176,3],[97,'Bk','Berkelium',10,12,'actin',247,1.30,176,3],[98,'Cf','Californium',10,13,'actin',251,1.30,176,3],[99,'Es','Einsteinium',10,14,'actin',252,1.30,176,3],[100,'Fm','Fermium',10,15,'actin',257,1.30,176,3],[101,'Md','Mendelevium',10,16,'actin',258,1.30,176,3],[102,'No','Nobelium',10,17,'actin',259,1.30,176,2],[103,'Lr','Lawrencium',10,18,'actin',266,1.30,176,3],
    [104,'Rf','Rutherfordium',7,4,'trans',267,null,157,4],[105,'Db','Dubnium',7,5,'trans',268,null,149,5],[106,'Sg','Seaborgium',7,6,'trans',269,null,143,6],[107,'Bh','Bohrium',7,7,'trans',270,null,141,7],[108,'Hs','Hassium',7,8,'trans',277,null,134,8],[109,'Mt','Meitnerium',7,9,'trans',278,null,129,3],[110,'Ds','Darmstadtium',7,10,'trans',281,null,128,2],[111,'Rg','Roentgenium',7,11,'trans',282,null,121,1],[112,'Cn','Copernicium',7,12,'trans',285,null,122,2],[113,'Nh','Nihonium',7,13,'post',286,null,136,1],[114,'Fl','Flerovium',7,14,'post',289,null,143,2],[115,'Mc','Moscovium',7,15,'post',290,null,162,1],[116,'Lv','Livermorium',7,16,'post',293,null,175,2],[117,'Ts','Tennessine',7,17,'halogen',294,null,165,-1],[118,'Og','Oganesson',7,18,'noble',294,null,157,0]
  ];

  const ELS = RAW_118.map((e) => {
    const sh = calcShells(e[0]), noble = calcNobleCfg(e[0]);
    const ionStr = e[9] === 0 ? (e[5] === 'noble' ? '0 (Inert)' : '4 Covalent') : `${e[1]}${Math.abs(e[9]) > 1 ? toSup(Math.abs(e[9])) : ''}${e[9] > 0 ? '⁺' : '⁻'}`;
    return {
      z: e[0], sym: e[1], name: e[2], th: TH_MAP[e[0]] || '',
      r: e[3], c: e[4], fam: e[5], mass: e[6], en: e[7], radius: e[8],
      shells: sh, outer: sh[sh.length - 1], cfg: noble, noble,
      bonds: ionStr, ionQ: e[9],
      note: SPECIAL_NOTES[e[0]] || `${e[2]} (Z = ${e[0]}) — Period ${e[3] >= 9 ? e[3] - 3 : e[3]} ${FAM_LABEL[e[5]] || e[5]} with ${sh[sh.length - 1]} outer-shell e⁻.`
    };
  });

  const pState = {
    subTab: 'table', // 'table' | 'orbitals' | 'bond'
    trend: 'family', // 'family' | 'en' | 'radius' | 'outer'
    selectedZ: 6,
    carbonPromoted: false,
    bondA: 11,
    bondB: 17,
    tabsVisited: new Set(['table'])
  };

  let screenEl = null;
  function elByZ(z) { return ELS.find((e) => e.z === Number(z)) || ELS[0]; }

  function buildOrbitalData(el, promotedC) {
    if (el.z === 6 && promotedC) {
      return {
        core: '',
        subs: [{ l: '1s', b: 1, e: 2 }, { l: 'sp³ (4 Equal Hybrids)', b: 4, e: 4, highlight: true }],
        unpaired: 4,
        summary: 'Promoted & Hybridized Carbon (sp³): 4 unpaired electrons → explains why Carbon forms 4 equal covalent bonds (109.5° tetrahedral in CH₄)!'
      };
    }

    const order = [
      { l: '1s', b: 1 }, { l: '2s', b: 1 }, { l: '2p', b: 3 },
      { l: '3s', b: 1 }, { l: '3p', b: 3 }, { l: '4s', b: 1 },
      { l: '3d', b: 5 }, { l: '4p', b: 3 }, { l: '5s', b: 1 },
      { l: '4d', b: 5 }, { l: '5p', b: 3 }, { l: '6s', b: 1 },
      { l: '4f', b: 7 }, { l: '5d', b: 5 }, { l: '6p', b: 3 },
      { l: '7s', b: 1 }, { l: '5f', b: 7 }, { l: '6d', b: 5 }, { l: '7p', b: 3 }
    ];
    let rem = el.z;
    const allSubs = [];
    for (const o of order) {
      if (rem <= 0) break;
      const take = Math.min(rem, o.b * 2);
      allSubs.push({ l: o.l, b: o.b, e: take });
      rem -= take;
    }
    if (el.z === 24) {
      const s4 = allSubs.find((x) => x.l === '4s'), d3 = allSubs.find((x) => x.l === '3d');
      if (s4 && d3) { s4.e = 1; d3.e = 5; d3.highlight = true; }
    } else if (el.z === 29) {
      const s4 = allSubs.find((x) => x.l === '4s'), d3 = allSubs.find((x) => x.l === '3d');
      if (s4 && d3) { s4.e = 1; d3.e = 10; d3.highlight = true; }
    }

    const core = el.z > 86 ? '[Rn]' : el.z > 54 ? '[Xe]' : el.z > 36 ? '[Kr]' : '';
    const subs = core ? allSubs.slice(-3) : allSubs;
    let unpaired = 0;
    subs.forEach((s) => { unpaired += s.e <= s.b ? s.e : Math.max(0, 2 * s.b - s.e); });
    const summary =
      el.z === 6 ? 'Ground-state Carbon (2s² 2p²) has only 2 unpaired e⁻! Tap "Promote → 4× sp³" to see how Carbon unlocks 4 covalent bonds.' :
      el.z === 24 ? 'Chromium Exception: 1 electron shifts from 4s → 3d for a half-filled 3d⁵ subshell (6 unpaired e⁻).' :
      el.z === 29 ? 'Copper Exception: 1 electron shifts from 4s → 3d for a completely full 3d¹⁰ subshell.' :
      `Hund’s Rule fills empty orbitals with parallel spins (↑) before pairing (↑↓). Valence unpaired e⁻: ${unpaired}.`;

    return { core, subs, unpaired, summary };
  }

  function renderOrbitalBoxesHTML(orb) {
    const coreBadge = orb.core
      ? `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;"><div style="padding:7px 10px;border-radius:7px;border:1.5px dashed var(--ui-border-strong);font-family:var(--font-mono);font-weight:800;font-size:12px;color:var(--muted);">${orb.core}</div><span style="font-size:10px;color:var(--muted);">Core</span></div>`
      : '';
    const groups = orb.subs.map((s) => {
      const boxes = [];
      for (let i = 0; i < s.b; i++) {
        const hasUp = s.e > i, hasDn = s.e > s.b + i;
        const borderCol = s.highlight ? '#10b981' : hasUp ? 'var(--accent)' : 'var(--ui-border)';
        const bg = s.highlight ? 'rgba(16,185,129,0.16)' : hasUp ? 'rgba(56,189,248,0.10)' : 'var(--panel-deep)';
        boxes.push(`<div style="width:30px;height:30px;border-radius:6px;border:1.5px solid ${borderCol};background:${bg};display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900;letter-spacing:-2px;">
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
      const rad = 26 + idx * (78 / Math.max(1, nS));
      out.push(`<circle cx="${cx}" cy="${cy}" r="${rad.toFixed(1)}" fill="none" stroke="${ringCol}" stroke-width="1.2" stroke-dasharray="${idx === nS - 1 ? 'none' : '3 3'}"/>`);
      const isOuter = idx === nS - 1, eCol = isOuter ? '#fbbf24' : '#38bdf8';
      const dots = [];
      for (let k = 0; k < cnt; k++) {
        const a = -Math.PI / 2 + (k * Math.PI * 2) / cnt;
        dots.push(`<circle cx="${(cx + Math.cos(a) * rad).toFixed(1)}" cy="${(cy + Math.sin(a) * rad).toFixed(1)}" r="${isOuter ? 4 : 2.8}" fill="${eCol}" stroke="#0f172a" stroke-width="0.8"/>`);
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
        type: 'No Standard Bond (Noble Gas)', badge: 'Inert Octet',
        desc: `${a.fam === 'noble' ? a.name : b.name} has a complete valence shell and does not readily form bonds under standard conditions.`,
        svg: `<svg class="bond-visual-svg" viewBox="0 0 360 140"><circle cx="110" cy="70" r="28" fill="#4f46e5"/><text x="110" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="16">${a.sym}</text><circle cx="250" cy="70" r="28" fill="#4f46e5"/><text x="250" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="16">${b.sym}</text><text x="180" y="74" text-anchor="middle" fill="#94a3b8" font-size="13" font-weight="800">No Rxn</text></svg>`
      };
    }
    const isMetalFam = (f) => ['alkali', 'alkaline', 'trans', 'post', 'lanth', 'actin'].includes(f);
    if (isMetalFam(a.fam) && isMetalFam(b.fam)) {
      return {
        type: `Metallic Bonding / Alloy (${a.sym} + ${b.sym})`, badge: '⚙️ Metallic Sea',
        desc: `Both ${a.name} and ${b.name} are metals — their valence electrons delocalize into a shared electron sea.`,
        svg: `<svg class="bond-visual-svg" viewBox="0 0 360 140"><rect x="46" y="34" width="268" height="72" rx="18" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" stroke-dasharray="5 4"/><circle cx="115" cy="70" r="24" fill="#ca8a04"/><text x="115" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="14">${a.sym}⁺</text><circle cx="245" cy="70" r="24" fill="#ca8a04"/><text x="245" y="75" text-anchor="middle" fill="#fff" font-weight="900" font-size="14">${b.sym}⁺</text><text x="180" y="74" text-anchor="middle" fill="#38bdf8" font-size="11.5" font-weight="800">Delocalized e⁻ Sea</text></svg>`
      };
    }

    const isIonic = (dEN !== null && dEN >= 1.7) || (isMetalFam(a.fam) !== isMetalFam(b.fam) && dEN !== null && dEN >= 1.5);
    const isPolar = dEN !== null && dEN >= 0.4 && !isIonic;

    if (isIonic) {
      const donor = (a.en ?? 1) < (b.en ?? 1) ? a : b;
      const acc = donor === a ? b : a;
      const lose = donor.ionQ > 0 ? Math.min(3, donor.ionQ) : Math.max(1, Math.min(3, donor.outer));
      const gain = acc.z === 1 ? 1 : (acc.ionQ < 0 ? Math.abs(acc.ionQ) : Math.max(1, Math.min(3, 8 - acc.outer)));
      const g = gcd(lose, gain), nDonor = gain / g, nAcc = lose / g;
      const formula = `${donor.sym}${nDonor > 1 ? toSub(nDonor) : ''}${acc.sym}${nAcc > 1 ? toSub(nAcc) : ''}`;
      const catLbl = `${donor.sym}${lose > 1 ? toSup(lose) : ''}⁺`;
      const anLbl = `${acc.sym}${gain > 1 ? toSup(gain) : ''}⁻`;
      return {
        type: `Ionic Bond → ${formula} (ΔEN = ${dEN.toFixed(2)})`, badge: '⚡ Ionic Transfer',
        desc: `${donor.name} loses ${lose}e⁻ → ${catLbl}, while ${acc.name} gains ${gain}e⁻ → ${anLbl}. Charge balance gives ${formula}.`,
        svg: `<svg class="bond-visual-svg" viewBox="0 0 360 145"><defs><marker id="arrE" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24"/></marker></defs><path d="M 118 44 Q 180 12 240 44" fill="none" stroke="#fbbf24" stroke-width="2.6" stroke-dasharray="5 4" marker-end="url(#arrE)"/><text x="180" y="22" text-anchor="middle" fill="#fbbf24" font-size="11.5" font-weight="800">Transfers ${lose * nDonor}e⁻ → Formula: ${formula}</text><circle cx="96" cy="84" r="30" fill="#dc2626" stroke="#fca5a5" stroke-width="2"/><text x="96" y="89" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${nDonor > 1 ? nDonor + '× ' : ''}${catLbl}</text><circle cx="264" cy="84" r="32" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/><text x="264" y="89" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${nAcc > 1 ? nAcc + '× ' : ''}${anLbl}</text><text x="180" y="92" text-anchor="middle" fill="${txtCol}" font-size="11" font-weight="700">Electrostatic Lattice</text></svg>`
      };
    }

    const rich = (a.en ?? 0) >= (b.en ?? 0) ? a : b, poor = rich === a ? b : a;
    return {
      type: `${isPolar ? 'Polar Covalent' : 'Nonpolar Covalent'} — Electron Sharing (ΔEN = ${dEN !== null ? dEN.toFixed(2) : '0.00'})`,
      badge: isPolar ? '🧲 Polar Covalent' : '🤝 Nonpolar Covalent',
      desc: isPolar
        ? `${rich.name} (EN ${rich.en}) pulls the bonding pair closer than ${poor.name} (EN ${poor.en}), creating ${poor.sym} δ⁺ — ${rich.sym} δ⁻.`
        : `${a.name} and ${b.name} share electrons nearly evenly (ΔEN < 0.4).`,
      svg: `<svg class="bond-visual-svg" viewBox="0 0 360 145"><circle cx="132" cy="76" r="46" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="1.6"/><circle cx="228" cy="76" r="46" fill="rgba(16,185,129,0.12)" stroke="#10b981" stroke-width="1.6"/><circle cx="132" cy="76" r="22" fill="#15803d" stroke="#86efac" stroke-width="2"/><text x="132" y="81" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${poor.sym}</text><circle cx="228" cy="76" r="22" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/><text x="228" y="81" text-anchor="middle" fill="#fff" font-weight="900" font-size="15">${rich.sym}</text><circle cx="${isPolar ? 192 : 180}" cy="68" r="4.5" fill="#fbbf24" stroke="#0f172a"/><circle cx="${isPolar ? 192 : 180}" cy="84" r="4.5" fill="#fbbf24" stroke="#0f172a"/>${isPolar ? '<text x="132" y="24" text-anchor="middle" fill="#38bdf8" font-size="12" font-weight="900">δ+ (Electrophilic)</text><text x="228" y="24" text-anchor="middle" fill="#f87171" font-size="12" font-weight="900">δ− (e⁻ Rich)</text>' : '<text x="180" y="24" text-anchor="middle" fill="#34d399" font-size="11.5" font-weight="800">Equal Electron Sharing (Nonpolar)</text>'}</svg>`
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
          const alpha = Math.min(isPaper ? 0.48 : 0.65, Math.max(0.12, (e.radius / 320) * 0.65));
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

      const fMarkers = `
        <div class="pt-cell fam-lanth" style="grid-row:6;grid-column:3;opacity:0.78;pointer-events:none;"><span class="pt-num">57–71</span><span class="pt-sym" style="font-size:10px;">La–Lu</span><span class="pt-sub">4f</span></div>
        <div class="pt-cell fam-actin" style="grid-row:7;grid-column:3;opacity:0.78;pointer-events:none;"><span class="pt-num">89–103</span><span class="pt-sym" style="font-size:10px;">Ac–Lr</span><span class="pt-sub">5f</span></div>
        <div style="grid-row:8;grid-column:1 / -1;height:8px;"></div>`;

      bodyHtml = `
        <div class="pt-scroll">
          <div class="pt-grid">${cells}${fMarkers}</div>
          <div class="hint-text" style="margin-top:6px;font-size:11px;">✨ Complete 118-Element Periodic Table (Periods 1–7 + Lanthanides &amp; Actinides) — Tap any element to inspect!</div>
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
                <h3 style="margin:0;font-size:18px;">${sel.z}. ${sel.name} (${sel.sym}) ${sel.th ? `<span class="th-lbl">• ${sel.th}</span>` : ''}</h3>
                <span class="fg-pill" style="margin-top:4px;">${FAM_LABEL[sel.fam] || sel.fam}</span>
              </div>
              <span style="font-family:var(--font-mono);font-size:13px;font-weight:800;color:var(--muted);">${sel.mass} g/mol</span>
            </div>
            <div class="pt-config-box">e⁻ Config: ${sel.cfg}</div>
            <div class="math-grid">
              <div class="stat-tile"><span class="stat-k">Typical Ion / Bonds</span><span class="stat-v ok" style="font-size:12.5px;">${sel.bonds}</span></div>
              <div class="stat-tile"><span class="stat-k">Electronegativity</span><span class="stat-v">${sel.en ?? '—'}</span></div>
              <div class="stat-tile"><span class="stat-k">Atomic Radius</span><span class="stat-v">${sel.radius} pm</span></div>
            </div>
            <p style="margin:0;font-size:12.5px;line-height:1.45;color:var(--text);">💡 ${sel.note}</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;">
              <button type="button" class="btn xs primary" data-pttab="orbitals">📦 View ${sel.sym} Orbital Boxes</button>
              ${sel.z === 6 ? '<button type="button" class="btn xs emerald" id="ptCarbonPromoQuick">✨ Why Carbon Makes 4 Bonds</button>' : ''}
            </div>
          </div>
        </div>`;
    } else if (pState.subTab === 'orbitals') {
      const orb = buildOrbitalData(sel, pState.carbonPromoted);
      const quickEls = [1, 5, 6, 7, 8, 9, 15, 16, 17, 24, 29, 35, 53, 79, 92];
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
          <button type="button" class="btn sm ${pState.subTab === 'table' ? 'active' : ''}" data-pttab="table">⚛️ Periodic Table (118)</button>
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
        pState.tabsVisited.add('orbitals');
        global.ChemSubjects.awardStar('periodic', pState.tabsVisited.size);
        renderPeriodicScreen(); return;
      }
      const cell = ev.target.closest('[data-z]');
      if (cell) {
        pState.selectedZ = Number(cell.dataset.z);
        if (pState.selectedZ !== 6) pState.carbonPromoted = false;
        global.ChemSubjects.bumpMission('explore', 1);
        renderPeriodicScreen(); return;
      }
      const tab = ev.target.closest('[data-pttab]');
      if (tab) {
        pState.subTab = tab.dataset.pttab;
        pState.tabsVisited.add(pState.subTab);
        global.ChemSubjects.awardStar('periodic', pState.tabsVisited.size);
        renderPeriodicScreen(); return;
      }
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
    version: '3.0.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);