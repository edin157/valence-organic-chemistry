/**
 * subj_imf_resonance.js v1.2 — Pre-Organic Foundation #3: Polarity, IMFs & Curved-Arrow Resonance
 * Registers cleanly via ChemSubjects (order: 30). 100% offline & Paper/Dark theme aware.
 * Upgrades in v1.2:
 *  - Added tucked ⓘ info popovers beside Polarity, IMF Duel & Resonance visuals
 *  - Added 1–3 ★ star progression & daily mission tracking (100% unlocked)
 *  - Enhanced SVG visual borders & contrast in both Dark and Paper themes
 */
(function (global) {
  'use strict';

  const POLAR_MOLS = [
    {
      id:'co2', short:'CO₂', name:'Carbon Dioxide (CO₂)', th:'คาร์บอนไดออกไซด์', shape:'Linear (180°)', polar:false, mu:'0.00 D',
      sol:'Slightly soluble (H₂CO₃)',
      note:'Equal C=O bond dipoles point 180° opposite and cancel to zero.',
      info:'Even though each C=O bond is polar (ΔEN = 0.89), Carbon Dioxide is linear (180°). Vector addition of two equal opposite dipoles gives μ = 0.00 D (nonpolar).',
      open:'CO2',
      atoms:[{x:160,y:95,el:'C',c:'#15803d'},{x:66,y:95,el:'O',c:'#dc2626'},{x:254,y:95,el:'O',c:'#dc2626'}],
      bonds:[[0,1,2],[0,2,2]],
      dipoles:[[140,70,86,70],[180,70,234,70]],
      net:null
    },
    {
      id:'h2o', short:'H₂O', name:'Water (H₂O)', th:'น้ำ', shape:'Bent (104.5°)', polar:true, mu:'1.85 D',
      sol:'Universal Polar Solvent ✓',
      note:'Bent shape prevents cancellation — both O–H dipoles reinforce upward!',
      info:'Two lone pairs on sp³ Oxygen bend the H–O–H angle to 104.5°. Both O–H dipoles pull upward toward Oxygen, producing a strong 1.85 D net dipole and 3D Hydrogen Bonding.',
      open:'Water',
      atoms:[{x:160,y:72,el:'O',c:'#dc2626'},{x:96,y:132,el:'H',c:'#1e3a8a'},{x:224,y:132,el:'H',c:'#1e3a8a'}],
      bonds:[[0,1,1],[0,2,1]],
      dipoles:[[104,122,144,86],[216,122,176,86]],
      net:[160,148,160,34]
    },
    {
      id:'bf3', short:'BF₃', name:'Boron Trifluoride (BF₃)', th:'โบรอนไตรฟลูออไรด์', shape:'Trigonal Planar (120°)', polar:false, mu:'0.00 D',
      sol:'Reacts w/ H₂O (Lewis Acid)',
      note:'Three identical B–F vectors 120° apart cancel completely.',
      info:'B–F has a huge ΔEN (1.94), but perfect 120° trigonal planar symmetry makes the vector sum exactly 0.00 D.',
      open:'',
      atoms:[{x:160,y:98,el:'B',c:'#9a3412'},{x:160,y:34,el:'F',c:'#0f766e'},{x:102,y:132,el:'F',c:'#0f766e'},{x:218,y:132,el:'F',c:'#0f766e'}],
      bonds:[[0,1,1],[0,2,1],[0,3,1]],
      dipoles:[[175,86,175,46],[144,108,114,126],[176,108,206,126]],
      net:null
    },
    {
      id:'nh3', short:'NH₃', name:'Ammonia (NH₃)', th:'แอมโมเนีย', shape:'Trigonal Pyramidal (107°)', polar:true, mu:'1.47 D',
      sol:'Highly Miscible (H-Bonds) ✓',
      note:'Top lone pair pushes N–H bonds downward → upward net dipole.',
      info:'Trigonal pyramidal symmetry cannot cancel the three N–H dipoles, making Ammonia polar (1.47 D) and extremely water-soluble via Hydrogen Bonding.',
      open:'Ammonia',
      atoms:[{x:160,y:68,el:'N',c:'#ca8a04'},{x:98,y:130,el:'H',c:'#1e3a8a'},{x:160,y:140,el:'H',c:'#1e3a8a'},{x:222,y:130,el:'H',c:'#1e3a8a'}],
      bonds:[[0,1,1],[0,2,1],[0,3,1]],
      dipoles:[[108,118,144,82],[212,118,176,82]],
      net:[160,152,160,26]
    },
    {
      id:'ccl4', short:'CCl₄', name:'Carbon Tetrachloride (CCl₄)', th:'คาร์บอนเตตระคลอไรด์', shape:'Tetrahedral (109.5°)', polar:false, mu:'0.00 D',
      sol:'Immiscible (Nonpolar)',
      note:'4 identical C–Cl bonds cancel symmetrically in 3D space.',
      info:'A classic exam favorite: all 4 C–Cl bonds are polar, yet perfect tetrahedral symmetry cancels every component to μ = 0.00 D.',
      open:'CCl4',
      atoms:[{x:160,y:96,el:'C',c:'#15803d'},{x:160,y:34,el:'Cl',c:'#0f766e'},{x:96,y:132,el:'Cl',c:'#0f766e'},{x:224,y:132,el:'Cl',c:'#0f766e'},{x:160,y:152,el:'Cl',c:'#0f766e'}],
      bonds:[[0,1,1],[0,2,1],[0,3,1],[0,4,1]],
      dipoles:[[174,80,174,46],[142,108,110,126],[178,108,210,126]],
      net:null
    },
    {
      id:'chcl3', short:'CHCl₃', name:'Chloroform (CHCl₃)', th:'คลอโรฟอร์ม', shape:'Tetrahedral (Asymmetric)', polar:true, mu:'1.04 D',
      sol:'Immiscible (No H-Bonds)',
      note:'Replacing one Cl with H breaks symmetry → net downward dipole.',
      info:'Because H cannot balance the three electronegative Cl atoms, CHCl₃ has μ = 1.04 D. However, it cannot form strong H-bonds with water, so it remains an immiscible organic solvent.',
      open:'Chloroform',
      atoms:[{x:160,y:92,el:'C',c:'#15803d'},{x:160,y:32,el:'H',c:'#1e3a8a'},{x:98,y:134,el:'Cl',c:'#0f766e'},{x:222,y:134,el:'Cl',c:'#0f766e'},{x:160,y:150,el:'Cl',c:'#0f766e'}],
      bonds:[[0,1,1],[0,2,1],[0,3,1],[0,4,1]],
      dipoles:[[144,104,112,126],[176,104,208,126]],
      net:[160,44,160,164]
    },
    {
      id:'cisdce', short:'cis-DCE', name:'cis-1,2-Dichloroethene', th:'ซิส-1,2-ไดคลอโรอีทีน', shape:'Trigonal Planar (cis)', polar:true, mu:'1.90 D',
      sol:'Immiscible (Polar Aprotic)',
      note:'Both Cl atoms on the SAME side → dipoles reinforce (BP 60 °C).',
      info:'Locked C=C π-bond holds both Cl atoms on the same side, adding their dipoles upward (1.90 D) and raising the boiling point to 60 °C.',
      open:'',
      atoms:[{x:126,y:102,el:'C',c:'#15803d'},{x:194,y:102,el:'C',c:'#15803d'},{x:90,y:52,el:'Cl',c:'#0f766e'},{x:230,y:52,el:'Cl',c:'#0f766e'},{x:90,y:146,el:'H',c:'#1e3a8a'},{x:230,y:146,el:'H',c:'#1e3a8a'}],
      bonds:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1]],
      dipoles:[[118,90,98,64],[202,90,222,64]],
      net:[160,136,160,36]
    },
    {
      id:'transdce', short:'trans-DCE', name:'trans-1,2-Dichloroethene', th:'ทรานส์-1,2-ไดคลอโรอีทีน', shape:'Trigonal Planar (trans)', polar:false, mu:'0.00 D',
      sol:'Immiscible (Nonpolar)',
      note:'Cl atoms on OPPOSITE sides → dipoles cancel (BP 48 °C).',
      info:'Opposite C–Cl dipoles cancel across the center of inversion (μ = 0.00 D), eliminating dipole–dipole attractions and lowering BP to 48 °C.',
      open:'',
      atoms:[{x:126,y:98,el:'C',c:'#15803d'},{x:194,y:98,el:'C',c:'#15803d'},{x:90,y:48,el:'Cl',c:'#0f766e'},{x:230,y:146,el:'Cl',c:'#0f766e'},{x:90,y:146,el:'H',c:'#1e3a8a'},{x:230,y:48,el:'H',c:'#1e3a8a'}],
      bonds:[[0,1,2],[0,2,1],[1,3,1],[0,4,1],[1,5,1]],
      dipoles:[[118,86,98,60],[202,110,222,136]],
      net:null
    }
  ];

  const IMF_PAIRS = [
    {
      title:'Isomer Duel: Alcohol vs. Ether (Both C₂H₆O, MW 46)',
      a:{ name:'Ethanol (CH₃CH₂OH)', bp:78, imfs:['LDF','Dipole–Dipole','H-Bonding'], open:'Ethanol' },
      b:{ name:'Dimethyl Ether (CH₃OCH₃)', bp:-24, imfs:['LDF','Dipole–Dipole'], open:'Methoxymethane' },
      winner:'a',
      why:'Ethanol has an –O–H bond that forms strong Hydrogen Bonds (+102 °C higher BP!), whereas Dimethyl Ether has no H directly bonded to O.'
    },
    {
      title:'Shape & Branching: Spherical vs. Linear Alkane (Both C₅H₁₂, MW 72)',
      a:{ name:'Neopentane (2,2-Dimethylpropane)', bp:9.5, imfs:['Weaker LDF (Compact Sphere)'], open:'2,2-Dimethylpropane' },
      b:{ name:'n-Pentane (Straight Chain)', bp:36, imfs:['Stronger LDF (Large Surface Area)'], open:'Pentane' },
      winner:'b',
      why:'Both are nonpolar alkanes with identical molar mass, but straight-chain n-pentane has greater surface-area contact for London Dispersion Forces.'
    },
    {
      title:'Hydrogen Bond Network: Water vs. H₂S',
      a:{ name:'Water (H₂O, MW 18)', bp:100, imfs:['LDF','Dipole–Dipole','2× H-Bonding'], open:'Water' },
      b:{ name:'Hydrogen Sulfide (H₂S, MW 34)', bp:-60, imfs:['LDF','Weak Dipole–Dipole'], open:'H2S' },
      winner:'a',
      why:'Even though H₂S is nearly twice as heavy, Oxygen is small & highly electronegative (F, O, N rule), giving H₂O a 3D Hydrogen-Bonding network.'
    },
    {
      title:'Dimer Effect: Alcohol vs. Carboxylic Acid (Both MW 60)',
      a:{ name:'Propan-1-ol (CH₃CH₂CH₂OH)', bp:97, imfs:['LDF','Dipole–Dipole','H-Bonding'], open:'Propan-1-ol' },
      b:{ name:'Acetic Acid (CH₃COOH)', bp:118, imfs:['LDF','Dipole–Dipole','H-Bond Dimers (2×)'], open:'Acetic acid' },
      winner:'b',
      why:'Carboxylic acids possess both a C=O acceptor and –OH donor, pairing up into double H-bonded dimers that require extra heat to vaporize.'
    },
    {
      title:'Dipole vs. Nonpolar: Ketone vs. Alkane (Both MW 58)',
      a:{ name:'Acetone / Propan-2-one', bp:56, imfs:['LDF','Strong C=O Dipole–Dipole'], open:'Propan-2-one' },
      b:{ name:'Butane (CH₃CH₂CH₂CH₃)', bp:-0.5, imfs:['LDF Only'], open:'Butane' },
      winner:'a',
      why:'With identical molar mass (58 g/mol), Acetone’s strongly polar carbonyl (C=O) adds Dipole–Dipole attractions (+56 °C boost over Butane).'
    },
    {
      title:'Chain Length & Electron Cloud: Propane vs. Octane',
      a:{ name:'Propane (C₃H₈, LPG Gas)', bp:-42, imfs:['Weak LDF (Small e⁻ Cloud)'], open:'Propane' },
      b:{ name:'Octane (C₈H₁₈, Gasoline)', bp:126, imfs:['Strong LDF (Large e⁻ Cloud)'], open:'Octane' },
      winner:'b',
      why:'More atoms mean a larger, more polarizable electron cloud → stronger instantaneous London Dispersion Forces (liquid vs. gas at room temp).'
    }
  ];

  const RES_CASES = [
    {
      id:'carboxylate', name:'Carboxylate Ion (RCOO⁻)', th:'คาร์บอกซิเลตไอออน',
      rule:'Why Carboxylic Acids Are Acidic (pKₐ ≈ 4.8)',
      desc:'Negative charge splits 50/50 over both oxygens — both C–O bonds equal bond order 1.5!',
      bondOrder:'1.5',
      atoms:[{x:65,y:95,el:'R',c:'#475569'},{x:140,y:95,el:'C',c:'#15803d'},{x:225,y:50,el:'O',c:'#dc2626'},{x:225,y:140,el:'O',c:'#dc2626'}],
      states:[
        { label:'Contributor A', bonds:[[0,1,1],[1,2,2],[1,3,1]], charges:{3:'−'}, arrows:['M 220 120 Q 190 122 180 112','M 185 75 Q 208 42 225 36'] },
        { label:'Contributor B', bonds:[[0,1,1],[1,2,1],[1,3,2]], charges:{2:'−'}, arrows:['M 220 70 Q 190 68 180 78','M 185 115 Q 208 148 225 154'] }
      ],
      hybrid:{ solid:[[0,1,1],[1,2,1],[1,3,1]], dashed:[[1,2],[1,3]], charges:{2:'½−',3:'½−'} }
    },
    {
      id:'allyl', name:'Allylic Carbocation (C₃H₅⁺)', th:'แอลลิลิกคาร์โบแคตไอออน',
      rule:'π-Bond Delocalization Stabilizes Carbocations',
      desc:'The C=C π electrons swing into the adjacent empty p-orbital, sharing +1 between C1 and C3.',
      bondOrder:'1.5',
      atoms:[{x:80,y:115,el:'CH₂',c:'#15803d'},{x:165,y:72,el:'CH',c:'#15803d'},{x:250,y:115,el:'CH₂',c:'#15803d'}],
      states:[
        { label:'Contributor A', bonds:[[0,1,2],[1,2,1]], charges:{2:'+'}, arrows:['M 122 84 Q 165 40 208 86'] },
        { label:'Contributor B', bonds:[[0,1,1],[1,2,2]], charges:{0:'+'}, arrows:['M 208 84 Q 165 40 122 86'] }
      ],
      hybrid:{ solid:[[0,1,1],[1,2,1]], dashed:[[0,1],[1,2]], charges:{0:'½+',2:'½+'} }
    },
    {
      id:'enolate', name:'Enolate Ion (CH₂=CH–O⁻)', th:'อีโนเลตไอออน',
      rule:'Major vs. Minor Resonance Contributor',
      desc:'Contributor B (O⁻) is MAJOR because Oxygen holds negative charge better than Carbon.',
      bondOrder:'~1.5',
      atoms:[{x:80,y:115,el:'CH₂',c:'#15803d'},{x:165,y:72,el:'CH',c:'#15803d'},{x:250,y:115,el:'O',c:'#dc2626'}],
      states:[
        { label:'Minor (Carbanion)', bonds:[[0,1,1],[1,2,2]], charges:{0:'−'}, arrows:['M 86 92 Q 112 68 128 84','M 205 84 Q 238 72 252 94'] },
        { label:'Major (Oxyanion)', bonds:[[0,1,2],[1,2,1]], charges:{2:'−'}, arrows:['M 244 92 Q 218 68 202 84','M 125 84 Q 92 72 78 94'] }
      ],
      hybrid:{ solid:[[0,1,1],[1,2,1]], dashed:[[0,1],[1,2]], charges:{0:'δ−',2:'δ−'} }
    },
    {
      id:'benzene', name:'Benzene (C₆H₆)', th:'เบนซีน',
      rule:'Aromaticity — 6 Delocalized π Electrons',
      desc:'All six C–C bonds are equal (139 pm, bond order 1.5), giving ~150 kJ/mol resonance stabilization.',
      bondOrder:'1.5',
      atoms:[
        {x:165,y:34,el:'C',c:'#15803d'},{x:220,y:66,el:'C',c:'#15803d'},{x:220,y:126,el:'C',c:'#15803d'},
        {x:165,y:158,el:'C',c:'#15803d'},{x:110,y:126,el:'C',c:'#15803d'},{x:110,y:66,el:'C',c:'#15803d'}
      ],
      states:[
        { label:'Kekulé A', bonds:[[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1]], charges:{}, arrows:['M 196 48 Q 222 72 222 96','M 196 144 Q 165 162 138 144','M 108 96 Q 112 66 138 48'] },
        { label:'Kekulé B', bonds:[[0,1,1],[1,2,2],[2,3,1],[3,4,2],[4,5,1],[5,0,2]], charges:{}, arrows:['M 222 96 Q 218 128 192 146','M 136 144 Q 108 124 108 96','M 136 48 Q 165 30 194 48'] }
      ],
      hybrid:{ solid:[[0,1,1],[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,0,1]], ringCircle:[165,96,35], charges:{} }
    },
    {
      id:'nitrate', name:'Nitrate Ion (NO₃⁻)', th:'ไนเตรตไอออน',
      rule:'3 Equivalent Resonance Structures (Bond Order 1.33)',
      desc:'All three N–O bonds average to bond order 1.33 with ⅔− charge on each oxygen.',
      bondOrder:'1.33',
      atoms:[{x:165,y:96,el:'N',c:'#ca8a04'},{x:165,y:34,el:'O',c:'#dc2626'},{x:108,y:134,el:'O',c:'#dc2626'},{x:222,y:134,el:'O',c:'#dc2626'}],
      states:[
        { label:'Structure A', bonds:[[0,1,2],[0,2,1],[0,3,1]], charges:{0:'+',2:'−',3:'−'}, arrows:['M 212 118 Q 198 110 192 114','M 176 62 Q 190 42 182 34'] },
        { label:'Structure B', bonds:[[0,1,1],[0,2,1],[0,3,2]], charges:{0:'+',1:'−',2:'−'}, arrows:['M 118 118 Q 132 110 138 114','M 192 114 Q 214 114 226 122'] }
      ],
      hybrid:{ solid:[[0,1,1],[0,2,1],[0,3,1]], dashed:[[0,1],[0,2],[0,3]], charges:{0:'+',1:'⅔−',2:'⅔−',3:'⅔−'} }
    }
  ];

  const iState = {
    subTab: 'polarity',
    polIdx: 0,
    imfIdx: 0, imfGuess: null,
    resIdx: 0, resView: 0,
    tabsVisited: new Set(['polarity'])
  };

  let screenEl = null;

  function renderPolaritySVG(m) {
    const isPaper = document.body.classList.contains('paper-theme');
    const bCol = isPaper ? '#1e293b' : '#cbd5e1';
    const bg = isPaper ? '#f8fafc' : '#070d19';
    const out = [
      `<rect width="320" height="190" rx="10" fill="${bg}"/>`,
      `<defs>
        <marker id="dipArr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b"/></marker>
        <marker id="netArr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e"/></marker>
      </defs>`
    ];

    for (const [ai, bi, ord] of m.bonds) {
      const a = m.atoms[ai], b = m.atoms[bi];
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      for (const o of (ord === 2 ? [-3.5, 3.5] : [0])) {
        out.push(`<line x1="${(a.x + nx * o).toFixed(1)}" y1="${(a.y + ny * o).toFixed(1)}" x2="${(b.x + nx * o).toFixed(1)}" y2="${(b.y + ny * o).toFixed(1)}" stroke="${bCol}" stroke-width="3" stroke-linecap="round"/>`);
      }
    }

    for (const [x1, y1, x2, y2] of m.dipoles) {
      const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
      const cx = x1 + ux * 8, cy = y1 + uy * 8, px = -uy * 5, py = ux * 5;
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f59e0b" stroke-width="2.2" marker-end="url(#dipArr)"/>`);
      out.push(`<line x1="${(cx - px).toFixed(1)}" y1="${(cy - py).toFixed(1)}" x2="${(cx + px).toFixed(1)}" y2="${(cy + py).toFixed(1)}" stroke="#f59e0b" stroke-width="2.2"/>`);
    }

    if (m.net) {
      const [x1, y1, x2, y2] = m.net;
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f43f5e" stroke-width="3.6" stroke-dasharray="6 3" opacity="0.88" marker-end="url(#netArr)"/>`);
      out.push(`<text x="160" y="180" text-anchor="middle" fill="#fb7185" font-size="11.5" font-weight="900">Net Dipole μ = ${m.mu} (POLAR)</text>`);
    } else {
      out.push(`<text x="160" y="180" text-anchor="middle" fill="#10b981" font-size="11.5" font-weight="900">Σμ = 0.00 D — Dipoles Cancel (NONPOLAR)</text>`);
    }

    for (const a of m.atoms) {
      out.push(`<circle cx="${a.x}" cy="${a.y}" r="16" fill="${a.c}" stroke="#f8fafc" stroke-width="1.8"/>`);
      out.push(`<text x="${a.x}" y="${a.y + 5}" text-anchor="middle" fill="#ffffff" font-size="12.5" font-weight="900">${a.el}</text>`);
    }
    return `<svg viewBox="0 0 320 190" style="width:100%;max-width:340px;height:185px;display:block;margin:0 auto;border:1px solid var(--border-dim);border-radius:10px;">${out.join('')}</svg>`;
  }

  function renderResonanceSVG(rc, viewIdx) {
    const isPaper = document.body.classList.contains('paper-theme');
    const bCol = isPaper ? '#1e293b' : '#cbd5e1';
    const bg = isPaper ? '#f8fafc' : '#070d19';
    const out = [
      `<rect width="330" height="192" rx="10" fill="${bg}"/>`,
      `<defs><marker id="curvArr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#c084fc"/></marker></defs>`
    ];

    const isHyb = viewIdx === 2;
    const st = isHyb ? null : rc.states[viewIdx];
    const bonds = isHyb ? rc.hybrid.solid : st.bonds;
    const charges = isHyb ? rc.hybrid.charges : st.charges;

    for (const [ai, bi, ord] of bonds) {
      const a = rc.atoms[ai], b = rc.atoms[bi];
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      for (const o of (ord === 2 ? [-3.8, 3.8] : [0])) {
        out.push(`<line x1="${(a.x + nx * o).toFixed(1)}" y1="${(a.y + ny * o).toFixed(1)}" x2="${(b.x + nx * o).toFixed(1)}" y2="${(b.y + ny * o).toFixed(1)}" stroke="${ord === 2 ? '#3b82f6' : bCol}" stroke-width="3.2" stroke-linecap="round"/>`);
      }
    }

    if (isHyb && rc.hybrid.dashed) {
      for (const [ai, bi] of rc.hybrid.dashed) {
        const a = rc.atoms[ai], b = rc.atoms[bi];
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        out.push(`<line x1="${(a.x + nx * 6).toFixed(1)}" y1="${(a.y + ny * 6).toFixed(1)}" x2="${(b.x + nx * 6).toFixed(1)}" y2="${(b.y + ny * 6).toFixed(1)}" stroke="#c084fc" stroke-width="2.8" stroke-dasharray="5 4"/>`);
      }
    }
    if (isHyb && rc.hybrid.ringCircle) {
      const [cx, cy, r] = rc.hybrid.ringCircle;
      out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#c084fc" stroke-width="2.8" stroke-dasharray="6 4"/>`);
    }

    if (!isHyb && st.arrows) {
      for (const d of st.arrows) {
        out.push(`<path d="${d}" fill="none" stroke="#c084fc" stroke-width="2.6" marker-end="url(#curvArr)"/>`);
      }
    }

    rc.atoms.forEach((a, idx) => {
      const rx = a.el.length > 2 ? 22 : 16;
      out.push(`<rect x="${a.x - rx}" y="${a.y - 15}" width="${rx * 2}" height="30" rx="15" fill="${a.c}" stroke="#f8fafc" stroke-width="1.8"/>`);
      out.push(`<text x="${a.x}" y="${a.y + 5}" text-anchor="middle" fill="#ffffff" font-size="${a.el.length > 2 ? 11 : 13}" font-weight="900">${a.el}</text>`);
      const q = charges[idx];
      if (q) {
        const isPos = q.includes('+');
        out.push(`<circle cx="${a.x + rx - 2}" cy="${a.y - 14}" r="11" fill="${isPos ? '#dc2626' : '#2563eb'}" stroke="#fff" stroke-width="1.3"/>`);
        out.push(`<text x="${a.x + rx - 2}" y="${a.y - 10.5}" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="900">${q}</text>`);
      }
    });

    out.push(`<text x="165" y="184" text-anchor="middle" fill="#a855f7" font-size="11" font-weight="800">${isHyb ? '✨ True Resonance Hybrid (Delocalized e⁻)' : st.label + ' — Purple arrows push e⁻ pairs →'}</text>`);
    return `<svg viewBox="0 0 330 192" style="width:100%;max-width:360px;height:185px;display:block;margin:0 auto;border:1px solid var(--border-dim);border-radius:10px;">${out.join('')}</svg>`;
  }

  function render() {
    if (!screenEl) return;
    let body = '';

    if (iState.subTab === 'polarity') {
      const m = POLAR_MOLS[iState.polIdx] || POLAR_MOLS[0];
      body = `
        <div class="pt-detail-grid">
          <div class="bohr-card">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
              <span class="card-title">🧲 Bond vs. Net Dipole</span>
              <button type="button" class="vh-info-btn" data-imfinfo="polarity" title="Explain Polarity">i</button>
            </div>
            ${renderPolaritySVG(m)}
            <span class="hint-text">Gold = Bond Dipole • Red = Net Dipole</span>
          </div>
          <div class="pt-info-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <div>
                <h3 style="margin:0;font-size:17px;">${m.name} <span class="th-lbl">• ${m.th}</span></h3>
                <span class="fg-pill" style="margin-top:4px;${m.polar ? 'border-color:#f43f5e;color:#fb7185;' : 'border-color:#10b981;color:#34d399;'}">${m.polar ? '🧲 Polar Molecule' : '⚖️ Nonpolar Molecule'}</span>
              </div>
              ${m.open ? `<button type="button" class="btn xs emerald" data-imfopen="${m.open}">🧊 Open in 3D</button>` : ''}
            </div>
            <div class="math-grid">
              <div class="stat-tile"><span class="stat-k">Geometry</span><span class="stat-v" style="font-size:12px;">${m.shape}</span></div>
              <div class="stat-tile"><span class="stat-k">Net Dipole (μ)</span><span class="stat-v ${m.polar ? 'warn' : 'ok'}">${m.mu}</span></div>
              <div class="stat-tile"><span class="stat-k">Water Mix?</span><span class="stat-v" style="font-size:12px;">${m.sol}</span></div>
            </div>
            <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${m.note}</p>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
              ${POLAR_MOLS.map((pm, idx) => `<button type="button" class="btn xs ${idx === iState.polIdx ? 'active' : ''}" data-polidx="${idx}">${pm.short}</button>`).join('')}
            </div>
          </div>
        </div>`;
    } else if (iState.subTab === 'imf') {
      const p = IMF_PAIRS[iState.imfIdx] || IMF_PAIRS[0];
      const revealed = iState.imfGuess !== null;
      const correct = iState.imfGuess === p.winner;
      const bpBar = (bp) => Math.max(10, Math.min(100, Math.round(((bp + 80) / 220) * 100)));

      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">🌡️ Boiling Point &amp; IMF Duel (${iState.imfIdx + 1}/${IMF_PAIRS.length})</span>
            <div style="display:flex;gap:5px;align-items:center;">
              <button type="button" class="vh-info-btn" data-imfinfo="imf" title="IMF Strength Guide">i</button>
              <button type="button" class="btn xs primary" id="imfNextPairBtn">Next Pair →</button>
            </div>
          </div>
          <div style="font-size:13.5px;font-weight:800;color:var(--accent);">${p.title}</div>
          <div class="hint-text">${revealed ? (correct ? '🎉 Correct! Strong intermolecular forces take more thermal energy to break.' : '💡 Good try — compare the strongest IMF & surface area below:') : 'Tap which compound has the HIGHER boiling point:'}</div>

          <div class="bond-lab-grid">
            ${['a', 'b'].map((side) => {
              const item = p[side], isWin = side === p.winner;
              const border = revealed ? (isWin ? 'border-color:#10b981;' : 'border-color:var(--ui-border);opacity:0.85;') : '';
              return `<div class="formula-box" style="gap:6px;${border}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <b style="font-size:13.5px;">${item.name}</b>
                  ${!revealed ? `<button type="button" class="btn xs primary" data-imfguess="${side}">Higher BP?</button>` : `<b style="font-family:var(--font-mono);color:${isWin ? '#10b981' : 'var(--muted)'};">${item.bp} °C ${isWin ? '🏆' : ''}</b>`}
                </div>
                ${revealed ? `
                  <div class="acc-xp-bar"><div class="acc-xp-fill" style="width:${bpBar(item.bp)}%;background:${isWin ? '#10b981' : '#64748b'};"></div></div>
                  <div style="display:flex;gap:4px;flex-wrap:wrap;">${item.imfs.map((f) => `<span class="fg-pill" style="font-size:10px;">${f}</span>`).join('')}</div>
                  ${item.open ? `<button type="button" class="btn xs" data-imfopen="${item.open}" style="align-self:flex-start;">🧊 Inspect in 3D</button>` : ''}
                ` : '<span class="hint-text">Tap to predict!</span>'}
              </div>`;
            }).join('')}
          </div>

          ${revealed ? `<div class="pt-config-box" style="font-family:inherit;font-weight:600;color:var(--text);">💡 ${p.why}</div>` : ''}
        </div>`;
    } else {
      const rc = RES_CASES[iState.resIdx] || RES_CASES[0];
      body = `
        <div class="pt-detail-grid">
          <div class="bohr-card">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
              <span class="card-title">➰ Curved-Arrow Resonance</span>
              <button type="button" class="vh-info-btn" data-imfinfo="res" title="Resonance Rules">i</button>
            </div>
            ${renderResonanceSVG(rc, iState.resView)}
            <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center;">
              <button type="button" class="btn xs ${iState.resView === 0 ? 'active' : ''}" data-rview="0">Structure A</button>
              <button type="button" class="btn xs ${iState.resView === 1 ? 'active' : ''}" data-rview="1">Structure B</button>
              <button type="button" class="btn xs purple ${iState.resView === 2 ? 'active' : ''}" data-rview="2">✨ Hybrid</button>
            </div>
          </div>
          <div class="pt-info-card">
            <div>
              <h3 style="margin:0;font-size:17px;">${rc.name} <span class="th-lbl">• ${rc.th}</span></h3>
              <span class="fg-pill" style="margin-top:4px;">${rc.rule}</span>
            </div>
            <div class="math-grid">
              <div class="stat-tile"><span class="stat-k">Hybrid Bond Order</span><span class="stat-v ok">${rc.bondOrder}</span></div>
              <div class="stat-tile"><span class="stat-k">What Moves?</span><span class="stat-v" style="font-size:12px;">Only π &amp; Lone Pairs</span></div>
              <div class="stat-tile"><span class="stat-k">Atoms Move?</span><span class="stat-v warn" style="font-size:12px;">NEVER!</span></div>
            </div>
            <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${rc.desc}</p>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
              ${RES_CASES.map((c, idx) => `<button type="button" class="btn xs ${idx === iState.resIdx ? 'active' : ''}" data-residx="${idx}">${c.name.split(' ')[0]}</button>`).join('')}
            </div>
          </div>
        </div>`;
    }

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${iState.subTab === 'polarity' ? 'active' : ''}" data-imftab="polarity">🧲 Polarity &amp; Symmetry</button>
          <button type="button" class="btn sm ${iState.subTab === 'imf' ? 'active' : ''}" data-imftab="imf">🌡️ IMF &amp; Boiling Point</button>
          <button type="button" class="btn sm ${iState.subTab === 'resonance' ? 'active' : ''}" data-imftab="resonance">➰ Resonance Arrows</button>
        </div>
      </div>
      ${body}`;
  }

  function mount() {
    if (!global.ChemSubjects) return;
    screenEl = global.ChemSubjects.register({
      id: 'imf',
      order: 30,
      icon: '🧲',
      label: 'Polarity & Resonance',
      th: 'ขั้วและเรโซแนนซ์',
      render
    });
    if (!screenEl) return;

    screenEl.addEventListener('click', (ev) => {
      const infoBtn = ev.target.closest('[data-imfinfo]');
      if (infoBtn && global.ChemInfoPop) {
        const k = infoBtn.dataset.imfinfo;
        if (k === 'polarity') {
          const m = POLAR_MOLS[iState.polIdx] || POLAR_MOLS[0];
          global.ChemInfoPop.show(infoBtn, m.name, m.info);
        } else if (k === 'imf') {
          global.ChemInfoPop.show(infoBtn, 'IMF Strength Hierarchy', '1. <b>Hydrogen Bonding</b> (H bonded directly to F, O, or N)<br>2. <b>Dipole–Dipole</b> (polar molecules like C=O)<br>3. <b>London Dispersion Forces (LDF)</b> (stronger with higher molar mass &amp; larger linear surface area).');
        } else {
          global.ChemInfoPop.show(infoBtn, 'Curved-Arrow Resonance Rules', 'Resonance structures are NOT flipping back and forth — the real molecule is a single permanent <b>Hybrid</b>. Never break σ bonds or move atom nuclei; only shift π bonds and lone pairs.');
        }
        return;
      }

      const tab = ev.target.closest('[data-imftab]');
      if (tab) {
        iState.subTab = tab.dataset.imftab;
        iState.tabsVisited.add(iState.subTab);
        global.ChemSubjects.awardStar('imf', iState.tabsVisited.size);
        render(); return;
      }
      const pol = ev.target.closest('[data-polidx]');
      if (pol) { iState.polIdx = Number(pol.dataset.polidx); global.ChemSubjects.bumpMission('explore', 1); render(); return; }
      const openBtn = ev.target.closest('[data-imfopen]');
      if (openBtn && global.ChemSubjects) { global.ChemSubjects.openInOrganicBuilder(openBtn.dataset.imfopen); return; }
      const guess = ev.target.closest('[data-imfguess]');
      if (guess) { iState.imfGuess = guess.dataset.imfguess; global.ChemSubjects.bumpMission('explore', 1); render(); return; }
      if (ev.target.id === 'imfNextPairBtn') { iState.imfIdx = (iState.imfIdx + 1) % IMF_PAIRS.length; iState.imfGuess = null; render(); return; }
      const rIdx = ev.target.closest('[data-residx]');
      if (rIdx) { iState.resIdx = Number(rIdx.dataset.residx); iState.resView = 0; render(); return; }
      const rView = ev.target.closest('[data-rview]');
      if (rView) { iState.resView = Number(rView.dataset.rview); render(); }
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

  global.ChemIMFResonance = { version: '1.2.0' };
})(typeof window !== 'undefined' ? window : globalThis);