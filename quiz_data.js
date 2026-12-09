/**
 * quiz_data.js v1.1 — Organic Chemistry Quiz Question Banks & Feedback Pools (IUPAC 2013 PINs)
 * Add new naming compounds, bracket formulas, trivia items, or custom praise here!
 */
(function (global) {
  'use strict';

  const VALENCE_MAP = {
    H:1, B:3, C:4, N:3, O:2, F:1, Al:3, Si:4, P:3, S:2, Cl:1,
    Ga:3, Ge:4, As:3, Se:2, Br:1, In:3, Sn:4, Sb:3, Te:2, I:1, Pb:4, Bi:3,
    Na:1, Mg:2, K:1, Ca:2, Fe:3, Cu:2, Zn:2
  };
  const EL_CI = {};
  Object.keys(VALENCE_MAP).forEach(k => { EL_CI[k.toLowerCase()] = k; });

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
      'Organic chemistry pro! 🔥 First try!'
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
      'Incorrect — check the functional group or carbon count!'
    ]
  };

  const CORE_POOL = [
    { iupac:'Ethanol', display:'Ethyl alcohol', th:'เอทานอล', tag:'Alcohols & Acids', build:'CH3CH2OH' },
    { iupac:'Acetic acid', display:'Ethanoic acid (PIN)', th:'กรดแอซีติก', tag:'Alcohols & Acids', build:'CH3COOH', aliases:['ethanoic acid','vinegar'] },
    { iupac:'Formic acid', display:'Methanoic acid (PIN)', th:'กรดฟอร์มิก (กรดมด)', tag:'Alcohols & Acids', build:'HCOOH', aliases:['methanoic acid'] },
    { iupac:'Propan-2-one', display:'Acetone (PIN)', th:'แอซีโตน (โพรแพน-2-โอน)', tag:'Alcohols & Acids', build:'CH3C(=O)CH3', aliases:['propanone','acetone'] },
    { iupac:'Butan-2-one', display:'MEK / Ethyl methyl ketone (PIN)', th:'บิวแทน-2-โอน', tag:'Blue Book PINs', build:'CH3CH2C(=O)CH3', aliases:['butanone','mek'] },
    { iupac:'2-Chloroethan-1-ol', display:'Ethylene chlorohydrin (PIN)', th:'2-คลอโรเอทาน-1-ออล', tag:'Blue Book PINs', build:'ClCH2CH2OH', aliases:['2-chloroethanol'] },
    { iupac:'Acetyl chloride', display:'Ethanoyl chloride (PIN)', th:'แอซีทิลคลอไรด์', tag:'Blue Book PINs', build:'CH3C(=O)Cl', aliases:['ethanoyl chloride'] },
    { iupac:'Ethanethiol', display:'Ethyl mercaptan (PIN)', th:'อีเทนไทออล', tag:'Blue Book PINs', build:'CH3CH2SH', aliases:['ethyl mercaptan'] },
    { iupac:'Methoxymethane', display:'Dimethyl ether', th:'ไดเมทิลอีเทอร์', tag:'Alcohols & Acids', build:'CH3OCH3' },
    { iupac:'Acetylene', display:'Ethyne (PIN)', th:'อีไทน์ (อะเซทิลีน)', tag:'Plastics', build:'HC#CH', aliases:['ethyne'] },
    { iupac:'Propane', display:'LPG Cooking Gas', th:'โพรเพน', tag:'Oils & Fuels', build:'CH3CH2CH3' },
    { iupac:'Butane', display:'LPG / Lighter Fuel', th:'บิวเทน', tag:'Oils & Fuels', build:'CH3CH2CH2CH3' },
    { iupac:'2-Methylpropane', display:'Isobutane', th:'ไอโซบิวเทน', tag:'Oils & Fuels', build:'CH3CH(CH3)CH3' },
    { iupac:'Pentane', display:'Gasoline fraction (C₅)', th:'เพนเทน', tag:'Oils & Fuels', build:'CH3CH2CH2CH2CH3' },
    { iupac:'But-1-yne', display:'', th:'บิวต์-1-ไอน์', tag:'Alcohols & Acids', build:'HC#CCH2CH3' },
    { iupac:'2-Methylpropan-1-ol', display:'Isobutanol', th:'ไอโซบิวทานอล', tag:'Alcohols & Acids', build:'HOCH2CH(CH3)CH3' },
    { iupac:'Propan-2-ol', display:'Isopropanol', th:'ไอโซโพรพานอล', tag:'Alcohols & Acids', build:'CH3CH(OH)CH3' },
    { iupac:'Chloroethene', display:'Vinyl chloride — PVC (#3)', th:'ไวนิลคลอไรด์ (PVC)', tag:'Plastics', build:'CH2=CHCl' },
    { iupac:'Ethene', display:'Ethylene — PE (#2/#4)', th:'อีทีน (PE)', tag:'Plastics', build:'CH2=CH2' },
    { iupac:'Propene', display:'Propylene — PP (#5)', th:'โพรพีน (PP)', tag:'Plastics', build:'CH2=CHCH3' },
    { iupac:'Oxirane', display:'Ethylene oxide (PIN)', th:'ออกซิเรน', tag:'Heterocycles', build:'ring:oxirane', aliases:['ethylene oxide'] },
    { iupac:'Pyridine', display:'Aromatic N-Ring (PIN)', th:'ไพริดีน', tag:'Heterocycles', build:'ring:pyridine' },
    { iupac:'1H-Pyrrole', display:'Pyrrole (PIN)', th:'ไพร์โรล', tag:'Heterocycles', build:'ring:1H-pyrrole', aliases:['pyrrole'] },
    { iupac:'Methylbenzene', display:'Toluene', th:'โทลูอีน', tag:'Aromatics', build:'benzene:1-CH3', aliases:['toluene'] },
    { iupac:'Phenol', display:'Hydroxybenzene (PIN)', th:'ฟีนอล', tag:'Aromatics', build:'benzene:1-OH', aliases:['hydroxybenzene'] },
    { iupac:'Aniline', display:'Aminobenzene (PIN)', th:'อะนิลีน', tag:'Aromatics', build:'benzene:1-NH2', aliases:['aminobenzene'] },
    { iupac:'Chloromethane', display:'Methyl chloride', th:'คลอโรมีเทน', tag:'Alcohols & Acids', build:'CH3Cl' },
    { iupac:'Methanamine', display:'Methylamine', th:'เมทานามีน', tag:'Alcohols & Acids', build:'CH3NH2' }
  ];

  const BRACKET_POOL = [
    { iupac:'Hexane', th:'เฮกเซน', tag:'Oils & Fuels', bracket:'CH3(CH2)4CH3', build:'CH3(CH2)4CH3', hint:'6-carbon straight alkane: CH₃ + four CH₂ units + CH₃.' },
    { iupac:'Pentane', th:'เพนเทน', tag:'Oils & Fuels', bracket:'CH3(CH2)3CH3', build:'CH3(CH2)3CH3', hint:'5-carbon straight alkane: CH₃ + three CH₂ units + CH₃.' },
    { iupac:'4,4-Dimethylpentanoic acid', th:'กรด 4,4-ไดเมทิลเพนทาโนอิก', tag:'Alcohols & Acids', bracket:'(CH3)3C(CH2)2COOH', build:'(CH3)3C(CH2)2COOH', hint:'tert-Butyl group (CH₃)₃C– followed by two CH₂ units and –COOH.' },
    { iupac:'2-Methylpropane', th:'2-เมทิลโพรเพน', tag:'Oils & Fuels', bracket:'(CH3)3CH', build:'(CH3)3CH', hint:'Central CH bonded to three identical CH₃ groups.' },
    { iupac:'2,2-Dimethylpropane', th:'2,2-ไดเมทิลโพรเพน (นีโอเพนเทน)', tag:'Oils & Fuels', bracket:'(CH3)4C', build:'(CH3)4C', hint:'Central carbon bonded to four identical CH₃ groups: (CH₃)₄C.' },
    { iupac:'Propan-2-ol', th:'โพรแพน-2-ออล', tag:'Alcohols & Acids', bracket:'(CH3)2CHOH', build:'(CH3)2CHOH', hint:'Two CH₃ groups attached to a CH–OH carbon.' },
    { iupac:'2-Methylpropan-2-ol', th:'เติร์ต-บิวทานอล', tag:'Alcohols & Acids', bracket:'(CH3)3COH', build:'(CH3)3COH', hint:'Three CH₃ groups on one central carbon holding –OH.' },
    { iupac:'2-Methylpropan-1-ol', th:'ไอโซบิวทานอล', tag:'Alcohols & Acids', bracket:'(CH3)2CHCH2OH', build:'(CH3)2CHCH2OH', hint:'Isopropyl (CH₃)₂CH– attached to –CH₂OH.' },
    { iupac:'3-Methylbutan-1-ol', th:'ไอโซเอมิลแอลกอฮอล์', tag:'Alcohols & Acids', bracket:'(CH3)2CH(CH2)2OH', build:'(CH3)2CH(CH2)2OH', hint:'(CH₃)₂CH– followed by two CH₂ units and –OH.' },
    { iupac:'4-Methylpent-1-ene', th:'4-เมทิลเพนต์-1-อีน', tag:'Oils & Fuels', bracket:'(CH3)2CHCH2CH=CH2', build:'(CH3)2CHCH2CH=CH2', hint:'Starts with (CH₃)₂CH–, then –CH₂–, ending with –CH=CH₂.' },
    { iupac:'3,3-Dimethylbut-1-yne', th:'3,3-ไดเมทิลบิวต์-1-ไอน์', tag:'Alcohols & Acids', bracket:'(CH3)3CC≡CH', build:'(CH3)3CC#CH', hint:'(CH₃)₃C– bonded directly to a terminal alkyne –C≡CH.' },
    { iupac:'Acetic acid', th:'กรดแอซีติก', tag:'Alcohols & Acids', bracket:'CH3COOH', build:'CH3COOH', hint:'Methyl group bonded to carboxylic acid –COOH.' },
    { iupac:'Butanoic acid', th:'กรดบิวทาโนอิก', tag:'Alcohols & Acids', bracket:'CH3(CH2)2COOH', build:'CH3(CH2)2COOH', hint:'CH₃ + two CH₂ units + carboxylic acid –COOH.' },
    { iupac:'2-Hydroxypropanoic acid', th:'กรดแลกติก', tag:'Alcohols & Acids', bracket:'CH3CH(OH)COOH', build:'CH3CH(OH)COOH', hint:'CH₃–CH with an (OH) branch, ending in –COOH.' },
    { iupac:'4-Chloropentan-2-one', th:'4-คลอโรเพนแทน-2-โอน', tag:'Blue Book PINs', bracket:'CH3CH(Cl)CH2COCH3', build:'CH3CH(Cl)CH2C(=O)CH3', hint:'Blue Book Table 1.2: CH₃CH(Cl)–CH₂–CO–CH₃.' },
    { iupac:'2,2,4-Trimethylpentane', th:'ไอโซออกเทน', tag:'Oils & Fuels', bracket:'(CH3)3CCH2CH(CH3)2', build:'(CH3)3CCH2CH(CH3)2', hint:'tert-Butyl (CH₃)₃C– linked by –CH₂– to isopropyl –CH(CH₃)₂.' }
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
    { spec:'direct:cis-but-2-ene', ans:'cis (Z) Isomer', name:'cis-But-2-ene', exp:'Both –CH₃ groups sit on the SAME side of the C=C double bond.' },
    { spec:'direct:trans-but-2-ene', ans:'trans (E) Isomer', name:'trans-But-2-ene', exp:'The two –CH₃ groups sit on OPPOSITE sides across the C=C double bond.' },
    { spec:'direct:cis-1,2-dichloroethene', ans:'cis (Z) Isomer', name:'cis-1,2-Dichloroethene', exp:'Both –Cl atoms are on the SAME side of C=C (polar molecule).' },
    { spec:'direct:trans-1,2-dichloroethene', ans:'trans (E) Isomer', name:'trans-1,2-Dichloroethene', exp:'Opposite –Cl dipoles cancel out → nonpolar trans isomer.' },
    { spec:'direct:maleic acid', ans:'cis (Z) Isomer', name:'Maleic acid', exp:'Both –COOH groups are on the SAME side of C=C.' },
    { spec:'direct:fumaric acid', ans:'trans (E) Isomer', name:'Fumaric acid', exp:'The two –COOH groups are on OPPOSITE sides of C=C.' },
    { spec:'CH2=CHCH3', ans:'Cannot have cis/trans', name:'Propene (CH₂=CH–CH₃)', exp:'C1 has TWO identical H atoms, so swapping them gives the exact same molecule — NO cis/trans!' },
    { spec:'CH2=C(CH3)2', ans:'Cannot have cis/trans', name:'2-Methylpropene', exp:'Both C1 (two H’s) and C2 (two CH₃’s) have identical pairs — NO cis/trans possible!' }
  ];

  global.ChemQuizData = {
    VALENCE_MAP, EL_CI, FEEDBACK, CORE_POOL, BRACKET_POOL,
    ORGANIC_TRIVIA, HYDROCARBON_TRIVIA, CIS_TRANS_TRIVIA,
    version: '1.1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);