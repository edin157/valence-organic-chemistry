/**
 * react_engine.js v1.1 — Universal "Type Any Compound & Mix" Functional-Group Engine
 * Evaluates reactions between ANY two compounds (shelf blocks or custom-typed names/formulas):
 *  - Tier 1: Exact curated recipe match from ChemReactData.RECIPES
 *  - Tier 2: Dynamic graph-based reaction engine (Hydrogenation, Carbonyl Reduction, Bromination,
 *            Markovnikov HX/H₂O + Alkyne Tautomerization, Dihydroxylation, Ozonolysis,
 *            PCC/KMnO₄ Oxidation, Zaitsev Dehydration, Fischer Esterification, Acyl Halide &
 *            Acetic Anhydride Acetylation, Sₙ2, Epoxide Ring Opening, Directed Aromatic EAS,
 *            Phenol/Acid–Base Differentiation & Balanced Combustion)
 */
(function (global) {
  'use strict';

  const HAL = new Set(['F', 'Cl', 'Br', 'I']);
  const R_ALIASES = {
    r_h2:      ['h2', 'h₂', 'hydrogen', 'hydrogen gas', 'แก๊สไฮโดรเจน'],
    r_o2:      ['o2', 'o₂', 'o=o', 'oxygen', 'oxygen gas', 'dioxygen', 'แก๊สออกซิเจน', 'ออกซิเจน'],
    r_o3:      ['o3', 'o₃', 'ozone', 'โอโซน'],
    r_h2o2:    ['h2o2', 'h₂o₂', 'hooh', 'hydrogen peroxide', 'peroxide', 'ไฮโดรเจนเปอร์ออกไซด์'],
    r_co2:     ['co2', 'co₂', 'o=c=o', 'carbon dioxide', 'คาร์บอนไดออกไซด์'],
    r_co:      ['co', 'c#o', 'carbon monoxide', 'คาร์บอนมอนอกไซด์'],
    r_br2:     ['br2', 'br₂', 'bromine', 'bromine water', 'น้ำโบรมีน'],
    r_cl2:     ['cl2', 'cl₂', 'chlorine', 'cl2/fecl3', 'คลอรีน'],
    r_h2o:     ['h2o', 'h₂o', 'water', 'oxidane', 'h2o/h+', 'น้ำ'],
    r_hcl:     ['hcl', 'hydrochloric acid', 'hydrogen chloride', 'กรดไฮโดรคลอริก', 'กรดเกลือ'],
    r_hbr:     ['hbr', 'hydrobromic acid', 'hydrogen bromide', 'กรดไฮโดรโบรมิก'],
    r_nh3:     ['nh3', 'nh₃', 'ammonia', 'azane', 'แอมโมเนีย'],
    r_naoh:    ['naoh', 'oh-', 'oh⁻', 'hydroxide', 'hydroxide ion', 'sodium hydroxide', 'โซเดียมไฮดรอกไซด์', 'ไฮดรอกไซด์ไอออน'],
    r_nabh4:   ['nabh4', 'nabh₄', 'bh4-', 'bh₄⁻', 'borohydride', 'tetrahydroborate', 'โบโรไฮไดรด์ไอออน'],
    r_pcc:     ['pcc', 'mild ox', 'พีซีซี'],
    r_kmno4:   ['kmno4', 'kmno₄', 'permanganate', 'ด่างทับทิม'],
    r_h2so4:   ['h2so4', 'h₂so₄', 'sulfuric acid', 'กรดซัลฟิวริก', 'กรดกำมะถัน'],
    r_hno3:    ['hno3', 'hno₃', 'nitric acid', 'กรดไนตริก'],
    r_nahco3:  ['nahco3', 'nahco₃', 'hco3-', 'bicarbonate', 'baking soda', 'โซเดียมไบคาร์บอเนต'],
    r_tollens: ['tollens', 'tollens test', 'silver mirror', 'ทอลเลนส์'],
    r_ac2o:    ['ac2o', 'acetic anhydride', 'ethanoic anhydride', 'แอซีติกแอนไฮไดรด์']
  };

  function data() {
    return global.ChemReactData || { BLOCKS: [], RECIPES: [], explainNoReaction: () => ({ title: 'No Reaction', msg: '' }) };
  }

  function matchKnownReagentId(blk) {
    if (!blk) return null;
    if (blk.id && R_ALIASES[blk.id]) return blk.id;
    const keys = [blk.name, blk.sub, blk.spec, blk.rawQuery]
      .filter(Boolean)
      .map((s) => String(s).trim().toLowerCase().replace(/\s*\([^)]*\)\s*/g, '').trim());
    for (const [rid, list] of Object.entries(R_ALIASES)) {
      if (keys.some((k) => list.includes(k))) return rid;
    }
    return null;
  }

  function resolveInputToBlock(rawText) {
    const s = String(rawText || '').trim();
    if (!s) return null;
    const low = s.toLowerCase();
    const blocks = data().BLOCKS;

    // 1. Match known reagent alias or shelf block directly
    for (const [rid, list] of Object.entries(R_ALIASES)) {
      if (list.includes(low)) {
        const hit = blocks.find((b) => b.id === rid);
        if (hit) return hit;
      }
    }
    const directBlk = blocks.find((b) =>
      b.name.toLowerCase() === low ||
      b.name.toLowerCase().replace(/\s*\([^)]*\)$/, '') === low ||
      (b.spec && b.spec.toLowerCase() === low) ||
      (b.th && b.th.toLowerCase().includes(low))
    );
    if (directBlk) return directBlk;

    // 2. Build any compound from ChemBuilder (handles IUPAC PINs, Thai, condensed & molecular formulas)
    if (!global.ChemBuilder || !global.ChemRender) return null;
    const layout = global.ChemBuilder.resolveAnyToLayout(s);
    if (!layout || !layout.nodes || !layout.nodes.length) return null;

    const info = global.ChemRender.analyzeLayout(layout);
    const getN = (id) => info.nodes.find((n) => n.id === id);
    const name = global.ChemNomenclature ? global.ChemNomenclature.commonName(info, getN) : s;
    const formula = global.ChemNomenclature ? global.ChemNomenclature.molecularFormula(info.nodes) : s;
    const meta = global.ChemNomenclature ? global.ChemNomenclature.lookupCompoundMeta(info, getN) : null;

    const cleanName = name.replace(/\s*\([^)]*\)$/, '').toLowerCase();
    const shelfByName = blocks.find((b) =>
      b.name.toLowerCase().replace(/\s*\([^)]*\)$/, '') === cleanName ||
      (b.spec && b.spec.toLowerCase() === s.toLowerCase())
    );
    if (shelfByName) return shelfByName;

    return {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      icon: (meta && meta.icon) || '🧬',
      name: name.replace(/\s*\([^)]*\)$/, ''),
      sub: formula,
      th: (meta && meta.th) || '',
      cat: 'custom',
      kind: 'mol',
      spec: s,
      rawQuery: s,
      layout,
      tags: []
    };
  }

  function getLayoutForBlock(blk) {
    if (!blk) return null;
    if (blk.layout && blk.layout.nodes && blk.layout.nodes.length) return blk.layout;
    if (blk.spec && global.ChemBuilder) {
      const l = global.ChemBuilder.buildFromSpec(blk.spec);
      if (l && l.nodes && l.nodes.length) return l;
    }
    return null;
  }

  function inspectMolecule(blk) {
    const layout = getLayoutForBlock(blk);
    if (!layout || !global.ChemRender) return null;
    const info = global.ChemRender.analyzeLayout(layout);
    const getN = (id) => info.nodes.find((n) => n.id === id);
    const getNbs = (id) => (info.adj.get(id) || []).map((nb) => ({ id: nb.to, order: nb.order, node: getN(nb.to) }));
    const fgs = global.ChemNomenclature ? global.ChemNomenclature.detectFunctionalGroups(info, getN).map((x) => x.label) : [];
    const name = global.ChemNomenclature ? global.ChemNomenclature.commonName(info, getN) : (blk.name || 'Compound');
    const formula = global.ChemNomenclature ? global.ChemNomenclature.molecularFormula(info.nodes) : '';

    const ringCs = info.nodes.filter((n) => n.el === 'C' && info.cycleNodes.has(n.id));
    let aroSet = new Set();
    if (ringCs.length === 6) {
      const rs = new Set(ringCs.map((n) => n.id));
      if (info.activeEdges.filter((e) => rs.has(e.a) && rs.has(e.b) && e.order === 2).length === 3) aroSet = rs;
    }

    return { blk, layout, info, getN, getNbs, fgs, name, formula, aroSet };
  }

  function cloneHeavyGraph(info, skipIds = new Set()) {
    const g = global.ChemBuilder.makeGraph();
    const idMap = new Map();
    for (const n of info.nodes) {
      if (n.el === 'H' || skipIds.has(n.id)) continue;
      idMap.set(n.id, g.addAtom(n.el, n.valence, n.charge || 0));
    }
    for (const e of info.activeEdges) {
      if (idMap.has(e.a) && idMap.has(e.b)) g.addBond(idMap.get(e.a), idMap.get(e.b), e.order);
    }
    return { g, idMap };
  }

  function finalizeProduct(g, title, meta) {
    g.fillHydrogens();
    const prodLayout = global.ChemBuilder.layoutMoleculeOnGrid(g);
    if (!prodLayout || !prodLayout.nodes || !prodLayout.nodes.length) return null;
    const pInfo = global.ChemRender.analyzeLayout(prodLayout);
    const getN = (id) => pInfo.nodes.find((n) => n.id === id);
    const prodName = global.ChemNomenclature ? global.ChemNomenclature.commonName(pInfo, getN) : (meta.fallbackName || 'Product');
    return {
      title,
      prodName,
      prodSpec: null,
      prodLayout,
      byproduct: meta.byproduct || '',
      condTop: meta.condTop || '',
      condBot: meta.condBot || '',
      req: meta.req || [],
      how: meta.how || '',
      who: meta.who || '',
      use: meta.use || ''
    };
  }

  /* --- SITE DETECTORS --- */
  function findNonAromaticCC(mol, minOrder) {
    return mol.info.activeEdges.find((e) => {
      if (e.order < minOrder) return false;
      const a = mol.getN(e.a), b = mol.getN(e.b);
      return a && b && a.el === 'C' && b.el === 'C' && !(mol.aroSet.has(a.id) && mol.aroSet.has(b.id));
    }) || null;
  }

  function findEpoxideSite(mol) {
    for (const n of mol.info.nodes) {
      if (n.el !== 'O' || !mol.info.cycleNodes.has(n.id)) continue;
      const nbs = mol.getNbs(n.id).filter((x) => x.order === 1 && x.node.el === 'C');
      if (nbs.length !== 2) continue;
      const c1 = nbs[0].id, c2 = nbs[1].id;
      const linked = (mol.info.adj.get(c1) || []).some((nb) => nb.to === c2 && nb.order === 1);
      if (linked) return { oId: n.id, c1, c2 };
    }
    return null;
  }

  function findAlcoholSite(mol) {
    for (const n of mol.info.nodes) {
      if (n.el !== 'C' || mol.aroSet.has(n.id)) continue;
      const nbs = mol.getNbs(n.id);
      if (nbs.some((x) => x.order === 2 && x.node.el === 'O')) continue;
      const oh = nbs.find((x) => x.order === 1 && x.node.el === 'O' && mol.getNbs(x.id).some((y) => y.node.el === 'H'));
      if (oh) {
        const cDeg = nbs.filter((x) => x.node.el === 'C').length;
        return { cId: n.id, oId: oh.id, degree: cDeg >= 3 ? 3 : cDeg === 2 ? 2 : 1 };
      }
    }
    return null;
  }

  function findPhenolSite(mol) {
    if (mol.aroSet.size !== 6) return null;
    for (const cid of mol.aroSet) {
      const oh = mol.getNbs(cid).find((x) => x.order === 1 && x.node.el === 'O' && mol.getNbs(x.id).some((y) => y.node.el === 'H'));
      if (oh) return { cId: cid, oId: oh.id };
    }
    return null;
  }

  function findCarboxylicSite(mol) {
    for (const n of mol.info.nodes) {
      if (n.el !== 'C') continue;
      const nbs = mol.getNbs(n.id);
      const dblO = nbs.find((x) => x.order === 2 && x.node.el === 'O');
      const oh = nbs.find((x) => x.order === 1 && x.node.el === 'O' && mol.getNbs(x.id).some((y) => y.node.el === 'H'));
      if (dblO && oh) return { cId: n.id, dblOId: dblO.id, ohId: oh.id };
    }
    return null;
  }

  function findAcylHalideSite(mol) {
    for (const n of mol.info.nodes) {
      if (n.el !== 'C') continue;
      const nbs = mol.getNbs(n.id);
      const dblO = nbs.find((x) => x.order === 2 && x.node.el === 'O');
      const hal = nbs.find((x) => x.order === 1 && HAL.has(x.node.el));
      if (dblO && hal) return { cId: n.id, halId: hal.id, halEl: hal.node.el };
    }
    return null;
  }

  function findAldehydeSite(mol) {
    for (const n of mol.info.nodes) {
      if (n.el !== 'C') continue;
      const nbs = mol.getNbs(n.id);
      const dblO = nbs.find((x) => x.order === 2 && x.node.el === 'O');
      const hasH = nbs.some((x) => x.node.el === 'H');
      const hasOH = nbs.some((x) => x.order === 1 && x.node.el === 'O');
      if (dblO && hasH && !hasOH) return { cId: n.id, oId: dblO.id };
    }
    return null;
  }

  function findKetoneSite(mol) {
    for (const n of mol.info.nodes) {
      if (n.el !== 'C') continue;
      const nbs = mol.getNbs(n.id);
      const dblO = nbs.find((x) => x.order === 2 && x.node.el === 'O');
      const cNbs = nbs.filter((x) => x.node.el === 'C');
      if (dblO && cNbs.length >= 2) return { cId: n.id, oId: dblO.id };
    }
    return null;
  }

  function findAlkylHalideSite(mol) {
    for (const n of mol.info.nodes) {
      if (n.el !== 'C' || mol.aroSet.has(n.id)) continue;
      const nbs = mol.getNbs(n.id);
      if (nbs.some((x) => x.order >= 2)) continue;
      const hal = nbs.find((x) => x.order === 1 && ['Cl', 'Br', 'I'].includes(x.node.el));
      if (hal) return { cId: n.id, halId: hal.id, halEl: hal.node.el };
    }
    return null;
  }

  function pickDirectedAromaticCarbon(mol) {
    const rNodes = [...mol.aroSet];
    const freeCs = rNodes.filter((cid) => mol.getNbs(cid).some((x) => x.node.el === 'H'));
    if (!freeCs.length) return null;
    const subCs = rNodes.filter((cid) => mol.getNbs(cid).some((x) => !mol.aroSet.has(x.id) && x.node.el !== 'H'));
    if (subCs.length !== 1) return { cid: freeCs[0], dirNote: '' };

    const anchor = subCs[0];
    const ext = mol.getNbs(anchor).find((x) => !mol.aroSet.has(x.id) && x.node.el !== 'H');
    const isMetaDirector = ext && (
      (ext.node.el === 'N' && mol.getNbs(ext.id).filter((y) => y.node.el === 'O').length >= 2) ||
      (ext.node.el === 'C' && mol.getNbs(ext.id).some((y) => (y.order === 2 && y.node.el === 'O') || (y.order === 3 && y.node.el === 'N'))) ||
      (ext.node.el === 'S' && mol.getNbs(ext.id).filter((y) => y.node.el === 'O').length >= 2)
    );
    const targetDist = isMetaDirector ? 2 : 3; // meta = 2 bonds away, para = 3 bonds away

    const dist = new Map([[anchor, 0]]), q = [anchor];
    while (q.length) {
      const u = q.shift();
      for (const nb of (mol.info.adj.get(u) || [])) {
        if (mol.aroSet.has(nb.to) && !dist.has(nb.to)) { dist.set(nb.to, dist.get(u) + 1); q.push(nb.to); }
      }
    }
    const chosen = freeCs.find((cid) => dist.get(cid) === targetDist) || freeCs[0];
    return { cid: chosen, dirNote: isMetaDirector ? ' (meta-directed)' : ' (para-directed)' };
  }

  /* --- DYNAMIC REACTION EVALUATOR (TIER 2) --- */
  function runDynamicReaction(blkA, blkB) {
    const ridA = matchKnownReagentId(blkA), ridB = matchKnownReagentId(blkB);
    const molA = inspectMolecule(blkA), molB = inspectMolecule(blkB);

    // 1. Dynamic Fischer Esterification: ANY Carboxylic Acid + ANY Alcohol
    if (molA && molB) {
      const acidA = findCarboxylicSite(molA), alcB = findAlcoholSite(molB);
      const acidB = findCarboxylicSite(molB), alcA = findAlcoholSite(molA);
      const acidMol = acidA && alcB ? molA : (acidB && alcA ? molB : null);
      const acidSite = acidA && alcB ? acidA : (acidB && alcA ? acidB : null);
      const alcMol = acidA && alcB ? molB : (acidB && alcA ? molA : null);
      const alcSite = acidA && alcB ? alcB : (acidB && alcA ? alcA : null);

      if (acidMol && alcMol && acidMol !== alcMol) {
        const g = global.ChemBuilder.makeGraph();
        const m1 = new Map(), m2 = new Map();
        for (const n of acidMol.info.nodes) if (n.el !== 'H' && n.id !== acidSite.ohId) m1.set(n.id, g.addAtom(n.el, n.valence, n.charge || 0));
        for (const e of acidMol.info.activeEdges) if (m1.has(e.a) && m1.has(e.b)) g.addBond(m1.get(e.a), m1.get(e.b), e.order);
        for (const n of alcMol.info.nodes) if (n.el !== 'H') m2.set(n.id, g.addAtom(n.el, n.valence, n.charge || 0));
        for (const e of alcMol.info.activeEdges) if (m2.has(e.a) && m2.has(e.b)) g.addBond(m2.get(e.a), m2.get(e.b), e.order);
        g.addBond(m1.get(acidSite.cId), m2.get(alcSite.oId), 1);
        return finalizeProduct(g, 'Dynamic Fischer Esterification (Acid + Alcohol → Ester!)', {
          byproduct: '+ H₂O', condTop: 'conc. H₂SO₄', condBot: 'Reflux (Δ)', req: ['heat', 'acid'],
          how: `The –OH of ${acidMol.name} and –H of ${alcMol.name} condense to expel H₂O and link into an ester (–COO–).`,
          who: 'Any Carboxylic Acid (–COOH) + Any Alcohol (–OH).',
          use: 'Esters produce fruity aromas, solvents, and fragrances across organic chemistry!'
        });
      }
    }

    // 2. Dynamic Acyl Halide + Alcohol -> Ester
    if (molA && molB) {
      const acA = findAcylHalideSite(molA), alB = findAlcoholSite(molB);
      const acB = findAcylHalideSite(molB), alA = findAlcoholSite(molA);
      const acMol = acA && alB ? molA : (acB && alA ? molB : null);
      const acSite = acA && alB ? acA : (acB && alA ? acB : null);
      const alMol = acA && alB ? molB : (acB && alA ? molA : null);
      const alSite = acA && alB ? alB : (acB && alA ? alA : null);
      if (acMol && alMol) {
        const g = global.ChemBuilder.makeGraph();
        const m1 = new Map(), m2 = new Map();
        for (const n of acMol.info.nodes) if (n.el !== 'H' && n.id !== acSite.halId) m1.set(n.id, g.addAtom(n.el, n.valence, n.charge || 0));
        for (const e of acMol.info.activeEdges) if (m1.has(e.a) && m1.has(e.b)) g.addBond(m1.get(e.a), m1.get(e.b), e.order);
        for (const n of alMol.info.nodes) if (n.el !== 'H') m2.set(n.id, g.addAtom(n.el, n.valence, n.charge || 0));
        for (const e of alMol.info.activeEdges) if (m2.has(e.a) && m2.has(e.b)) g.addBond(m2.get(e.a), m2.get(e.b), e.order);
        g.addBond(m1.get(acSite.cId), m2.get(alSite.oId), 1);
        return finalizeProduct(g, 'Nucleophilic Acyl Substitution (Acyl Halide + Alcohol → Ester!)', {
          byproduct: `+ H${acSite.halEl} ↑`, condTop: 'Pyridine / RT', condBot: 'Fast!', req: [],
          how: `${alMol.name} attacks the electrophilic carbonyl carbon of ${acMol.name}, kicking out ${acSite.halEl}⁻ immediately.`,
          who: 'Any Acyl Halide (R–COX) + Any Alcohol.',
          use: 'High-yield ester synthesis without needing heat or strong acid.'
        });
      }
    }

    // Determine (organic substrate, reagentId) pair
    let sub = null, rid = null;
    if (ridB && molA && (!ridA || blkA.kind === 'mol')) { sub = molA; rid = ridB; }
    else if (ridA && molB && (!ridB || blkB.kind === 'mol')) { sub = molB; rid = ridA; }
    else if (ridB && molA) { sub = molA; rid = ridB; }
    else if (ridA && molB) { sub = molB; rid = ridA; }
    if (!sub || !rid) return null;

    const epox = findEpoxideSite(sub);
    const ccMult = findNonAromaticCC(sub, 2);
    const alc = findAlcoholSite(sub);
    const phen = findPhenolSite(sub);
    const acid = findCarboxylicSite(sub);
    const acyl = findAcylHalideSite(sub);
    const ald = findAldehydeSite(sub);
    const ket = findKetoneSite(sub);
    const hal = findAlkylHalideSite(sub);

    // 3. Complete Combustion with O₂ (requires C and at least 1 H — skips non-flammable CCl₄/CO₂)
    if (rid === 'r_o2' && sub.info.nodes.some((n) => n.el === 'C') && sub.info.nodes.some((n) => n.el === 'H')) {
      const cCnt = sub.info.nodes.filter((n) => n.el === 'C').length;
      const hCnt = sub.info.nodes.filter((n) => n.el === 'H').length;
      const oCnt = sub.info.nodes.filter((n) => n.el === 'O').length;
      const h2o = hCnt / 2, o2Req = cCnt + h2o / 2 - oCnt / 2;
      if (o2Req > 0) {
        const o2Txt = Number.isInteger(o2Req) ? `${o2Req}` : `${o2Req * 2}/2`;
        const g = global.ChemBuilder.makeGraph(), c = g.addAtom('C', 4);
        g.addBond(c, g.addAtom('O', 2), 2); g.addBond(c, g.addAtom('O', 2), 2);
        return finalizeProduct(g, `🔥 Complete Combustion (${sub.name} → CO₂ + H₂O)`, {
          byproduct: `${cCnt > 1 ? cCnt + ' ' : ''}CO₂ + ${h2o > 0 ? (Number.isInteger(h2o) ? h2o : h2o.toFixed(1)) + ' H₂O' : ''}`,
          condTop: `${o2Txt} O₂`, condBot: 'Spark (Δ)', req: ['heat'],
          how: `Complete combustion oxidizes all ${cCnt} carbon${cCnt > 1 ? 's' : ''} in ${sub.formula} into CO₂ and ${hCnt} hydrogens into H₂O, releasing heat.`,
          who: 'Organic hydrocarbons, alcohols, ethers, and carbonyls in excess O₂.',
          use: 'Powers engines, heating stoves, and cellular energy release.'
        });
      }
    }

    // 4. Acetic Anhydride (Ac₂O) Acetylation (+ Alcohol, Phenol, or Amine)
    if (rid === 'r_ac2o') {
      const ohTarget = alc || phen;
      if (ohTarget) {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const oNew = idMap.get(ohTarget.oId);
        const acC = g.addAtom('C', 4);
        g.addBond(oNew, acC, 1);
        g.addBond(acC, g.addAtom('O', 2), 2);
        g.addBond(acC, g.addAtom('C', 4), 1);
        return finalizeProduct(g, '💊 Acetylation with Ac₂O (–OH → Acetate Ester)', {
          byproduct: '+ CH₃COOH', condTop: 'Ac₂O / H⁺', condBot: 'Warm', req: [],
          how: `The –OH oxygen attacks Acetic Anhydride, installing an acetyl group (–COCH₃) and releasing acetic acid.`,
          who: 'Alcohols and Phenols (classic Aspirin synthesis from Salicylic Acid!).',
          use: 'Clean, high-yield acetylation used in pharmaceutical synthesis.'
        });
      }
      const nhNode = sub.info.nodes.find((n) => n.el === 'N' && n.valence === 3 && sub.getNbs(n.id).some((x) => x.node.el === 'H'));
      if (nhNode) {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const acC = g.addAtom('C', 4);
        g.addBond(idMap.get(nhNode.id), acC, 1);
        g.addBond(acC, g.addAtom('O', 2), 2);
        g.addBond(acC, g.addAtom('C', 4), 1);
        return finalizeProduct(g, '🩺 Amine Acetylation with Ac₂O (→ Acetamide)', {
          byproduct: '+ CH₃COOH', condTop: 'Ac₂O', condBot: 'RT', req: [],
          how: 'The nucleophilic amine nitrogen attacks Acetic Anhydride to form an N-acetyl amide.',
          who: 'Primary & secondary amines (e.g., making Paracetamol!).',
          use: 'Protects amines and synthesizes amide medicines.'
        });
      }
    }

    // 5. Epoxide (Oxirane) Ring Opening (+ H₂O, HCl/HBr, NH₃)
    if (epox && (rid === 'r_h2o' || rid === 'r_hcl' || rid === 'r_hbr' || rid === 'r_nh3')) {
      const { g, idMap } = cloneHeavyGraph(sub.info);
      const oG = idMap.get(epox.oId), c1G = idMap.get(epox.c1), c2G = idMap.get(epox.c2);
      // Break C2–O bond of strained 3-membered ring
      g.bonds = g.bonds.filter((e) => !((e.a === oG && e.b === c2G) || (e.a === c2G && e.b === oG)));
      const addEl = rid === 'r_h2o' ? 'O' : rid === 'r_nh3' ? 'N' : (rid === 'r_hcl' ? 'Cl' : 'Br');
      g.addBond(c2G, g.addAtom(addEl, addEl === 'O' ? 2 : addEl === 'N' ? 3 : 1), 1);
      return finalizeProduct(g, `Epoxide Ring Opening (+ ${rid === 'r_h2o' ? 'H₂O → 1,2-Diol' : rid === 'r_nh3' ? 'NH₃ → Amino Alcohol' : 'HX → Halohydrin'})`, {
        condTop: rid === 'r_h2o' ? 'H₂O / H⁺' : rid === 'r_nh3' ? 'NH₃' : (rid === 'r_hcl' ? 'HCl' : 'HBr'),
        condBot: 'Ring Strain Relief', req: [],
        how: 'Severe 60° ring strain makes the 3-membered epoxide pop open rapidly via nucleophilic attack.',
        who: 'Oxirane and substituted epoxides.',
        use: 'Industrial route to ethylene glycol antifreeze and beta-blocker medicines.'
      });
    }

    // 6. Acyl Halide + H₂O or NH₃
    if (acyl && rid === 'r_h2o') {
      const { g, idMap } = cloneHeavyGraph(sub.info, new Set([acyl.halId]));
      g.addBond(idMap.get(acyl.cId), g.addAtom('O', 2), 1);
      return finalizeProduct(g, 'Acyl Halide Hydrolysis (→ Carboxylic Acid)', {
        byproduct: `+ H${acyl.halEl} ↑`, condTop: 'H₂O', condBot: 'Vigorous', req: [],
        how: `Water replaces –${acyl.halEl} on the carbonyl carbon to yield the carboxylic acid.`,
        who: 'All Acyl Halides (R–COCl / R–COBr).',
        use: 'Demonstrates high electrophilicity of acyl halides.'
      });
    }
    if (acyl && rid === 'r_nh3') {
      const { g, idMap } = cloneHeavyGraph(sub.info, new Set([acyl.halId]));
      g.addBond(idMap.get(acyl.cId), g.addAtom('N', 3), 1);
      return finalizeProduct(g, 'Aminolysis of Acyl Halide (→ Primary Amide)', {
        byproduct: `+ NH₄${acyl.halEl}`, condTop: '2 eq NH₃', condBot: 'RT', req: [],
        how: `Ammonia attacks the C=O carbon and kicks out ${acyl.halEl}⁻ to form a primary amide (–CONH₂).`,
        who: 'Acyl Halides + NH₃ / Amines.',
        use: 'Standard route to amides in pharmaceuticals and polymers.'
      });
    }

    // 7. Alkene / Alkyne Reactions (+ H₂, Br₂, HBr, HCl, H₂O/H⁺, KMnO₄, H₂O₂, O₃)
    if (ccMult) {
      const a = ccMult.a, b = ccMult.b;
      const hA = sub.getNbs(a).filter((x) => x.node.el === 'H').length;
      const hB = sub.getNbs(b).filter((x) => x.node.el === 'H').length;
      const markTarget = hA <= hB ? a : b;

      if (rid === 'r_h2') {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const edge = g.bonds.find((e) => (e.a === idMap.get(a) && e.b === idMap.get(b)) || (e.a === idMap.get(b) && e.b === idMap.get(a)));
        if (edge) edge.order = Math.max(1, edge.order - 1);
        return finalizeProduct(g, 'Catalytic Hydrogenation (π-Bond Reduced)', {
          condTop: 'Pt / Pd / Ni', condBot: 'H₂', req: ['cat'],
          how: 'H₂ adds across the C=C or C≡C π-bond, saturating the carbon skeleton by 2 hydrogens.',
          who: 'Any Alkene (C=C) or Alkyne (C≡C).',
          use: 'Converts unsaturated oils and monomers into saturated hydrocarbons.'
        });
      }
      if (rid === 'r_br2') {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const edge = g.bonds.find((e) => (e.a === idMap.get(a) && e.b === idMap.get(b)) || (e.a === idMap.get(b) && e.b === idMap.get(a)));
        if (edge) edge.order = Math.max(1, edge.order - 1);
        g.addBond(idMap.get(a), g.addAtom('Br', 1), 1);
        g.addBond(idMap.get(b), g.addAtom('Br', 1), 1);
        return finalizeProduct(g, '🧪 Br₂ Water Test: POSITIVE! (Decolorized)', {
          byproduct: 'Orange → Colorless', condTop: 'Dark / RT', condBot: 'Anti-Addition', req: [],
          how: 'Two bromine atoms add across the π-bond to form a vicinal dibromide, decolorizing bromine water.',
          who: 'Any Alkene (C=C) or Alkyne (C≡C).',
          use: 'Diagnostic test for carbon–carbon multiple bonds.'
        });
      }
      if (rid === 'r_hbr' || rid === 'r_hcl') {
        const halEl = rid === 'r_hbr' ? 'Br' : 'Cl';
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const edge = g.bonds.find((e) => (e.a === idMap.get(a) && e.b === idMap.get(b)) || (e.a === idMap.get(b) && e.b === idMap.get(a)));
        if (edge) edge.order = Math.max(1, edge.order - 1);
        g.addBond(idMap.get(markTarget), g.addAtom(halEl, 1), 1);
        return finalizeProduct(g, `Markovnikov Hydrohalogenation (+ H${halEl})`, {
          condTop: `H${halEl}`, condBot: 'Markovnikov', req: [],
          how: `H⁺ adds to the carbon with more H’s so ${halEl}⁻ bonds to the more substituted carbon (more stable carbocation).`,
          who: 'Alkenes (C=C) and Alkynes (C≡C) + HX.',
          use: 'Synthesizes specific haloalkanes for further substitution.'
        });
      }
      if (rid === 'r_h2o') {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const edge = g.bonds.find((e) => (e.a === idMap.get(a) && e.b === idMap.get(b)) || (e.a === idMap.get(b) && e.b === idMap.get(a)));
        if (ccMult.order === 3) {
          // Alkyne hydration + keto-enol tautomerization -> Ketone (or Acetaldehyde for C2H2)
          if (edge) edge.order = 1;
          g.addBond(idMap.get(markTarget), g.addAtom('O', 2), 2);
          return finalizeProduct(g, 'Alkyne Hydration + Tautomerization (→ Carbonyl)', {
            condTop: 'H₂O / H₂SO₄', condBot: 'HgSO₄ Cat', req: ['acid'],
            how: 'Water adds Markovnikov across C≡C to form an unstable enol that immediately tautomerizes into a C=O ketone/aldehyde!',
            who: 'Any Alkyne (C≡C).',
            use: 'Classic route to methyl ketones from terminal alkynes.'
          });
        }
        if (edge) edge.order = Math.max(1, edge.order - 1);
        g.addBond(idMap.get(markTarget), g.addAtom('O', 2), 1);
        return finalizeProduct(g, 'Markovnikov Hydration (Alkene → Alcohol)', {
          condTop: 'H₂O / H⁺', condBot: 'Markovnikov', req: ['acid'],
          how: 'H⁺ protonates the π-bond and water attaches –OH to the more substituted carbon.',
          who: 'Any Alkene (C=C).',
          use: 'Industrial alcohol manufacture from petrochemical alkenes.'
        });
      }
      if (rid === 'r_kmno4' || rid === 'r_h2o2') {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const edge = g.bonds.find((e) => (e.a === idMap.get(a) && e.b === idMap.get(b)) || (e.a === idMap.get(b) && e.b === idMap.get(a)));
        if (edge) edge.order = Math.max(1, edge.order - 1);
        g.addBond(idMap.get(a), g.addAtom('O', 2), 1);
        g.addBond(idMap.get(b), g.addAtom('O', 2), 1);
        return finalizeProduct(g, rid === 'r_kmno4' ? '🧪 Baeyer’s Test: POSITIVE! (→ 1,2-Diol)' : 'Green Peroxide Dihydroxylation (→ 1,2-Diol)', {
          byproduct: rid === 'r_kmno4' ? '+ MnO₂ ↓ (Brown)' : '', condTop: rid === 'r_kmno4' ? 'Cold dil. KMnO₄' : 'H₂O₂ / Cat', condBot: 'Syn-Diol', req: [],
          how: 'Two –OH groups add across the C=C double bond to create a vicinal diol.',
          who: 'Any Alkene (C=C).',
          use: 'Baeyer test for unsaturation & synthesis of diol monomers.'
        });
      }
      if (rid === 'r_o3' && ccMult.order === 2 && !sub.info.cycleNodes.has(a)) {
        const collectSide = (start, blocked) => {
          const seen = new Set([start]), q = [start];
          while (q.length) {
            const u = q.shift();
            for (const nb of (sub.info.adj.get(u) || [])) {
              if (nb.to !== blocked && sub.getN(nb.to).el !== 'H' && !seen.has(nb.to)) { seen.add(nb.to); q.push(nb.to); }
            }
          }
          return seen;
        };
        const sideA = collectSide(a, b), sideB = collectSide(b, a);
        const buildFrag = (set, capId) => {
          const gx = global.ChemBuilder.makeGraph(), mp = new Map();
          for (const id of set) { const nd = sub.getN(id); mp.set(id, gx.addAtom(nd.el, nd.valence, nd.charge || 0)); }
          for (const e of sub.info.activeEdges) if (mp.has(e.a) && mp.has(e.b)) gx.addBond(mp.get(e.a), mp.get(e.b), e.order);
          gx.addBond(mp.get(capId), gx.addAtom('O', 2), 2);
          return gx;
        };
        const [bigSet, bigCap, smSet, smCap] = sideA.size >= sideB.size ? [sideA, a, sideB, b] : [sideB, b, sideA, a];
        const gBig = buildFrag(bigSet, bigCap), gSm = buildFrag(smSet, smCap).fillHydrogens();
        const smLay = global.ChemBuilder.layoutMoleculeOnGrid(gSm);
        const smInfo = smLay ? global.ChemRender.analyzeLayout(smLay) : null;
        const smName = (smInfo && global.ChemNomenclature) ? global.ChemNomenclature.commonName(smInfo, (id) => smInfo.nodes.find((n) => n.id === id)) : 'Carbonyl';
        return finalizeProduct(gBig, '⚡ Ozonolysis (C=C Cleaved → Carbonyls!)', {
          byproduct: `+ ${smName}`, condTop: '1. O₃ (−78 °C)', condBot: '2. Zn / H₂O', req: [],
          how: 'Ozone completely splits the C=C double bond and caps each carbon with a C=O carbonyl oxygen.',
          who: 'Any Alkene (C=C).',
          use: 'Determines double-bond position and synthesizes aldehydes/ketones.'
        });
      }
    }

    // 8. Carbonyl Reduction (Aldehyde / Ketone + NaBH₄ or H₂ → 1° / 2° Alcohol)
    if ((ald || ket) && (rid === 'r_nabh4' || rid === 'r_h2')) {
      const site = ald || ket;
      const { g, idMap } = cloneHeavyGraph(sub.info);
      const cNew = idMap.get(site.cId), oNew = idMap.get(site.oId);
      const edge = g.bonds.find((e) => (e.a === cNew && e.b === oNew) || (e.a === oNew && e.b === cNew));
      if (edge) edge.order = 1;
      return finalizeProduct(g, `Carbonyl Reduction (${ald ? 'Aldehyde → 1° Alcohol' : 'Ketone → 2° Alcohol'})`, {
        condTop: rid === 'r_nabh4' ? 'NaBH₄ / MeOH' : 'H₂ / Ni Cat', condBot: 'H⁻ Addition', req: rid === 'r_h2' ? ['cat'] : [],
        how: 'Nucleophilic hydride (H⁻) attacks the δ⁺ carbonyl carbon and protonation converts C=O into C–OH.',
        who: 'Aldehydes (→ 1° Alcohol) & Ketones (→ 2° Alcohol).',
        use: 'Selective laboratory reduction without touching C=C double bonds (with NaBH₄).'
      });
    }

    // 9. Alcohol Reactions (+ PCC, KMnO₄, H₂SO₄, CO)
    if (alc) {
      if (rid === 'r_pcc' || rid === 'r_kmno4') {
        if (alc.degree === 3) {
          return { negative: true, title: '❌ No Oxidation! (3° Alcohol)', msg: `${sub.name} is a 3° alcohol — its C–OH carbon has zero α-hydrogens, so ${rid === 'r_pcc' ? 'PCC' : 'KMnO₄'} cannot oxidize it!` };
        }
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const cNew = idMap.get(alc.cId), oNew = idMap.get(alc.oId);
        const edge = g.bonds.find((e) => (e.a === cNew && e.b === oNew) || (e.a === oNew && e.b === cNew));
        if (edge) edge.order = 2;
        if (rid === 'r_kmno4' && alc.degree === 1) g.addBond(cNew, g.addAtom('O', 2), 1);
        return finalizeProduct(g, rid === 'r_pcc' ? `Mild Oxidation (${alc.degree}° Alcohol → ${alc.degree === 1 ? 'Aldehyde' : 'Ketone'})` : `Strong Oxidation (${alc.degree}° Alcohol → ${alc.degree === 1 ? 'Carboxylic Acid' : 'Ketone'})`, {
          byproduct: rid === 'r_kmno4' ? '+ MnO₂ ↓' : '+ H₂O', condTop: rid === 'r_pcc' ? 'PCC / CH₂Cl₂' : 'KMnO₄ / H⁺', condBot: rid === 'r_pcc' ? 'Anhydrous' : 'Heat (Δ)', req: rid === 'r_kmno4' ? ['heat'] : [],
          how: rid === 'r_pcc' ? 'PCC oxidizes C–OH to C=O and stops cleanly without over-oxidation.' : (alc.degree === 1 ? 'Hot KMnO₄ oxidizes the 1° alcohol all the way to a –COOH carboxylic acid.' : '2° alcohol has 1 α-H, so oxidation stops cleanly at the C=O ketone.'),
          who: '1° and 2° alcohols (3° alcohols resist oxidation!).',
          use: 'Core synthesis of aldehydes, ketones, and carboxylic acids.'
        });
      }
      if (rid === 'r_h2so4') {
        const betaCs = sub.getNbs(alc.cId).filter((x) => x.node.el === 'C' && x.order === 1 && sub.getNbs(x.id).some((y) => y.node.el === 'H'));
        if (!betaCs.length) return { negative: true, title: '❌ Cannot Dehydrate to Alkene!', msg: `${sub.name} has no adjacent β-hydrogen next to C–OH, so elimination cannot form a C=C double bond!` };
        betaCs.sort((a, b) => sub.getNbs(a.id).filter((y) => y.node.el === 'H').length - sub.getNbs(b.id).filter((y) => y.node.el === 'H').length);
        const { g, idMap } = cloneHeavyGraph(sub.info, new Set([alc.oId]));
        const edge = g.bonds.find((e) => (e.a === idMap.get(alc.cId) && e.b === idMap.get(betaCs[0].id)) || (e.a === idMap.get(betaCs[0].id) && e.b === idMap.get(alc.cId)));
        if (edge) edge.order = 2;
        return finalizeProduct(g, 'Zaitsev Dehydration (Alcohol → Alkene)', {
          byproduct: '+ H₂O', condTop: 'conc. H₂SO₄', condBot: 'Heat (Δ)', req: ['heat', 'acid'],
          how: 'Acid protonates –OH to leave as H₂O while a β-H is removed to form the more substituted (Zaitsev) C=C alkene.',
          who: 'Alcohols with at least one β-hydrogen.',
          use: 'Converts bio-alcohols into alkenes for plastics and fuels.'
        });
      }
      if (rid === 'r_co') {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const cNew = idMap.get(alc.cId), oNew = idMap.get(alc.oId);
        g.bonds = g.bonds.filter((e) => !((e.a === cNew && e.b === oNew) || (e.a === oNew && e.b === cNew)));
        const coC = g.addAtom('C', 4);
        g.addBond(cNew, coC, 1); g.addBond(coC, g.addAtom('O', 2), 2); g.addBond(coC, oNew, 1);
        return finalizeProduct(g, '🏭 Alcohol Carbonylation (+ CO → Carboxylic Acid)', {
          byproduct: '100% Atom Economy', condTop: 'Rh / HI Cat', condBot: 'High P, Δ', req: ['heat', 'cat'],
          how: 'CO inserts cleanly into the C–O bond, extending the chain by 1 carbon into a –COOH carboxylic acid.',
          who: 'Alcohols + Carbon Monoxide (CO).',
          use: 'Industrial Monsanto/Cativa process making organic acids with zero waste.'
        });
      }
    }

    // 10. Aldehyde Oxidation (+ KMnO₄, H₂O₂, Tollens')
    if (ald && (rid === 'r_kmno4' || rid === 'r_h2o2' || rid === 'r_tollens')) {
      const { g, idMap } = cloneHeavyGraph(sub.info);
      if (rid === 'r_tollens') {
        g.addBond(idMap.get(ald.cId), g.addAtom('O', 1, -1), 1);
        return finalizeProduct(g, '🪞 Tollens’ Test: POSITIVE! (Silver Mirror!)', {
          byproduct: '+ 2 Ag ↓ (Mirror)', condTop: '[Ag(NH₃)₂]⁺', condBot: 'Mild Ox', req: [],
          how: 'The aldehyde C–H bond is oxidized to carboxylate while Ag⁺ is reduced into a shiny metallic silver mirror.',
          who: 'Aldehydes (R–CHO) ONLY — ketones do not react!',
          use: 'Diagnostic test distinguishing aldehydes from ketones.'
        });
      }
      g.addBond(idMap.get(ald.cId), g.addAtom('O', 2), 1);
      return finalizeProduct(g, 'Aldehyde Oxidation (→ Carboxylic Acid)', {
        byproduct: rid === 'r_kmno4' ? '+ MnO₂ ↓' : '+ H₂O', condTop: rid === 'r_kmno4' ? 'KMnO₄ / H⁺' : 'H₂O₂ (aq)', condBot: '', req: [],
        how: 'An oxygen atom inserts into the aldehyde C–H bond to form a –COOH carboxylic acid.',
        who: 'All Aldehydes (R–CHO).',
        use: 'Converts aldehydes cleanly into carboxylic acids.'
      });
    }

    // 11. Carboxylic Acid & Phenol Acid–Base Differentiation (+ NaHCO₃ vs. NaOH)
    if (acid && (rid === 'r_nahco3' || rid === 'r_naoh')) {
      const { g, idMap } = cloneHeavyGraph(sub.info);
      const oAn = g.atoms[idMap.get(acid.ohId)];
      oAn.valence = 1; oAn.charge = -1;
      return finalizeProduct(g, rid === 'r_nahco3' ? '🧪 NaHCO₃ Test: POSITIVE! (CO₂ Gas Fizz!)' : 'Acid–Base Neutralization (→ Carboxylate Salt)', {
        byproduct: rid === 'r_nahco3' ? '+ CO₂ ↑ + H₂O' : '+ H₂O', condTop: rid === 'r_nahco3' ? 'aq. NaHCO₃' : 'aq. NaOH', condBot: 'pKₐ ≈ 4.8', req: [],
        how: 'The base strips H⁺ from –COOH to create a water-soluble resonance-stabilized carboxylate anion.',
        who: 'All Carboxylic Acids (–COOH).',
        use: rid === 'r_nahco3' ? 'Distinguishes carboxylic acids from phenols and alcohols!' : 'Converts water-insoluble organic acids into soluble sodium salts.'
      });
    }
    if (phen && !acid) {
      if (rid === 'r_nahco3') {
        return { negative: true, title: '❌ No Fizz! (Phenol Too Weak for NaHCO₃)', msg: `${sub.name} (pKₐ ≈ 10) is weaker than H₂CO₃ (pKₐ ≈ 6.4), so NaHCO₃ cannot deprotonate it — use strong base NaOH instead!` };
      }
      if (rid === 'r_naoh') {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const oAn = g.atoms[idMap.get(phen.oId)];
        oAn.valence = 1; oAn.charge = -1;
        return finalizeProduct(g, 'Phenol Deprotonation (→ Phenoxide Ion)', {
          byproduct: '+ H₂O', condTop: 'aq. NaOH', condBot: 'pKₐ ≈ 10', req: [],
          how: 'Strong base OH⁻ (H₂O pKₐ 15.7) easily deprotonates phenol (pKₐ 10), forming a resonance-stabilized phenoxide ion.',
          who: 'Phenols (Ar–OH) + Strong Base (NaOH).',
          use: 'Separates phenols from neutral alcohols in organic extraction!'
        });
      }
    }

    // 12. Haloalkane Sₙ2 Substitution (+ NaOH / NH₃)
    if (hal && (rid === 'r_naoh' || rid === 'r_nh3')) {
      const { g, idMap } = cloneHeavyGraph(sub.info, new Set([hal.halId]));
      const newEl = rid === 'r_naoh' ? 'O' : 'N';
      g.addBond(idMap.get(hal.cId), g.addAtom(newEl, newEl === 'O' ? 2 : 3), 1);
      return finalizeProduct(g, rid === 'r_naoh' ? 'Sₙ2 Substitution (Haloalkane → Alcohol)' : 'Sₙ2 Amination (Haloalkane → Amine)', {
        byproduct: rid === 'r_naoh' ? `+ Na${hal.halEl}` : `+ NH₄${hal.halEl}`, condTop: rid === 'r_naoh' ? 'aq. NaOH' : 'Excess NH₃', condBot: 'Sₙ2', req: [],
        how: `${rid === 'r_naoh' ? 'OH⁻' : 'NH₃'} attacks the δ⁺ carbon and displaces ${hal.halEl}⁻ in one concerted backside Sₙ2 step.`,
        who: 'Primary & secondary haloalkanes (R–Cl, R–Br, R–I).',
        use: 'Versatile textbook substitution for converting haloalkanes into alcohols or amines.'
      });
    }

    // 13. Amine / Pyridine Protonation (+ HCl / HBr)
    if ((rid === 'r_hcl' || rid === 'r_hbr') && sub.info.nodes.some((n) => n.el === 'N' && n.valence === 3 && !sub.getNbs(n.id).some((x) => x.node.el === 'O' || (x.node.el === 'C' && sub.getNbs(x.id).some((y) => y.order === 2 && y.node.el === 'O'))))) {
      const nNode = sub.info.nodes.find((n) => n.el === 'N' && n.valence === 3 && !sub.getNbs(n.id).some((x) => x.node.el === 'O'));
      if (nNode) {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const nAtom = g.atoms[idMap.get(nNode.id)];
        nAtom.valence = 4; nAtom.charge = 1;
        return finalizeProduct(g, '📘 Acid–Base Protonation (→ Ammonium / -ium Salt)', {
          byproduct: `+ ${rid === 'r_hcl' ? 'Cl⁻' : 'Br⁻'}`, condTop: rid === 'r_hcl' ? 'HCl' : 'HBr', condBot: 'P-73.1 "-ium"', req: [],
          how: 'The basic nitrogen lone pair accepts H⁺ from the strong acid to form a positively charged -ium cation (Blue Book P-73.1).',
          who: 'Amines (RNH₂, R₂NH, R₃N) and basic N-heterocycles (Pyridine).',
          use: 'Makes pharmaceutical amines water-soluble ("HCl salt" on medicine labels!).'
        });
      }
    }

    // 14. Directed Aromatic Electrophilic Substitution (+ HNO₃ or Cl₂/FeCl₃)
    if (sub.aroSet.size === 6 && (rid === 'r_hno3' || rid === 'r_cl2')) {
      const dirPick = pickDirectedAromaticCarbon(sub);
      if (dirPick) {
        const { g, idMap } = cloneHeavyGraph(sub.info);
        const target = idMap.get(dirPick.cid);
        if (rid === 'r_hno3') {
          const n = g.addAtom('N', 4, 1); g.addBond(target, n, 1); g.addBond(n, g.addAtom('O', 2), 2); g.addBond(n, g.addAtom('O', 1, -1), 1);
          return finalizeProduct(g, `Aromatic Nitration (EAS → –NO₂${dirPick.dirNote})`, {
            byproduct: '+ H₂O', condTop: 'conc. HNO₃', condBot: 'conc. H₂SO₄', req: ['acid'],
            how: `Electrophile NO₂⁺ substitutes an aromatic ring H${dirPick.dirNote} while preserving delocalized aromatic stability.`,
            who: 'Benzene and substituted aromatic rings.',
            use: 'Key route to nitroaromatics, aniline dyes, and medicines.'
          });
        } else {
          g.addBond(target, g.addAtom('Cl', 1), 1);
          return finalizeProduct(g, `Aromatic Chlorination (EAS → –Cl${dirPick.dirNote})`, {
            byproduct: '+ HCl', condTop: 'Cl₂ / FeCl₃', condBot: 'Lewis Acid', req: ['cat'],
            how: `FeCl₃ activates Cl₂ so Cl⁺ substitutes one ring hydrogen${dirPick.dirNote} without destroying aromaticity.`,
            who: 'Aromatic rings.',
            use: 'Produces aryl chlorides used in pharmaceuticals and solvents.'
          });
        }
      }
    }

    return null;
  }

  /* --- MAIN ENTRY POINTS --- */
  function evaluateReaction(a, b) {
    const d = data();
    const recipe = d.RECIPES.find((r) => (r.pair[0] === a.id && r.pair[1] === b.id) || (r.pair[0] === b.id && r.pair[1] === a.id));
    if (recipe) return { ok: true, recipe, dynamic: false };

    const dyn = runDynamicReaction(a, b);
    if (dyn && dyn.negative) return { ok: false, no: { title: dyn.title, msg: dyn.msg } };
    if (dyn) return { ok: true, recipe: dyn, dynamic: true };

    return { ok: false, no: d.explainNoReaction(a, b) };
  }

  function getCompatibleIdsForBlock(blk) {
    if (!blk) return new Set();
    const d = data();
    const set = d.getCompatibleIds ? new Set(d.getCompatibleIds(blk.id)) : new Set();
    if (!blk.id || blk.id.startsWith('custom_')) {
      const mol = inspectMolecule(blk);
      if (!mol) return set;
      if (findEpoxideSite(mol)) ['r_h2o', 'r_hcl', 'r_hbr', 'r_nh3'].forEach((id) => set.add(id));
      if (findNonAromaticCC(mol, 2)) ['r_h2', 'r_br2', 'r_hbr', 'r_hcl', 'r_h2o', 'r_kmno4', 'r_h2o2', 'r_o3'].forEach((id) => set.add(id));
      const alc = findAlcoholSite(mol);
      if (alc) {
        if (alc.degree < 3) { set.add('r_pcc'); set.add('r_kmno4'); }
        set.add('r_h2so4'); set.add('r_co'); set.add('r_ac2o'); set.add('m_acetic'); set.add('m_formic'); set.add('m_accl');
      }
      if (findPhenolSite(mol)) { set.add('r_naoh'); set.add('r_ac2o'); }
      if (findCarboxylicSite(mol)) { set.add('r_nahco3'); set.add('r_naoh'); set.add('m_methanol'); set.add('m_ethanol'); }
      if (findAcylHalideSite(mol)) { set.add('r_h2o'); set.add('r_nh3'); set.add('m_methanol'); set.add('m_ethanol'); }
      if (findAldehydeSite(mol)) { set.add('r_kmno4'); set.add('r_h2o2'); set.add('r_tollens'); set.add('r_nabh4'); set.add('r_h2'); }
      if (findKetoneSite(mol)) { set.add('r_nabh4'); set.add('r_h2'); }
      if (findAlkylHalideSite(mol)) { set.add('r_naoh'); set.add('r_nh3'); }
      if (mol.aroSet.size === 6) { set.add('r_hno3'); set.add('r_cl2'); }
      if (mol.info.nodes.some((n) => n.el === 'N' && n.valence === 3)) { set.add('r_hcl'); set.add('r_hbr'); set.add('r_ac2o'); }
      if (mol.info.nodes.some((n) => n.el === 'C') && mol.info.nodes.some((n) => n.el === 'H')) set.add('r_o2');
    }
    return set;
  }

  global.ChemReactEngine = {
    resolveInputToBlock,
    evaluateReaction,
    getCompatibleIdsForBlock,
    version: '1.1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);