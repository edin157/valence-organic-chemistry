/**
 * puzzles.js v1.3 — Demo Lessons, Categorized Manual H Levels, 10-Topic Unlimited Generator & Thai Labels
 * Updated in v1.3:
 *  - Added 10 topic sections for Unlimited Mode (UNLIMITED_TOPICS)
 *  - Expanded Manual H to 16 levels across 4 curriculum topics (MANUAL_H_TOPICS)
 */
(function (global) {
  'use strict';

  const DEMOS = [
    { id:'methane', group:'Alkane', title:'1. Methane (CH₄)', desc:'Slide from central Carbon (4) to each Hydrogen (1).', rows:5, cols:5, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:1,c:2,el:'H',valence:1},{id:2,r:3,c:2,el:'H',valence:1},{id:3,r:2,c:1,el:'H',valence:1},{id:4,r:2,c:3,el:'H',valence:1}], solution:[[0,1,1],[0,2,1],[0,3,1],[0,4,1]] },
    { id:'formaldehyde', group:'Diagonal Bridges', title:'2. Methanal (CH₂O)', desc:'Vertical C=O double bond plus two 45°/135° C–H bridges.', rows:5, cols:5, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:0,c:2,el:'O',valence:2},{id:2,r:3,c:1,el:'H',valence:1},{id:3,r:3,c:3,el:'H',valence:1}], solution:[[0,1,2],[0,2,1],[0,3,1]] },
    { id:'cyclobutane', group:'Cycloalkane Ring', title:'3. Cyclobutane (C₄H₈)', desc:'Closed 4-carbon ring (μ = 1) with two H per Carbon.', rows:6, cols:6, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:3,c:3,el:'C',valence:4},{id:3,r:3,c:2,el:'C',valence:4},{id:4,r:1,c:2,el:'H',valence:1},{id:5,r:2,c:1,el:'H',valence:1},{id:6,r:1,c:3,el:'H',valence:1},{id:7,r:2,c:4,el:'H',valence:1},{id:8,r:3,c:4,el:'H',valence:1},{id:9,r:4,c:3,el:'H',valence:1},{id:10,r:4,c:2,el:'H',valence:1},{id:11,r:3,c:1,el:'H',valence:1}], solution:[[0,1,1],[1,2,1],[2,3,1],[3,0,1],[0,4,1],[0,5,1],[1,6,1],[1,7,1],[2,8,1],[2,9,1],[3,10,1],[3,11,1]] },
    { id:'ethene', group:'Alkene — PE Plastic', title:'4. Ethene / PE Monomer (C₂H₄)', desc:'C=C double bond with four diagonal C–H bonds.', rows:5, cols:6, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:1,c:1,el:'H',valence:1},{id:3,r:3,c:1,el:'H',valence:1},{id:4,r:1,c:4,el:'H',valence:1},{id:5,r:3,c:4,el:'H',valence:1}], solution:[[0,1,2],[0,2,1],[0,3,1],[1,4,1],[1,5,1]] },
    { id:'ethyne', group:'Alkyne (C≡C)', title:'5. Acetylene / Ethyne (C₂H₂)', desc:'C≡C triple bond capped with Hydrogens (Blue Book PIN).', rows:5, cols:6, nodes:[{id:0,r:2,c:1,el:'H',valence:1},{id:1,r:2,c:2,el:'C',valence:4},{id:2,r:2,c:3,el:'C',valence:4},{id:3,r:2,c:4,el:'H',valence:1}], solution:[[0,1,1],[1,2,3],[2,3,1]] },
    { id:'ethanol', group:'1° Alcohol (–OH)', title:'6. Ethanol (C₂H₆O)', desc:'2-carbon chain ending in a hydroxyl (–OH) group.', rows:5, cols:7, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:2,c:4,el:'O',valence:2},{id:3,r:2,c:5,el:'H',valence:1},{id:4,r:2,c:1,el:'H',valence:1},{id:5,r:1,c:2,el:'H',valence:1},{id:6,r:3,c:2,el:'H',valence:1},{id:7,r:1,c:3,el:'H',valence:1},{id:8,r:3,c:3,el:'H',valence:1}], solution:[[0,1,1],[1,2,1],[2,3,1],[0,4,1],[0,5,1],[0,6,1],[1,7,1],[1,8,1]] },
    { id:'acetone', group:'Ketone (C=O)', title:'7. Propan-2-one / Acetone (C₃H₆O)', desc:'Internal carbonyl flanked by two methyl carbons (2013 PIN keeps locant 2).', rows:5, cols:7, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:2,c:4,el:'C',valence:4},{id:3,r:1,c:3,el:'O',valence:2},{id:4,r:2,c:1,el:'H',valence:1},{id:5,r:1,c:2,el:'H',valence:1},{id:6,r:3,c:2,el:'H',valence:1},{id:7,r:1,c:4,el:'H',valence:1},{id:8,r:3,c:4,el:'H',valence:1},{id:9,r:2,c:5,el:'H',valence:1}], solution:[[0,1,1],[1,2,1],[1,3,2],[0,4,1],[0,5,1],[0,6,1],[2,7,1],[2,8,1],[2,9,1]] },
    { id:'acetic_acid', group:'Carboxylic Acid', title:'8. Acetic Acid (C₂H₄O₂)', desc:'Carbonyl (C=O) + hydroxyl (–OH) on one carbon.', rows:5, cols:7, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:1,c:3,el:'O',valence:2},{id:3,r:2,c:4,el:'O',valence:2},{id:4,r:2,c:5,el:'H',valence:1},{id:5,r:2,c:1,el:'H',valence:1},{id:6,r:1,c:2,el:'H',valence:1},{id:7,r:3,c:2,el:'H',valence:1}], solution:[[0,1,1],[1,2,2],[1,3,1],[3,4,1],[0,5,1],[0,6,1],[0,7,1]] },
    { id:'benzene', group:'Aromatic Ring', title:'9. Benzene (C₆H₆)', desc:'Hexagonal aromatic ring — try Resonance ◀ ▶ and ⭕ Ring!', rows:7, cols:7, nodes:[{id:0,r:1,c:3,el:'C',valence:4},{id:1,r:2,c:4,el:'C',valence:4},{id:2,r:4,c:4,el:'C',valence:4},{id:3,r:5,c:3,el:'C',valence:4},{id:4,r:4,c:2,el:'C',valence:4},{id:5,r:2,c:2,el:'C',valence:4},{id:6,r:0,c:3,el:'H',valence:1},{id:7,r:2,c:5,el:'H',valence:1},{id:8,r:4,c:5,el:'H',valence:1},{id:9,r:6,c:3,el:'H',valence:1},{id:10,r:4,c:1,el:'H',valence:1},{id:11,r:2,c:1,el:'H',valence:1}], solution:[[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],[0,6,1],[1,7,1],[2,8,1],[3,9,1],[4,10,1],[5,11,1]] },
    { id:'oxirane', group:'Epoxide Heterocycle', title:'10. Oxirane / Ethylene Oxide (C₂H₄O)', desc:'Strained 3-membered cyclic ether (Blue Book Hantzsch–Widman PIN).', rows:5, cols:7, nodes:[{id:0,r:1,c:3,el:'O',valence:2},{id:1,r:2,c:2,el:'C',valence:4},{id:2,r:2,c:4,el:'C',valence:4},{id:3,r:2,c:1,el:'H',valence:1},{id:4,r:3,c:2,el:'H',valence:1},{id:5,r:2,c:5,el:'H',valence:1},{id:6,r:3,c:4,el:'H',valence:1}], solution:[[0,1,1],[0,2,1],[1,2,1],[1,3,1],[1,4,1],[2,5,1],[2,6,1]] },
    { id:'acetyl_chloride', group:'Acyl Halide', title:'11. Acetyl Chloride (C₂H₃ClO)', desc:'Carbonyl C=O bonded to –Cl (functional class PIN).', rows:5, cols:6, nodes:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:1,c:3,el:'O',valence:2},{id:3,r:2,c:4,el:'Cl',valence:1},{id:4,r:2,c:1,el:'H',valence:1},{id:5,r:1,c:2,el:'H',valence:1},{id:6,r:3,c:2,el:'H',valence:1}], solution:[[0,1,1],[1,2,2],[1,3,1],[0,4,1],[0,5,1],[0,6,1]] },
    { id:'pyridine', group:'Heteroaromatic Ring', title:'12. Pyridine (C₅H₅N)', desc:'6-membered aromatic N-ring — notice Nitrogen keeps 1 lone pair and 0 H!', rows:7, cols:7, nodes:[{id:0,r:1,c:3,el:'N',valence:3},{id:1,r:2,c:4,el:'C',valence:4},{id:2,r:4,c:4,el:'C',valence:4},{id:3,r:5,c:3,el:'C',valence:4},{id:4,r:4,c:2,el:'C',valence:4},{id:5,r:2,c:2,el:'C',valence:4},{id:6,r:2,c:5,el:'H',valence:1},{id:7,r:4,c:5,el:'H',valence:1},{id:8,r:6,c:3,el:'H',valence:1},{id:9,r:4,c:1,el:'H',valence:1},{id:10,r:2,c:1,el:'H',valence:1}], solution:[[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],[1,6,1],[2,7,1],[3,8,1],[4,9,1],[5,10,1]] }
  ];

  const UNLIMITED_TOPICS = [
    { id:'small',       label:'Small (3 Heavy)',         th:'ขนาดเล็ก (3 อะตอมหลัก)' },
    { id:'medium',      label:'Medium (4 Heavy)',        th:'ขนาดกลาง (4 อะตอมหลัก)' },
    { id:'large',       label:'Large (5 Heavy)',         th:'ขนาดใหญ่ (5 อะตอมหลัก)' },
    { id:'alkanes',     label:'⛽ Alkanes & Branched',   th:'แอลเคนและโซ่กิ่ง' },
    { id:'unsaturated', label:'⚡ Alkenes & Alkynes',    th:'แอลคีนและแอลไคน์' },
    { id:'oxy_alc',     label:'🧴 Alcohols & Ethers',    th:'แอลกอฮอล์และอีเทอร์' },
    { id:'carbonyls',   label:'🥗 Carbonyls & Acids',    th:'แอลดีไฮด์ คีโตน กรด' },
    { id:'hal_nit',     label:'🧪 Halides, Amines & CN', th:'เฮไลด์ เอมีน ไนไตรล์' },
    { id:'ring',        label:'⬡ Closed Rings',          th:'วงปิดและอะโรมาติก' },
    { id:'hetero',      label:'⬠ Heterocycles',          th:'วงเฮเทอโรไซเคิล' }
  ];

  const MANUAL_H_TOPICS = [
    { id:'ALL',         label:'All Topics (16)',         th:'ทุกหัวข้อ' },
    { id:'hydrocarbon', label:'⛽ Hydrocarbons',         th:'ไฮโดรคาร์บอน' },
    { id:'oxygen',      label:'🧴 Alcohols & Carbonyls', th:'แอลกอฮอล์และคาร์บอนิล' },
    { id:'hal_nit',     label:'🧪 Halides & Nitrogen',   th:'เฮไลด์และไนโตรเจน' },
    { id:'rings',       label:'⬡ Rings & Heterocycles',  th:'วงปิดและเฮเทอโรไซเคิล' }
  ];

  const MANUAL_H_LEVELS = [
    // Hydrocarbons
    { topic:'hydrocarbon', name:'Ethane (C₂H₆)', rows:5, cols:6, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4}], heavySol:[[0,1,1]] },
    { topic:'hydrocarbon', name:'Ethene (C₂H₄)', rows:5, cols:6, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4}], heavySol:[[0,1,2]] },
    { topic:'hydrocarbon', name:'Acetylene / Ethyne (C₂H₂)', rows:5, cols:6, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4}], heavySol:[[0,1,3]] },
    { topic:'hydrocarbon', name:'Propene (C₃H₆)', rows:5, cols:7, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:2,c:4,el:'C',valence:4}], heavySol:[[0,1,2],[1,2,1]] },
    { topic:'hydrocarbon', name:'Propa-1,2-diene / Allene (C₃H₄)', rows:5, cols:7, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:2,c:4,el:'C',valence:4}], heavySol:[[0,1,2],[1,2,2]] },
    // Oxygen Groups
    { topic:'oxygen', name:'Ethanol (C₂H₆O)', rows:5, cols:7, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:2,c:4,el:'O',valence:2}], heavySol:[[0,1,1],[1,2,1]] },
    { topic:'oxygen', name:'Methoxymethane / Ether (C₂H₆O)', rows:5, cols:7, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'O',valence:2},{id:2,r:2,c:4,el:'C',valence:4}], heavySol:[[0,1,1],[1,2,1]] },
    { topic:'oxygen', name:'Formic Acid (CH₂O₂)', rows:5, cols:6, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:1,c:2,el:'O',valence:2},{id:2,r:2,c:3,el:'O',valence:2}], heavySol:[[0,1,2],[0,2,1]] },
    { topic:'oxygen', name:'Propan-2-one / Acetone (C₃H₆O)', rows:5, cols:7, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:2,c:4,el:'C',valence:4},{id:3,r:1,c:3,el:'O',valence:2}], heavySol:[[0,1,1],[1,2,1],[1,3,2]] },
    { topic:'oxygen', name:'Acetic Acid (C₂H₄O₂)', rows:5, cols:7, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:1,c:3,el:'O',valence:2},{id:3,r:2,c:4,el:'O',valence:2}], heavySol:[[0,1,1],[1,2,2],[1,3,1]] },
    // Halides & Nitrogen
    { topic:'hal_nit', name:'Chloroethene / PVC (C₂H₃Cl)', rows:5, cols:7, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:2,c:4,el:'Cl',valence:1}], heavySol:[[0,1,2],[1,2,1]] },
    { topic:'hal_nit', name:'Ethanamine (C₂H₇N)', rows:5, cols:7, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:2,c:4,el:'N',valence:3}], heavySol:[[0,1,1],[1,2,1]] },
    { topic:'hal_nit', name:'Acetonitrile (C₂H₃N)', rows:5, cols:7, heavy:[{id:0,r:2,c:2,el:'C',valence:4},{id:1,r:2,c:3,el:'C',valence:4},{id:2,r:2,c:4,el:'N',valence:3}], heavySol:[[0,1,1],[1,2,3]] },
    // Rings & Heterocycles
    { topic:'rings', name:'Cyclopropane (C₃H₆)', rows:6, cols:6, heavy:[{id:0,r:2,c:3,el:'C',valence:4},{id:1,r:3,c:2,el:'C',valence:4},{id:2,r:3,c:4,el:'C',valence:4}], heavySol:[[0,1,1],[1,2,1],[2,0,1]] },
    { topic:'rings', name:'Oxirane / Epoxide (C₂H₄O)', rows:5, cols:7, heavy:[{id:0,r:1,c:3,el:'O',valence:2},{id:1,r:2,c:2,el:'C',valence:4},{id:2,r:2,c:4,el:'C',valence:4}], heavySol:[[0,1,1],[0,2,1],[1,2,1]] },
    { topic:'rings', name:'Pyridine (C₅H₅N)', rows:7, cols:7, heavy:[{id:0,r:1,c:3,el:'N',valence:3},{id:1,r:2,c:4,el:'C',valence:4},{id:2,r:4,c:4,el:'C',valence:4},{id:3,r:5,c:3,el:'C',valence:4},{id:4,r:4,c:2,el:'C',valence:4},{id:5,r:2,c:2,el:'C',valence:4}], heavySol:[[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1]] }
  ];

  const FG_TH = {
    'Alkane':'แอลเคน', 'Alkene (C=C)':'แอลคีน', 'Alkyne (C≡C)':'แอลไคน์',
    'Aromatic Ring':'วงอะโรมาติก', 'Heteroaromatic Ring':'วงเฮเทอโรอะโรมาติก',
    'Heterocycle':'วงเฮเทอโรไซเคิล', 'Epoxide (Oxirane)':'อีพอกไซด์ (ออกซิเรน)',
    'Cycloalkane':'ไซโคลแอลเคน', 'Polycyclic Ring':'วงหลายวง',
    'Carboxylic Acid':'กรดคาร์บอกซิลิก', 'Sulfonic Acid (–SO₃H)':'กรดซัลโฟนิก',
    'Acid Anhydride':'กรดแอนไฮไดรด์', 'Ester':'เอสเทอร์', 'Aldehyde':'แอลดีไฮด์',
    'Ketone':'คีโตน', 'Ether':'อีเทอร์', 'Amide':'เอไมด์', 'Imine (C=N)':'อิมีน',
    'Urea / Carbamide':'ยูเรีย', 'Phenol (Ar–OH)':'ฟีนอล', 'Nitrile (–C≡N)':'ไนไตรล์',
    'Nitro (–NO₂)':'ไนโตร', 'Thiol (–SH)':'ไทออล',
    'Peroxol (–OOH)':'เปอร์ออกซอล', 'Peroxide (–O–O–)':'เปอร์ออกไซด์', 'Dioxygen (O=O)':'ไดออกซิเจน',
    'Carbon Oxide (C≡O)':'คาร์บอนมอนอกไซด์', 'Carbon Oxide (O=C=O)':'คาร์บอนไดออกไซด์',
    'Carbonic Acid':'กรดคาร์บอนิก',
    '1° Alcohol (–OH)':'แอลกอฮอล์ 1°', '2° Alcohol (–OH)':'แอลกอฮอล์ 2°', '3° Alcohol (–OH)':'แอลกอฮอล์ 3°',
    '1° Amine (RNH₂)':'เอมีน 1°', '2° Amine (R₂NH)':'เอมีน 2°', '3° Amine (R₃N)':'เอมีน 3°',
    '1° Aromatic Amine':'อะโรมาติกเอมีน',
    'Halide (–F)':'ฟลูออไรด์', 'Halide (–Cl)':'คลอไรด์', 'Halide (–Br)':'โบรไมด์', 'Halide (–I)':'ไอโอไดด์',
    'Acyl Halide (–COF)':'แอซิลฟลูออไรด์', 'Acyl Halide (–COCl)':'แอซิลคลอไรด์',
    'Acyl Halide (–COBr)':'แอซิลโบรไมด์', 'Acyl Halide (–COI)':'แอซิลไอโอไดด์'
  };

  function getBridgeDir(a, b) {
    const dr = b.r - a.r, dc = b.c - a.c;
    if (!dr && !dc) return null;
    if (!dr) return { dr:0, dc:Math.sign(dc), steps:Math.abs(dc) };
    if (!dc) return { dr:Math.sign(dr), dc:0, steps:Math.abs(dr) };
    if (Math.abs(dr) === Math.abs(dc)) return { dr:Math.sign(dr), dc:Math.sign(dc), steps:Math.abs(dr) };
    return null;
  }
  function isClear(a, b, list) {
    const d = getBridgeDir(a, b); if (!d) return false;
    for (let s = 1; s < d.steps; s++) if (list.some(n => n.r === a.r + d.dr * s && n.c === a.c + d.dc * s)) return false;
    return true;
  }
  function orient2D(ax, ay, bx, by, cx, cy) { return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); }
  function segsCross(p1, p2, q1, q2) {
    if ((p1.c===q1.c&&p1.r===q1.r)||(p1.c===q2.c&&p1.r===q2.r)||(p2.c===q1.c&&p2.r===q1.r)||(p2.c===q2.c&&p2.r===q2.r)) return false;
    const o1=orient2D(p1.c,p1.r,p2.c,p2.r,q1.c,q1.r), o2=orient2D(p1.c,p1.r,p2.c,p2.r,q2.c,q2.r),
          o3=orient2D(q1.c,q1.r,q2.c,q2.r,p1.c,p1.r), o4=orient2D(q1.c,q1.r,q2.c,q2.r,p2.c,p2.r);
    if (((o1>0&&o2<0)||(o1<0&&o2>0))&&((o3>0&&o4<0)||(o3<0&&o4>0))) return true;
    const bx=(a,b,p)=>p.c>=Math.min(a.c,b.c)&&p.c<=Math.max(a.c,b.c)&&p.r>=Math.min(a.r,b.r)&&p.r<=Math.max(a.r,b.r);
    return (o1===0&&bx(p1,p2,q1))||(o2===0&&bx(p1,p2,q2))||(o3===0&&bx(q1,q2,p1))||(o4===0&&bx(q1,q2,p2));
  }

  function buildCleanGridPuzzle(heavyCoords, heavyEls, heavyBonds) {
    const VAL = { C:4, O:2, N:3, S:2, P:3, Cl:1, Br:1, F:1, I:1, H:1 };
    const nodes = heavyCoords.map(([r, c], i) => ({ id:i, r, c, el:heavyEls[i], valence:VAL[heavyEls[i]] ?? 4, charge:0 }));
    const sol = heavyBonds.map(e => [...e]);
    const occ = new Set(nodes.map(n => `${n.r},${n.c}`));
    const usedOf = (id) => sol.reduce((s, [a, b, o]) => s + ((a===id || b===id) ? o : 0), 0);

    for (const [a, b] of sol) if (!getBridgeDir(nodes[a], nodes[b])) return null;

    const onAnyBond = (r, c) => {
      for (const [a, b] of sol) {
        const na = nodes[a], nb = nodes[b], d = getBridgeDir(na, nb);
        if (!d) continue;
        for (let s = 1; s < d.steps; s++) if (na.r + d.dr * s === r && na.c + d.dc * s === c) return true;
      }
      return false;
    };

    const D8 = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
    for (let i = 0; i < heavyCoords.length; i++) {
      let rem = nodes[i].valence - usedOf(i);
      if (rem < 0) return null;
      if (rem === 0) continue;
      const r0 = nodes[i].r, c0 = nodes[i].c;
      const hNbs = sol
        .filter(([a, b]) => a === i || b === i)
        .map(([a, b]) => { const o = nodes[a === i ? b : a]; return [o.r - r0, o.c - c0]; });

      const dirs = D8.slice().sort((d1, d2) => {
        const score = ([dr, dc]) => {
          const ang = Math.atan2(dr, dc);
          const minA = hNbs.length
            ? Math.min(...hNbs.map(([hr, hc]) => Math.abs(((ang - Math.atan2(hr, hc) + Math.PI * 3) % (Math.PI * 2)) - Math.PI)))
            : Math.PI;
          const ortho = (dr === 0 || dc === 0) ? 0.25 : 0;
          return minA + ortho;
        };
        return score(d2) - score(d1);
      });

      for (const [dr, dc] of dirs) {
        if (rem <= 0) break;
        const nr = r0 + dr, nc = c0 + dc, k = `${nr},${nc}`;
        if (occ.has(k) || onAnyBond(nr, nc)) continue;
        const cand = { id:nodes.length, r:nr, c:nc, el:'H', valence:1, charge:0 };
        if (sol.some(([a, b]) => segsCross(nodes[i], cand, nodes[a], nodes[b]))) continue;
        nodes.push(cand); occ.add(k); sol.push([i, cand.id, 1]); rem--;
      }
      if (rem > 0) return null;
    }

    let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
    for (const n of nodes) { if (n.r<minR) minR=n.r; if (n.r>maxR) maxR=n.r; if (n.c<minC) minC=n.c; if (n.c>maxC) maxC=n.c; }
    const hSpan = maxR - minR + 1, wSpan = maxC - minC + 1;
    const rows = Math.max(5, hSpan + 2), cols = Math.max(6, wSpan + 2);
    const offR = Math.max(0, Math.floor((rows - hSpan) / 2)) - minR;
    const offC = Math.floor((cols - wSpan) / 2) - minC;
    nodes.forEach(n => { n.r += offR; n.c += offC; });
    return { rows, cols, nodes, solution: sol };
  }

  function tryGenerateUnlimited(topic) {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const mkLine = (len, els, bonds) => buildCleanGridPuzzle(Array.from({ length: len }, (_, i) => [2, i * 2]), els, bonds);

    if (topic === 'ring') {
      const kind = pick(['cyclobutane', 'cyclobutene', 'cyclopropane', 'benzene', 'cyclohexane']);
      if (kind === 'cyclobutane')  return buildCleanGridPuzzle([[0,0],[0,2],[2,2],[2,0]], ['C','C','C','C'], [[0,1,1],[1,2,1],[2,3,1],[3,0,1]]);
      if (kind === 'cyclobutene')  return buildCleanGridPuzzle([[0,0],[0,2],[2,2],[2,0]], ['C','C','C','C'], [[0,1,2],[1,2,1],[2,3,1],[3,0,1]]);
      if (kind === 'cyclopropane') return buildCleanGridPuzzle([[0,2],[2,0],[2,4]], ['C','C','C'], [[0,1,1],[1,2,1],[2,0,1]]);
      if (kind === 'cyclohexane')  return buildCleanGridPuzzle([[0,1],[1,2],[3,2],[4,1],[3,0],[1,0]], ['C','C','C','C','C','C'], [[0,1,1],[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,0,1]]);
      return buildCleanGridPuzzle([[0,1],[1,2],[3,2],[4,1],[3,0],[1,0]], ['C','C','C','C','C','C'], [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1]]);
    }

    if (topic === 'hetero') {
      const kind = pick(['oxirane', 'oxetane', 'pyridine', 'pyrazine', 'piperidine']);
      if (kind === 'oxirane')    return buildCleanGridPuzzle([[0,2],[2,0],[2,4]], ['O','C','C'], [[0,1,1],[1,2,1],[2,0,1]]);
      if (kind === 'oxetane')    return buildCleanGridPuzzle([[0,0],[0,2],[2,2],[2,0]], ['C','C','O','C'], [[0,1,1],[1,2,1],[2,3,1],[3,0,1]]);
      if (kind === 'pyrazine')   return buildCleanGridPuzzle([[0,1],[1,2],[3,2],[4,1],[3,0],[1,0]], ['N','C','C','N','C','C'], [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1]]);
      if (kind === 'piperidine') return buildCleanGridPuzzle([[0,1],[1,2],[3,2],[4,1],[3,0],[1,0]], ['N','C','C','C','C','C'], [[0,1,1],[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,0,1]]);
      return buildCleanGridPuzzle([[0,1],[1,2],[3,2],[4,1],[3,0],[1,0]], ['N','C','C','C','C','C'], [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1]]);
    }

    if (topic === 'alkanes') {
      const len = pick([3, 4, 5]);
      if (len >= 4 && Math.random() < 0.55) {
        const coords = Array.from({ length: len - 1 }, (_, i) => [2, i * 2]).concat([[0, 2]]);
        const els = Array(len).fill('C');
        const bonds = Array.from({ length: len - 2 }, (_, i) => [i, i + 1, 1]).concat([[1, len - 1, 1]]);
        return buildCleanGridPuzzle(coords, els, bonds);
      }
      return mkLine(len, Array(len).fill('C'), Array.from({ length: len - 1 }, (_, i) => [i, i + 1, 1]));
    }

    if (topic === 'unsaturated') {
      const len = pick([3, 4, 5]);
      const els = Array(len).fill('C');
      const bonds = Array.from({ length: len - 1 }, (_, i) => [i, i + 1, 1]);
      if (len === 3 && Math.random() < 0.3) { bonds[0][2] = 2; bonds[1][2] = 2; } // allene
      else { bonds[Math.floor(Math.random() * (len - 1))][2] = Math.random() < 0.65 ? 2 : 3; }
      return mkLine(len, els, bonds);
    }

    if (topic === 'oxy_alc') {
      const len = pick([3, 4, 5]), els = Array(len).fill('C'), bonds = Array.from({ length: len - 1 }, (_, i) => [i, i + 1, 1]);
      if (Math.random() < 0.45) els[Math.floor(len / 2)] = 'O'; // ether
      else els[len - 1] = 'O'; // 1° alcohol
      return mkLine(len, els, bonds);
    }

    if (topic === 'carbonyls') {
      const kind = pick(['aldehyde', 'ketone', 'acid', 'acylcl']);
      if (kind === 'aldehyde') { const len = pick([3, 4]); return mkLine(len, Array(len - 1).fill('C').concat(['O']), Array.from({ length: len - 1 }, (_, i) => [i, i + 1, i === len - 2 ? 2 : 1])); }
      if (kind === 'ketone')   { const len = pick([3, 4]); const coords = Array.from({ length: len }, (_, i) => [2, i * 2]).concat([[0, 2]]); return buildCleanGridPuzzle(coords, Array(len).fill('C').concat(['O']), Array.from({ length: len - 1 }, (_, i) => [i, i + 1, 1]).concat([[1, len, 2]])); }
      if (kind === 'acylcl')   return buildCleanGridPuzzle([[2,0],[2,2],[0,2],[2,4]], ['C','C','O','Cl'], [[0,1,1],[1,2,2],[1,3,1]]);
      return buildCleanGridPuzzle([[2,0],[2,2],[0,2],[2,4]], ['C','C','O','O'], [[0,1,1],[1,2,2],[1,3,1]]); // acetic acid
    }

    if (topic === 'hal_nit') {
      const len = pick([3, 4]), els = Array(len).fill('C'), bonds = Array.from({ length: len - 1 }, (_, i) => [i, i + 1, 1]);
      const r = Math.random();
      if (r < 0.35) { els[len - 1] = 'N'; bonds[len - 2][2] = 3; } // nitrile
      else if (r < 0.65) { els[len - 1] = 'N'; } // amine
      else { els[len - 1] = pick(['Cl', 'Br', 'F']); } // halide
      return mkLine(len, els, bonds);
    }

    // Default size-based modes ('small' | 'medium' | 'large')
    const nHeavy = { small:3, medium:4, large:5 }[topic] || 4;
    const branched = nHeavy >= 4 && Math.random() < 0.48;
    if (branched) {
      const mainLen = nHeavy - 1;
      const coords = Array.from({ length: mainLen }, (_, i) => [2, i * 2]);
      const els = Array(mainLen).fill('C');
      const bonds = Array.from({ length: mainLen - 1 }, (_, i) => [i, i + 1, 1]);
      const bIdx = mainLen >= 3 ? (Math.random() < 0.7 ? 1 : mainLen - 2) : 0;
      const bEl = pick(['C', 'C', 'O', 'O', 'N', 'Cl']);
      coords.push([0, bIdx * 2]); els.push(bEl);
      const bOrd = (bEl === 'O' && Math.random() < 0.65) ? 2 : 1;
      bonds.push([bIdx, coords.length - 1, bOrd]);
      if (bOrd === 1 && mainLen >= 3 && Math.random() < 0.35) { const dblI = bIdx === 1 ? mainLen - 2 : 0; if (bonds[dblI]) bonds[dblI][2] = 2; }
      return buildCleanGridPuzzle(coords, els, bonds);
    }

    const els = Array(nHeavy).fill('C');
    const bonds = Array.from({ length: nHeavy - 1 }, (_, i) => [i, i + 1, 1]);
    const roll = Math.random();
    if (roll < 0.22) { els[nHeavy - 1] = 'O'; if (Math.random() < 0.45) bonds[nHeavy - 2][2] = 2; }
    else if (roll < 0.36) els[Math.floor(nHeavy / 2)] = 'O';
    else if (roll < 0.50) { els[nHeavy - 1] = 'N'; if (Math.random() < 0.45) bonds[nHeavy - 2][2] = 3; }
    else if (roll < 0.72) bonds[Math.floor(Math.random() * (nHeavy - 1))][2] = 2;
    else if (roll < 0.86) bonds[Math.floor(Math.random() * (nHeavy - 1))][2] = 3;
    else els[nHeavy - 1] = pick(['Cl', 'Br', 'F']);
    return mkLine(nHeavy, els, bonds);
  }

  function generateUnlimitedPuzzle(topic) {
    for (let tries = 0; tries < 6; tries++) {
      const res = tryGenerateUnlimited(topic);
      if (res) return res;
    }
    return buildCleanGridPuzzle([[2,0],[2,2],[2,4]], ['C','C','C'], [[0,1,1],[1,2,1]]);
  }

  global.ChemPuzzles = {
    DEMOS, UNLIMITED_TOPICS, MANUAL_H_TOPICS, MANUAL_H_LEVELS, FG_TH,
    generateUnlimitedPuzzle, getBridgeDir, isClear, segsCross,
    version: '1.3.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);