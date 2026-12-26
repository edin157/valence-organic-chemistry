/**
 * nomenclature.js v4.3 — IUPAC 2013 Blue Book Naming & Property Engine
 * Requires: nomenclature_data.js (window.ChemNomData) & compounds.js (window.CUSTOM_COMPOUNDS).
 * Upgrades in v4.3:
 *  - Adds CIP atomic-number (E)/(Z) stereodescriptors (e.g. (2Z)-But-2-enedioic acid)
 *  - Adds Benzamide & substituted benzamides + expanded substituted acetic acid PINs
 *  - Adds parentheses around complex alkyl prefixes (e.g. (Propan-2-yl)benzene)
 *  - Adds 1H-Pyrazole, 1,2-Oxazole, 1,2-Thiazole, Piperazine, Aziridine, Thiirane, Thiolane, Thiane
 *  - Detects Sulfides/Sulfoxides/Sulfones & refines ARIO/zwitterion pKₐ predictions
 */
(function (global) {
  'use strict';

  const D = global.ChemNomData || {};
  const {
    STD_BONDING = {}, HYDRIDE_PARENT = {}, A_PREFIX = {}, A_ORDER = [],
    ELEMENT_NAMES = {}, NOBLE_GASES = new Set(), HALOGENS = new Set(),
    FIXED_METALS = {}, VAR_METALS = {}, ANIONS = {}, HAL_IDE = {}, BIN_ACID = {},
    POLY_IONS = [], OXYACIDS = [], GREEK = [], ROOTS = [], BASE_COMMON = {}, FALLBACK_META = {},
    isMetal, toSub, toSupCharge, toSupNum, toRoman, cap, countEls, eqCounts,
    getN, remOf, cmpEl, cmpArr, greekPrefix, isCarbonMonoxideGraph,
    findCustomRecord, computeMolarMass, computeIHD,
    branchSig, findChiralCenters, inspectAtom, molecularFormula
  } = D;

  const ATOMIC_Z = { H:1, B:5, C:6, N:7, O:8, F:9, Si:14, P:15, S:16, Cl:17, Br:35, I:53 };

  // Blue Book 2013 retained PINs mapped from systematically constructed names
  const RETAINED_PIN_MAP = {
    'Ethyne': 'Acetylene',
    'Methanal': 'Formaldehyde',
    'Ethanal': 'Acetaldehyde',
    'Methanoic acid': 'Formic acid',
    'Ethanoic acid': 'Acetic acid',
    'Ethanedioic acid': 'Oxalic acid',
    'Fluoroethanoic acid': 'Fluoroacetic acid',
    'Difluoroethanoic acid': 'Difluoroacetic acid',
    'Trifluoroethanoic acid': 'Trifluoroacetic acid',
    'Chloroethanoic acid': 'Chloroacetic acid',
    'Dichloroethanoic acid': 'Dichloroacetic acid',
    'Trichloroethanoic acid': 'Trichloroacetic acid',
    'Bromoethanoic acid': 'Bromoacetic acid',
    'Iodoethanoic acid': 'Iodoacetic acid',
    'Hydroxyethanoic acid': '2-Hydroxyacetic acid',
    '2-Hydroxyethanoic acid': '2-Hydroxyacetic acid',
    'Aminoethanoic acid': '2-Aminoacetic acid',
    '2-Aminoethanoic acid': '2-Aminoacetic acid',
    'Cyanoethanoic acid': 'Cyanoacetic acid',
    'Ethanoyl chloride': 'Acetyl chloride',
    'Methanamide': 'Formamide',
    'Ethanamide': 'Acetamide',
    'Ethanenitrile': 'Acetonitrile'
  };

  function smartDisplayAlias(rawIupac) {
    const baseRaw = String(rawIupac || '').replace(/\s*\([omp]-isomer\)$/, '').trim();
    const base = RETAINED_PIN_MAP[baseRaw] || baseRaw;
    const hit = findCustomRecord(base) || findCustomRecord(baseRaw);
    if (hit) {
      const lowBase = base.toLowerCase();
      if (hit.iupac && hit.iupac.toLowerCase() !== lowBase) {
        return `${base} (${hit.iupac} — PIN)`;
      }
      if (hit.display && hit.display.toLowerCase() !== lowBase) {
        const cleanDisp = hit.display.replace(new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[—/-]\\s*`, 'i'), '').trim();
        if (cleanDisp && cleanDisp.toLowerCase() !== lowBase) return `${base} (${cleanDisp})`;
      }
      if (base !== baseRaw) return `${base} (${baseRaw})`;
      return base;
    }
    if (base !== baseRaw) return `${base} (${baseRaw})`;
    return BASE_COMMON[base] ? `${base} (${BASE_COMMON[base]})` : rawIupac;
  }

  function lookupCompoundMeta(info, fn) {
    const nm = commonName(info, fn);
    const rec = findCustomRecord(nm);
    if (rec) {
      return { icon:rec.icon||'', daily:rec.daily||'', iupac:rec.iupac, display:rec.display||'', th:rec.th||'', use:rec.use||'', tag:rec.tag||'' };
    }
    const base = String(nm || '').replace(/\s*\([^)]*\)\s*$/, '').trim().toLowerCase();
    return FALLBACK_META[base] ? { ...FALLBACK_META[base] } : null;
  }

  function isSulfonicSulfur(sId, getNbs) {
    const nbs = getNbs(sId);
    const dblOs = nbs.filter((x) => x.order === 2 && x.node.el === 'O');
    const oh = nbs.find((x) => x.order === 1 && x.node.el === 'O' && getNbs(x.id).some((y) => y.node.el === 'H'));
    return dblOs.length === 2 && !!oh;
  }

  /* =========================================================================
   * 1. CIP (E)/(Z) CHECK, FUNCTIONAL GROUPS & PHYSICAL PROPERTIES
   * ========================================================================= */
  function cipRankKey(nodeId, parentId, getNbs, depth = 2) {
    const nbs = getNbs(nodeId).filter((x) => x.id !== parentId);
    const node = getNbs(parentId).find((x) => x.id === nodeId)?.node;
    const z0 = node ? (ATOMIC_Z[node.el] || 6) : 0;
    if (depth <= 0) return [z0];
    // Expand multiple bonds into duplicate phantom atoms per CIP rules
    const nextZ = [];
    for (const nb of nbs) {
      const z = ATOMIC_Z[nb.node.el] || 6;
      for (let k = 0; k < nb.order; k++) nextZ.push(z);
    }
    nextZ.sort((a, b) => b - a);
    return [z0, ...nextZ];
  }

  function checkCisTransEligibility(info, fn) {
    if (!info || !info.nodes || !info.nodes.length) return { possible: false, label: '—' };
    const ringCs = info.nodes.filter((n) => n.el === 'C' && info.cycleNodes.has(n.id));
    let aroSet = new Set();
    if (ringCs.length >= 6) {
      const rSet = new Set(ringCs.map((n) => n.id));
      if (info.activeEdges.filter((e) => rSet.has(e.a) && rSet.has(e.b) && e.order === 2).length >= 3) aroSet = rSet;
    }
    const ccDbls = info.activeEdges.filter((e) => {
      if (e.order !== 2) return false;
      const a = getN(info, fn, e.a), b = getN(info, fn, e.b);
      return a && b && a.el === 'C' && b.el === 'C' && !(aroSet.has(a.id) && aroSet.has(b.id));
    });
    if (!ccDbls.length) return { possible: false, label: 'No C=C alkene' };
    for (const e of ccDbls) {
      if (info.cycleNodes.has(e.a) && info.cycleNodes.has(e.b)) continue;
      const nbsA = (info.adj.get(e.a) || []).filter((x) => x.to !== e.b);
      const nbsB = (info.adj.get(e.b) || []).filter((x) => x.to !== e.a);
      if (nbsA.length !== 2 || nbsB.length !== 2) continue;
      const sA0 = branchSig(nbsA[0].to, e.a, info, fn, 5, new Set([e.a, e.b]));
      const sA1 = branchSig(nbsA[1].to, e.a, info, fn, 5, new Set([e.a, e.b]));
      const sB0 = branchSig(nbsB[0].to, e.b, info, fn, 5, new Set([e.a, e.b]));
      const sB1 = branchSig(nbsB[1].to, e.b, info, fn, 5, new Set([e.a, e.b]));
      if (sA0 !== sA1 && sB0 !== sB1) {
        const nm = commonName(info, fn);
        if (/^(?:\(\d*Z\)|cis)-/i.test(nm)) return { possible: true, label: 'Yes — (Z) / cis isomer' };
        if (/^(?:\(\d*E\)|trans)-/i.test(nm)) return { possible: true, label: 'Yes — (E) / trans isomer' };
        return { possible: true, label: 'Yes — (E)/(Z) cis/trans possible' };
      }
    }
    return { possible: false, label: 'No (identical groups on C=)' };
  }

  function detectFunctionalGroups(info, fn) {
    if (!info || !info.nodes || !info.nodes.length) return [];
    const found = new Map(), add = (l, cls = '') => { if (!found.has(l)) found.set(l, cls); };
    const getNbs = (id) => (info.adj.get(id) || []).map((nb) => ({ id:nb.to, order:nb.order, node:getN(info, fn, nb.to) }));
    const ringNodes = info.nodes.filter((n) => info.cycleNodes.has(n.id));
    const ringCs = ringNodes.filter((n) => n.el === 'C'), ringHets = ringNodes.filter((n) => n.el !== 'C' && n.el !== 'H');

    let aroSet = new Set();
    if (ringCs.length >= 6) {
      const rSet = new Set(ringCs.map((n) => n.id));
      if (info.activeEdges.filter((e) => rSet.has(e.a) && rSet.has(e.b) && e.order === 2).length >= 3) { aroSet = rSet; add('Aromatic Ring', 'aro'); }
    }
    if (ringHets.length) {
      const rAll = new Set(ringNodes.map((n) => n.id));
      const rDbl = info.activeEdges.filter((e) => rAll.has(e.a) && rAll.has(e.b) && e.order === 2).length;
      if (ringNodes.length === 3 && ringHets.some((n) => n.el === 'O')) add('Epoxide (Oxirane)', 'oxy');
      else if (rDbl >= 2) add('Heteroaromatic Ring', 'aro');
      else add('Heterocycle', 'aro');
    } else if (info.rings >= 1 && !aroSet.size) add(info.rings >= 2 ? 'Polycyclic Ring' : 'Cycloalkane', 'aro');

    for (const e of info.activeEdges) {
      const a = getN(info, fn, e.a), b = getN(info, fn, e.b);
      if (a.el === 'C' && b.el === 'C') {
        if (e.order === 2 && !(aroSet.has(a.id) && aroSet.has(b.id)) && !(ringHets.length && info.cycleNodes.has(a.id) && info.cycleNodes.has(b.id))) add('Alkene (C=C)');
        if (e.order === 3) add('Alkyne (C≡C)');
      }
      if (a.el === 'O' && b.el === 'O') {
        if (e.order === 1) {
          const aH = getNbs(a.id).some((x) => x.node.el === 'H'), bH = getNbs(b.id).some((x) => x.node.el === 'H');
          const aC = getNbs(a.id).some((x) => x.node.el === 'C'), bC = getNbs(b.id).some((x) => x.node.el === 'C');
          add((aH && bC) || (bH && aC) ? 'Peroxol (–OOH)' : 'Peroxide (–O–O–)', 'oxy');
        } else if (e.order === 2) add('Dioxygen (O=O)', 'oxy');
      }
      if (((a.el === 'C' && b.el === 'N') || (a.el === 'N' && b.el === 'C')) && e.order === 2 && !info.cycleNodes.has(a.id)) {
        add('Imine (C=N)', 'nit');
      }
    }

    const anhydrideCarbons = new Set();
    for (const n of info.nodes) {
      if (n.el !== 'O') continue;
      const nbs = getNbs(n.id);
      if (nbs.length === 2 && nbs.every((x) => x.order === 1 && x.node.el === 'C' && getNbs(x.id).some((y) => y.order === 2 && y.node.el === 'O'))) {
        add('Acid Anhydride', 'oxy');
        anhydrideCarbons.add(nbs[0].id); anhydrideCarbons.add(nbs[1].id);
      }
    }

    for (const n of info.nodes) {
      const nbs = getNbs(n.id);
      if (HALOGENS.has(n.el) && !nbs.some((x) => x.node.el === 'C' && getNbs(x.id).some((y) => y.order === 2 && y.node.el === 'O'))) add(`Halide (–${n.el})`, 'hal');
      if (n.el === 'S' && !(info.cycleNodes.has(n.id) && ringHets.length)) {
        const dblOs = nbs.filter((x) => x.order === 2 && x.node.el === 'O').length;
        const cAtt = nbs.filter((x) => x.node.el === 'C').length;
        if (isSulfonicSulfur(n.id, getNbs) && cAtt >= 1) add('Sulfonic Acid (–SO₃H)', 'oxy');
        else if (dblOs === 2 && cAtt === 2) add('Sulfone (R₂SO₂)', 'oxy');
        else if (dblOs === 1 && cAtt === 2) add('Sulfoxide (R₂S=O)', 'oxy');
        else if (nbs.some((x) => x.node.el === 'H') && cAtt >= 1) add('Thiol (–SH)', 'nit');
        else if (cAtt === 2) add('Sulfide / Thioether', 'nit');
      }
      if (n.el === 'N' && !(info.cycleNodes.has(n.id) && ringHets.length)) {
        if (nbs.filter((x) => x.node.el === 'O').length >= 2) add('Nitro (–NO₂)', 'nit');
        else if (nbs.some((x) => x.order === 3 && x.node.el === 'C')) add('Nitrile (–C≡N)', 'nit');
        else if (!nbs.some((x) => x.order === 2 && x.node.el === 'C') && !nbs.some((x) => x.node.el === 'C' && getNbs(x.id).some((y) => y.order === 2 && y.node.el === 'O'))) {
          const cAttached = nbs.filter((x) => x.node.el === 'C');
          if (cAttached.length === 1) add(aroSet.has(cAttached[0].id) ? '1° Aromatic Amine' : '1° Amine (RNH₂)', 'nit');
          else if (cAttached.length === 2) add('2° Amine (R₂NH)', 'nit');
          else if (cAttached.length >= 3) add('3° Amine (R₃N)', 'nit');
        }
      }
      if (n.el === 'C' && !anhydrideCarbons.has(n.id)) {
        const dblOs = nbs.filter((x) => x.order === 2 && x.node.el === 'O'), trpO = nbs.find((x) => x.order === 3 && x.node.el === 'O');
        const dblO = dblOs[0] || null, sglOs = nbs.filter((x) => x.order === 1 && x.node.el === 'O');
        const ohs = sglOs.filter((o) => getNbs(o.id).some((y) => y.node.el === 'H')), oh = ohs[0] || null;
        const orO = sglOs.find((o) => !info.cycleNodes.has(o.id) && getNbs(o.id).filter((y) => y.id !== n.id && y.node.el === 'C').length === 1);
        const halNb = nbs.find((x) => x.order === 1 && HALOGENS.has(x.node.el)), nNbs = nbs.filter((x) => x.order === 1 && x.node.el === 'N');
        const cNbs = nbs.filter((x) => x.node.el === 'C'), hasH = nbs.some((x) => x.node.el === 'H');

        if (trpO && !cNbs.length && !hasH) add('Carbon Oxide (C≡O)', 'oxy');
        else if (dblOs.length >= 2 && !cNbs.length && !hasH) add('Carbon Oxide (O=C=O)', 'oxy');
        else if (dblO && ohs.length >= 2 && !cNbs.length) add('Carbonic Acid', 'oxy');
        else if (dblO && nNbs.length >= 2 && !cNbs.length) add('Urea / Carbamide', 'nit');
        else if (dblO && oh) add('Carboxylic Acid', 'oxy');
        else if (dblO && halNb) add(`Acyl Halide (–CO${halNb.node.el})`, 'hal');
        else if (dblO && orO) add('Ester', 'oxy');
        else if (dblO && nNbs.length >= 1) add('Amide', 'nit');
        else if (dblO && (hasH || cNbs.length === 1)) add('Aldehyde', 'oxy');
        else if (dblO && cNbs.length >= 2) add('Ketone', 'oxy');
        else {
          if (oh) add(aroSet.has(n.id) ? 'Phenol (Ar–OH)' : (cNbs.length >= 3 ? '3° Alcohol (–OH)' : cNbs.length === 2 ? '2° Alcohol (–OH)' : '1° Alcohol (–OH)'), 'oxy');
          if (orO && !getNbs(orO.id).some((y) => y.node.el === 'C' && getNbs(y.id).some((z) => z.order === 2 && z.node.el === 'O'))) add('Ether', 'oxy');
        }
      }
    }
    if (!found.size && info.nodes.some((n) => n.el === 'C') && info.nodes.every((n) => n.el === 'C' || n.el === 'H')) add('Alkane');
    return [...found.entries()].map(([label, cls]) => ({ label, cls }));
  }

  function predictProperties(info, fn) {
    if (!info || !info.nodes || !info.nodes.length) return { polarity:'—', hBond:'—', solubility:'—', bpEst:'—', pKa:'—', cisTrans:'—' };
    const counts = countEls(info.nodes), mw = computeMolarMass(info.nodes);
    const getNbs = (id) => (info.adj.get(id) || []).map((nb) => ({ id:nb.to, order:nb.order, node:getN(info, fn, nb.to) }));
    const hasMetal = info.nodes.some((n) => isMetal(n.el)), netQ = info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0);
    const ct = checkCisTransEligibility(info, fn);

    if (hasMetal || netQ !== 0) return { polarity:'Ionic / Charged', hBond:'Ion–Dipole', solubility:'Water-soluble', bpEst:'Very High (Ionic)', pKa: netQ > 0 ? 'Conjugate Acid' : 'Conjugate Base', cisTrans: ct.label };
    if (eqCounts(counts, { H:2, O:2 })) return { polarity:'Strongly Polar', hBond:'Donor (2) & Acc (2)', solubility:'Miscible in H₂O', bpEst:'~150 °C (Med-BP)', pKa:'Very Weak Acid (pKₐ ≈ 11.7)', cisTrans: ct.label };
    if (eqCounts(counts, { C:1, O:2 })) return { polarity:'Nonpolar (Sym)', hBond:'Acceptor (2)', solubility:'Slightly soluble (H₂CO₃)', bpEst:'~-78 °C (Sublimes Gas)', pKa:'Acidic in H₂O (H₂CO₃)', cisTrans: ct.label };
    if (eqCounts(counts, { C:1, O:1 })) return { polarity:'Weakly Polar', hBond:'None (Dipole)', solubility:'Slightly soluble in H₂O', bpEst:'~-191 °C (Gas)', pKa:'Neutral (Toxic Gas)', cisTrans: ct.label };
    if (eqCounts(counts, { H:2, C:1, O:3 })) return { polarity:'Strongly Polar', hBond:'Donor (2) & Acc (3)', solubility:'Soluble in H₂O (fizzes)', bpEst:'Decomposes → CO₂ + H₂O', pKa:'Weak Acid (pKₐ ≈ 6.4)', cisTrans: ct.label };
    if (eqCounts(counts, { O:2 })) return { polarity:'Nonpolar', hBond:'None (London)', solubility:'Slightly soluble in H₂O', bpEst:'~-183 °C (Gas)', pKa:'Neutral (Oxidizer Gas)', cisTrans: ct.label };
    if (eqCounts(counts, { Si:1, H:4 })) return { polarity:'Nonpolar (Sym)', hBond:'None (London)', solubility:'Reacts slowly w/ H₂O', bpEst:'~-112 °C (Gas)', pKa:'Neutral Hydride', cisTrans: ct.label };
    if (eqCounts(counts, { P:1, H:3 })) return { polarity:'Weakly Polar', hBond:'None (Dipole)', solubility:'Slightly soluble in H₂O', bpEst:'~-88 °C (Gas)', pKa:'Very Weak Base', cisTrans: ct.label };
    if (eqCounts(counts, { H:2, S:1 })) return { polarity:'Weakly Polar', hBond:'Very Weak', solubility:'Slightly soluble in H₂O', bpEst:'~-60 °C (Gas)', pKa:'Weak Acid (pKₐ ≈ 7.0)', cisTrans: ct.label };
    if (eqCounts(counts, { B:1, F:3 }) || eqCounts(counts, { C:1, Cl:4 }) || eqCounts(counts, { Be:1, Cl:2 })) {
      return { polarity:'Nonpolar (Sym)', hBond:'None (London)', solubility:'Insoluble / Reacts w/ H₂O', bpEst: counts.B ? '~-100 °C (Gas)' : '~77 °C (Liquid)', pKa: counts.B ? 'Lewis Acid (Empty p)' : 'Neutral', cisTrans: ct.label };
    }

    let donors = 0, acceptors = 0;
    for (const n of info.nodes) if (n.el === 'O' || n.el === 'N' || n.el === 'F') { acceptors++; if (getNbs(n.id).some((x) => x.node.el === 'H')) donors++; }
    const cCount = counts.C || 0, hetCount = (counts.O || 0) + (counts.N || 0) + (counts.F || 0) + (counts.Cl || 0) + (counts.Br || 0) + (counts.S || 0);
    const nm = commonName(info, fn), fgs = detectFunctionalGroups(info, fn).map((x) => x.label);
    const isTransSym = /^(?:\(1E\)-|trans-)1,2-dichloroethene/i.test(nm) || /^carbon dioxide/i.test(nm) || /^1,4-dioxane/i.test(nm) || /^1,3,5-trimethylbenzene/i.test(nm);
    const polar = !isTransSym && (hetCount > 0);
    const hBond = donors > 0 ? `Donor (${donors}) & Acc (${acceptors})` : acceptors > 0 ? `Acceptor (${acceptors})` : 'None (London)';

    let solubility = 'Oil / Nonpolar';
    if (fgs.some((x) => /Acyl Halide|Acid Anhydride/.test(x))) solubility = 'Reacts w/ H₂O (Hydrolyzes)';
    else if (fgs.includes('Carboxylic Acid') && fgs.some((x) => /Amine/.test(x))) solubility = 'Highly Soluble (Zwitterion)';
    else if (donors > 0 && cCount <= 4) solubility = 'Miscible in H₂O';
    else if ((donors > 0 && cCount <= 7) || (acceptors > 0 && cCount <= 5)) solubility = 'Partial H₂O';
    else if (!polar) solubility = 'Insoluble in H₂O';

    let pKa = 'Neutral (pKₐ > 40)';
    if (/Sulfuric|Nitric|Hydrochloric|Hydrobromic|Hydroiodic/i.test(nm)) pKa = 'Strong Acid (pKₐ < 0)';
    else if (fgs.includes('Sulfonic Acid (–SO₃H)')) pKa = 'Strong Organic Acid (pKₐ ≈ −2.8)';
    else if (fgs.includes('Carboxylic Acid') && fgs.some((x) => /Amine/.test(x))) pKa = 'Zwitterion (pKₐ₁ ≈ 2.3 / pKₐ₂ ≈ 9.6)';
    else if (fgs.includes('Carboxylic Acid') && (counts.F || 0) >= 2) pKa = 'Strong Organic Acid (pKₐ ≈ 0.2–1.3)';
    else if (/Trichloroacetic acid/i.test(nm)) pKa = 'Strong Organic Acid (pKₐ ≈ 0.66)';
    else if (/Chloroacetic acid/i.test(nm)) pKa = 'Inductive Acid (pKₐ ≈ 2.86)';
    else if (/2-Hydroxybenzoic acid|Salicylic/i.test(nm)) pKa = 'H-Bond Stabilized (pKₐ ≈ 2.97)';
    else if (/Oxalic acid/i.test(nm)) pKa = 'Moderately Strong (pKₐ₁ ≈ 1.25)';
    else if (/Formic|Methanoic acid/i.test(nm)) pKa = 'Weak Acid (pKₐ ≈ 3.75)';
    else if (/Benzoic acid/i.test(nm)) pKa = 'Weak Acid (pKₐ ≈ 4.20)';
    else if (fgs.includes('Carboxylic Acid')) pKa = 'Weak Acid (pKₐ ≈ 4.8)';
    else if (fgs.includes('Carbonic Acid')) pKa = 'Weak Acid (pKₐ ≈ 6.4)';
    else if (/1H-Imidazole/i.test(nm)) pKa = 'Buffer Base (pKₐH ≈ 6.95)';
    else if (fgs.includes('Phenol (Ar–OH)')) pKa = 'Very Weak Acid (pKₐ ≈ 10.0)';
    else if (fgs.includes('Thiol (–SH)')) pKa = 'Weak Acid (pKₐ ≈ 10.5)';
    else if (/Pyridine/i.test(nm)) pKa = 'Weak Base (pKₐH ≈ 5.2)';
    else if (fgs.some((x) => /Amine/.test(x)) || nm === 'Ammonia') pKa = 'Weak Base (pKᵦ ≈ 3–4)';
    else if (fgs.some((x) => /Alcohol/.test(x)) || eqCounts(counts, { H:2, O:1 })) pKa = 'Neutral (pKₐ ≈ 15–16)';
    else if (fgs.includes('Alkyne (C≡C)')) pKa = 'pKₐ ≈ 25 (Alkyne)';

    let bpC = -170 + Math.sqrt(mw) * 28 + donors * 58 + (acceptors - donors) * 18 + (info.rings * 14);
    if (eqCounts(counts, { H:2, O:1 })) bpC = 100;
    else if (eqCounts(counts, { C:1, H:4 })) bpC = -161;
    else if (eqCounts(counts, { C:2, H:6, O:1 }) && donors > 0) bpC = 78;
    else if (eqCounts(counts, { C:2, H:6, O:1 }) && !donors) bpC = -24;
    else if (eqCounts(counts, { C:6, H:6 })) bpC = 80;
    else if (eqCounts(counts, { C:8, H:18 })) bpC = 125;
    else if (eqCounts(counts, { C:16, H:34 })) bpC = 287;
    else if (/Oxirane/i.test(nm) && !/Phenyl/.test(nm)) bpC = 11;
    else if (/Pyridine/i.test(nm)) bpC = 115;
    else if (/Acetyl chloride|Ethanoyl chloride/i.test(nm)) bpC = 51;
    else if (/Acetic anhydride|Ethanoic anhydride/i.test(nm)) bpC = 140;

    const rank = bpC < 25 ? 'Gas' : bpC < 110 ? 'Low-BP' : bpC < 220 ? 'Med-BP' : 'High-BP';
    return { polarity: isTransSym ? 'Nonpolar (Sym)' : polar ? (donors > 0 ? 'Strongly Polar' : 'Moderately Polar') : 'Nonpolar', hBond, solubility, bpEst: `~${Math.round(bpC)} °C (${rank})`, pKa, cisTrans: ct.label };
  }

  /* =========================================================================
   * 2. INORGANIC, GENERALIZED 'ANE' & λ-CONVENTION NAMING
   * ========================================================================= */
  function matchPolyIon(counts, q) { return POLY_IONS.find((i) => i.q === q && eqCounts(counts, i.c)) || null; }
  function nameSingleAtom(n) {
    const el = n.el, base = ELEMENT_NAMES[el] || el, q = Number(n.charge || 0);
    if (NOBLE_GASES.has(el) && q === 0) return `${cap(base)} (noble gas)`;
    if (isMetal(el)) { const c = q > 0 ? q : (FIXED_METALS[el] || n.valence || 2); return `${FIXED_METALS[el] ? cap(base) : `${cap(base)}(${toRoman(c)})`} ion (${el}${toSupCharge(c)})`; }
    if (ANIONS[el]) { const c = q !== 0 ? q : ANIONS[el].c; return `${cap(c < 0 ? ANIONS[el].ide : base)} ion (${el}${toSupCharge(c)})`; }
    return `${cap(base)} atom`;
  }
  function detectPolyatomicIon(info) {
    const counts = countEls(info.nodes), explicitQ = info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0);
    if (info.allSatisfied && explicitQ !== 0) {
      const ex = matchPolyIon(counts, explicitQ);
      return ex ? `${cap(ex.name)} ion (${ex.f})` : `Polyatomic ${explicitQ > 0 ? 'cation' : 'anion'} (${molecularFormula(info.nodes)})`;
    }
    return null;
  }
  function detectIonic(info, fn) {
    const metals = info.nodes.filter((n) => isMetal(n.el)), nonMetals = info.nodes.filter((n) => !isMetal(n.el));
    if (!metals.length || !nonMetals.length) return null;
    const mEls = [...new Set(metals.map((n) => n.el))]; if (mEls.length !== 1) return null;
    const mEl = mEls[0]; if (!nonMetals.every((n) => remOf(info, fn, n.id) === 0)) return null;
    const mSet = new Set(metals.map((n) => n.id)), nmEdges = info.activeEdges.filter((e) => !mSet.has(e.a) && !mSet.has(e.b));
    const nmEls = [...new Set(nonMetals.map((n) => n.el))];
    const fmtM = (q) => FIXED_METALS[mEl] ? cap(ELEMENT_NAMES[mEl] || mEl) : `${cap(ELEMENT_NAMES[mEl] || mEl)}(${toRoman(q)})`;
    const okQ = (q) => Number.isInteger(q) && q > 0 && (FIXED_METALS[mEl] ? FIXED_METALS[mEl] === q : VAR_METALS[mEl] ? VAR_METALS[mEl].includes(q) : q <= 7);
    if (nmEls.length === 1 && !nmEdges.length) {
      const an = ANIONS[nmEls[0]]; if (!an) return null;
      const tot = nonMetals.length * Math.abs(an.c); if (tot % metals.length !== 0) return null;
      const mQ = tot / metals.length; if (!okQ(mQ) || (FIXED_METALS[mEl] && !info.allSatisfied)) return null;
      return `${fmtM(mQ)} ${an.ide}`;
    }
    return null;
  }
  function detectAcid(info, fn) {
    if (!info.allSatisfied || info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0) !== 0) return null;
    const counts = countEls(info.nodes), els = Object.keys(counts);
    if (!counts.H || els.some(isMetal)) return null;
    if (eqCounts(counts, { H:1, C:1, N:1 })) return 'Hydrocyanic acid (HCN)';
    if (eqCounts(counts, { H:2, S:1 })) return 'Sulfane (Hydrogen sulfide)';
    if (els.length === 2) { const o = els.find((e) => e !== 'H'); if (BIN_ACID[o] && counts[o] === 1 && o !== 'S') return `Hydro${BIN_ACID[o]}ic acid`; }
    if (counts.O && !info.activeEdges.some((e) => { const a = getN(info, fn, e.a), b = getN(info, fn, e.b); return (a.el === 'C' && b.el === 'H') || (a.el === 'H' && b.el === 'C'); })) {
      const ox = OXYACIDS.find((o) => eqCounts(counts, o.c)); if (ox) return ox.n;
    }
    return null;
  }
  function detectCovalent(info) {
    if (!info.allSatisfied || info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0) !== 0) return null;
    const counts = countEls(info.nodes), els = Object.keys(counts);
    if (els.length === 2 && counts.H) {
      const other = els.find((e) => e !== 'H');
      if (other !== 'C' && counts[other] === 1 && HYDRIDE_PARENT[other]) {
        const stdN = STD_BONDING[other];
        if (counts.H === stdN) return cap(HYDRIDE_PARENT[other]);
        if (counts.H > stdN) return `λ${toSupNum(counts.H)}-${HYDRIDE_PARENT[other]}`;
      }
    }
    if (els.some(isMetal)) return null;
    const ex = [
      { c:{H:2,O:1}, n:'Water' }, { c:{H:2,O:2}, n:'Hydrogen peroxide' },
      { c:{N:1,H:3}, n:'Ammonia' }, { c:{N:2,H:4}, n:'Hydrazine' }, { c:{N:2,H:2}, n:'Diazene' },
      { c:{N:1,O:1,H:3}, n:'Hydroxylamine' }, { c:{Si:2,H:6}, n:'Disilane' }, { c:{H:2,S:2}, n:'Disulfane' },
      { c:{C:1,O:1}, n:'Carbon monoxide' }, { c:{C:1,O:2}, n:'Carbon dioxide' }, { c:{O:3}, n:'Ozone' }
    ].find((x) => eqCounts(counts, x.c));
    if (ex) return ex.n;
    if (els.length === 1) { const el = els[0], b = ELEMENT_NAMES[el] || el; return counts[el] === 2 ? `${cap(b)} gas` : cap(b); }
    if (els.length === 2 && !(counts.C && counts.H)) {
      const [e1, e2] = els.slice().sort(cmpEl), an = ANIONS[e2]; if (!an) return null;
      return `${cap(greekPrefix(counts[e1], ELEMENT_NAMES[e1] || e1, true))} ${greekPrefix(counts[e2], an.ide, false)}`;
    }
    return null;
  }

  /* =========================================================================
   * 3. HETEROCYCLES, POLYCYCLICS & SKELETAL REPLACEMENT ('a') CHAINS
   * ========================================================================= */
  function collectSubtree(start, blocked, adj) {
    const seen = new Set([start]), q = [start];
    while (q.length) { const u = q.shift(); for (const nb of (adj.get(u) || [])) if (nb.to !== blocked && !seen.has(nb.to)) { seen.add(nb.to); q.push(nb.to); } }
    return seen;
  }
  function nameAlkyl(rootC, parentId, cAdj) {
    const set = collectSubtree(rootC, parentId, cAdj), n = set.size;
    const degIn = (id) => (cAdj.get(id) || []).filter((x) => set.has(x.to)).length;
    if (n === 1) return 'methyl';
    if (n === 2) {
      const o = [...set].find((x) => x !== rootC), e = cAdj.get(rootC).find((x) => x.to === o);
      return e && e.order === 2 ? 'ethenyl' : e && e.order === 3 ? 'ethynyl' : 'ethyl';
    }
    if (n === 3) return degIn(rootC) === 2 ? 'propan-2-yl' : 'propyl';
    if (n === 4) {
      const d0 = degIn(rootC);
      if (d0 === 3) return 'tert-butyl';
      if (d0 === 2) return 'butan-2-yl';
      const nxt = (cAdj.get(rootC) || []).find((x) => set.has(x.to));
      if (nxt && degIn(nxt.to) === 3) return '2-methylpropyl';
      return 'butyl';
    }
    if (n === 5) {
      if (degIn(rootC) === 1) {
        const c2 = (cAdj.get(rootC) || []).find((x) => set.has(x.to));
        if (c2 && degIn(c2.to) === 2) {
          const c3 = (cAdj.get(c2.to) || []).find((x) => set.has(x.to) && x.to !== rootC);
          if (c3 && degIn(c3.to) === 3) return '3-methylbutyl';
        }
      }
      return 'pentyl';
    }
    return n <= 20 ? `${ROOTS[n]}yl` : `${n}C-alkyl`;
  }
  function wrapComplexPrefix(name) {
    if (/^\(.+\)$/.test(name)) return name;
    if (/^(?:propan-2-yl|butan-2-yl|2-methylpropyl|3-methylbutyl)$/.test(name)) return `(${name})`;
    return name;
  }
  function enumeratePaths(cIdList, cAdj, allowed) {
    const paths = []; let steps = 0;
    function dfs(u, path, seen) {
      paths.push(path.slice()); if (++steps > 3500) return;
      for (const nb of (cAdj.get(u) || [])) { if (!allowed.has(nb.to) || seen.has(nb.to)) continue; seen.add(nb.to); path.push(nb.to); dfs(nb.to, path, seen); path.pop(); seen.delete(nb.to); if (steps > 3500) return; }
    }
    for (const s of cIdList.slice().sort((a, b) => cAdj.get(a).length - cAdj.get(b).length)) { if (steps > 3500) break; dfs(s, [s], new Set([s])); }
    return paths;
  }

  // Blue Book P-93.4.2.1 — CIP (E)/(Z) Alkene Stereodescriptor
  function detectAlkeneStereo(seq, dblLocants, getNbs, info, fn) {
    if (dblLocants.length !== 1) return '';
    const loc = dblLocants[0], idx = loc - 1, c1 = getN(info, fn, seq[idx]), c2 = getN(info, fn, seq[idx + 1]);
    if (!c1 || !c2) return '';
    const g1 = getNbs(c1.id).filter((x) => x.id !== c2.id), g2 = getNbs(c2.id).filter((x) => x.id !== c1.id);
    if (g1.length !== 2 || g2.length !== 2) return '';
    const s1a = branchSig(g1[0].id, c1.id, info, fn, 5, new Set([c1.id, c2.id]));
    const s1b = branchSig(g1[1].id, c1.id, info, fn, 5, new Set([c1.id, c2.id]));
    const s2a = branchSig(g2[0].id, c2.id, info, fn, 5, new Set([c1.id, c2.id]));
    const s2b = branchSig(g2[1].id, c2.id, info, fn, 5, new Set([c1.id, c2.id]));
    if (s1a === s1b || s2a === s2b) return '';

    const k1a = cipRankKey(g1[0].id, c1.id, getNbs), k1b = cipRankKey(g1[1].id, c1.id, getNbs);
    const k2a = cipRankKey(g2[0].id, c2.id, getNbs), k2b = cipRankKey(g2[1].id, c2.id, getNbs);
    const p1 = (cmpArr(k1a, k1b) >= 0 ? g1[0] : g1[1]).node;
    const p2 = (cmpArr(k2a, k2b) >= 0 ? g2[0] : g2[1]).node;
    const vx = c2.c - c1.c, vy = c2.r - c1.r;
    const cr1 = vx * (p1.r - c1.r) - vy * (p1.c - c1.c), cr2 = vx * (p2.r - c2.r) - vy * (p2.c - c2.c);
    if (cr1 === 0 || cr2 === 0) return '';
    return cr1 * cr2 > 0 ? `(${loc}Z)-` : `(${loc}E)-`;
  }

  function nameHeterocycleOrPolycyclic(info, fn) {
    const counts = countEls(info.nodes), heavy = info.nodes.filter((n) => n.el !== 'H'), hIds = heavy.map((n) => n.id);
    const dbl = info.activeEdges.filter((e) => e.order === 2).length;
    const ringNodes = info.nodes.filter((n) => info.cycleNodes.has(n.id));
    const ringHets = ringNodes.filter((n) => n.el !== 'C' && n.el !== 'H');

    if (info.rings === 1 && heavy.length === ringNodes.length) {
      if (ringHets.length === 1) {
        const hEl = ringHets[0].el, sz = ringNodes.length;
        if (sz === 3 && hEl === 'O' && dbl === 0) return { name: smartDisplayAlias('Oxirane'), chainIds:hIds, parts:[{text:'ox',role:'prefix',desc:'Oxygen heteroatom'},{text:'irane',role:'root',desc:'3-membered saturated ring (PIN)'}] };
        if (sz === 3 && hEl === 'N' && dbl === 0) return { name:'Aziridine', chainIds:hIds, parts:[{text:'az',role:'prefix',desc:'Nitrogen heteroatom'},{text:'iridine',role:'root',desc:'3-membered saturated N-ring (PIN)'}] };
        if (sz === 3 && hEl === 'S' && dbl === 0) return { name:'Thiirane', chainIds:hIds, parts:[{text:'thi',role:'prefix',desc:'Sulfur heteroatom'},{text:'irane',role:'root',desc:'3-membered saturated S-ring (PIN)'}] };
        if (sz === 4 && hEl === 'O' && dbl === 0) return { name:'Oxetane', chainIds:hIds, parts:[{text:'ox',role:'prefix',desc:'O heteroatom'},{text:'etane',role:'root',desc:'4-membered saturated ring'}] };
        if (sz === 4 && hEl === 'N' && dbl === 0) return { name:'Azetidine', chainIds:hIds, parts:[{text:'az',role:'prefix',desc:'N heteroatom'},{text:'etidine',role:'root',desc:'4-membered saturated N-ring'}] };
        if (sz === 5 && hEl === 'O' && dbl === 0) return { name: smartDisplayAlias('Oxolane'), chainIds:hIds, parts:[{text:'ox',role:'prefix',desc:'O heteroatom'},{text:'olane',role:'root',desc:'5-membered saturated ring (THF)'}] };
        if (sz === 5 && hEl === 'S' && dbl === 0) return { name:'Thiolane', chainIds:hIds, parts:[{text:'thi',role:'prefix',desc:'S heteroatom'},{text:'olane',role:'root',desc:'5-membered saturated S-ring (PIN)'}] };
        if (sz === 5 && hEl === 'O' && dbl === 2) return { name:'Furan', chainIds:hIds, parts:[{text:'Furan',role:'root',desc:'5-membered aromatic O-ring (PIN)'}] };
        if (sz === 5 && hEl === 'S' && dbl === 2) return { name:'Thiophene', chainIds:hIds, parts:[{text:'Thiophene',role:'root',desc:'5-membered aromatic S-ring (PIN)'}] };
        if (sz === 5 && hEl === 'N' && dbl === 2) return { name:'1H-Pyrrole', chainIds:hIds, parts:[{text:'1H-',role:'prefix',desc:'Indicated hydrogen at N-1 (P-14.7.1)'},{text:'pyrrole',role:'root',desc:'5-membered aromatic N-ring (PIN)'}] };
        if (sz === 5 && hEl === 'N' && dbl === 0) return { name:'Pyrrolidine', chainIds:hIds, parts:[{text:'Pyrrolidine',role:'root',desc:'5-membered saturated N-ring (PIN)'}] };
        if (sz === 6 && hEl === 'O' && dbl === 0) return { name: smartDisplayAlias('Oxane'), chainIds:hIds, parts:[{text:'ox',role:'prefix',desc:'O heteroatom'},{text:'ane',role:'root',desc:'6-membered saturated ring (PIN)'}] };
        if (sz === 6 && hEl === 'S' && dbl === 0) return { name:'Thiane', chainIds:hIds, parts:[{text:'thi',role:'prefix',desc:'S heteroatom'},{text:'ane',role:'root',desc:'6-membered saturated S-ring (PIN)'}] };
        if (sz === 6 && hEl === 'O' && dbl === 2) return { name:'2H-Pyran', chainIds:hIds, parts:[{text:'2H-',role:'prefix',desc:'Indicated hydrogen (P-13.2.2.3)'},{text:'pyran',role:'root',desc:'6-membered unsaturated O-ring (PIN)'}] };
        if (sz === 6 && hEl === 'S' && dbl === 2) return { name:'2H-Thiopyran', chainIds:hIds, parts:[{text:'2H-',role:'prefix',desc:'Indicated hydrogen'},{text:'thiopyran',role:'root',desc:'S-replacement of 2H-pyran (PIN)'}] };
        if (sz === 6 && hEl === 'N' && dbl === 3) return { name:'Pyridine', chainIds:hIds, parts:[{text:'Pyridine',role:'root',desc:'6-membered aromatic N-ring (PIN)'}] };
        if (sz === 6 && hEl === 'N' && dbl === 0) return { name:'Piperidine', chainIds:hIds, parts:[{text:'Piperidine',role:'root',desc:'6-membered saturated N-ring (PIN)'}] };
      } else if (ringHets.length === 2) {
        const h1 = ringHets[0].id, h2 = ringHets[1].id, dist = new Map([[h1, 0]]), q = [h1];
        while (q.length) { const u = q.shift(); for (const nb of (info.adj.get(u) || [])) if (info.cycleNodes.has(nb.to) && !dist.has(nb.to)) { dist.set(nb.to, dist.get(u) + 1); q.push(nb.to); } }
        const d = dist.get(h2);
        const hEls = new Set(ringHets.map((x) => x.el));
        if (ringNodes.length === 5 && dbl === 2) {
          if (d === 2 && ringHets.every((x) => x.el === 'N')) return { name:'1H-Imidazole', chainIds:hIds, parts:[{text:'1H-',role:'prefix',desc:'Indicated hydrogen at N-1'},{text:'imidazole',role:'root',desc:'1,3-Diazole aromatic ring (PIN)'}] };
          if (d === 1 && ringHets.every((x) => x.el === 'N')) return { name:'1H-Pyrazole', chainIds:hIds, parts:[{text:'1H-',role:'prefix',desc:'Indicated hydrogen at N-1'},{text:'pyrazole',role:'root',desc:'1,2-Diazole aromatic ring (PIN)'}] };
          if (d === 2 && hEls.has('O') && hEls.has('N')) return { name:'1,3-Oxazole', chainIds:hIds, parts:[{text:'1,3-',role:'prefix',desc:'O-1, N-3 positions'},{text:'oxazole',role:'root',desc:'5-membered O,N-aromatic ring (PIN)'}] };
          if (d === 1 && hEls.has('O') && hEls.has('N')) return { name:'1,2-Oxazole', chainIds:hIds, parts:[{text:'1,2-',role:'prefix',desc:'O-1, N-2 positions'},{text:'oxazole',role:'root',desc:'Isoxazole aromatic ring (PIN)'}] };
          if (d === 2 && hEls.has('S') && hEls.has('N')) return { name:'1,3-Thiazole', chainIds:hIds, parts:[{text:'1,3-',role:'prefix',desc:'S-1, N-3 positions'},{text:'thiazole',role:'root',desc:'5-membered S,N-aromatic ring (PIN)'}] };
          if (d === 1 && hEls.has('S') && hEls.has('N')) return { name:'1,2-Thiazole', chainIds:hIds, parts:[{text:'1,2-',role:'prefix',desc:'S-1, N-2 positions'},{text:'thiazole',role:'root',desc:'Isothiazole aromatic ring (PIN)'}] };
        }
        if (ringNodes.length === 6 && dbl === 3 && ringHets.every((x) => x.el === 'N')) {
          if (d === 3) return { name:'Pyrazine', chainIds:hIds, parts:[{text:'Pyrazine',role:'root',desc:'1,4-Diazine ring (P-14.3.4.3 PIN)'}] };
          if (d === 2) return { name:'Pyrimidine', chainIds:hIds, parts:[{text:'Pyrimidine',role:'root',desc:'1,3-Diazine ring (PIN)'}] };
          if (d === 1) return { name:'Pyridazine', chainIds:hIds, parts:[{text:'Pyridazine',role:'root',desc:'1,2-Diazine ring (PIN)'}] };
        }
        if (ringNodes.length === 6 && dbl === 0 && d === 3) {
          if (ringHets.every((x) => x.el === 'O')) return { name:'1,4-Dioxane', chainIds:hIds, parts:[{text:'1,4-',role:'prefix',desc:'Symmetric O-1, O-4 positions'},{text:'dioxane',role:'root',desc:'6-membered cyclic diether (PIN)'}] };
          if (ringHets.every((x) => x.el === 'N')) return { name:'Piperazine', chainIds:hIds, parts:[{text:'Piperazine',role:'root',desc:'1,4-Diazinane saturated ring (PIN)'}] };
          if (hEls.has('O') && hEls.has('N')) return { name:'Morpholine', chainIds:hIds, parts:[{text:'Morpholine',role:'root',desc:'1,4-Oxazinane saturated ring (PIN)'}] };
        }
      }
    }

    if (info.rings === 2 && eqCounts(counts, { C:8, H:8, O:1 }) && dbl === 3) {
      return { name: smartDisplayAlias('Phenyloxirane'), chainIds:hIds, parts:[{text:'Phenyl',role:'prefix',desc:'Benzene ring substituent'},{text:'oxirane',role:'root',desc:'3-membered epoxide (PIN)'}] };
    }
    if (info.rings >= 2) {
      if (eqCounts(counts, { C:7, H:12 }) && !dbl) return { name: smartDisplayAlias('Bicyclo[2.2.1]heptane'), chainIds:hIds, parts:[{text:'Bicyclo[2.2.1]',role:'prefix',desc:'von Baeyer bridges (Table 1.2)'},{text:'heptane',role:'root',desc:'7-carbon bridged parent (PIN)'}] };
      if (eqCounts(counts, { C:10, H:8 }) && dbl === 5) return { name:'Naphthalene', chainIds:hIds, parts:[{text:'Naphthalene',role:'root',desc:'Fused 6+6 aromatic (PIN)'}] };
      if (eqCounts(counts, { C:10, H:12 }) && dbl === 3) return { name:'1,2,3,4-Tetrahydronaphthalene', chainIds:hIds, parts:[{text:'1,2,3,4-Tetrahydro',role:'prefix',desc:'Additive saturation (P-13.3.1)'},{text:'naphthalene',role:'root',desc:'Fused aromatic parent (PIN)'}] };
      if (eqCounts(counts, { C:10, H:18 }) && !dbl) return { name:'Decahydronaphthalene (Decalin)', chainIds:hIds, parts:[{text:'Decahydro',role:'prefix',desc:'All positions saturated (P-14.3.4.5)'},{text:'naphthalene',role:'root',desc:'Bicyclo[4.4.0]decane (PIN)'}] };
      if (eqCounts(counts, { C:12, H:10 }) && dbl === 6) return { name:"1,1'-Biphenyl", chainIds:hIds, parts:[{text:"1,1'-",role:'prefix',desc:'Compulsory ring-assembly locants (P-12.1)'},{text:'biphenyl',role:'root',desc:'Two linked benzene rings (PIN)'}] };
      if (eqCounts(counts, { C:9, H:7, N:1 }) && dbl === 5) return { name:'Quinoline', chainIds:hIds, parts:[{text:'Quinoline',role:'root',desc:'Retained fused benzopyridine (PIN)'}] };
      if (eqCounts(counts, { C:8, H:7, N:1 }) && dbl === 4) return { name:'1H-Indole', chainIds:hIds, parts:[{text:'1H-',role:'prefix',desc:'Indicated hydrogen at N-1'},{text:'indole',role:'root',desc:'Fused benzene + pyrrole (PIN)'}] };
      if (eqCounts(counts, { C:9, H:8 }) && dbl === 4) return { name:'1H-Indene', chainIds:hIds, parts:[{text:'1H-',role:'prefix',desc:'Indicated hydrogen (P-13.7)'},{text:'indene',role:'root',desc:'Fused 6+5 hydrocarbon (PIN)'}] };
      if (eqCounts(counts, { C:13, H:24, O:1 }) && !dbl) return { name:'Dicyclohexylmethanol', chainIds:hIds, parts:[{text:'Dicyclohexyl',role:'prefix',desc:'Two cyclohexyl rings'},{text:'methanol',role:'root',desc:'Central -CH(OH)-'}] };
      if (eqCounts(counts, { C:14, H:10 }) && dbl === 7) return { name:'Anthracene / Phenanthrene', chainIds:hIds, parts:[{text:'Anthracene',role:'root',desc:'3-ring fused aromatic'}] };
    }
    return null;
  }

  function detectSkeletalReplacementChain(info, fn) {
    if (info.rings > 0) return null;
    const heavy = info.nodes.filter((n) => n.el !== 'H');
    if (heavy.length < 5 || heavy.length > 20) return null;
    const hSet = new Set(heavy.map((n) => n.id));
    const hAdj = new Map(heavy.map((n) => [n.id, (info.adj.get(n.id) || []).filter((nb) => hSet.has(nb.to))]));
    if (heavy.some((n) => hAdj.get(n.id).length > 2 || (n.el !== 'C' && !A_PREFIX[n.el]))) return null;
    if (info.activeEdges.some((e) => e.order > 1)) return null;
    const ends = heavy.filter((n) => hAdj.get(n.id).length === 1);
    if (ends.length !== 2) return null;
    const internalHets = heavy.filter((n) => n.el !== 'C' && hAdj.get(n.id).length === 2);
    if (internalHets.length < 2) return null;

    const fwd = [ends[0].id]; let prev = -1, cur = ends[0].id;
    while (fwd.length < heavy.length) {
      const nxt = hAdj.get(cur).find((nb) => nb.to !== prev); if (!nxt) break;
      fwd.push(nxt.to); prev = cur; cur = nxt.to;
    }
    if (fwd.length !== heavy.length) return null;
    const rev = fwd.slice().reverse();
    const scoreSeq = (seq) => seq.map((id, i) => getN(info, fn, id).el !== 'C' ? i + 1 : null).filter(Boolean);
    const bestSeq = cmpArr(scoreSeq(fwd), scoreSeq(rev)) <= 0 ? fwd : rev;

    const byEl = new Map();
    bestSeq.forEach((id, i) => {
      const el = getN(info, fn, id).el;
      if (el !== 'C') { if (!byEl.has(el)) byEl.set(el, []); byEl.get(el).push(i + 1); }
    });
    const aParts = A_ORDER.filter((el) => byEl.has(el)).map((el) => {
      const ls = byEl.get(el), mult = ls.length > 1 ? GREEK[ls.length] : '';
      return `${ls.join(',')}-${mult}${A_PREFIX[el]}`;
    });
    const raw = cap(`${aParts.join('-')}${ROOTS[bestSeq.length]}ane`);
    return {
      name: smartDisplayAlias(raw),
      chainIds: bestSeq,
      parts: [{ text: aParts.join('-'), role:'prefix', desc:"Skeletal replacement ('a') prefixes (P-15.4)" }, { text: `${ROOTS[bestSeq.length]}ane`, role:'root', desc:`${bestSeq.length}-atom chain (PIN)` }]
    };
  }

  /* =========================================================================
   * 4. ORGANIC IUPAC 2013 SUBSTITUTIVE & FUNCTIONAL CLASS NAMING
   * ========================================================================= */
  function analyzeOrganicIUPAC(info, fn) {
    if (!info.allSatisfied || info.nodes.reduce((s, n) => s + Number(n.charge || 0), 0) !== 0) return null;
    const nodes = info.nodes, cNodes = nodes.filter((n) => n.el === 'C');
    if (!cNodes.length || nodes.some((n) => isMetal(n.el))) return null;

    const hetOrPoly = nameHeterocycleOrPolycyclic(info, fn);
    if (hetOrPoly) return hetOrPoly;
    if (info.rings >= 2) return null;

    const getNbs = (id) => (info.adj.get(id) || []).map((nb) => ({ id: nb.to, order: nb.order, node: getN(info, fn, nb.to) }));
    const counts = countEls(nodes);
    const cIds = new Set(cNodes.map((n) => n.id)), cAdj = new Map(cNodes.map((n) => [n.id, []]));
    for (const e of info.activeEdges) if (cIds.has(e.a) && cIds.has(e.b)) { cAdj.get(e.a).push({ to:e.b, order:e.order }); cAdj.get(e.b).push({ to:e.a, order:e.order }); }

    // Urea & Methylurea (P-14.3.4.3)
    if (cNodes.length >= 1 && info.rings === 0) {
      const ureaC = cNodes.find((c) => { const nbs = getNbs(c.id); return nbs.some((x) => x.order === 2 && x.node.el === 'O') && nbs.filter((x) => x.order === 1 && x.node.el === 'N').length === 2; });
      if (ureaC) {
        if (eqCounts(counts, { C:1, H:4, N:2, O:1 })) return { name:'Urea (Carbamide)', chainIds:[ureaC.id], parts:[{text:'Urea',role:'root',desc:'H₂N–CO–NH₂ (P-14.3.4.3 PIN)'}] };
        if (eqCounts(counts, { C:2, H:6, N:2, O:1 })) return { name:'Methylurea', chainIds:[ureaC.id], parts:[{text:'Methyl',role:'prefix',desc:'Locant omitted (P-14.3.4.3)'},{text:'urea',role:'root',desc:'Functional parent (PIN)'}] };
      }
    }

    // Acyclic Acid Anhydrides: R-C(=O)-O-C(=O)-R' (P-65.7.1)
    for (const oNode of nodes) {
      if (oNode.el !== 'O' || info.cycleNodes.has(oNode.id)) continue;
      const oNbs = getNbs(oNode.id);
      if (oNbs.length === 2 && oNbs.every((x) => x.order === 1 && x.node.el === 'C' && getNbs(x.id).some((y) => y.order === 2 && y.node.el === 'O'))) {
        const s1 = collectSubtree(oNbs[0].id, oNode.id, cAdj), s2 = collectSubtree(oNbs[1].id, oNode.id, cAdj);
        if (s1.size + s2.size === cNodes.length) {
          const acidStem = (sz) => sz === 1 ? 'formic' : sz === 2 ? 'acetic' : (sz <= 12 ? `${ROOTS[sz]}anoic` : `${sz}C-anoic`);
          const a1 = acidStem(s1.size), a2 = acidStem(s2.size);
          const raw = a1 === a2 ? `${cap(a1)} anhydride` : `${cap([a1, a2].sort()[0])} ${[a1, a2].sort()[1]} anhydride`;
          return { name: smartDisplayAlias(raw), chainIds:[...s1, ...s2], parts:[{text:a1===a2?cap(a1):`${cap([a1,a2].sort()[0])} ${[a1,a2].sort()[1]}`,role:'root',desc:'Acyl component(s)'},{text:'anhydride',role:'suffix',desc:'Functional class PIN (P-65.7.1)'}] };
        }
      }
    }

    // Acyclic Organic Peroxides: R-O-O-R' (P-63.3)
    const ooEdge = info.activeEdges.find((e) => e.order === 1 && getN(info, fn, e.a).el === 'O' && getN(info, fn, e.b).el === 'O');
    if (ooEdge && info.rings === 0) {
      const nA = getNbs(ooEdge.a).filter((x) => x.id !== ooEdge.b), nB = getNbs(ooEdge.b).filter((x) => x.id !== ooEdge.a);
      if (nA.length === 1 && nB.length === 1 && nA[0].node.el === 'C' && nB[0].node.el === 'C') {
        const a1 = nameAlkyl(nA[0].id, ooEdge.a, cAdj), a2 = nameAlkyl(nB[0].id, ooEdge.b, cAdj);
        const raw = a1 === a2 ? `Di${a1} peroxide` : `${cap([a1, a2].sort()[0])} ${[a1, a2].sort()[1]} peroxide`;
        return { name: smartDisplayAlias(cap(raw)), chainIds:cNodes.map((n) => n.id), parts:[{text:a1===a2?`Di${a1}`:`${[a1,a2].sort().join(' ')}`,role:'prefix',desc:'Alkyl groups'},{text:'peroxide',role:'suffix',desc:'–O–O– linkage (P-63.3)'}] };
      }
    }

    // Aromatic Benzene Derivatives
    const ringCarbons = cNodes.filter((n) => info.cycleNodes.has(n.id));
    if (ringCarbons.length === 6 && info.rings === 1) {
      const rSet = new Set(ringCarbons.map((n) => n.id)), rEdges = info.activeEdges.filter((e) => rSet.has(e.a) && rSet.has(e.b));
      if (rEdges.length === 6 && rEdges.filter((e) => e.order === 2).length === 3 && rEdges.filter((e) => e.order === 1).length === 3) {
        const rOrder = [ringCarbons[0].id]; let prev = -1, cur = ringCarbons[0].id;
        while (rOrder.length < 6) { const nxt = cAdj.get(cur).find((x) => rSet.has(x.to) && x.to !== prev); if (!nxt) break; rOrder.push(nxt.to); prev = cur; cur = nxt.to; }
        if (rOrder.length === 6) {
          const classifyAr = (cId, nb) => {
            const el = nb.node.el;
            if (el === 'F') return { name:'fluoro', prio:1 };
            if (el === 'Cl') return { name:'chloro', prio:1 };
            if (el === 'Br') return { name:'bromo', prio:1 };
            if (el === 'I') return { name:'iodo', prio:1 };
            if (el === 'S' && isSulfonicSulfur(nb.id, getNbs)) return { name:'sulfo', parent:'benzenesulfonic acid', prio:9.5 };
            if (el === 'O') {
              const on = getNbs(nb.id).filter((y) => y.id !== cId);
              if (on.some((y) => y.node.el === 'H')) return { name:'hydroxy', parent:'phenol', prio:6 };
              if (on.length === 1 && on[0].node.el === 'C') {
                const cSub = on[0], cNbs = getNbs(cSub.id).filter((y) => y.id !== nb.id);
                if (cNbs.some((y) => y.order === 2 && y.node.el === 'O')) return { name: collectSubtree(cSub.id, nb.id, cAdj).size === 2 ? '(acetyloxy)' : 'acyloxy', prio:4 };
                const sz = collectSubtree(cSub.id, nb.id, cAdj).size; return { name:`${ROOTS[sz]||''}oxy`, parent: sz === 1 ? 'anisole' : null, prio:3 };
              }
            }
            if (el === 'N') {
              const nn = getNbs(nb.id).filter((y) => y.id !== cId);
              if (nn.filter((y) => y.node.el === 'O').length === 2) return { name:'nitro', parent:'nitrobenzene', prio:2 };
              if (nn.filter((y) => y.node.el === 'H').length === 2) return { name:'amino', parent:'aniline', prio:5 };
              const ac = nn.find((y) => y.node.el === 'C' && getNbs(y.id).some((z) => z.order === 2 && z.node.el === 'O'));
              if (ac && collectSubtree(ac.id, nb.id, cAdj).size === 2) return { name:'acetamido', isAcetamido:true, prio:8 };
            }
            if (el === 'C') {
              const cn = getNbs(nb.id).filter((y) => y.id !== cId), dblO = cn.find((y) => y.order === 2 && y.node.el === 'O'), sglO = cn.find((y) => y.order === 1 && y.node.el === 'O');
              const halOnC = cn.find((y) => y.order === 1 && HALOGENS.has(y.node.el));
              const nh2OnC = cn.find((y) => y.order === 1 && y.node.el === 'N' && getNbs(y.id).every((z) => z.id === nb.id || z.node.el === 'H'));
              if (dblO && halOnC) return { name:`${HAL_IDE[halOnC.node.el].replace(/ide$/, 'o')}carbonyl`, parent:`benzoyl ${HAL_IDE[halOnC.node.el]}`, prio:9.2 };
              if (dblO && sglO) {
                const oR = getNbs(sglO.id).filter((y) => y.id !== nb.id);
                if (oR.some((y) => y.node.el === 'H')) return { name:'carboxy', parent:'benzoic acid', isCarboxy:true, prio:10 };
                if (oR.length === 1 && oR[0].node.el === 'C') { const an = nameAlkyl(oR[0].id, sglO.id, cAdj); return { name:`${an}oxycarbonyl`, esterAlkyl:an, parent:'benzoate', prio:9 }; }
              }
              if (dblO && nh2OnC) return { name:'carbamoyl', parent:'benzamide', prio:8.5 };
              if (cn.some((y) => y.order === 3 && y.node.el === 'N')) return { name:'cyano', parent:'benzonitrile', prio:8 };
              if (dblO && cn.some((y) => y.node.el === 'H')) return { name:'formyl', parent:'benzaldehyde', prio:7 };
              if (dblO && cn.some((y) => y.node.el === 'C') && collectSubtree(nb.id, cId, cAdj).size === 2) return { name:'acetyl', parent:'1-phenylethan-1-one', isAcetophenone:true, prio:6.5 };
              if (sglO && getNbs(sglO.id).some((y) => y.node.el === 'H') && collectSubtree(nb.id, cId, cAdj).size === 1) return { name:'hydroxymethyl', parent:'phenylmethanol', prio:5.5 };
              const alk = nameAlkyl(nb.id, cId, cAdj);
              return { name: wrapComplexPrefix(alk), parent: alk === 'methyl' ? 'toluene' : (alk === 'ethenyl' ? 'ethenylbenzene' : null), prio:3 };
            }
            return { name: el.toLowerCase(), prio:0 };
          };
          const subsByIdx = rOrder.map((cid) => getNbs(cid).filter((x) => !rSet.has(x.id) && x.node.el !== 'H').map((nb) => classifyAr(cid, nb)));
          const allFlat = subsByIdx.flat();
          if (!allFlat.length) return { name:'Benzene (Aromatic Ring)', chainIds:rOrder, parts:[{text:'Benzene', role:'root', desc:'6-carbon aromatic ring (PIN)'}] };
          if (allFlat.length === 2 && allFlat.every((s) => s.isCarboxy)) {
            const idxs = subsByIdx.map((a, i) => a.length ? i : -1).filter((i) => i >= 0), d = Math.min((idxs[1] - idxs[0] + 6) % 6, (idxs[0] - idxs[1] + 6) % 6);
            return { name: smartDisplayAlias(`Benzene-1,${d + 1}-dicarboxylic acid`), chainIds:rOrder, parts:[{text:'Benzene',role:'root',desc:'Aromatic ring'},{text:`-1,${d + 1}-dicarboxylic acid`,role:'suffix',desc:'Two -COOH groups (P-65.1.1.2.1)'}] };
          }
          if (allFlat.length === 2 && allFlat.every((s) => s.name === 'methyl')) {
            const idxs = subsByIdx.map((a, i) => a.length ? i : -1).filter((i) => i >= 0), d = Math.min((idxs[1] - idxs[0] + 6) % 6, (idxs[0] - idxs[1] + 6) % 6);
            return { name: smartDisplayAlias(`1,${d + 1}-Xylene`), chainIds:rOrder, parts:[{text:`1,${d + 1}-`,role:'prefix',desc:'Dimethyl positions (P-22.1.3)'},{text:'xylene',role:'root',desc:'Retained dimethylbenzene PIN'}] };
          }
          if (allFlat.length === 2 && allFlat.some((s) => s.isAcetamido) && allFlat.some((s) => s.name === 'hydroxy')) {
            const i1 = subsByIdx.findIndex((a) => a.some((s) => s.isAcetamido)), i2 = subsByIdx.findIndex((a) => a.some((s) => s.name === 'hydroxy'));
            if (Math.min((i2 - i1 + 6) % 6, (i1 - i2 + 6) % 6) === 3) {
              return { name: smartDisplayAlias('N-(4-Hydroxyphenyl)acetamide'), chainIds:rOrder, parts:[{text:'N-(4-Hydroxyphenyl)',role:'prefix',desc:'p-Hydroxyphenyl'},{text:'acetamide',role:'root',desc:'Paracetamol (PIN)'}] };
            }
          }
          let best = null;
          for (let sh = 0; sh < 6; sh++) {
            const fwd = Array.from({ length:6 }, (_, k) => (sh + k) % 6), rev = [fwd[0], ...fwd.slice(1).reverse()];
            for (const perm of [fwd, rev]) {
              const at1 = subsByIdx[perm[0]][0]; if (!at1) continue;
              const retainedOnlyMono = at1.parent === 'toluene' || at1.parent === 'anisole';
              const useP = !!(at1.parent && !at1.isAcetophenone && (allFlat.length === 1 || (!retainedOnlyMono && at1.prio >= 5)));
              const pPrio = useP ? at1.prio : 0, pWord = useP ? at1.parent : 'benzene';
              const locs = [], items = [];
              perm.forEach((origI, pos) => subsByIdx[origI].forEach((sb, k) => { if (pos === 0 && k === 0 && useP) return; locs.push(pos + 1); items.push({ loc:pos + 1, name:sb.name }); }));
              const alphaLocs = items.slice().sort((a, b) => a.name.replace(/^\(|\)$|^(tert|sec)-/g, '').localeCompare(b.name.replace(/^\(|\)$|^(tert|sec)-/g, '')) || a.loc - b.loc).map((x) => x.loc);
              const sc = { pPrio, locs, alphaLocs, items, perm, pWord, at1 };
              if (!best || sc.pPrio > best.pPrio || (sc.pPrio === best.pPrio && (cmpArr(sc.locs, best.locs) < 0 || (cmpArr(sc.locs, best.locs) === 0 && cmpArr(sc.alphaLocs, best.alphaLocs) < 0)))) best = sc;
            }
          }
          if (best) {
            const chainIds = best.perm.map((i) => rOrder[i]);
            if (!best.items.length) {
              const raw = best.at1.esterAlkyl ? `${cap(best.at1.esterAlkyl)} benzoate` : cap(best.at1.parent || best.pWord);
              return { name: smartDisplayAlias(raw), chainIds, parts:[{text:raw, role:'root', desc:'Monosubstituted aromatic (PIN)'}] };
            }
            const grp = new Map(); best.items.forEach((it) => { if (!grp.has(it.name)) grp.set(it.name, []); grp.get(it.name).push(it.loc); });
            const pref = [...grp.keys()].sort((a, b) => a.replace(/^\(|\)$/g, '').localeCompare(b.replace(/^\(|\)$/g, ''))).map((nm) => {
              const ls = grp.get(nm).sort((a, b) => a - b);
              const omitMono = allFlat.length === 1 && ls.length === 1 && !best.at1.esterAlkyl;
              return omitMono ? nm : `${ls.join(',')}-${ls.length > 1 ? GREEK[ls.length] : ''}${nm}`;
            }).join('-');
            const raw = best.at1.esterAlkyl ? `${cap(best.at1.esterAlkyl)} ${pref}${best.pWord}` : cap(`${pref}${best.pWord}`);
            const ann = smartDisplayAlias(raw);
            let finalName = ann;
            if (ann === raw && allFlat.length === 2) { const p2 = best.locs[best.locs.length - 1], omp = p2 === 2 ? 'o-' : p2 === 3 ? 'm-' : p2 === 4 ? 'p-' : ''; if (omp) finalName += ` (${omp}isomer)`; }
            return { name: finalName, chainIds, parts:[{text:pref,role:'prefix',desc:'Substituents & locants'}, {text:best.pWord,role:'root',desc:'Aromatic parent'}] };
          }
        }
      }
    }

    // Acyclic Esters & Diesters (P-65.6.3.2.1)
    const esterOs = nodes.filter((oNode) => {
      if (oNode.el !== 'O') return false;
      const oNbs = getNbs(oNode.id);
      if (oNbs.length !== 2 || oNbs.some((x) => x.order !== 1 || x.node.el !== 'C')) return false;
      const isC = (id) => getNbs(id).some((x) => x.order === 2 && x.node.el === 'O');
      return isC(oNbs[0].id) !== isC(oNbs[1].id);
    });
    if (esterOs.length === 1 && info.rings === 0) {
      const oNode = esterOs[0], [c1, c2] = getNbs(oNode.id), isC = (id) => getNbs(id).some((x) => x.order === 2 && x.node.el === 'O');
      const acC = isC(c1.id) ? c1.id : c2.id, alC = isC(c1.id) ? c2.id : c1.id;
      const acS = collectSubtree(acC, oNode.id, cAdj), alS = collectSubtree(alC, oNode.id, cAdj);
      if (acS.size + alS.size === cNodes.length && acS.size <= 12) {
        const alN = nameAlkyl(alC, oNode.id, cAdj);
        const acDblEdges = info.activeEdges.filter((e) => acS.has(e.a) && acS.has(e.b) && e.order === 2);
        const acBranched = [...acS].some((id) => (cAdj.get(id) || []).filter((x) => acS.has(x.to)).length >= 3);
        let acWord = '';
        if (!acDblEdges.length && !acBranched) {
          acWord = acS.size === 2 ? 'acetate' : `${ROOTS[acS.size]}anoate`;
        } else if (acDblEdges.length === 1 && acS.size === 3 && !acBranched) {
          acWord = 'prop-2-enoate';
        } else if (acDblEdges.length === 1 && acS.size === 4 && acBranched) {
          acWord = '2-methylprop-2-enoate';
        }
        if (acWord) {
          const raw = `${cap(alN)} ${acWord}`;
          return { name: smartDisplayAlias(raw), chainIds:[...acS], parts:[{text:cap(alN),role:'prefix',desc:'Ester alkyl'},{text:acWord,role:'suffix',desc:'Ester PIN (P-65.6.3.2.1)'}] };
        }
      }
    } else if (esterOs.length === 2 && info.rings === 0) {
      const isC = (id) => getNbs(id).some((x) => x.order === 2 && x.node.el === 'O'), alNames = [], acRoots = [];
      for (const eo of esterOs) { const [c1, c2] = getNbs(eo.id), acC = isC(c1.id) ? c1.id : c2.id, alC = isC(c1.id) ? c2.id : c1.id; alNames.push(nameAlkyl(alC, eo.id, cAdj)); acRoots.push(acC); }
      const coreSet = new Set([acRoots[0]]), qCore = [acRoots[0]];
      while (qCore.length) { const u = qCore.shift(); for (const nb of (cAdj.get(u) || [])) if (!coreSet.has(nb.to)) { coreSet.add(nb.to); qCore.push(nb.to); } }
      if (coreSet.has(acRoots[1]) && coreSet.size <= 12) {
        const alPart = alNames[0] === alNames[1] ? `di${alNames[0]}` : alNames.slice().sort().join(' ');
        const raw = `${cap(alPart)} ${ROOTS[coreSet.size]}anedioate`;
        return { name: smartDisplayAlias(raw), chainIds:[...coreSet], parts:[{text:cap(alPart),role:'prefix',desc:'Diester alkyls (P-15.2.1.2)'},{text:`${ROOTS[coreSet.size]}ane`,role:'root',desc:'Diacid core'},{text:'dioate',role:'suffix',desc:'Diester'}] };
      }
    }

    // Secondary / Tertiary Amines & N-Substituted Amides
    const nBrs = nodes.filter((n) => n.el === 'N' && getNbs(n.id).filter((x) => x.node.el === 'C' && x.order === 1).length >= 2);
    if (nBrs.length === 1 && info.rings === 0 && !nodes.some((n) => n.el === 'O')) {
      const nn = nBrs[0], cBs = getNbs(nn.id).filter((x) => x.node.el === 'C');
      const pI = cBs.map((x) => ({ set:collectSubtree(x.id, nn.id, cAdj), name:nameAlkyl(x.id, nn.id, cAdj) })).sort((a, b) => b.set.size - a.set.size);
      const grp = new Map(); pI.slice(1).map((x) => x.name).sort().forEach((a) => grp.set(a, (grp.get(a) || 0) + 1));
      const nP = [...grp.entries()].map(([nm, cnt]) => cnt > 1 ? `N,N-${GREEK[cnt]}${nm}` : `N-${nm}`).join('-');
      return { name: smartDisplayAlias(`${nP}${ROOTS[pI[0].set.size]}anamine`), chainIds:[...pI[0].set], parts:[{text:nP,role:'prefix',desc:'Alkyl(s) on N'},{text:`${ROOTS[pI[0].set.size]}an`,role:'root',desc:'Principal chain'},{text:'amine',role:'suffix',desc:`${cBs.length}° Amine`}] };
    }
    if (nBrs.length === 1 && info.rings === 0) {
      const nn = nBrs[0], nCbs = getNbs(nn.id).filter((x) => x.node.el === 'C' && x.order === 1);
      const acylC = nCbs.find((x) => getNbs(x.id).some((y) => y.order === 2 && y.node.el === 'O'));
      if (acylC && nCbs.length >= 2) {
        const acSet = collectSubtree(acylC.id, nn.id, cAdj), alks = nCbs.filter((x) => x.id !== acylC.id).map((x) => nameAlkyl(x.id, nn.id, cAdj)).sort();
        if (acSet.size <= 12) {
          const nPref = alks.length === 2 && alks[0] === alks[1] ? `N,N-di${alks[0]}` : alks.map((a) => `N-${a}`).join('-');
          const parentAmide = acSet.size === 1 ? 'formamide' : acSet.size === 2 ? 'acetamide' : `${ROOTS[acSet.size]}anamide`;
          const raw = cap(`${nPref}${parentAmide}`);
          return { name: smartDisplayAlias(raw), chainIds:[...acSet], parts:[{text:nPref,role:'prefix',desc:'Amide N-substituent(s)'},{text:parentAmide,role:'root',desc:'Retained amide PIN'}] };
        }
      }
    }

    // Principal Characteristic Group Seniority Map (IUPAC 2013 P-41)
    const fgMap = new Map(cNodes.map((c) => [c.id, []]));
    for (const c of cNodes) {
      const nbs = getNbs(c.id), dblO = nbs.find((x) => x.order === 2 && x.node.el === 'O'), sglO = nbs.filter((x) => x.order === 1 && x.node.el === 'O');
      const trpN = nbs.find((x) => x.order === 3 && x.node.el === 'N'), dblN = nbs.find((x) => x.order === 2 && x.node.el === 'N'), sglN = nbs.filter((x) => x.order === 1 && x.node.el === 'N');
      const sglS = nbs.filter((x) => x.order === 1 && x.node.el === 'S'), sglH = nbs.filter((x) => x.order === 1 && x.node.el === 'H'), cNbs = nbs.filter((x) => x.node.el === 'C');
      const halNb = nbs.find((x) => x.order === 1 && HALOGENS.has(x.node.el));
      const oh = sglO.find((o) => getNbs(o.id).some((y) => y.node.el === 'H'));
      const ooh = sglO.find((o) => getNbs(o.id).some((o2) => o2.id !== c.id && o2.node.el === 'O' && o2.order === 1 && getNbs(o2.id).some((h) => h.node.el === 'H')));
      const nh2 = sglN.find((nn) => getNbs(nn.id).every((y) => y.id === c.id || y.node.el === 'H'));
      const sulf = sglS.find((s) => isSulfonicSulfur(s.id, getNbs));

      if (dblO && oh) fgMap.get(c.id).push({ type:'carboxylic_acid', prio:10 });
      else if (sulf) fgMap.get(c.id).push({ type:'sulfonic_acid', prio:9.5 });
      else if (dblO && halNb) fgMap.get(c.id).push({ type:'acyl_halide', hal:HAL_IDE[halNb.node.el], halEl:halNb.node.el, prio:9 });
      else if (dblO && nh2) fgMap.get(c.id).push({ type:'amide', prio:8 });
      else if (trpN) fgMap.get(c.id).push({ type:'nitrile', prio:7 });
      else if (dblO && (sglH.length >= 1 || cNbs.length <= 1)) fgMap.get(c.id).push({ type:'aldehyde', prio:6 });
      else if (dblO && cNbs.length >= 2) fgMap.get(c.id).push({ type:'ketone', prio:5 });
      else {
        if (oh) fgMap.get(c.id).push({ type:'alcohol', prio:4 });
        if (ooh) fgMap.get(c.id).push({ type:'peroxol', prio:3.8 });
        if (sglS.some((s) => getNbs(s.id).some((y) => y.node.el === 'H'))) fgMap.get(c.id).push({ type:'thiol', prio:3.5 });
        if (nh2) fgMap.get(c.id).push({ type:'amine', prio:3 });
        if (dblN) fgMap.get(c.id).push({ type:'imine', nId:dblN.id, prio:2.5 });
      }
    }
    let topPrio = 0, topType = null, topExtra = null;
    for (const list of fgMap.values()) for (const f of list) if (f.prio > topPrio) { topPrio = f.prio; topType = f.type; topExtra = f; }

    if (topPrio === 0) {
      const aRes = detectSkeletalReplacementChain(info, fn);
      if (aRes) return aRes;
    }

    // Simple Ethers (Substitutive PIN — Table 1.2)
    const oBrs = nodes.filter((n) => n.el === 'O' && getNbs(n.id).length === 2 && getNbs(n.id).every((x) => x.order === 1 && x.node.el === 'C'));
    if (topPrio === 0 && oBrs.length === 1 && info.rings === 0) {
      const ob = oBrs[0], [c1, c2] = getNbs(ob.id), s1 = collectSubtree(c1.id, ob.id, cAdj), s2 = collectSubtree(c2.id, ob.id, cAdj);
      if (s1.size + s2.size === cNodes.length && Math.max(s1.size, s2.size) <= 12) {
        const par = s1.size >= s2.size ? s1 : s2, alk = s1.size >= s2.size ? s2 : s1, parC = s1.size >= s2.size ? c1.id : c2.id;
        const deg1 = [...par].filter((id) => cAdj.get(id).filter((x) => par.has(x.to)).length <= 1);
        let locPref = '';
        if (par.size >= 3) {
          const startId = deg1.includes(parC) ? parC : deg1[0], dist = new Map([[startId, 1]]), qd = [startId];
          while (qd.length) { const u = qd.shift(); for (const nb of cAdj.get(u)) if (par.has(nb.to) && !dist.has(nb.to)) { dist.set(nb.to, dist.get(u) + 1); qd.push(nb.to); } }
          locPref = `${Math.min(dist.get(parC) || 1, par.size + 1 - (dist.get(parC) || 1))}-`;
        }
        const raw = `${locPref}${ROOTS[alk.size]}oxy${ROOTS[par.size]}ane`;
        return { name: smartDisplayAlias(cap(raw)), chainIds:[...par], parts:[{text:`${locPref}${ROOTS[alk.size]}oxy`,role:'prefix',desc:'Alkoxy substitutive PIN (Table 1.2)'},{text:`${ROOTS[par.size]}ane`,role:'root',desc:'Senior parent alkane'}] };
      }
    }

    // Parent Selection: IUPAC 2013 P-44.3 — Chain Length beats Unsaturation!
    let parentPath = null, isCyclic = false;
    if (info.rings === 1 && ringCarbons.length >= 3 && ringCarbons.length <= 10 && (topPrio === 0 || ringCarbons.some((c) => fgMap.get(c.id).some((f) => f.type === topType)))) {
      const rSet = new Set(ringCarbons.map((n) => n.id)), rOrd = [ringCarbons[0].id]; let prev = -1, cur = ringCarbons[0].id;
      while (rOrd.length < ringCarbons.length) { const nxt = cAdj.get(cur).find((x) => rSet.has(x.to) && x.to !== prev); if (!nxt) break; rOrd.push(nxt.to); prev = cur; cur = nxt.to; }
      if (rOrd.length === ringCarbons.length) { parentPath = rOrd; isCyclic = true; }
    }
    if (!parentPath) {
      let bestScore = null;
      for (const p of enumeratePaths(cNodes.map((n) => n.id), cAdj, cIds)) {
        const pSet = new Set(p), pfg = topType ? p.filter((id) => fgMap.get(id).some((f) => f.type === topType)).length : 0;
        let mult = 0, dbl = 0, subs = 0;
        for (let i = 0; i < p.length - 1; i++) { const e = cAdj.get(p[i]).find((x) => x.to === p[i + 1]); if (e && e.order >= 2) { mult++; if (e.order === 2) dbl++; } }
        for (const id of p) for (const nb of getNbs(id)) if (nb.node.el !== 'H' && !pSet.has(nb.id)) subs++;
        const sc = [pfg, p.length, mult, dbl, subs];
        if (!bestScore || cmpArr(sc, bestScore) > 0) { bestScore = sc; parentPath = p; }
      }
    }
    if (!parentPath || parentPath.length > 20) return null;

    // Numbering Selection: IUPAC 2013 P-14.4
    const cands = isCyclic ? parentPath.flatMap((_, sh) => { const f = parentPath.map((__, i) => parentPath[(sh + i) % parentPath.length]); return [f, [f[0], ...f.slice(1).reverse()]]; }) : [parentPath, parentPath.slice().reverse()];
    let bestSeq = null, bestData = null;
    for (const seq of cands) {
      const L = seq.length, pSet = new Set(seq), pfgLoc = [], dblLoc = [], trpLoc = [], subs = [];
      for (let i = 0; i < (isCyclic ? L : L - 1); i++) { const e = cAdj.get(seq[i]).find((x) => x.to === seq[(i + 1) % L]); if (e && e.order === 2) dblLoc.push(i + 1); else if (e && e.order === 3) trpLoc.push(i + 1); }
      for (let i = 0; i < L; i++) {
        const cid = seq[i], loc = i + 1, hasTop = topType && fgMap.get(cid).some((f) => f.type === topType);
        if (hasTop) pfgLoc.push(loc);
        for (const nb of getNbs(cid)) {
          if (pSet.has(nb.id) || nb.node.el === 'H') continue;
          const el = nb.node.el;
          if (hasTop && (
            (topType === 'carboxylic_acid' && el === 'O') ||
            (topType === 'sulfonic_acid' && el === 'S' && isSulfonicSulfur(nb.id, getNbs)) ||
            (topType === 'acyl_halide' && ((el === 'O' && nb.order === 2) || (el === topExtra.halEl && nb.order === 1))) ||
            (topType === 'amide' && (el === 'O' || el === 'N')) || (topType === 'nitrile' && el === 'N' && nb.order === 3) ||
            ((topType === 'aldehyde' || topType === 'ketone') && el === 'O' && nb.order === 2) ||
            (topType === 'alcohol' && el === 'O' && nb.order === 1 && getNbs(nb.id).some((y) => y.node.el === 'H')) ||
            (topType === 'peroxol' && el === 'O' && nb.order === 1 && getNbs(nb.id).some((o2) => o2.id !== cid && o2.node.el === 'O')) ||
            (topType === 'thiol' && el === 'S' && nb.order === 1 && getNbs(nb.id).some((y) => y.node.el === 'H')) ||
            (topType === 'amine' && el === 'N' && nb.order === 1) || (topType === 'imine' && el === 'N' && nb.order === 2)
          )) continue;
          if (el === 'F') subs.push({ loc, name:'fluoro' }); else if (el === 'Cl') subs.push({ loc, name:'chloro' }); else if (el === 'Br') subs.push({ loc, name:'bromo' }); else if (el === 'I') subs.push({ loc, name:'iodo' });
          else if (el === 'O' && nb.order === 2) subs.push({ loc, name:'oxo' });
          else if (el === 'O' && nb.order === 1) { const on = getNbs(nb.id).filter((y) => y.id !== cid); if (on.some((y) => y.node.el === 'H')) subs.push({ loc, name:'hydroxy' }); else if (on.length === 1 && on[0].node.el === 'C') subs.push({ loc, name:`${ROOTS[collectSubtree(on[0].id, nb.id, cAdj).size] || ''}oxy` }); }
          else if (el === 'S' && nb.order === 1 && getNbs(nb.id).some((y) => y.node.el === 'H')) subs.push({ loc, name:'sulfanyl' });
          else if (el === 'N' && nb.order === 2) subs.push({ loc, name:'imino' });
          else if (el === 'N' && nb.order === 1) { const nn = getNbs(nb.id).filter((y) => y.id !== cid); subs.push({ loc, name:nn.filter((y) => y.node.el === 'O').length === 2 ? 'nitro' : 'amino' }); }
          else if (el === 'C') { const cn = getNbs(nb.id).filter((y) => y.id !== cid); subs.push({ loc, name:cn.some((y) => y.order === 3 && y.node.el === 'N') ? 'cyano' : wrapComplexPrefix(nameAlkyl(nb.id, cid, cAdj)) }); }
        }
      }
      const alphaLocs = subs.slice().sort((a, b) => a.name.replace(/^\(|\)$|^(tert|sec)-/g, '').localeCompare(b.name.replace(/^\(|\)$|^(tert|sec)-/g, '')) || a.loc - b.loc).map((s) => s.loc);
      const data = { pfgLoc, dblLoc, trpLoc, allMult:[...dblLoc, ...trpLoc].sort((a, b) => a - b), subs, subLocs:subs.map((s) => s.loc).sort((a, b) => a - b), alphaLocs };
      if (!bestData || cmpArr(data.pfgLoc, bestData.pfgLoc) < 0 || (cmpArr(data.pfgLoc, bestData.pfgLoc) === 0 && (cmpArr(data.allMult, bestData.allMult) < 0 || (cmpArr(data.allMult, bestData.allMult) === 0 && (cmpArr(data.dblLoc, bestData.dblLoc) < 0 || (cmpArr(data.dblLoc, bestData.dblLoc) === 0 && (cmpArr(data.subLocs, bestData.subLocs) < 0 || (cmpArr(data.subLocs, bestData.subLocs) === 0 && cmpArr(data.alphaLocs, bestData.alphaLocs) < 0)))))))) { bestData = data; bestSeq = seq; }
    }

    const L = bestSeq.length, rootWord = (isCyclic ? 'cyclo' : '') + (ROOTS[L] || `${L}C-`);
    const subGrp = new Map(); bestData.subs.forEach((s) => { if (!subGrp.has(s.name)) subGrp.set(s.name, []); subGrp.get(s.name).push(s.loc); });
    const sortedSubs = [...subGrp.keys()].sort((a, b) => a.replace(/^\(|\)$|^(tert|sec)-/g, '').localeCompare(b.replace(/^\(|\)$|^(tert|sec)-/g, '')));

    const parentHasRemainingH = bestSeq.some((cid) => !(topType && ['carboxylic_acid','aldehyde','amide','acyl_halide','nitrile'].includes(topType) && fgMap.get(cid).some((f) => f.type === topType)) && getNbs(cid).some((nb) => nb.node.el === 'H'));
    const substitutableLocants = bestSeq.map((cid, i) => (topType && ['carboxylic_acid','aldehyde','amide','acyl_halide','nitrile'].includes(topType) && fgMap.get(cid).some((f) => f.type === topType)) ? null : i + 1).filter(Boolean);

    const prefParts = sortedSubs.map((nm) => {
      const ls = subGrp.get(nm).sort((a, b) => a - b), mult = ls.length > 1 ? GREEK[ls.length] : '';
      const allSameOnlySite = sortedSubs.length === 1 && substitutableLocants.length === 1 && ls.every((l) => l === substitutableLocants[0]);
      const fullySubd = sortedSubs.length === 1 && !parentHasRemainingH && ls.length >= 2;
      const omit = (L === 1 && !isCyclic) || fullySubd || allSameOnlySite || ((L === 2 || isCyclic) && sortedSubs.length === 1 && ls.length === 1 && !topType && !bestData.allMult.length);
      return omit ? `${mult}${nm}` : `${ls.join(',')}-${mult}${nm}`;
    });
    let prefStr = ''; prefParts.forEach((p, i) => { prefStr += (i > 0 && /^\d/.test(p) ? '-' : '') + p; });

    if (topType === 'imine' && topExtra && topExtra.nId !== undefined) {
      const nOn = getNbs(topExtra.nId).find((x) => x.order === 1 && x.node.el === 'O' && getNbs(x.id).some((y) => y.node.el === 'H'));
      if (nOn) prefStr = prefStr ? `N-hydroxy-${prefStr}` : 'N-hydroxy';
    }

    const pCnt = bestData.pfgLoc.length, pMult = pCnt > 1 ? GREEK[pCnt] : '', hasSubsOrMult = prefParts.length > 0 || bestData.allMult.length > 0;
    let suf = '', sufVow = false, sufLoc = false, sufDesc = '';
    if (topType === 'carboxylic_acid') { suf = `${pMult}oic acid`; sufVow = pCnt === 1; sufDesc = 'Carboxylic acid (P-14.3.4.1)'; }
    else if (topType === 'sulfonic_acid') { suf = `${pMult}sulfonic acid`; sufVow = false; sufLoc = L >= 3 || pCnt > 1; sufDesc = 'Sulfonic acid (P-65.3)'; }
    else if (topType === 'acyl_halide') { suf = `${pMult}oyl ${topExtra.hal}`; sufVow = pCnt === 1; sufDesc = 'Acyl halide (P-65.5.1)'; }
    else if (topType === 'amide') { suf = `${pMult}amide`; sufVow = pCnt === 1; sufDesc = 'Amide'; }
    else if (topType === 'nitrile') { suf = `${pMult}nitrile`; sufDesc = 'Nitrile'; }
    else if (topType === 'aldehyde') { suf = `${pMult}al`; sufVow = pCnt === 1; sufDesc = 'Aldehyde'; }
    else if (topType === 'ketone') { suf = `${pMult}one`; sufVow = pCnt === 1; sufLoc = (!isCyclic && L >= 3) || pCnt > 1 || (isCyclic && (pCnt > 1 || hasSubsOrMult)); sufDesc = 'Ketone (P-14.3.4.4 PIN)'; }
    else if (topType === 'alcohol') { suf = `${pMult}ol`; sufVow = pCnt === 1; sufLoc = (L >= 3 && !isCyclic) || pCnt > 1 || (L === 2 && !isCyclic && hasSubsOrMult) || (isCyclic && (pCnt > 1 || hasSubsOrMult)); sufDesc = 'Alcohol (P-14.3.3 PIN)'; }
    else if (topType === 'peroxol') { suf = `${pMult}peroxol`; sufVow = false; sufLoc = (L >= 3 && !isCyclic) || pCnt > 1 || (L === 2 && !isCyclic && hasSubsOrMult) || (isCyclic && (pCnt > 1 || hasSubsOrMult)); sufDesc = 'Hydroperoxide (P-56.1 PIN)'; }
    else if (topType === 'thiol') { suf = `${pMult}thiol`; sufLoc = (L >= 3 && !isCyclic) || pCnt > 1 || (L === 2 && !isCyclic && hasSubsOrMult) || (isCyclic && (pCnt > 1 || hasSubsOrMult)); sufDesc = 'Thiol (P-13.1)'; }
    else if (topType === 'amine') { suf = `${pMult}amine`; sufVow = pCnt === 1; sufLoc = (L >= 3 && !isCyclic) || pCnt > 1 || (L === 2 && !isCyclic && hasSubsOrMult) || (isCyclic && (pCnt > 1 || hasSubsOrMult)); sufDesc = 'Amine'; }
    else if (topType === 'imine') { suf = `${pMult}imine`; sufVow = pCnt === 1; sufLoc = L >= 3 || pCnt > 1; sufDesc = 'Imine (P-62.3 PIN)'; }

    const nD = bestData.dblLoc.length, nT = bestData.trpLoc.length;
    let infix = '';
    if (!nD && !nT) infix = (!topType || !sufVow) ? 'ane' : 'an';
    else {
      if (nD > 1 || (!nD && nT > 1)) infix += 'a';
      if (nD) {
        const om = ((L === 2 && !isCyclic && !topType) || ((L === 3 && !isCyclic || isCyclic) && !prefParts.length && !topType)) && nD === 1 && !nT;
        infix += om ? `${nD > 1 ? GREEK[nD] : ''}${(nT || (topType && sufVow)) ? 'en' : 'ene'}` : `-${bestData.dblLoc.join(',')}-${nD > 1 ? GREEK[nD] : ''}${(nT || (topType && sufVow)) ? 'en' : 'ene'}`;
      }
      if (nT) {
        const om = ((L === 2 && !isCyclic && !topType) || (L === 3 && !isCyclic && !prefParts.length && !topType)) && nT === 1 && !nD;
        infix += om ? `${nT > 1 ? GREEK[nT] : ''}${(topType && sufVow) ? 'yn' : 'yne'}` : `-${bestData.trpLoc.join(',')}-${nT > 1 ? GREEK[nT] : ''}${(topType && sufVow) ? 'yn' : 'yne'}`;
      }
    }

    const stereo = (!isCyclic && nD === 1 && !nT) ? detectAlkeneStereo(bestSeq, bestData.dblLoc, getNbs, info, fn) : '';
    const sufFull = topType ? (sufLoc ? `-${bestData.pfgLoc.join(',')}-${suf}` : suf) : '';
    const rawName = stereo + cap(`${prefStr}${rootWord}${infix}${sufFull}`);
    const parts = [];
    if (stereo) parts.push({ text:stereo.replace(/-$/, ''), role:'stereo', desc:stereo.includes('Z') ? 'CIP (Z) / cis — high-priority same side' : 'CIP (E) / trans — high-priority opposite' });
    if (prefStr) parts.push({ text:prefStr, role:'prefix', desc:'Substituents & locants' });
    parts.push({ text:rootWord, role:'root', desc:`${L}-carbon ${isCyclic ? 'ring' : 'chain'}` });
    parts.push({ text:infix, role:'infix', desc:!nD && !nT ? 'Single C–C bonds' : (nD ? 'Double bond' : 'Triple bond') });
    if (sufFull) parts.push({ text:sufFull, role:'suffix', desc:sufDesc });

    let finalName = smartDisplayAlias(rawName);
    if (finalName === rawName && !topType && !isCyclic && !nD && !nT && Object.keys(counts).every((e) => e === 'C' || e === 'H')) {
      if (counts.C >= 5 && counts.C <= 10) finalName += ` (Gasoline / Petrol, C${toSub(counts.C)})`;
      else if (counts.C >= 11 && counts.C <= 14) finalName += ` (Kerosene / Jet Fuel, C${toSub(counts.C)})`;
      else if (counts.C >= 15 && counts.C <= 20) finalName += ` (Diesel Fuel, C${toSub(counts.C)})`;
    }
    return { name: finalName, chainIds: bestSeq, parts };
  }

  function explainName(info, getNodeFn) {
    if (!info || !info.nodes || !info.nodes.length) return { name:'—', chainIds:[], parts:[] };
    if (info.nodes.length === 1) { const nm = nameSingleAtom(info.nodes[0]); return { name:nm, chainIds:[info.nodes[0].id], parts:[{text:nm,role:'root',desc:'Monatomic species'}] }; }
    if (!info.connected) return { name:'Multiple fragments', chainIds:[], parts:[] };
    if (isCarbonMonoxideGraph(info, getNodeFn)) return { name:'Carbon monoxide', chainIds:info.nodes.map((n) => n.id), parts:[{text:'Carbon',role:'root',desc:'1 C (⁻C≡O⁺)'},{text:'monoxide',role:'suffix',desc:'1 O, coordinate triple bond'}] };
    const ionic = detectIonic(info, getNodeFn); if (ionic) return { name:ionic, chainIds:[], parts:[{text:ionic,role:'root',desc:'Ionic compound'}] };
    const poly = detectPolyatomicIon(info); if (poly) return { name:poly, chainIds:[], parts:[{text:poly,role:'suffix',desc:'Polyatomic ion'}] };
    if (!info.allSatisfied) return { name:'Incomplete valence', chainIds:[], parts:[] };
    const acid = detectAcid(info, getNodeFn); if (acid) return { name:acid, chainIds:[], parts:[{text:acid,role:'suffix',desc:'Acid'}] };
    const cov = detectCovalent(info);
    if (cov) {
      if (cov === 'Hydrogen peroxide') return { name:cov, chainIds:info.nodes.map((n) => n.id), parts:[{text:'Hydrogen',role:'root',desc:'2 H atoms'},{text:'peroxide',role:'suffix',desc:'–O–O– single bond'}] };
      if (cov === 'Carbon dioxide') return { name:cov, chainIds:info.nodes.map((n) => n.id), parts:[{text:'Carbon',role:'root',desc:'Central C (sp linear)'},{text:'dioxide',role:'suffix',desc:'Two =O double bonds'}] };
      return { name:cov, chainIds:[], parts:[{text:cov,role:'root',desc:'Covalent / Preselected Hydride'}] };
    }
    const org = analyzeOrganicIUPAC(info, getNodeFn); if (org) return org;
    const form = molecularFormula(info.nodes);
    const fb = info.rings >= 2 ? `Polycyclic compound (${form})` : info.rings === 1 ? `Cyclic compound (${form})` : `Molecular compound (${form})`;
    return { name:fb, chainIds:[], parts:[{text:fb,role:'root',desc:'Molecular structure'}] };
  }

  function commonName(info, getNodeFn) { return explainName(info, getNodeFn).name; }

  global.ChemNomenclature = {
    molecularFormula, commonName, explainName, inspectAtom,
    detectFunctionalGroups, computeMolarMass, computeIHD,
    findChiralCenters, checkCisTransEligibility, predictProperties, lookupCompoundMeta,
    toSubscript: toSub, toSuperscriptCharge: toSupCharge, version: '4.3.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);