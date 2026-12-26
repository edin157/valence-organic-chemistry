/**
 * subj_bonding_vsepr.js v2.0 — Pre-Organic Foundation #2: VSEPR (2D ↔ 3D), Formal Charge & σ/π Bonds
 * Registers cleanly via ChemSubjects (order: 20). 100% offline & Paper/Dark theme aware.
 */
(function (global) {
  'use strict';

  const VSEPR_TABLE = {
    '2-0': { name:'Linear', th:'เส้นตรง', hyb:'sp', angle:'180°', ex:'CO₂, BeCl₂, HC≡CH', open:'CO2',
      short:'2 bonding groups push 180° apart into a straight line.',
      info:'Steric Number 2 (AX₂) uses sp hybridization. With zero lone pairs, the two electron domains maximize distance at 180°. All alkynes (C≡C) and CO₂ share this linear geometry.' },
    '3-0': { name:'Trigonal Planar', th:'สามเหลี่ยมแบนราบ', hyb:'sp²', angle:'120°', ex:'BF₃, H₂C=O, C=C', open:'Formaldehyde',
      short:'3 bonding groups lie flat in one plane at 120°.',
      info:'Steric Number 3 (AX₃) uses sp² hybridization with an unhybridized p orbital perpendicular to the plane. Every alkene carbon and carbonyl (C=O) is flat trigonal planar.' },
    '2-1': { name:'Bent (V-Shaped)', th:'มุมงอ', hyb:'sp²', angle:'~117° (<120°)', ex:'SO₂, O₃, Carbenes', open:'SO2',
      short:'1 lone pair pushes the 2 bonds slightly below 120°.',
      info:'AX₂E has 3 electron domains (sp²), so the electron geometry is trigonal planar, but the lone pair occupies wider angular space and compresses the bond angle below 120°.' },
    '4-0': { name:'Tetrahedral', th:'ทรงสี่หน้า', hyb:'sp³', angle:'109.5°', ex:'CH₄, CCl₄, NH₄⁺', open:'Methane',
      short:'4 identical bonds spread in 3D space at 109.5°.',
      info:'AX₄ (sp³) is the foundational 3D shape of saturated organic carbon. In 2D drawings, a solid wedge points toward you and a dashed bond points away.' },
    '3-1': { name:'Trigonal Pyramidal', th:'พีระมิดฐานสามเหลี่ยม', hyb:'sp³', angle:'~107°', ex:'NH₃, PCl₃, R–NH₂', open:'Ammonia',
      short:'1 top lone pair pushes the 3 bonds downward into a pyramid.',
      info:'AX₃E has 4 electron domains (tetrahedral electron geometry). Lone-pair repulsion compresses the H–N–H angle from 109.5° down to 107°.' },
    '2-2': { name:'Bent (Tetrahedral)', th:'มุมงอ', hyb:'sp³', angle:'~104.5°', ex:'H₂O, R–OH, R–O–R', open:'Water',
      short:'2 lone pairs squeeze the 2 bonds down to ~104.5°.',
      info:'AX₂E₂ has 2 lone pairs on sp³ oxygen. Because LP–LP repulsion > LP–BP > BP–BP, water bends sharply to 104.5°, creating its strong polarity.' },
    '5-0': { name:'Trigonal Bipyramidal', th:'พีระมิดคู่ฐานสามเหลี่ยม', hyb:'sp³d', angle:'90° & 120°', ex:'PCl₅, PF₅', open:'',
      short:'2 axial bonds (180°) + 3 equatorial bonds (120°).',
      info:'AX₅ places 3 equatorial ligands at 120° around the middle and 2 axial ligands at 90° above and below. Equatorial sites have more room than axial sites.' },
    '4-1': { name:'Seesaw', th:'ไม้กระดานหก', hyb:'sp³d', angle:'<90°, <120°', ex:'SF₄', open:'',
      short:'1 equatorial lone pair tilts the 4 bonds into a seesaw.',
      info:'AX₄E puts the lone pair in an equatorial site (only two 90° neighbors instead of three), minimizing electron repulsion.' },
    '3-2': { name:'T-Shaped', th:'รูปตัว T', hyb:'sp³d', angle:'<90°', ex:'ClF₃, BrF₃', open:'',
      short:'2 equatorial lone pairs leave 3 bonds in a flat T.',
      info:'AX₃E₂ places both lone pairs in equatorial positions at 120° from each other, leaving 2 axial + 1 equatorial bond in a T-shape.' },
    '2-3': { name:'Linear (SN 5)', th:'เส้นตรง', hyb:'sp³d', angle:'180°', ex:'XeF₂, I₃⁻', open:'',
      short:'3 equatorial lone pairs cancel, leaving 2 axial bonds at 180°.',
      info:'AX₂E₃ fills all 3 equatorial positions with lone pairs in a 120° ring, forcing the 2 bonding pairs directly opposite at 180°.' },
    '6-0': { name:'Octahedral', th:'ทรงแปดหน้า', hyb:'sp³d²', angle:'90°', ex:'SF₆, [Fe(CN)₆]³⁻', open:'',
      short:'6 completely symmetrical bonds all at 90°.',
      info:'AX₆ places ligands along +x, −x, +y, −y, +z, and −z axes. All 6 positions are geometrically identical.' },
    '5-1': { name:'Square Pyramidal', th:'พีระมิดฐานสี่เหลี่ยม', hyb:'sp³d²', angle:'~89°', ex:'BrF₅, IF₅', open:'',
      short:'1 axial lone pair leaves a 4-bond square base + 1 apex.',
      info:'AX₅E removes one vertex from an octahedron. The lone pair pushes the 4 basal bonds slightly away (~85°–89°).' },
    '4-2': { name:'Square Planar', th:'สี่เหลี่ยมแบนราบ', hyb:'sp³d²', angle:'90°', ex:'XeF₄, Cisplatin', open:'',
      short:'2 opposite (trans) lone pairs leave 4 flat bonds at 90°.',
      info:'AX₄E₂ places the two lone pairs 180° apart (top & bottom) to minimize LP–LP repulsion, leaving a flat 90° square.' }
  };

  const VSEPR_PRESETS = [
    ['CO₂', 2, 0], ['BF₃', 3, 0], ['SO₂', 2, 1], ['CH₄', 4, 0],
    ['NH₃', 3, 1], ['H₂O', 2, 2], ['PCl₅', 5, 0], ['SF₄', 4, 1],
    ['ClF₃', 3, 2], ['XeF₂', 2, 3], ['SF₆', 6, 0], ['BrF₅', 5, 1], ['XeF₄', 4, 2]
  ];

  // Unit 3D vectors for SN 2..6. Ordered so lone pairs ALWAYS take the chemically exact low-repulsion sites first!
  function getVSEPRVectors(bp, lp) {
    const sn = bp + lp;
    const S3 = Math.sqrt(3) / 2;
    const T = 1 / Math.sqrt(3);
    let slots = [];
    if (sn === 2) {
      slots = [[-1, 0, 0], [1, 0, 0]];
    } else if (sn === 3) {
      slots = [[0, -1, 0], [S3, 0.5, 0], [-S3, 0.5, 0]];
    } else if (sn === 4) {
      slots = [[0, -1, 0], [0.943, 0.333, 0], [-0.471, 0.333, 0.816], [-0.471, 0.333, -0.816]];
    } else if (sn === 5) {
      // Equatorial slots first (indices 0,1,2) so LPs occupy equatorial sites before axial (3,4)!
      slots = [[1, 0, 0], [-0.5, 0, S3], [-0.5, 0, -S3], [0, -1, 0], [0, 1, 0]];
    } else {
      // Top & bottom opposite first (indices 0,1) so 2 LPs sit 180° trans in Square Planar!
      slots = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
    }
    const items = [];
    slots.forEach((vec, idx) => {
      const len = Math.hypot(vec[0], vec[1], vec[2]) || 1;
      items.push({
        x: vec[0] / len, y: vec[1] / len, z: vec[2] / len,
        kind: idx < lp ? 'lp' : 'bond'
      });
    });
    return items;
  }

  const FC_ATOMS = [
    { el: 'C', v: 4, col: '#15803d', defB: 4, defLP: 0 },
    { el: 'N', v: 5, col: '#ca8a04', defB: 3, defLP: 1 },
    { el: 'O', v: 6, col: '#dc2626', defB: 2, defLP: 2 },
    { el: 'B', v: 3, col: '#9a3412', defB: 3, defLP: 0 },
    { el: 'F', v: 7, col: '#0f766e', defB: 1, defLP: 3 },
    { el: 'Cl', v: 7, col: '#0f766e', defB: 1, defLP: 3 },
    { el: 'P', v: 5, col: '#c2410c', defB: 3, defLP: 1 },
    { el: 'S', v: 6, col: '#b45309', defB: 2, defLP: 2 }
  ];

  const FC_PRESETS = [
    { lbl: 'CH₃⁺ (Carbocation)', el: 'C', b: 3, lp: 0 },
    { lbl: 'CH₃⁻ (Carbanion)',   el: 'C', b: 3, lp: 1 },
    { lbl: 'NH₄⁺ (Ammonium)',    el: 'N', b: 4, lp: 0 },
    { lbl: 'H₃O⁺ (Hydronium)',   el: 'O', b: 3, lp: 1 },
    { lbl: 'OH⁻ (Hydroxide)',    el: 'O', b: 1, lp: 3 },
    { lbl: 'BH₄⁻ (Borohydride)', el: 'B', b: 4, lp: 0 }
  ];

  const SIGMA_MODES = [
    {
      id: 1, name: 'Single Bond (C–C)', hyb: 'sp³', sigma: 1, pi: 0, len: '154 pm', energy: '347 kJ/mol',
      rot: 'Free Rotation (12 kJ/mol)',
      short: '1 head-on σ bond — cylindrically symmetrical so groups spin freely!',
      info: 'Head-on overlap of sp³ orbitals stays unbroken at every twist angle (0°–360°). This allows alkanes to adopt staggered and eclipsed conformations at room temperature.'
    },
    {
      id: 2, name: 'Double Bond (C=C)', hyb: 'sp²', sigma: 1, pi: 1, len: '134 pm', energy: '614 kJ/mol',
      rot: 'LOCKED (264 kJ/mol barrier)',
      short: '1 σ + 1 side-by-side π bond — twisting breaks π overlap (cis/trans locked!).',
      info: 'Twisting a C=C bond to 90° puts the two parallel 2p orbitals perpendicular, destroying the π bond. That high rotational barrier locks cis (Z) and trans (E) alkene isomers in place.'
    },
    {
      id: 3, name: 'Triple Bond (C≡C)', hyb: 'sp', sigma: 1, pi: 2, len: '120 pm', energy: '839 kJ/mol',
      rot: 'Linear 180° Cylinder',
      short: '1 σ + 2 perpendicular π bonds — shortest, strongest C–C bond!',
      info: 'Two orthogonal π clouds (up–down and front–back) wrap the sp carbon axis in a 180° electron-rich cylinder, making alkynes linear with no cis/trans isomers.'
    }
  ];

  const bState = {
    subTab: 'vsepr', // 'vsepr' | 'fc' | 'sigma'
    bp: 4, lp: 0,
    vseprView: '3d', // '2d' | '3d'
    autoSpin: true,
    rotX: 0.35, rotY: 0.45,
    fcEl: 'N', fcB: 4, fcLP: 0,
    bondOrd: 2, twistDeg: 0,
    tabsVisited: new Set(['vsepr'])
  };

  let screenEl = null;
  let animRaf = 0;
  let dragging3D = false, lastX = 0, lastY = 0;

  function stop3DLoop() {
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
  }

  /* --- 2D VSEPR SVG --- */
  function renderVsepr2DSVG(bp, lp) {
    const isPaper = document.body.classList.contains('paper-theme');
    const bCol = isPaper ? '#0f172a' : '#e2e8f0';
    const cx = 160, cy = 104, R = 64;
    const vecs = getVSEPRVectors(bp, lp);
    const out = [];

    vecs.forEach((v) => {
      const px = cx + v.x * R;
      const py = cy + v.y * R;
      if (v.kind === 'lp') {
        const mx = cx + v.x * 42, my = cy + v.y * 42;
        const ang = Math.atan2(v.y, v.x) * (180 / Math.PI);
        out.push(`<g transform="translate(${mx.toFixed(1)},${my.toFixed(1)}) rotate(${ang.toFixed(1)})">
          <ellipse cx="0" cy="0" rx="22" ry="13" fill="rgba(245,158,11,0.22)" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="4 3"/>
          <circle cx="5" cy="-4" r="3" fill="#fbbf24"/><circle cx="5" cy="4" r="3" fill="#fbbf24"/>
        </g>`);
      } else {
        const dx = px - cx, dy = py - cy, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
        if (v.z > 0.35) {
          out.push(`<polygon points="${cx},${cy} ${(px + nx * 6).toFixed(1)},${(py + ny * 6).toFixed(1)} ${(px - nx * 6).toFixed(1)},${(py - ny * 6).toFixed(1)}" fill="${bCol}"/>`);
        } else if (v.z < -0.35) {
          out.push(`<line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${bCol}" stroke-width="5.5" stroke-dasharray="3.5 4"/>`);
        } else {
          out.push(`<line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${bCol}" stroke-width="3.6" stroke-linecap="round"/>`);
        }
        out.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="15" fill="#0284c7" stroke="#bae6fd" stroke-width="1.8"/>`);
        out.push(`<text x="${px.toFixed(1)}" y="${(py + 5).toFixed(1)}" text-anchor="middle" fill="#fff" font-size="13" font-weight="900">X</text>`);
      }
    });

    out.push(`<circle cx="${cx}" cy="${cy}" r="19" fill="#15803d" stroke="#86efac" stroke-width="2"/>`);
    out.push(`<text x="${cx}" y="${cy + 5.5}" text-anchor="middle" fill="#fff" font-size="14" font-weight="900">A</text>`);
    return `<svg viewBox="0 0 320 208" style="width:100%;max-width:340px;height:204px;display:block;margin:0 auto;">${out.join('')}</svg>`;
  }

  /* --- 3D INTERACTIVE VSEPR CANVAS --- */
  function drawVsepr3DFrame() {
    if (!screenEl || bState.subTab !== 'vsepr' || bState.vseprView !== '3d' || !screenEl.classList.contains('show')) {
      stop3DLoop(); return;
    }
    const cvs = screenEl.querySelector('#vsepr3dCanvas');
    if (!cvs) { stop3DLoop(); return; }
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    if (bState.autoSpin && !dragging3D) bState.rotY += 0.011;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cvs.clientWidth || 320, H = cvs.clientHeight || 204;
    if (cvs.width !== Math.round(W * dpr) || cvs.height !== Math.round(H * dpr)) {
      cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isPaper = document.body.classList.contains('paper-theme');
    ctx.fillStyle = isPaper ? '#f8fafc' : '#070d19';
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.34;
    const cosY = Math.cos(bState.rotY), sinY = Math.sin(bState.rotY);
    const cosX = Math.cos(bState.rotX), sinX = Math.sin(bState.rotX);

    const project = (x, y, z) => {
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const persp = 3.6 / (3.6 - z2 * 0.72);
      return { sx: cx + x1 * R * persp, sy: cy + y2 * R * persp, z: z2, scale: persp };
    };

    const vecs = getVSEPRVectors(bState.bp, bState.lp);
    const drawList = [{ kind: 'center', p: project(0, 0, 0) }];
    vecs.forEach((v) => {
      drawList.push({ kind: v.kind, p: project(v.x, v.y, v.z), mid: project(v.x * 0.58, v.y * 0.58, v.z * 0.58) });
    });

    // Painter's depth sort (back to front)
    drawList.sort((a, b) => a.p.z - b.p.z);

    const centerP = project(0, 0, 0);

    for (const item of drawList) {
      if (item.kind === 'bond') {
        // Draw cylinder bond from center to X
        ctx.beginPath();
        ctx.moveTo(centerP.sx, centerP.sy);
        ctx.lineTo(item.p.sx, item.p.sy);
        ctx.strokeStyle = isPaper ? '#334155' : '#cbd5e1';
        ctx.lineWidth = Math.max(3, 5.5 * item.p.scale);
        ctx.lineCap = 'round';
        ctx.stroke();

        // Shaded 3D ligand sphere
        const rad = 16 * item.p.scale;
        const grad = ctx.createRadialGradient(item.p.sx - rad * 0.32, item.p.sy - rad * 0.32, rad * 0.15, item.p.sx, item.p.sy, rad);
        grad.addColorStop(0, '#7dd3fc');
        grad.addColorStop(0.55, '#0284c7');
        grad.addColorStop(1, '#0c4a6e');
        ctx.beginPath(); ctx.arc(item.p.sx, item.p.sy, rad, 0, Math.PI * 2);
        ctx.fillStyle = grad; ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = `900 ${Math.round(12 * item.p.scale)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('X', item.p.sx, item.p.sy + 0.5);
      } else if (item.kind === 'lp') {
        // Translucent glowing 3D lone-pair lobe
        const ang = Math.atan2(item.p.sy - centerP.sy, item.p.sx - centerP.sx);
        const rx = 21 * item.mid.scale, ry = 13 * item.mid.scale;
        ctx.save();
        ctx.translate(item.mid.sx, item.mid.sy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        // Two electron dots inside the lobe
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(rx * 0.25, -4, 3 * item.mid.scale, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(rx * 0.25, 4, 3 * item.mid.scale, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // Central atom A sphere
        const rad = 20 * item.p.scale;
        const grad = ctx.createRadialGradient(item.p.sx - rad * 0.32, item.p.sy - rad * 0.32, rad * 0.15, item.p.sx, item.p.sy, rad);
        grad.addColorStop(0, '#86efac');
        grad.addColorStop(0.55, '#15803d');
        grad.addColorStop(1, '#052e16');
        ctx.beginPath(); ctx.arc(item.p.sx, item.p.sy, rad, 0, Math.PI * 2);
        ctx.fillStyle = grad; ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = '900 14px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('A', item.p.sx, item.p.sy + 0.5);
      }
    }

    ctx.fillStyle = isPaper ? '#64748b' : '#94a3b8';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Drag to rotate 3D', 10, H - 10);

    animRaf = requestAnimationFrame(drawVsepr3DFrame);
  }

  function bind3DCanvas() {
    stop3DLoop();
    if (!screenEl || bState.subTab !== 'vsepr' || bState.vseprView !== '3d') return;
    const cvs = screenEl.querySelector('#vsepr3dCanvas');
    if (!cvs) return;
    cvs.style.touchAction = 'none';
    cvs.addEventListener('pointerdown', (ev) => {
      dragging3D = true; lastX = ev.clientX; lastY = ev.clientY;
      try { cvs.setPointerCapture(ev.pointerId); } catch (_) {}
    });
    cvs.addEventListener('pointermove', (ev) => {
      if (!dragging3D) return;
      bState.rotY += (ev.clientX - lastX) * 0.012;
      bState.rotX = Math.max(-1.45, Math.min(1.45, bState.rotX + (ev.clientY - lastY) * 0.012));
      lastX = ev.clientX; lastY = ev.clientY;
    });
    const endDrag = () => { dragging3D = false; };
    cvs.addEventListener('pointerup', endDrag);
    cvs.addEventListener('pointercancel', endDrag);
    drawVsepr3DFrame();
  }

  /* --- FORMAL CHARGE & SIGMA/PI SVGS --- */
  function renderFormalChargeSVG(atom, b, lp) {
    const isPaper = document.body.classList.contains('paper-theme');
    const bCol = isPaper ? '#0f172a' : '#e2e8f0';
    const fc = atom.v - 2 * lp - b;
    const tot = b + lp, cx = 130, cy = 96;
    const out = [];
    for (let i = 0; i < tot; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / Math.max(1, tot);
      if (i < b) {
        out.push(`<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * 62).toFixed(1)}" y2="${(cy + Math.sin(a) * 62).toFixed(1)}" stroke="${bCol}" stroke-width="3.6" stroke-linecap="round"/>`);
      } else {
        const lx = cx + Math.cos(a) * 38, ly = cy + Math.sin(a) * 38;
        const tx = -Math.sin(a) * 5.5, ty = Math.cos(a) * 5.5;
        out.push(`<circle cx="${(lx + tx).toFixed(1)}" cy="${(ly + ty).toFixed(1)}" r="3.6" fill="#fbbf24" stroke="#0f172a" stroke-width="1"/>`);
        out.push(`<circle cx="${(lx - tx).toFixed(1)}" cy="${(ly - ty).toFixed(1)}" r="3.6" fill="#fbbf24" stroke="#0f172a" stroke-width="1"/>`);
      }
    }
    out.push(`<circle cx="${cx}" cy="${cy}" r="22" fill="${atom.col}" stroke="#f8fafc" stroke-width="2"/>`);
    out.push(`<text x="${cx}" y="${cy + 6}" text-anchor="middle" fill="#fff" font-size="16" font-weight="900">${atom.el}</text>`);
    if (fc !== 0) {
      const qTxt = (Math.abs(fc) > 1 ? Math.abs(fc) : '') + (fc > 0 ? '+' : '−');
      out.push(`<circle cx="${cx + 22}" cy="${cy - 20}" r="12" fill="${fc > 0 ? '#dc2626' : '#2563eb'}" stroke="#fff" stroke-width="1.5"/>`);
      out.push(`<text x="${cx + 22}" y="${cy - 16}" text-anchor="middle" fill="#fff" font-size="11" font-weight="900">${qTxt}</text>`);
    }
    return `<svg viewBox="0 0 260 192" style="width:100%;max-width:260px;height:184px;display:block;margin:0 auto;">${out.join('')}</svg>`;
  }

  function renderSigmaPiSVG(ord, twist) {
    const isPaper = document.body.classList.contains('paper-theme');
    const txt = isPaper ? '#0f172a' : '#f8fafc';
    const overlap = Math.cos((twist * Math.PI) / 180);
    const broken = ord >= 2 && twist > 25;
    const piAlpha = Math.max(0.08, Math.abs(overlap) * 0.55);
    const rShift = Math.sin((twist * Math.PI) / 180) * 26;

    return `<svg viewBox="0 0 340 175" style="width:100%;max-width:360px;height:172px;display:block;margin:0 auto;">
      ${ord >= 2 ? `
        <rect x="92" y="28" width="156" height="24" rx="12" fill="rgba(168,85,247,${piAlpha.toFixed(2)})" stroke="#c084fc" stroke-dasharray="${broken ? '4 4' : 'none'}"/>
        <rect x="92" y="122" width="156" height="24" rx="12" fill="rgba(168,85,247,${piAlpha.toFixed(2)})" stroke="#c084fc" stroke-dasharray="${broken ? '4 4' : 'none'}"/>
        <text x="170" y="44" text-anchor="middle" fill="#e9d5ff" font-size="10.5" font-weight="800">${broken ? '💥 π Bond Broken!' : 'π Overlap (Above & Below)'}</text>
      ` : ''}
      ${ord === 3 ? `<ellipse cx="170" cy="88" rx="74" ry="30" fill="none" stroke="#f97316" stroke-width="2" stroke-dasharray="5 3"/>` : ''}
      <ellipse cx="170" cy="88" rx="66" ry="14" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="2"/>
      <text x="170" y="92" text-anchor="middle" fill="${txt}" font-size="11" font-weight="900">σ Bond (Head-On)</text>
      <circle cx="96" cy="88" r="18" fill="#15803d" stroke="#86efac" stroke-width="2"/>
      <text x="96" y="93" text-anchor="middle" fill="#fff" font-size="14" font-weight="900">C</text>
      <circle cx="244" cy="88" r="18" fill="#15803d" stroke="#86efac" stroke-width="2"/>
      <text x="244" y="93" text-anchor="middle" fill="#fff" font-size="14" font-weight="900">C</text>
      <line x1="244" y1="70" x2="${(244 + rShift).toFixed(1)}" y2="38" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="${(244 + rShift).toFixed(1)}" cy="36" r="6" fill="#fbbf24"/>
      <text x="170" y="166" text-anchor="middle" fill="${broken ? '#f87171' : '#34d399'}" font-size="11" font-weight="800">
        Twist Angle: ${twist}° • ${ord === 1 ? 'Free Spin ✓' : broken ? 'Energy Penalty: +' + Math.round((1 - Math.abs(overlap)) * 264) + ' kJ/mol!' : 'Locked Flat (0°)'}
      </text>
    </svg>`;
  }

  function render() {
    if (!screenEl) return;
    stop3DLoop();
    let body = '';

    if (bState.subTab === 'vsepr') {
      const key = `${bState.bp}-${bState.lp}`;
      const shape = VSEPR_TABLE[key] || VSEPR_TABLE['4-0'];
      const sn = bState.bp + bState.lp;
      const axFormula = `AX${bState.bp}${bState.lp > 0 ? 'E' + (bState.lp > 1 ? bState.lp : '') : ''}`;

      body = `
        <div class="pt-detail-grid">
          <div class="bohr-card" style="gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:6px;">
              <span class="card-title">🌐 VSEPR ${bState.vseprView.toUpperCase()} Model</span>
              <div style="display:flex;gap:4px;align-items:center;">
                <button type="button" class="btn xs ${bState.vseprView === '2d' ? 'active primary' : ''}" data-vdim="2d">2D</button>
                <button type="button" class="btn xs ${bState.vseprView === '3d' ? 'active purple' : ''}" data-vdim="3d">🧊 3D</button>
                ${bState.vseprView === '3d' ? `<button type="button" class="btn xs ${bState.autoSpin ? 'active' : ''}" id="vseprSpinBtn">↻</button>` : ''}
                <button type="button" class="vh-info-btn" data-binfo="vsepr" title="Explain VSEPR">i</button>
              </div>
            </div>
            ${bState.vseprView === '3d'
              ? '<canvas id="vsepr3dCanvas" style="width:100%;max-width:340px;height:204px;border-radius:10px;border:1.5px solid var(--ui-border);display:block;margin:0 auto;cursor:grab;"></canvas>'
              : renderVsepr2DSVG(bState.bp, bState.lp)}
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
              <span class="btn xs" style="pointer-events:none;">Bonds (X): <b>${bState.bp}</b></span>
              <button type="button" class="btn xs" data-vstep="bp:-1">−</button>
              <button type="button" class="btn xs" data-vstep="bp:1">+</button>
              <span class="btn xs amber" style="pointer-events:none;">Lone Pairs (E): <b>${bState.lp}</b></span>
              <button type="button" class="btn xs" data-vstep="lp:-1">−</button>
              <button type="button" class="btn xs" data-vstep="lp:1">+</button>
            </div>
          </div>

          <div class="pt-info-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <div>
                <h3 style="margin:0;font-size:17px;">${shape.name} <span class="th-lbl">• ${shape.th}</span></h3>
                <span class="fg-pill" style="margin-top:4px;">${axFormula} • Steric # = ${sn}</span>
              </div>
              ${shape.open ? `<button type="button" class="btn xs emerald" data-bopen="${shape.open}">🛠️ Open in Lab</button>` : ''}
            </div>
            <div class="math-grid">
              <div class="stat-tile"><span class="stat-k">Hybridization</span><span class="stat-v ok">${shape.hyb}</span></div>
              <div class="stat-tile"><span class="stat-k">Bond Angle</span><span class="stat-v">${shape.angle}</span></div>
              <div class="stat-tile"><span class="stat-k">Examples</span><span class="stat-v" style="font-size:11px;">${shape.ex}</span></div>
            </div>
            <p style="margin:0;font-size:12.5px;line-height:1.45;">💡 ${shape.short}</p>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;">
              ${VSEPR_PRESETS.map(([lbl, bp, lp]) => `<button type="button" class="btn xs ${bState.bp === bp && bState.lp === lp ? 'active' : ''}" data-vpre="${bp}:${lp}">${lbl}</button>`).join('')}
            </div>
          </div>
        </div>`;
    } else if (bState.subTab === 'fc') {
      const atom = FC_ATOMS.find((a) => a.el === bState.fcEl) || FC_ATOMS[1];
      const fc = atom.v - 2 * bState.fcLP - bState.fcB;
      const eTotal = 2 * bState.fcLP + 2 * bState.fcB;
      const octMsg = eTotal === 8 ? '✓ Complete Octet (8 e⁻)' : eTotal < 8 ? `⚠️ Electron Deficient (${eTotal} e⁻)` : `⚡ Expanded Octet (${eTotal} e⁻)`;

      body = `
        <div class="pt-detail-grid">
          <div class="bohr-card">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
              <span class="card-title">⚡ Formal Charge Visual</span>
              <button type="button" class="vh-info-btn" data-binfo="fc" title="Explain Formal Charge">i</button>
            </div>
            ${renderFormalChargeSVG(atom, bState.fcB, bState.fcLP)}
            <span class="hint-text">FC = ${atom.v} − 2(${bState.fcLP}) − ${bState.fcB} = <b style="color:var(--accent);">${fc > 0 ? '+' + fc : fc}</b></span>
          </div>

          <div class="pt-info-card">
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${FC_ATOMS.map((a) => `<button type="button" class="btn xs ${a.el === atom.el ? 'active primary' : ''}" data-fcel="${a.el}">${a.el} (V=${a.v})</button>`).join('')}
            </div>
            <div class="bond-lab-grid">
              <label class="formula-box"><span class="formula-label">Bonds (B): <b>${bState.fcB}</b></span><input type="range" min="0" max="6" value="${bState.fcB}" id="fcBSlider"/></label>
              <label class="formula-box"><span class="formula-label">Lone Pairs (LP): <b>${bState.fcLP}</b></span><input type="range" min="0" max="4" value="${bState.fcLP}" id="fcLPSlider"/></label>
            </div>
            <div class="math-grid">
              <div class="stat-tile"><span class="stat-k">Formal Charge</span><span class="stat-v ${fc === 0 ? 'ok' : 'warn'}">${fc > 0 ? '+' + fc : fc}</span></div>
              <div class="stat-tile"><span class="stat-k">Octet Check</span><span class="stat-v" style="font-size:11px;">${octMsg}</span></div>
              <div class="stat-tile"><span class="stat-k">Formula</span><span class="stat-v" style="font-size:11px;">V − 2LP − B</span></div>
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${FC_PRESETS.map((pr, i) => `<button type="button" class="btn xs" data-fcpre="${i}">${pr.lbl}</button>`).join('')}
            </div>
          </div>
        </div>`;
    } else {
      const m = SIGMA_MODES.find((x) => x.id === bState.bondOrd) || SIGMA_MODES[1];
      body = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">🔄 σ vs. π Bonds &amp; Rotational Barrier</span>
            <div style="display:flex;gap:5px;align-items:center;">
              ${SIGMA_MODES.map((sm) => `<button type="button" class="btn xs ${sm.id === bState.bondOrd ? 'active primary' : ''}" data-sbord="${sm.id}">${sm.name.split(' ')[0]}</button>`).join('')}
              <button type="button" class="vh-info-btn" data-binfo="sigma" title="Explain σ vs π">i</button>
            </div>
          </div>
          ${renderSigmaPiSVG(bState.bondOrd, bState.twistDeg)}
          <label class="formula-box">
            <span class="formula-label">Twist Right Carbon (${bState.twistDeg}°)</span>
            <input type="range" min="0" max="90" value="${bState.twistDeg}" id="sigmaTwistSlider"/>
          </label>
          <div class="math-grid">
            <div class="stat-tile"><span class="stat-k">Composition</span><span class="stat-v ok">${m.sigma}σ + ${m.pi}π</span></div>
            <div class="stat-tile"><span class="stat-k">Length / Energy</span><span class="stat-v" style="font-size:11.5px;">${m.len} • ${m.energy}</span></div>
            <div class="stat-tile"><span class="stat-k">Rotation</span><span class="stat-v ${bState.bondOrd === 2 ? 'warn' : 'ok'}" style="font-size:11px;">${m.rot}</span></div>
          </div>
          <p style="margin:0;font-size:12.5px;">💡 ${m.short}</p>
        </div>`;
    }

    screenEl.innerHTML = `
      <div class="pt-subtabs">
        <div class="pt-tab-group">
          <button type="button" class="btn sm ${bState.subTab === 'vsepr' ? 'active' : ''}" data-btab="vsepr">🌐 VSEPR 2D/3D</button>
          <button type="button" class="btn sm ${bState.subTab === 'fc' ? 'active' : ''}" data-btab="fc">⚡ Formal Charge</button>
          <button type="button" class="btn sm ${bState.subTab === 'sigma' ? 'active' : ''}" data-btab="sigma">🔄 σ vs. π Rotation</button>
        </div>
      </div>
      ${body}`;

    if (bState.subTab === 'vsepr' && bState.vseprView === '3d') bind3DCanvas();
  }

  function mount() {
    if (!global.ChemSubjects) return;
    screenEl = global.ChemSubjects.register({
      id: 'bonding',
      order: 20,
      icon: '🔗',
      label: 'Bonding & VSEPR',
      th: 'พันธะและรูปร่าง',
      render,
      onHide: stop3DLoop
    });
    if (!screenEl) return;

    screenEl.addEventListener('click', (ev) => {
      const infoBtn = ev.target.closest('[data-binfo]');
      if (infoBtn && global.ChemInfoPop) {
        const k = infoBtn.dataset.binfo;
        if (k === 'vsepr') {
          const shape = VSEPR_TABLE[`${bState.bp}-${bState.lp}`] || VSEPR_TABLE['4-0'];
          global.ChemInfoPop.show(infoBtn, `VSEPR: ${shape.name}`, `${shape.info}<br><br><b>Tip:</b> Repulsion order is <b>LP–LP &gt; LP–BP &gt; BP–BP</b>.`);
        } else if (k === 'fc') {
          global.ChemInfoPop.show(infoBtn, 'Formal Charge Formula', '<b>FC = Valence e⁻ − 2(Lone Pairs) − Bonds</b>.<br>Neutral organic atoms prefer <b>FC = 0</b> (C: 4 bonds, N: 3 bonds + 1 LP, O: 2 bonds + 2 LP). Non-zero formal charges pinpoint reactive acidic, basic, or nucleophilic sites!');
        } else {
          const m = SIGMA_MODES.find((x) => x.id === bState.bondOrd) || SIGMA_MODES[1];
          global.ChemInfoPop.show(infoBtn, m.name, m.info);
        }
        return;
      }

      const tab = ev.target.closest('[data-btab]');
      if (tab) {
        bState.subTab = tab.dataset.btab;
        bState.tabsVisited.add(bState.subTab);
        global.ChemSubjects.awardStar('bonding', bState.tabsVisited.size);
        render(); return;
      }
      const dim = ev.target.closest('[data-vdim]');
      if (dim) { bState.vseprView = dim.dataset.vdim; render(); return; }
      if (ev.target.id === 'vseprSpinBtn') { bState.autoSpin = !bState.autoSpin; render(); return; }
      const pre = ev.target.closest('[data-vpre]');
      if (pre) {
        const [bp, lp] = pre.dataset.vpre.split(':').map(Number);
        bState.bp = bp; bState.lp = lp;
        global.ChemSubjects.bumpMission('explore', 1);
        render(); return;
      }
      const step = ev.target.closest('[data-vstep]');
      if (step) {
        const [field, d] = step.dataset.vstep.split(':');
        const nextBP = field === 'bp' ? bState.bp + Number(d) : bState.bp;
        const nextLP = field === 'lp' ? bState.lp + Number(d) : bState.lp;
        if (VSEPR_TABLE[`${nextBP}-${nextLP}`]) { bState.bp = nextBP; bState.lp = nextLP; render(); }
        return;
      }
      const openBtn = ev.target.closest('[data-bopen]');
      if (openBtn) { global.ChemSubjects.openInOrganicBuilder(openBtn.dataset.bopen); return; }
      const fcEl = ev.target.closest('[data-fcel]');
      if (fcEl) {
        const a = FC_ATOMS.find((x) => x.el === fcEl.dataset.fcel);
        if (a) { bState.fcEl = a.el; bState.fcB = a.defB; bState.fcLP = a.defLP; render(); }
        return;
      }
      const fcPre = ev.target.closest('[data-fcpre]');
      if (fcPre) {
        const p = FC_PRESETS[Number(fcPre.dataset.fcpre)];
        if (p) { bState.fcEl = p.el; bState.fcB = p.b; bState.fcLP = p.lp; render(); }
        return;
      }
      const sb = ev.target.closest('[data-sbord]');
      if (sb) { bState.bondOrd = Number(sb.dataset.sbord); bState.twistDeg = 0; render(); }
    });

    screenEl.addEventListener('input', (ev) => {
      if (ev.target.id === 'fcBSlider') { bState.fcB = Number(ev.target.value); render(); }
      else if (ev.target.id === 'fcLPSlider') { bState.fcLP = Number(ev.target.value); render(); }
      else if (ev.target.id === 'sigmaTwistSlider') { bState.twistDeg = Number(ev.target.value); render(); }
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

  global.ChemBondingVSEPR = { version: '2.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);