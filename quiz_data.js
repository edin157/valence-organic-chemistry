/**
 * quiz_data.js v1.2 — Chemistry Quiz Question Banks & Feedback Pools (Pre-Organic + IUPAC 2013/2025 PINs)
 * Upgrades in v1.2:
 *  - Added PRE_ORGANIC_TRIVIA (16 questions covering VSEPR, Formal Charge, σ/π, Polarity/IMFs & ARIO pKₐ)
 *  - Aligned CORE_POOL with verified Blue Book 2013/2025 PINs & added diff: 1–3 tiers
 *  - Added Be/Li to VALENCE_MAP & expanded BRACKET_POOL with esters, ketones, amines & TFA
 */
(function (global) {
  'use strict';

  const VALENCE_MAP = {
    H:1, Li:1, Be:2, B:3, C:4, N:3, O:2, F:1, Al:3, Si:4, P:3, S:2, Cl:1,
    Ga:3, Ge:4, As:3, Se:2, Br:1, In:3, Sn:4, Sb:3, Te:2, I:1, Pb:4, Bi:3,
    Na:1, Mg:2, K:1, Ca:2, Fe:3, Cu:2, Zn:2
  };
  const EL_CI = {};
  Object.keys(VALENCE_MAP).forEach((k) => { EL_CI[k.toLowerCase()] = k; });

  const FEEDBACK = {
    firstTry: [
      'First try! 🎯 Spot on!',
      'Good job — nailed it on the first try! 🌟',
      'Clean first-try solve! 👏',
      'Boom! Right on the first attempt! ⚡',
      'Awesome work — first try! 🧪'
    ],
    streak: [
      'On fire! 🔥 First try!',
      'Unstoppable streak! 🚀 Nailed it!',
      'Chemistry pro! 🔥 First try!'
    ],
    retryOk: [
      'You finally got it! 🙌',
      'Way to stick with it — got it! ✨',
      'Good job! Persistence pays off! 💪',
      'Nice recovery — that’s the one! 🎯',
      'There it is! You got it! 👏'
    ],
    close: [
      'Almost there!',
      'You’re so close!',
      'Super close — just a tiny tweak away!',
      'Ooh, almost got it!'
    ],
    wrong: [
      'Incorrect — give it another shot!',
      'Not quite right — take another look!',
      'Nope, not that one — try again!',
      'Incorrect — check the functional group, valence, or carbon count!'
    ]
  };

  const CORE_POOL = [
    { diff:1, iupac:'Ethanol', display:'Ethyl alcohol', th:'เอทานอล', tag:'Alcohols & Acids', build:'CH3CH2OH' },
    { diff:1, iupac:'Acetic acid', display:'Ethanoic acid (PIN)', th:'กรดแอซีติก', tag:'Alcohols & Acids', build:'CH3COOH', aliases:['ethanoic acid','vinegar'] },
    { diff:1, iupac:'Formic acid', display:'Methanoic acid (PIN)', th:'กรดฟอร์มิก (กรดมด)', tag:'Alcohols & Acids', build:'HCOOH', aliases:['methanoic acid'] },
    { diff:1, iupac:'Formaldehyde', display:'Methanal (PIN)', th:'ฟอร์มาลดีไฮด์ (เมทานาล)', tag:'Alcohols & Acids', build:'H2C=O', aliases:['methanal','formalin'] },
    { diff:1, iupac:'Acetaldehyde', display:'Ethanal (PIN)', th:'เอทานาล (แอซีทัลดีไฮด์)', tag:'Alcohols & Acids', build:'CH3CHO', aliases:['ethanal'] },
    { diff:1, iupac:'Propan-2-one', display:'Acetone (PIN)', th:'แอซีโตน (โพรแพน-2-โอน)', tag:'Alcohols & Acids', build:'CH3C(=O)CH3', aliases:['propanone','acetone'] },
    { diff:1, iupac:'Ethyl acetate', display:'Ethyl ethanoate (PIN)', th:'เอทิลแอซีเตต', tag:'Alcohols & Acids', build:'CH3C(=O)OCH2CH3', aliases:['ethyl ethanoate'] },
    { diff:2, iupac:'Butan-2-one', display:'MEK / Ethyl methyl ketone (PIN)', th:'บิวแทน-2-โอน', tag:'Blue Book PINs', build:'CH3CH2C(=O)CH3', aliases:['butanone','mek'] },
    { diff:2, iupac:'Propa-1,2-diene', display:'Allene (PIN — 2025 Errata)', th:'โพรพา-1,2-ไดอีน', tag:'Blue Book PINs', build:'CH2=C=CH2', aliases:['allene','propadiene'] },
    { diff:2, iupac:'2-Chloroethan-1-ol', display:'Ethylene chlorohydrin (PIN)', th:'2-คลอโรเอทาน-1-ออล', tag:'Blue Book PINs', build:'ClCH2CH2OH', aliases:['2-chloroethanol'] },
    { diff:2, iupac:'Acetyl chloride', display:'Ethanoyl chloride (PIN)', th:'แอซีทิลคลอไรด์', tag:'Blue Book PINs', build:'CH3C(=O)Cl', aliases:['ethanoyl chloride'] },
    { diff:2, iupac:'Trifluoroacetic acid', display:'TFA (pKₐ 0.23 — PIN)', th:'กรดไตรฟลูออโรแอซีติก', tag:'Blue Book PINs', build:'F3CCOOH', aliases:['tfa','2,2,2-trifluoroethanoic acid'] },
    { diff:1, iupac:'Ethanethiol', display:'Ethyl mercaptan (PIN)', th:'อีเทนไทออล', tag:'Blue Book PINs', build:'CH3CH2SH', aliases:['ethyl mercaptan'] },
    { diff:1, iupac:'Methoxymethane', display:'Dimethyl ether', th:'ไดเมทิลอีเทอร์', tag:'Alcohols & Acids', build:'CH3OCH3', aliases:['dimethyl ether'] },
    { diff:1, iupac:'Acetylene', display:'Ethyne (PIN)', th:'อีไทน์ (อะเซทิลีน)', tag:'Plastics', build:'HC#CH', aliases:['ethyne'] },
    { diff:1, iupac:'Propane', display:'LPG Cooking Gas', th:'โพรเพน', tag:'Oils & Fuels', build:'CH3CH2CH3' },
    { diff:1, iupac:'Butane', display:'LPG / Lighter Fuel', th:'บิวเทน', tag:'Oils & Fuels', build:'CH3CH2CH2CH3' },
    { diff:1, iupac:'2-Methylpropane', display:'Isobutane', th:'ไอโซบิวเทน', tag:'Oils & Fuels', build:'CH3CH(CH3)CH3', aliases:['isobutane'] },
    { diff:1, iupac:'Pentane', display:'Gasoline fraction (C₅)', th:'เพนเทน', tag:'Oils & Fuels', build:'CH3CH2CH2CH2CH3' },
    { diff:2, iupac:'But-1-yne', display:'1-Butyne (PIN)', th:'บิวต์-1-ไอน์', tag:'Alcohols & Acids', build:'HC#CCH2CH3', aliases:['1-butyne'] },
    { diff:2, iupac:'2-Methylpropan-1-ol', display:'Isobutanol', th:'ไอโซบิวทานอล', tag:'Alcohols & Acids', build:'HOCH2CH(CH3)CH3', aliases:['isobutanol','2-methyl-1-propanol'] },
    { diff:1, iupac:'Propan-2-ol', display:'Isopropanol', th:'ไอโซโพรพานอล', tag:'Alcohols & Acids', build:'CH3CH(OH)CH3', aliases:['isopropanol','2-propanol'] },
    { diff:1, iupac:'Chloroethene', display:'Vinyl chloride — PVC (#3)', th:'ไวนิลคลอไรด์ (PVC)', tag:'Plastics', build:'CH2=CHCl', aliases:['vinyl chloride','pvc'] },
    { diff:1, iupac:'Ethene', display:'Ethylene — PE (#2/#4)', th:'อีทีน (PE)', tag:'Plastics', build:'CH2=CH2', aliases:['ethylene'] },
    { diff:1, iupac:'Propene', display:'Propylene — PP (#5)', th:'โพรพีน (PP)', tag:'Plastics', build:'CH2=CHCH3', aliases:['propylene'] },
    { diff:2, iupac:'Oxirane', display:'Ethylene oxide (PIN)', th:'ออกซิเรน', tag:'Heterocycles', build:'ring:oxirane', aliases:['ethylene oxide'] },
    { diff:2, iupac:'Pyridine', display:'Aromatic N-Ring (PIN)', th:'ไพริดีน', tag:'Heterocycles', build:'ring:pyridine' },
    { diff:2, iupac:'1H-Pyrrole', display:'Pyrrole (PIN)', th:'ไพร์โรล', tag:'Heterocycles', build:'ring:1H-pyrrole', aliases:['pyrrole'] },
    { diff:1, iupac:'Toluene', display:'Methylbenzene (PIN)', th:'โทลูอีน', tag:'Aromatics', build:'benzene:1-CH3', aliases:['methylbenzene'] },
    { diff:1, iupac:'Phenol', display:'Benzenol / Hydroxybenzene (PIN)', th:'ฟีนอล', tag:'Aromatics', build:'benzene:1-OH', aliases:['hydroxybenzene','benzenol'] },
    { diff:2, iupac:'Aniline', display:'Benzenamine / Aminobenzene (PIN)', th:'อะนิลีน', tag:'Aromatics', build:'benzene:1-NH2', aliases:['aminobenzene','benzenamine'] },
    { diff:1, iupac:'Chloromethane', display:'Methyl chloride', th:'คลอโรมีเทน', tag:'Alcohols & Acids', build:'CH3Cl', aliases:['methyl chloride'] },
    { diff:1, iupac:'Methanamine', display:'Methylamine', th:'เมทานามีน', tag:'Alcohols & Acids', build:'CH3NH2', aliases:['methylamine'] }
  ];

  const BRACKET_POOL = [
    { diff:1, iupac:'Hexane', th:'เฮกเซน', tag:'Oils & Fuels', bracket:'CH3(CH2)4CH3', build:'CH3(CH2)4CH3', hint:'6-carbon straight alkane: CH₃ + four CH₂ units + CH₃.' },
    { diff:1, iupac:'Pentane', th:'เพนเทน', tag:'Oils & Fuels', bracket:'CH3(CH2)3CH3', build:'CH3(CH2)3CH3', hint:'5-carbon straight alkane: CH₃ + three CH₂ units + CH₃.' },
    { diff:3, iupac:'4,4-Dimethylpentanoic acid', th:'กรด 4,4-ไดเมทิลเพนทาโนอิก', tag:'Alcohols & Acids', bracket:'(CH3)3C(CH2)2COOH', build:'(CH3)3C(CH2)2COOH', hint:'tert-Butyl group (CH₃)₃C– followed by two CH₂ units and –COOH.' },
    { diff:1, iupac:'2-Methylpropane', th:'2-เมทิลโพรเพน', tag:'Oils & Fuels', bracket:'(CH3)3CH', build:'(CH3)3CH', hint:'Central CH bonded to three identical CH₃ groups.' },
    { diff:1, iupac:'2,2-Dimethylpropane', th:'2,2-ไดเมทิลโพรเพน (นีโอเพนเทน)', tag:'Oils & Fuels', bracket:'(CH3)4C', build:'(CH3)4C', hint:'Central carbon bonded to four identical CH₃ groups: (CH₃)₄C.' },
    { diff:1, iupac:'Propan-2-ol', th:'โพรแพน-2-ออล', tag:'Alcohols & Acids', bracket:'(CH3)2CHOH', build:'(CH3)2CHOH', hint:'Two CH₃ groups attached to a CH–OH carbon.' },
    { diff:1, iupac:'Propan-2-one', th:'แอซีโตน (โพรแพน-2-โอน)', tag:'Alcohols & Acids', bracket:'(CH3)2CO', build:'CH3C(=O)CH3', hint:'Two CH₃ groups bonded to a central carbonyl C=O.' },
    { diff:1, iupac:'N-Methylmethanamine', th:'ไดเมทิลเอมีน', tag:'Alcohols & Acids', bracket:'(CH3)2NH', build:'CH3NHCH3', hint:'Secondary amine: two CH₃ groups bonded to –NH–.' },
    { diff:2, iupac:'Methyl acetate', th:'เมทิลแอซีเตต', tag:'Alcohols & Acids', bracket:'CH3COOCH3', build:'CH3C(=O)OCH3', hint:'Acetyl group CH₃C(=O)– bonded to methoxy –OCH₃.' },
    { diff:2, iupac:'2-Methylpropan-2-ol', th:'เติร์ต-บิวทานอล', tag:'Alcohols & Acids', bracket:'(CH3)3COH', build:'(CH3)3COH', hint:'Three CH₃ groups on one central carbon holding –OH.' },
    { diff:2, iupac:'2-Methylpropan-1-ol', th:'ไอโซบิวทานอล', tag:'Alcohols & Acids', bracket:'(CH3)2CHCH2OH', build:'(CH3)2CHCH2OH', hint:'Isopropyl (CH₃)₂CH– attached to –CH₂OH.' },
    { diff:2, iupac:'3-Methylbutan-1-ol', th:'ไอโซเอมิลแอลกอฮอล์', tag:'Alcohols & Acids', bracket:'(CH3)2CH(CH2)2OH', build:'(CH3)2CH(CH2)2OH', hint:'(CH₃)₂CH– followed by two CH₂ units and –OH.' },
    { diff:2, iupac:'4-Methylpent-1-ene', th:'4-เมทิลเพนต์-1-อีน', tag:'Oils & Fuels', bracket:'(CH3)2CHCH2CH=CH2', build:'(CH3)2CHCH2CH=CH2', hint:'Starts with (CH₃)₂CH–, then –CH₂–, ending with –CH=CH₂.' },
    { diff:2, iupac:'3,3-Dimethylbut-1-yne', th:'3,3-ไดเมทิลบิวต์-1-ไอน์', tag:'Alcohols & Acids', bracket:'(CH3)3CC≡CH', build:'(CH3)3CC#CH', hint:'(CH₃)₃C– bonded directly to a terminal alkyne –C≡CH.' },
    { diff:1, iupac:'Acetic acid', th:'กรดแอซีติก', tag:'Alcohols & Acids', bracket:'CH3COOH', build:'CH3COOH', hint:'Methyl group bonded to carboxylic acid –COOH.' },
    { diff:2, iupac:'Trifluoroacetic acid', th:'กรดไตรฟลูออโรแอซีติก', tag:'Blue Book PINs', bracket:'CF3COOH', build:'F3CCOOH', hint:'Trifluoromethyl CF₃– attached to carboxylic acid –COOH.' },
    { diff:1, iupac:'Butanoic acid', th:'กรดบิวทาโนอิก', tag:'Alcohols & Acids', bracket:'CH3(CH2)2COOH', build:'CH3(CH2)2COOH', hint:'CH₃ + two CH₂ units + carboxylic acid –COOH.' },
    { diff:2, iupac:'2-Hydroxypropanoic acid', th:'กรดแลกติก', tag:'Alcohols & Acids', bracket:'CH3CH(OH)COOH', build:'CH3CH(OH)COOH', hint:'CH₃–CH with an (OH) branch, ending in –COOH.' },
    { diff:2, iupac:'4-Chloropentan-2-one', th:'4-คลอโรเพนแทน-2-โอน', tag:'Blue Book PINs', bracket:'CH3CH(Cl)CH2COCH3', build:'CH3CH(Cl)CH2C(=O)CH3', hint:'Blue Book Table 1.2: CH₃CH(Cl)–CH₂–CO–CH₃.' },
    { diff:3, iupac:'2,2,4-Trimethylpentane', th:'ไอโซออกเทน', tag:'Oils & Fuels', bracket:'(CH3)3CCH2CH(CH3)2', build:'(CH3)3CCH2CH(CH3)2', hint:'tert-Butyl (CH₃)₃C– linked by –CH₂– to isopropyl –CH(CH₃)₂.' }
  ];

  const ORGANIC_TRIVIA = [
    { formula:'CH₄', name:'Methane', th:'มีเทน', build:'CH4', isOrg:true, exp:'Organic: carbon-hydrogen covalent framework (alkane).' },
    { formula:'CH₃COOH', name:'Acetic acid', th:'กรดแอซีติก', build:'CH3COOH', isOrg:true, exp:'Organic: carboxylic acid containing C–C and C–H bonds.' },
    { formula:'C₆H₆', name:'Benzene', th:'เบนซีน', build:'benzene:', isOrg:true, exp:'Organic: 6-carbon aromatic hydrocarbon ring.' },
    { formula:'C₅H₅N', name:'Pyridine', th:'ไพริดีน', build:'ring:pyridine', isOrg:true, exp:'Organic: 6-membered heteroaromatic ring containing carbon and nitrogen.' },
    { formula:'C₂H₅OH', name:'Ethanol', th:'เอทานอล', build:'CH3CH2OH', isOrg:true, exp:'Organic: carbon backbone with hydroxyl (–OH) group.' },
    { formula:'CO(NH₂)₂', name:'Urea', th:'ยูเรีย', build:'H2NC(=O)NH2', isOrg:true, exp:'Organic: first organic compound synthesized from inorganic precursors (Wöhler, 1828).' },
    { formula:'CO₂', name:'Carbon dioxide', th:'คาร์บอนไดออกไซด์', build:'O=C=O', isOrg:false, exp:'Inorganic exception: carbon oxides (CO, CO₂) have no C–H bonds and are inorganic.' },
    { formula:'CO', name:'Carbon monoxide', th:'คาร์บอนมอนอกไซด์', build:'C#O', isOrg:false, exp:'Inorganic exception: carbon monoxide (⁻C≡O⁺) is an inorganic carbon oxide.' },
    { formula:'H₂O₂', name:'Hydrogen peroxide', th:'ไฮโดรเจนเปอร์ออกไซด์', build:'HOOH', isOrg:false, exp:'Inorganic: contains only hydrogen and oxygen (no carbon).' },
    { formula:'SiH₄', name:'Silane', th:'ไซเลน', build:'SiH4', isOrg:false, exp:'Inorganic parent hydride: silicon analogue of methane, but contains no carbon.' },
    { formula:'H₂SO₄', name:'Sulfuric acid', th:'กรดซัลฟิวริก', build:'H2SO4', isOrg:false, exp:'Inorganic: mineral oxyacid with no carbon atoms.' },
    { formula:'Na₂CO₃', name:'Sodium carbonate', th:'โซเดียมคาร์บอเนต', build:null, isOrg:false, exp:'Inorganic exception: metal carbonates (CO₃²⁻) are classified as inorganic.' },
    { formula:'H₂O', name:'Water', th:'น้ำ', build:'H2O', isOrg:false, exp:'Inorganic: contains only hydrogen and oxygen (no carbon).' },
    { formula:'NH₃', name:'Ammonia', th:'แอมโมเนีย', build:'NH3', isOrg:false, exp:'Inorganic: nitrogen hydride with no carbon backbone.' },
    { formula:'HCN', name:'Hydrogen cyanide', th:'ไฮโดรเจนไซยาไนด์', build:'HC#N', isOrg:false, exp:'Inorganic exception: cyanides (CN⁻) are classified as inorganic.' }
  ];

  const HYDROCARBON_TRIVIA = [
    { formula:'C₄H₁₀', name:'Butane', th:'บิวเทน', build:'CH3CH2CH2CH3', isHC:true, exp:'Hydrocarbon: contains ONLY Carbon (C) and Hydrogen (H).' },
    { formula:'C₂H₄', name:'Ethene (PE monomer)', th:'อีทีน', build:'CH2=CH2', isHC:true, exp:'Hydrocarbon (alkene): made exclusively of C and H.' },
    { formula:'C₆H₁₀', name:'Cyclohexene', th:'ไซโคลเฮกซีน', build:'ring:cyclohexene', isHC:true, exp:'Cyclic hydrocarbon: made solely of C and H atoms.' },
    { formula:'C₆H₆', name:'Benzene', th:'เบนซีน', build:'benzene:', isHC:true, exp:'Aromatic hydrocarbon: contains only C and H atoms.' },
    { formula:'C₇H₈', name:'Toluene', th:'โทลูอีน', build:'benzene:1-CH3', isHC:true, exp:'Aromatic hydrocarbon: methylbenzene contains only C and H.' },
    { formula:'C₈H₈', name:'Ethenylbenzene (Styrene)', th:'สไตรีน', build:'benzene:1-CH=CH2', isHC:true, exp:'Hydrocarbon: ethenylbenzene has only C and H atoms.' },
    { formula:'C₂H₂', name:'Acetylene (Ethyne)', th:'อีไทน์', build:'HC#CH', isHC:true, exp:'Hydrocarbon (alkyne): contains only C and H.' },
    { formula:'C₂H₆O', name:'Ethanol', th:'เอทานอล', build:'CH3CH2OH', isHC:false, exp:'NOT a hydrocarbon: contains Oxygen (O) in its –OH group.' },
    { formula:'C₂H₄O', name:'Oxirane (Ethylene oxide)', th:'ออกซิเรน', build:'ring:oxirane', isHC:false, exp:'NOT a hydrocarbon: contains an Oxygen atom inside the 3-membered ring.' },
    { formula:'C₅H₅N', name:'Pyridine', th:'ไพริดีน', build:'ring:pyridine', isHC:false, exp:'NOT a hydrocarbon: contains Nitrogen (N) in the ring — heterocycle.' },
    { formula:'C₂H₃Cl', name:'Chloroethene (PVC)', th:'ไวนิลคลอไรด์', build:'CH2=CHCl', isHC:false, exp:'NOT a hydrocarbon: contains Chlorine (Cl) — haloalkene.' },
    { formula:'CH₃COOH', name:'Acetic acid', th:'กรดแอซีติก', build:'CH3COOH', isHC:false, exp:'NOT a hydrocarbon: contains Oxygen (O) atoms.' },
    { formula:'C₆H₅OH', name:'Phenol', th:'ฟีนอล', build:'benzene:1-OH', isHC:false, exp:'NOT a hydrocarbon: contains Oxygen (–OH).' },
    { formula:'C₃H₆O', name:'Propan-2-one (Acetone)', th:'แอซีโตน', build:'CH3C(=O)CH3', isHC:false, exp:'NOT a hydrocarbon: contains a carbonyl Oxygen (C=O).' }
  ];

  const CIS_TRANS_TRIVIA = [
    { spec:'direct:cis-but-2-ene', ans:'cis (Z) Isomer', name:'(2Z)-But-2-ene (cis)', exp:'Both –CH₃ groups sit on the SAME side of the C=C double bond.' },
    { spec:'direct:trans-but-2-ene', ans:'trans (E) Isomer', name:'(2E)-But-2-ene (trans)', exp:'The two –CH₃ groups sit on OPPOSITE sides across the C=C double bond.' },
    { spec:'direct:cis-1,2-dichloroethene', ans:'cis (Z) Isomer', name:'(1Z)-1,2-Dichloroethene (cis)', exp:'Both –Cl atoms are on the SAME side of C=C (polar molecule).' },
    { spec:'direct:trans-1,2-dichloroethene', ans:'trans (E) Isomer', name:'(1E)-1,2-Dichloroethene (trans)', exp:'Opposite –Cl dipoles cancel out → nonpolar trans isomer.' },
    { spec:'direct:maleic acid', ans:'cis (Z) Isomer', name:'Maleic acid — (2Z)', exp:'Both –COOH groups are on the SAME side of C=C.' },
    { spec:'direct:fumaric acid', ans:'trans (E) Isomer', name:'Fumaric acid — (2E)', exp:'The two –COOH groups are on OPPOSITE sides of C=C.' },
    { spec:'CH2=CHCH3', ans:'Cannot have cis/trans', name:'Propene (CH₂=CH–CH₃)', exp:'C1 has TWO identical H atoms, so swapping them gives the exact same molecule — NO cis/trans!' },
    { spec:'CH2=C(CH3)2', ans:'Cannot have cis/trans', name:'2-Methylpropene', exp:'Both C1 (two H’s) and C2 (two CH₃’s) have identical pairs — NO cis/trans possible!' }
  ];

  // Pre-Organic Foundations Question Bank (VSEPR, Formal Charge, σ/π, Polarity/IMFs & ARIO pKₐ)
  const PRE_ORGANIC_TRIVIA = [
    {
      topic:'VSEPR', build:'H2O',
      q:'What is the molecular geometry and approximate H–O–H bond angle of Water (H₂O)?',
      choices:['Bent (~104.5°)', 'Linear (180°)', 'Trigonal planar (120°)', 'Tetrahedral (109.5°)'],
      ans:'Bent (~104.5°)',
      exp:'Oxygen has 2 bonding pairs + 2 lone pairs (sp³, SN = 4); the 2 lone pairs compress the angle from 109.5° down to ~104.5°.'
    },
    {
      topic:'VSEPR', build:'NH3',
      q:'What is the molecular geometry of Ammonia (NH₃) and most neutral amines (R–NH₂)?',
      choices:['Trigonal pyramidal (~107°)', 'Trigonal planar (120°)', 'Tetrahedral (109.5°)', 'T-shaped (<90°)'],
      ans:'Trigonal pyramidal (~107°)',
      exp:'Nitrogen has 3 bonding pairs + 1 lone pair (AX₃E, sp³), pushing the three bonds into a ~107° pyramid.'
    },
    {
      topic:'VSEPR', build:'CO2',
      q:'Why is Carbon Dioxide (CO₂) a NONPOLAR molecule even though C=O bonds are polar?',
      choices:['Linear (180°) symmetry cancels both dipoles', 'C and O have equal electronegativity', 'CO₂ has only σ bonds', 'CO₂ has 2 lone pairs on Carbon'],
      ans:'Linear (180°) symmetry cancels both dipoles',
      exp:'Central sp Carbon has 0 lone pairs (180° linear), so the two equal C=O bond dipoles pull in opposite directions and cancel (μ = 0 D).'
    },
    {
      topic:'VSEPR', build:'BF3',
      q:'Boron Trifluoride (BF₃) has 3 bonds and 0 lone pairs on Boron. What are its hybridization and shape?',
      choices:['sp² — Trigonal planar (120°)', 'sp³ — Trigonal pyramidal (107°)', 'sp — Linear (180°)', 'sp³d — T-shaped (90°)'],
      ans:'sp² — Trigonal planar (120°)',
      exp:'Steric number 3 with 0 lone pairs gives a flat 120° trigonal planar geometry (and an empty 2p orbital → strong Lewis acid).'
    },
    {
      topic:'Formal Charge', build:'NH4+',
      q:'Using FC = V − 2(LP) − B, what is the Formal Charge on Nitrogen in Ammonium (NH₄⁺)?',
      choices:['+1', '0', '−1', '+2'],
      ans:'+1',
      exp:'Nitrogen is in Group 15 (V = 5) with 0 lone pairs and 4 bonds: FC = 5 − 0 − 4 = +1 (with a full 8 e⁻ octet!).'
    },
    {
      topic:'Formal Charge', build:'BH4-',
      q:'What is the Formal Charge on Boron in Borohydride (BH₄⁻, the active ion in NaBH₄)?',
      choices:['−1', '0', '+1', '−2'],
      ans:'−1',
      exp:'Boron is in Group 13 (V = 3) with 0 lone pairs and 4 bonds: FC = 3 − 0 − 4 = −1.'
    },
    {
      topic:'Formal Charge', build:'CH3+',
      q:'A carbocation (CH₃⁺) has 3 bonds and 0 lone pairs on Carbon. What is its Formal Charge and geometry?',
      choices:['+1 and Trigonal planar (sp²)', '−1 and Trigonal pyramidal (sp³)', '0 and Tetrahedral (sp³)', '+1 and Linear (sp)'],
      ans:'+1 and Trigonal planar (sp²)',
      exp:'FC = 4 − 0 − 3 = +1, leaving 6 valence electrons (SN = 3, sp² flat 120°) with an empty p orbital.'
    },
    {
      topic:'σ vs π Bonds', build:'CH2=CH2',
      q:'Why can a C–C single bond rotate freely at room temperature while a C=C double bond is locked?',
      choices:['Twisting C=C breaks side-by-side π orbital overlap', 'Double bonds are longer than single bonds', 'C=C has no σ bond', 'Carbon is sp³ hybridized in alkenes'],
      ans:'Twisting C=C breaks side-by-side π orbital overlap',
      exp:'A σ bond stays intact during rotation, whereas twisting a C=C π bond to 90° breaks parallel p-orbital overlap (~264 kJ/mol barrier).'
    },
    {
      topic:'Polarity & IMFs', build:'CH3CH2OH',
      q:'Ethanol (C₂H₆O, BP 78 °C) and Dimethyl Ether (C₂H₆O, BP −24 °C) are isomers. Why does Ethanol boil 102 °C higher?',
      choices:['Ethanol forms intermolecular Hydrogen Bonds (–O–H)', 'Ethanol has a higher molar mass', 'Dimethyl ether is completely nonpolar', 'Ethanol has a C=O double bond'],
      ans:'Ethanol forms intermolecular Hydrogen Bonds (–O–H)',
      exp:'Both have identical molar mass (46 g/mol), but only Ethanol has an H bonded directly to O for strong H-bonding.'
    },
    {
      topic:'Polarity & IMFs', build:'CCl4',
      q:'Between CCl₄ and CHCl₃ (Chloroform), which molecule has a net dipole moment (is POLAR)?',
      choices:['CHCl₃ only (asymmetric tetrahedron)', 'CCl₄ only (more Cl atoms)', 'Both are nonpolar', 'Both are equally polar'],
      ans:'CHCl₃ only (asymmetric tetrahedron)',
      exp:'In CCl₄ all four C–Cl dipoles cancel symmetrically (0.00 D); replacing one Cl with H breaks symmetry in CHCl₃ (1.04 D).'
    },
    {
      topic:'Polarity & IMFs', build:'CH3(CH2)3CH3',
      q:'Why does straight-chain n-Pentane (BP 36 °C) boil higher than spherical Neopentane (BP 9.5 °C)?',
      choices:['Larger surface area → stronger London Dispersion Forces', 'n-Pentane forms Hydrogen Bonds', 'n-Pentane has higher molar mass', 'Neopentane has a double bond'],
      ans:'Larger surface area → stronger London Dispersion Forces',
      exp:'Both are nonpolar C₅H₁₂ isomers, but extended linear chains pack with greater contact area for stronger LDF attractions.'
    },
    {
      topic:'Resonance', build:'CH3COO-',
      q:'When drawing curved-arrow resonance structures (e.g., Acetate CH₃COO⁻), what is allowed to move?',
      choices:['Only π electrons and lone pairs (NEVER atoms!)', 'Hydrogen atoms and σ bonds', 'Carbon nuclei along the chain', 'Both atoms and total charge'],
      ans:'Only π electrons and lone pairs (NEVER atoms!)',
      exp:'Resonance contributors must keep the exact same σ-bond skeleton and atom positions — only delocalized π and nonbonding e⁻ shift.'
    },
    {
      topic:'ARIO Acidity', build:'F3CCOOH',
      q:'Why is Trifluoroacetic acid (CF₃COOH, pKₐ 0.23) ~30,000× more acidic than Acetic acid (CH₃COOH, pKₐ 4.76)?',
      choices:['Inductive e⁻ withdrawal by 3 F atoms stabilizes CF₃COO⁻', 'Fluorine donates lone pairs into –COOH', 'CF₃COOH has a larger carbon chain', 'Acetic acid cannot form resonance'],
      ans:'Inductive e⁻ withdrawal by 3 F atoms stabilizes CF₃COO⁻',
      exp:'ARIO (I = Induction): three highly electronegative Fluorines pull electron density through σ bonds, stabilizing the conjugate base.'
    },
    {
      topic:'ARIO Acidity', build:'HC#CH',
      q:'Using the ARIO Orbital rule (% s-character), which hydrocarbon C–H bond is the MOST acidic?',
      choices:['Terminal Alkyne (sp, 50% s, pKₐ ~25)', 'Alkene (sp², 33% s, pKₐ ~44)', 'Alkane (sp³, 25% s, pKₐ ~50)', 'All C–H bonds have equal pKₐ'],
      ans:'Terminal Alkyne (sp, 50% s, pKₐ ~25)',
      exp:'Higher % s-character holds the conjugate base lone pair closer to the positively charged carbon nucleus, stabilizing HC≡C⁻.'
    },
    {
      topic:'Lewis Acid–Base', build:'BH3',
      q:'In the reaction :NH₃ + BH₃ → H₃N⁺–BH₃⁻, what role does Ammonia (:NH₃) play?',
      choices:['Lewis Base / Nucleophile (donates lone pair)', 'Lewis Acid / Electrophile (accepts lone pair)', 'Brønsted Acid (donates H⁺)', 'Inert Catalyst'],
      ans:'Lewis Base / Nucleophile (donates lone pair)',
      exp:'A Lewis base / nucleophile is an electron-pair donor; BH₃ has an empty 2p orbital and acts as the Lewis acid.'
    },
    {
      topic:'Acid–Base Lab', build:'CH3COOH',
      q:'At the half-equivalence point of a weak acid titration (12.5 mL NaOH added to 25 mL CH₃COOH), what equals pH?',
      choices:['pH = pKₐ (4.76, maximum buffer capacity)', 'pH = 7.00 (neutral)', 'pH = 14.00', 'pH = 0.00'],
      ans:'pH = pKₐ (4.76, maximum buffer capacity)',
      exp:'At half-equivalence [A⁻] = [HA], so log([A⁻]/[HA]) = 0 and Henderson–Hasselbalch gives pH = pKₐ.'
    }
  ];

  global.ChemQuizData = {
    VALENCE_MAP, EL_CI, FEEDBACK, CORE_POOL, BRACKET_POOL,
    ORGANIC_TRIVIA, HYDROCARBON_TRIVIA, CIS_TRANS_TRIVIA, PRE_ORGANIC_TRIVIA,
    version: '1.2.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);