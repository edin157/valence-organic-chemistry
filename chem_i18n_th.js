/**
 * chem_i18n_th.js v1.1 — Shared Thai Compound Name Dictionary & IUPAC Transliterator
 * Used by Builder, Quiz Mode, and React Mode ("Type Any Compound").
 * Reads all entries from window.CUSTOM_COMPOUNDS (compounds.js + compounds_additional.js).
 * Upgrades in v1.1:
 *  - Fixes hyphen loss on locant-split Thai IUPAC names (e.g. โพรแพน-2-ออล → propan-2-ol, อีเทน-1,2-ไดออล → ethane-1,2-diol)
 *  - Normalizes Thai numerals (๐–๙ → 0–9) & adds N-alkyl / tert-butyl / isopropyl rules
 *  - Adds Thai dictionary coverage for Pre-Organic VSEPR, ARIO acids & new heterocycles
 */
(function (global) {
  'use strict';

  const THAI_RE = /[\u0E00-\u0E7F]/;
  const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';

  function normalizeThaiDigits(s) {
    let out = String(s || '');
    for (let i = 0; i < 10; i++) out = out.split(THAI_DIGITS[i]).join(String(i));
    return out;
  }

  const THAI_NAME_MAP = {
    // Alkanes, alkenes, alkynes & cycloalkanes
    'มีเทน':'methane', 'อีเทน':'ethane', 'โพรเพน':'propane', 'โพรแพน':'propane',
    'บิวเทน':'butane', 'บิวแทน':'butane', 'เพนเทน':'pentane', 'เพนแทน':'pentane',
    'เฮกเซน':'hexane', 'เฮกแซน':'hexane', 'เฮปเทน':'heptane', 'ออกเทน':'octane',
    'โนเนน':'nonane', 'เดเคน':'decane', 'โดเดเคน':'dodecane', 'เฮกซะเดเคน':'hexadecane',
    'ไอโซบิวเทน':'2-methylpropane', 'นีโอเพนเทน':'2,2-dimethylpropane', 'ไอโซเพนเทน':'2-methylbutane',
    'ไซโคลโพรเพน':'cyclopropane', 'ไซโคลบิวเทน':'cyclobutane', 'ไซโคลบิวทีน':'cyclobutene',
    'ไซโคลเพนเทน':'cyclopentane', 'ไซโคลเพนทีน':'cyclopentene',
    'ไซโคลเฮกเซน':'cyclohexane', 'ไซโคลเฮกซีน':'cyclohexene',
    'ไซโคลเฮปเทน':'cycloheptane', 'ไซโคลออกเทน':'cyclooctane',
    'ไซโคลเฮกซานอล':'cyclohexanol',
    'อีทีน':'ethene', 'เอทิลีน':'ethene', 'โพรพีน':'propene', 'โพรพิลีน':'propene',
    'บิวทีน':'but-1-ene', 'บิวทิลีน':'but-1-ene', 'เพนทีน':'pent-1-ene', 'เฮกซีน':'hex-1-ene',
    'อีไทน์':'ethyne', 'อะเซทิลีน':'ethyne', 'แอซีทิลีน':'ethyne', 'อะเซติลีน':'ethyne',
    'โพรไพน์':'propyne', 'บิวไทน์':'but-1-yne', 'โบรโมอีไทน์':'bromoethyne',

    // Alcohols, thiols, peroxides & ethers
    'เมทานอล':'methanol', 'เมทิลแอลกอฮอล์':'methanol', 'แอลกอฮอล์ไม้':'methanol',
    'เอทานอล':'ethanol', 'เอทิลแอลกอฮอล์':'ethanol', 'แอลกอฮอล์':'ethanol', 'แอลกอฮอล์ล้างแผล':'ethanol',
    'โพรพานอล':'propan-1-ol', 'โพรพิลแอลกอฮอล์':'propan-1-ol',
    'ไอโซโพรพานอล':'propan-2-ol', 'ไอโซโพรพิลแอลกอฮอล์':'propan-2-ol',
    'บิวทานอล':'butan-1-ol', 'บิวทิลแอลกอฮอล์':'butan-1-ol',
    'ไอโซเอมิลแอลกอฮอล์':'3-methylbutan-1-ol', 'เพนทานอล':'pentan-1-ol', 'เฮกซานอล':'hexan-1-ol',
    'เอทิลีนไกลคอล':'ethane-1,2-diol', 'กลีเซอรอล':'propane-1,2,3-triol', 'กลีเซอรีน':'propane-1,2,3-triol',
    'อีเทนไทออล':'ethanethiol', 'เมเทนไทออล':'methanethiol',
    'ไดเมทิลอีเทอร์':'methoxymethane', 'ไดเอทิลอีเทอร์':'ethoxyethane', 'อีเทอร์':'ethoxyethane',
    'แอนิโซล':'anisole', 'เมทอกซีเบนซีน':'anisole',
    'เมทิลไฮโดรเปอร์ออกไซด์':'methaneperoxol', 'ไดเมทิลเปอร์ออกไซด์':'dimethyl peroxide',

    // Aldehydes & ketones
    'เมทานาล':'methanal', 'ฟอร์มาลดีไฮด์':'methanal', 'ฟอร์มาลีน':'methanal',
    'เอทานาล':'ethanal', 'แอซีทัลดีไฮด์':'ethanal', 'อะเซทัลดีไฮด์':'ethanal',
    'โพรพานาล':'propanal', 'บิวทานาล':'butanal', 'เบนซาลดีไฮด์':'benzaldehyde',
    'แอซีโตน':'propan-2-one', 'อะซิโตน':'propan-2-one', 'โพรพาโนน':'propan-2-one', 'โพรแพน-2-โอน':'propan-2-one', 'ยาล้างเล็บ':'propan-2-one',
    'บิวทาโนน':'butan-2-one', 'บิวแทน-2-โอน':'butan-2-one', 'เมทิลเอทิลคีโตน':'butan-2-one',
    'เพนแทน-3-โอน':'pentan-3-one', 'ไดเอทิลคีโตน':'pentan-3-one', 'อะซีโทฟีโนน':'acetophenone',

    // Carboxylic acids, diacids, acyl halides, anhydrides & esters
    'กรดเมทาโนอิก':'formic acid', 'กรดฟอร์มิก':'formic acid', 'กรดมด':'formic acid',
    'กรดเอทาโนอิก':'acetic acid', 'กรดแอซีติก':'acetic acid', 'กรดอะซิติก':'acetic acid',
    'กรดน้ำส้ม':'acetic acid', 'น้ำส้มสายชู':'acetic acid',
    'กรดโพรพาโนอิก':'propanoic acid', 'กรดบิวทาโนอิก':'butanoic acid', 'กรดบิวทีริก':'butanoic acid',
    'กรดอะคริลิก':'prop-2-enoic acid', 'กรดออกซาลิก':'oxalic acid',
    'กรดมาโลนิก':'propanedioic acid', 'กรดซักซินิก':'butanedioic acid',
    'กรดเบนโซอิก':'benzoic acid', 'กรดซาลิไซลิก':'salicylic acid', 'กรดทาลิก':'phthalic acid',
    'กรดเทเรฟทาลิก':'terephthalic acid', 'กรดแลกติก':'lactic acid',
    'กรดมาเลอิก':'maleic acid', 'กรดมาลีอิก':'maleic acid', 'กรดฟูมาริก':'fumaric acid',
    'กรดเบนซีนซัลโฟนิก':'benzenesulfonic acid',
    'กรดไดฟลูออโรแอซีติก':'difluoroacetic acid', 'กรดไตรฟลูออโรแอซีติก':'2,2,2-trifluoroethanoic acid',
    'แอซีทิลคลอไรด์':'acetyl chloride', 'อะซิทิลคลอไรด์':'acetyl chloride',
    'แอซีติกแอนไฮไดรด์':'acetic anhydride', 'อะซิติกแอนไฮไดรด์':'acetic anhydride',
    'เมทิลฟอร์เมต':'methyl methanoate', 'เมทิลแอซีเตต':'methyl acetate', 'เมทิลอะซิเตต':'methyl acetate',
    'เอทิลแอซีเตต':'ethyl acetate', 'เอทิลอะซิเตต':'ethyl acetate', 'เอทิลเอทาโนเอต':'ethyl acetate',
    'เมทิลซาลิไซเลต':'methyl salicylate', 'น้ำมันระกำ':'methyl salicylate',

    // Amines, amides & nitriles
    'เมทานามีน':'methanamine', 'เมทิลเอมีน':'methanamine',
    'เอทานามีน':'ethanamine', 'เอทิลเอมีน':'ethanamine',
    'โพรพานามีน':'propan-1-amine', 'ไดเมทิลเอมีน':'dimethylamine', 'ไตรเมทิลเอมีน':'trimethylamine',
    'แอนิลีน':'aniline', 'อะนิลีน':'aniline',
    'ฟอร์มาไมด์':'methanamide', 'แอซีทาไมด์':'acetamide', 'อะเซทาไมด์':'acetamide',
    'อะซีโตไนไตรล์':'acetonitrile', 'เบนโซไนไตรล์':'benzonitrile', 'ยูเรีย':'urea',

    // Aromatics, polycyclics & heterocycles
    'เบนซีน':'benzene', 'โทลูอีน':'toluene', 'เมทิลเบนซีน':'toluene',
    'ฟีนอล':'phenol', 'สไตรีน':'ethenylbenzene', 'ไซลีน':'1,4-dimethylbenzene',
    'โบรโมเบนซีน':'bromobenzene', 'คลอโรเบนซีน':'chlorobenzene', 'ไนโตรเบนซีน':'nitrobenzene',
    'แนฟทาลีน':'naphthalene', 'ลูกเหม็น':'naphthalene', 'ไบฟีนิล':'1,1\'-biphenyl',
    'เตตระลิน':'1,2,3,4-tetrahydronaphthalene', 'เดคาลิน':'decahydronaphthalene',
    'นอร์บอร์แนน':'bicyclo[2.2.1]heptane', 'นอร์บอร์เนน':'bicyclo[2.2.1]heptane',
    'ออกซิเรน':'oxirane', 'เอทิลีนออกไซด์':'oxirane',
    'ออกโซเลน':'oxolane', 'เตตระไฮโดรฟิวแรน':'oxolane', 'ไดออกเซน':'1,4-dioxane', 'มอร์โฟลีน':'morpholine',
    'ไพริดีน':'pyridine', 'ไพราซีน':'pyrazine', 'ไพริมิดีน':'pyrimidine', 'ไพริดาซีน':'pyridazine',
    'พิเพอริดีน':'piperidine', 'ไพแรน':'2H-pyran', 'ไพโรลิดีน':'pyrrolidine',
    'ไพร์โรล':'1H-pyrrole', 'ฟิวแรน':'furan', 'ไทโอฟีน':'thiophene',
    'อิมิดาโซล':'1H-imidazole', 'ออกซาโซล':'1,3-oxazole', 'ไทอะโซล':'1,3-thiazole',
    'อินโดล':'1H-indole', 'ควิโนลีน':'quinoline',

    // Haloalkanes, polymers & everyday items
    'คลอโรมีเทน':'chloromethane', 'เมทิลคลอไรด์':'chloromethane', 'ไอโอโดมีเทน':'iodomethane',
    'ไดคลอโรมีเทน':'dichloromethane', 'คลอโรฟอร์ม':'trichloromethane', 'ไตรคลอโรมีเทน':'trichloromethane',
    'คาร์บอนเตตระคลอไรด์':'tetrachloromethane', 'เตตระคลอโรมีเทน':'tetrachloromethane',
    'โบรโมอีเทน':'bromoethane', 'คลอโรอีเทน':'chloroethane', 'ไวนิลคลอไรด์':'chloroethene',
    'พอลิเอทิลีน':'ethene', 'พอลิโพรพิลีน':'propene', 'พอลิสไตรีน':'ethenylbenzene',
    'พีวีซี':'chloroethene', 'เทฟลอน':'tetrafluoroethene',
    'แอสไพริน':'aspirin', 'พาราเซตามอล':'paracetamol', 'วานิลลิน':'vanillin',

    // Blue Book heterane hydrides, Pre-Organic VSEPR inorganics & ions
    'น้ำ':'water', 'ออกซิเดน':'water', 'ไฮโดรเจนเปอร์ออกไซด์':'hydrogen peroxide',
    'คาร์บอนไดออกไซด์':'carbon dioxide', 'น้ำแข็งแห้ง':'carbon dioxide',
    'คาร์บอนมอนอกไซด์':'carbon monoxide', 'กรดคาร์บอนิก':'carbonic acid',
    'ซัลเฟอร์ไดออกไซด์':'sulfur dioxide', 'ซัลเฟอร์ไตรออกไซด์':'sulfur trioxide',
    'โบรอนไตรฟลูออไรด์':'boron trifluoride', 'เบริลเลียมคลอไรด์':'beryllium chloride',
    'ฟอสฟอรัสไตรคลอไรด์':'phosphorus trichloride',
    'แก๊สออกซิเจน':'dioxygen', 'ออกซิเจน':'dioxygen', 'โอโซน':'ozone',
    'แก๊สไฮโดรเจน':'hydrogen gas', 'แก๊สไนโตรเจน':'nitrogen gas',
    'แอมโมเนีย':'ammonia', 'อะเซน':'ammonia', 'ไฮดราซีน':'hydrazine', 'ไดอะซีน':'diazene',
    'ไฮดรอกซิลเอมีน':'hydroxylamine',
    'ไซเลน':'silane', 'ฟอสเฟน':'phosphane', 'ฟอสฟีน':'phosphane',
    'ซัลเฟน':'sulfane', 'ไฮโดรเจนซัลไฟด์':'sulfane', 'แก๊สไข่เน่า':'sulfane',
    'โบเรน':'borane', 'อะลูเมน':'alumane',
    'กรดไฮโดรคลอริก':'hydrochloric acid', 'กรดเกลือ':'hydrochloric acid',
    'กรดไฮโดรโบรมิก':'hydrobromic acid', 'กรดไนตริก':'nitric acid',
    'กรดซัลฟิวริก':'sulfuric acid', 'กรดกำมะถัน':'sulfuric acid', 'กรดฟอสฟอริก':'phosphoric acid',
    'แอมโมเนียมไอออน':'ammonium ion', 'ไฮโดรเนียมไอออน':'hydronium ion',
    'ไฮดรอกไซด์ไอออน':'hydroxide ion', 'โซเดียมไฮดรอกไซด์':'hydroxide ion',
    'โบโรไฮไดรด์ไอออน':'borohydride', 'คาร์โบแคตไอออน':'carbocation', 'คาร์บแอนไอออน':'carbanion',
    'ไซยาไนด์ไอออน':'cyanide ion', 'ไนไตรต์ไอออน':'nitrite ion', 'ไนเตรตไอออน':'nitrate ion',
    'คาร์บอเนตไอออน':'carbonate ion', 'ไบคาร์บอเนตไอออน':'bicarbonate ion',
    'แอซีเตตไอออน':'acetate ion', 'ซัลเฟตไอออน':'sulfate ion', 'ฟอสเฟตไอออน':'phosphate ion',
    'ไพริดิเนียมไอออน':'pyridin-1-ium', 'อีทานามิเนียมไอออน':'ethanaminium'
  };

  function hasThai(s) {
    return THAI_RE.test(String(s || ''));
  }

  function normThaiKey(s) {
    return normalizeThaiDigits(s)
      .trim()
      .toLowerCase()
      .replace(/^สาร\s*/, '')
      .replace(/\s+/g, '')
      .replace(/[–—−]/g, '-');
  }

  function thaiAliases(thStr) {
    if (!thStr) return [];
    const out = new Set([String(thStr).trim()]);
    String(thStr).split(/[\/,;]|หรือ/).forEach((part) => {
      const c = part.trim();
      if (c) out.add(c);
      const noP = c.replace(/\([^)]*\)/g, '').trim();
      if (noP) out.add(noP);
      const inP = c.match(/\(([^)]+)\)/);
      if (inP && inP[1]) out.add(inP[1].trim());
    });
    return [...out].filter(Boolean);
  }

  let cachedIndex = null;
  let cachedCount = -1;

  function getCompoundIndex() {
    const list = Array.isArray(global.CUSTOM_COMPOUNDS) ? global.CUSTOM_COMPOUNDS : [];
    if (cachedIndex && cachedCount === list.length) return cachedIndex;
    cachedIndex = new Map();
    cachedCount = list.length;
    for (const item of list) {
      if (!item || !item.th) continue;
      for (const v of thaiAliases(item.th)) {
        const k = normThaiKey(v);
        if (k && THAI_RE.test(k) && !cachedIndex.has(k)) cachedIndex.set(k, item);
      }
    }
    return cachedIndex;
  }

  function findEnglishInLibrary(enName) {
    const list = Array.isArray(global.CUSTOM_COMPOUNDS) ? global.CUSTOM_COMPOUNDS : [];
    const low = String(enName || '').trim().toLowerCase();
    if (!low) return null;
    return list.find((it) =>
      (it.iupac || '').toLowerCase() === low ||
      (it.display || '').toLowerCase() === low ||
      (Array.isArray(it.aliases) && it.aliases.some((a) => String(a).toLowerCase() === low))
    ) || null;
  }

  function transliterateThaiIUPAC(raw) {
    let s = normalizeThaiDigits(raw)
      .trim()
      .replace(/[–—−]/g, '-')
      .replace(/\s+/g, ' ');
    let isAcid = false;
    if (/^กรด\s*/.test(s)) {
      isAcid = true;
      s = s.replace(/^กรด\s*/, '');
    }

    const rules = [
      // Stereochemistry, N-locants & branched prefixes
      [/ซิส-/g, 'cis-'], [/ทรานส์-/g, 'trans-'], [/ออร์โท-/g, 'o-'], [/เมตา-/g, 'm-'], [/พารา-/g, 'p-'],
      [/เอ็น,เอ็น-/g, 'N,N-'], [/เอ็น-/g, 'N-'],
      [/เติร์ต-?บิวทิล/g, 'tert-butyl'], [/ไอโซโพรพิล/g, 'isopropyl'],
      [/ไซโคล/g, 'cyclo'], [/ไบไซโคล/g, 'bicyclo'], [/ไอโซ/g, 'iso'], [/นีโอ/g, 'neo'],
      [/เตตระ/g, 'tetra'], [/เพนตะ/g, 'penta'], [/เฮกซะ/g, 'hexa'], [/ไตร/g, 'tri'], [/ได/g, 'di'],
      // Substituents
      [/ฟลูออโร/g, 'fluoro'], [/คลอโร/g, 'chloro'], [/โบรโม/g, 'bromo'], [/ไอโอโด/g, 'iodo'],
      [/ไฮดรอกซี/g, 'hydroxy'], [/อะมิโน/g, 'amino'], [/แอมิโน/g, 'amino'], [/ไนโตร/g, 'nitro'],
      [/เมทอกซี/g, 'methoxy'], [/เอทอกซี/g, 'ethoxy'], [/โพรพอกซี/g, 'propoxy'],
      [/ซัลฟานิล/g, 'sulfanyl'], [/ออกโซ/g, 'oxo'], [/ไซยาโน/g, 'cyano'],
      [/ฟีนิล/g, 'phenyl'], [/เบนซิล/g, 'benzyl'],
      [/เมทิล/g, 'methyl'], [/เมตทิล/g, 'methyl'], [/เอทิล/g, 'ethyl'],
      [/โพรพิล/g, 'propyl'], [/บิวทิล/g, 'butyl'], [/เพนทิล/g, 'pentyl'], [/เฮกซิล/g, 'hexyl'],
      // Parent rings & functional stems
      [/เบนโซอิก/g, 'benzoic'], [/เบนซาลดีไฮด์/g, 'benzaldehyde'], [/เบนโซไนไตรล์/g, 'benzonitrile'],
      [/เบนซีน/g, 'benzene'], [/โทลูอีน/g, 'toluene'], [/ฟีนอล/g, 'phenol'], [/แอนิลีน|อะนิลีน/g, 'aniline'],
      [/แอนิโซล/g, 'anisole'], [/สไตรีน/g, 'styrene'],
      [/ไพริดีน/g, 'pyridine'], [/ไพร์โรล/g, 'pyrrole'], [/ฟิวแรน/g, 'furan'], [/ไทโอฟีน/g, 'thiophene'],
      [/เมทาโนอิก/g, 'methanoic'], [/เอทาโนอิก/g, 'ethanoic'], [/โพรพาโนอิก/g, 'propanoic'],
      [/บิวทาโนอิก/g, 'butanoic'], [/เพนทาโนอิก/g, 'pentanoic'], [/เฮกซาโนอิก/g, 'hexanoic'],
      [/แอซีติก/g, 'acetic'], [/อะซิติก/g, 'acetic'], [/ฟอร์มิก/g, 'formic'],
      [/เมทาโนเอต/g, 'methanoate'], [/เอทาโนเอต/g, 'ethanoate'], [/โพรพาโนเอต/g, 'propanoate'], [/บิวทาโนเอต/g, 'butanoate'],
      [/แอซีเตต/g, 'acetate'], [/อะซิเตต/g, 'acetate'], [/ฟอร์เมต/g, 'formate'],
      [/เมทานอล/g, 'methanol'], [/เอทานอล/g, 'ethanol'], [/โพรพานอล/g, 'propanol'],
      [/บิวทานอล/g, 'butanol'], [/เพนทานอล/g, 'pentanol'], [/เฮกซานอล/g, 'hexanol'], [/เฮปทานอล/g, 'heptanol'], [/ออกทานอล/g, 'octanol'],
      [/เมทานาล/g, 'methanal'], [/เอทานาล/g, 'ethanal'], [/โพรพานาล/g, 'propanal'], [/บิวทานาล/g, 'butanal'], [/เพนทานาล/g, 'pentanal'],
      [/โพรพาโนน/g, 'propanone'], [/บิวทาโนน/g, 'butanone'], [/เพนทาโนน/g, 'pentanone'], [/เฮกซาโนน/g, 'hexanone'],
      [/เมทานามีน/g, 'methanamine'], [/เอทานามีน/g, 'ethanamine'], [/โพรพานามีน/g, 'propanamine'], [/บิวทานามีน/g, 'butanamine'],
      [/เมทานาไมด์/g, 'methanamide'], [/เอทานาไมด์/g, 'ethanamide'], [/โพรพานาไมด์/g, 'propanamide'], [/บิวทานาไมด์/g, 'butanamide'],
      // Diene/diyne -a stems (e.g. บิวทา-1,3-ไดอีน → buta-1,3-diene)
      [/โพรพา(?=-)/g, 'propa'], [/บิวทา(?=-)/g, 'buta'], [/เพนทา(?=-)/g, 'penta'], [/เฮกซา(?=-)/g, 'hexa'],
      // Locant-split hydrocarbon stems
      [/มีเทน|เมเทน|เมแทน/g, 'methane'], [/อีเทน|เอเทน|เอแทน/g, 'ethane'],
      [/โพรเพน|โพรแพน/g, 'propane'], [/บิวเทน|บิวแทน/g, 'butane'],
      [/เพนเทน|เพนแทน/g, 'pentane'], [/เฮกเซน|เฮกแซน/g, 'hexane'],
      [/เฮปเทน|เฮปแทน/g, 'heptane'], [/ออกเทน|ออกแทน/g, 'octane'],
      [/โนเนน|โนแนน/g, 'nonane'], [/เดเคน|เดแคน/g, 'decane'],
      [/อีทีน|เอทีน/g, 'ethene'], [/โพรพีน/g, 'propene'], [/บิวทีน/g, 'butene'],
      [/เพนทีน/g, 'pentene'], [/เฮกซีน/g, 'hexene'], [/เฮปทีน/g, 'heptene'], [/ออกทีน/g, 'octene'],
      [/อีไทน์|เอไทน์/g, 'ethyne'], [/โพรไพน์/g, 'propyne'], [/บิวไทน์/g, 'butyne'],
      [/เพนไทน์/g, 'pentyne'], [/เฮกไซน์/g, 'hexyne'],
      [/เมท|มีท/g, 'meth'], [/เอท|อีท/g, 'eth'], [/โพรพ/g, 'prop'], [/บิวท/g, 'but'],
      [/เพนท/g, 'pent'], [/เฮกซ/g, 'hex'], [/เฮปท/g, 'hept'], [/ออกท/g, 'oct'], [/โนน/g, 'non'], [/เดค/g, 'dec'],
      // Suffixes (preserve leading hyphen before locant-separated suffixes!)
      [/ไดออล/g, 'diol'], [/ไตรออล/g, 'triol'], [/ไทออล/g, 'thiol'], [/ออล/g, 'ol'],
      [/อาล/g, 'al'], [/โอน/g, 'one'], [/โออิก/g, 'oic'],
      [/ไนไตรล์/g, 'nitrile'], [/คลอไรด์/g, ' chloride'], [/แอนไฮไดรด์/g, ' anhydride'],
      [/เอมีน|อะมีน/g, 'amine'], [/เอไมด์|อะไมด์/g, 'amide'],
      [/อีเทอร์/g, ' ether'], [/แอลกอฮอล์/g, ' alcohol'],
      [/ไดอีน/g, 'diene'], [/อีน/g, 'ene'], [/ไอน์/g, 'yne'], [/เอน/g, 'ane']
    ];

    for (const [re, rep] of rules) s = s.replace(re, rep);
    s = s
      // Elide terminal 'e' before vowel-initial locant suffixes (propan-2-ol, prop-2-en-1-ol)
      .replace(/(an|en|yn)e-(\d+(?:,\d+)*)-(ol|one|amine|amide|al|oic)\b/g, '$1-$2-$3')
      .replace(/--+/g, '-')
      .replace(/\s+/g, ' ')
      .trim();

    if (isAcid && !/\bacid$/i.test(s)) s = `${s} acid`;
    return s;
  }

  function resolveThaiCompoundName(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed || !THAI_RE.test(trimmed)) return null;

    const key = normThaiKey(trimmed);
    const idxMap = getCompoundIndex();
    if (idxMap.has(key)) {
      const item = idxMap.get(key);
      return { iupac: item.iupac || item.display, display: item.display || item.iupac, build: item.build, item, original: trimmed };
    }

    if (THAI_NAME_MAP[key]) {
      const en = THAI_NAME_MAP[key];
      const found = findEnglishInLibrary(en);
      return {
        iupac: found ? found.iupac : en,
        display: found ? (found.display || found.iupac) : en,
        build: found ? found.build : null,
        item: found || null,
        original: trimmed
      };
    }

    const trans = transliterateThaiIUPAC(trimmed);
    if (trans && !THAI_RE.test(trans)) {
      const found = findEnglishInLibrary(trans);
      return {
        iupac: found ? found.iupac : trans,
        display: found ? (found.display || found.iupac) : trans,
        build: found ? found.build : null,
        item: found || null,
        original: trimmed
      };
    }
    return null;
  }

  global.ChemI18nTH = {
    hasThai,
    normThaiKey,
    thaiAliases,
    resolveThaiCompoundName,
    transliterateThaiIUPAC,
    invalidateIndex() { cachedIndex = null; cachedCount = -1; },
    version: '1.1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);