/**
 * quiz_pads.js v1.2 — Interactive Drawing Pads for Quiz Mode (Hex Skeletal + Lewis Group Grid)
 * Upgrades in v1.2:
 *  - Fixed normalizeGroupLabel() bug that uppercased Cl/Br into CL/BR
 *  - Added Paper/Dark theme adaptation, magnetic neighbor snap & disconnected-fragment feedback on Hex Pad
 *  - Expanded Lewis group parser (SO3H, COCl/COBr, COOCH3/COOC2H5, OCOCH3, SH, BF3, BeCl2, SO2, HCN)
 *  - Fixed C≡O live valence badge + added rAF-throttled 60 FPS touch dragging & null-safe DOM guards
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const toSub = (n) => (global.ChemRender ? global.ChemRender.toSubscript(n) : String(n));
  const valMap = () => (global.ChemQuizData ? global.ChemQuizData.VALENCE_MAP : { H:1, Li:1, Be:2, B:3, C:4, N:3, O:2, Cl:1, Br:1, F:1, I:1, S:2, P:3, Si:4 });
  const elCI = () => (global.ChemQuizData ? global.ChemQuizData.EL_CI : { h:'H', li:'Li', be:'Be', b:'B', c:'C', n:'N', o:'O', cl:'Cl', br:'Br', f:'F', i:'I', s:'S', p:'P', si:'Si' });
  const pulseHaptic = (ms = 10) => { if (global.ChemFunUX && global.ChemFunUX.haptic) global.ChemFunUX.haptic(ms); };

  const padState = {
    hexDots: [], hexAdjMap: new Map(), hexNodes: new Map(), hexEdges: new Map(),
    hexTool: 'BOND', hexDragFrom: null, hexDragPt: null, hexDragSnapId: null, hexUndo: [],
    lewRows: 5, lewCols: 7, lewNodes: new Map(), lewEdges: new Map(), lewNextId: 1,
    lewTool: 'TYPE', lewDragFrom: null, lewDragStart: null, lewDragPt: null,
    lewDragMoved: false, lewDragNode: null, lewDragSnap: null,
    lewEditCell: null, lewAutoBondFromId: null, lewUndo: []
  };

  function ptSegDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    if (!l2) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function injectPadStyles() {
    if (document.getElementById('quizPadsSmoothCSS')) return;
    const st = document.createElement('style');
    st.id = 'quizPadsSmoothCSS';
    st.textContent = `
      .lew-quick-chips {
        display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px;
        max-width: 248px; justify-content: center;
      }
      .lew-qchip {
        padding: 3px 7px; border-radius: 6px; font-size: 11px; font-weight: 800;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        background: rgba(30, 41, 59, 0.95); color: #e2e8f0;
        border: 1px solid rgba(148, 163, 184, 0.45); cursor: pointer;
        line-height: 1.25; transition: transform .1s ease, background .15s ease;
      }
      .lew-qchip:hover { background: rgba(56, 189, 248, 0.25); border-color: #38bdf8; transform: translateY(-1px); }
      .lew-qchip.del { color: #fca5a5; border-color: rgba(248, 113, 113, 0.55); background: rgba(127, 29, 29, 0.45); }
      body.paper-theme .lew-qchip { background: #ffffff; color: #0f172a; border-color: rgba(15, 23, 42, 0.28); }
      body.paper-theme .lew-qchip:hover { background: #e0f2fe; border-color: #0284c7; }
      body.paper-theme .lew-qchip.del { color: #b91c1c; background: #fee2e2; border-color: rgba(220, 38, 38, 0.45); }
      .lew-quick-hint { font-size: 10px; color: #94a3b8; margin-top: 4px; text-align: center; }
      body.paper-theme .lew-quick-hint { color: #475569; }
    `;
    document.head.appendChild(st);
  }

  /* =========================================================================
   * 1. HEXAGONAL DOT-GRID SKELETAL PAD (THEME-AWARE + MAGNETIC SNAP)
   * ========================================================================= */
  const HEX_W = 680, HEX_H = 300;

  function initHexLattice() {
    padState.hexDots = [];
    padState.hexAdjMap = new Map();
    const L = 40, dx = L * Math.sqrt(3) / 2, dy = L * 0.5, cols = 17, rows = 7;
    const ox = (HEX_W - (cols - 1) * dx) / 2, oy = (HEX_H - (rows - 1) * L) / 2;
    let id = 0;
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const x = ox + c * dx, y = oy + r * L + (c % 2 === 1 ? dy : 0);
      if (y < 16 || y > HEX_H - 16) continue;
      padState.hexDots.push({ id, x, y, r, c });
      padState.hexAdjMap.set(id, new Set());
      id++;
    }
    for (let i = 0; i < padState.hexDots.length; i++) for (let j = i + 1; j < padState.hexDots.length; j++) {
      const d = Math.hypot(padState.hexDots[i].x - padState.hexDots[j].x, padState.hexDots[i].y - padState.hexDots[j].y);
      if (d > L * 0.85 && d < L * 1.15) {
        padState.hexAdjMap.get(i).add(j);
        padState.hexAdjMap.get(j).add(i);
      }
    }
  }

  function hexClear() {
    padState.hexNodes.clear();
    padState.hexEdges.clear();
    padState.hexUndo = [];
    padState.hexDragFrom = null;
    padState.hexDragPt = null;
    padState.hexDragSnapId = null;
    renderHexPad();
  }
  function hexPushUndo() {
    padState.hexUndo.push({
      nodes: [...padState.hexNodes.entries()].map(([k, v]) => [k, { ...v }]),
      edges: [...padState.hexEdges.entries()].map(([k, v]) => [k, { ...v }])
    });
    if (padState.hexUndo.length > 30) padState.hexUndo.shift();
  }
  function hexDoUndo() {
    const s = padState.hexUndo.pop();
    if (!s) return;
    padState.hexNodes = new Map(s.nodes);
    padState.hexEdges = new Map(s.edges);
    renderHexPad();
  }

  function renderHexPad() {
    const svg = $('qHexSvg');
    if (!svg) return;
    const isPaper = document.body.classList.contains('paper-theme');
    svg.dataset.chemTheme = isPaper ? 'paper' : 'dark';

    const latStroke = isPaper ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.08)';
    const dotIdle = isPaper ? 'rgba(71,85,105,0.34)' : 'rgba(148,163,184,0.38)';
    const dotActive = isPaper ? 'rgba(21,128,61,0.72)' : 'rgba(74,222,128,0.68)';
    const bond1Col = isPaper ? '#0f172a' : '#f8fafc';
    const badgeFill = isPaper ? '#ffffff' : '#05070c';

    const parts = [`<g stroke="${latStroke}" stroke-width="1">`];
    for (const dot of padState.hexDots) {
      for (const nbId of padState.hexAdjMap.get(dot.id)) {
        if (nbId > dot.id) {
          const nb = padState.hexDots[nbId];
          parts.push(`<line x1="${dot.x.toFixed(1)}" y1="${dot.y.toFixed(1)}" x2="${nb.x.toFixed(1)}" y2="${nb.y.toFixed(1)}"/>`);
        }
      }
    }
    parts.push('</g><g>');
    for (const d of padState.hexDots) {
      const has = padState.hexNodes.has(d.id);
      const isSnap = padState.hexDragSnapId === d.id;
      if (isSnap) {
        parts.push(`<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="9" fill="rgba(16,185,129,0.22)" stroke="#10b981" stroke-width="2"/>`);
      }
      parts.push(`<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${has ? 4.2 : 2.6}" fill="${has ? dotActive : dotIdle}"/>`);
    }
    parts.push('</g><g>');
    for (const e of padState.hexEdges.values()) {
      const a = padState.hexDots[e.a], b = padState.hexDots[e.b];
      if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const col = e.order === 1 ? bond1Col : e.order === 2 ? '#3b82f6' : '#f97316';
      for (const o of (e.order === 1 ? [0] : e.order === 2 ? [-3.4, 3.4] : [-5.4, 0, 5.4])) {
        parts.push(`<line x1="${(a.x + nx * o).toFixed(1)}" y1="${(a.y + ny * o).toFixed(1)}" x2="${(b.x + nx * o).toFixed(1)}" y2="${(b.y + ny * o).toFixed(1)}" stroke="${col}" stroke-width="${e.order === 1 ? 3 : 2.5}" stroke-linecap="round"/>`);
      }
    }
    parts.push('</g>');

    if (padState.hexDragFrom !== null && padState.hexDragPt) {
      const a = padState.hexDots[padState.hexDragFrom];
      const snapDot = padState.hexDragSnapId !== null ? padState.hexDots[padState.hexDragSnapId] : null;
      const tx = snapDot ? snapDot.x : padState.hexDragPt.x;
      const ty = snapDot ? snapDot.y : padState.hexDragPt.y;
      parts.push(`<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${snapDot ? '#10b981' : '#38bdf8'}" stroke-width="3.2" stroke-dasharray="${snapDot ? 'none' : '6 4'}" stroke-linecap="round"/>`);
    }

    const colOf = isPaper
      ? { O:'#dc2626', N:'#a16207', Cl:'#0f766e', Br:'#c2410c', F:'#0f766e', S:'#b45309', I:'#7e22ce', P:'#c2410c', H:'#1d4ed8' }
      : { O:'#f8fafc', N:'#facc15', Cl:'#2dd4bf', Br:'#fb923c', F:'#2dd4bf', S:'#fbbf24', I:'#d8b4fe', P:'#fdba74', H:'#60a5fa' };
    parts.push('<g>');
    for (const [dotId, info] of padState.hexNodes.entries()) {
      if (info.el === 'C') continue;
      const d = padState.hexDots[dotId], lbl = info.el, w = Math.max(20, lbl.length * 8.5 + 8);
      const cCol = colOf[lbl] || (isPaper ? '#0284c7' : '#38bdf8');
      parts.push(`<rect x="${(d.x - w / 2).toFixed(1)}" y="${(d.y - 10).toFixed(1)}" width="${w.toFixed(1)}" height="20" rx="6" fill="${badgeFill}" stroke="${cCol}" stroke-width="1.5"/><text x="${d.x.toFixed(1)}" y="${(d.y + 4.5).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="${cCol}">${lbl}</text>`);
    }
    parts.push('</g>');
    svg.innerHTML = parts.join('');
  }

  function hexSvgPt(svg, ev) {
    const r = svg.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * (HEX_W / (r.width || 1)), y: (ev.clientY - r.top) * (HEX_H / (r.height || 1)) };
  }
  function findNearestHexDot(pt, maxR = 20) {
    let best = null, bd = maxR;
    for (const d of padState.hexDots) {
      const dist = Math.hypot(d.x - pt.x, d.y - pt.y);
      if (dist < bd) { bd = dist; best = d; }
    }
    return best;
  }
  function hitHexBond(pt) {
    let best = null, bd = 12;
    for (const [k, e] of padState.hexEdges.entries()) {
      const a = padState.hexDots[e.a], b = padState.hexDots[e.b];
      if (!a || !b) continue;
      const d = ptSegDist(pt.x, pt.y, a.x, a.y, b.x, b.y);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  function syncHexToolBtns() {
    document.querySelectorAll('#qHexTools [data-htool]').forEach((b) => b.classList.toggle('active', b.dataset.htool === padState.hexTool));
    const lbl = $('qHexActiveLbl');
    if (lbl) {
      lbl.textContent = padState.hexTool === 'BOND'
        ? 'Drag dot→dot (or tap bond for = / ≡)'
        : padState.hexTool === 'ERASE'
          ? 'Tap dot or bond to erase'
          : `Tap any hex dot to stamp "${padState.hexTool}"`;
    }
  }

  function evaluateHex() {
    if (!padState.hexNodes.size || !global.ChemRender || !global.ChemRender.analyzeLayout) return null;
    const vMap = valMap(), idMap = new Map(), nodes = [], edges = [];
    for (const [dotId, info] of padState.hexNodes.entries()) {
      const nid = nodes.length;
      idMap.set(dotId, nid);
      const d = padState.hexDots[dotId];
      nodes.push({ id: nid, r: d.r, c: d.c, el: info.el, valence: vMap[info.el] ?? 4, charge: 0 });
    }
    for (const e of padState.hexEdges.values()) {
      if (idMap.has(e.a) && idMap.has(e.b)) edges.push([idMap.get(e.a), idMap.get(e.b), e.order]);
    }
    // Recognize C≡O (carbon monoxide) before filling implicit H's
    if (nodes.length === 2 && edges.length === 1 && edges[0][2] === 3) {
      const els = new Set([nodes[0].el, nodes[1].el]);
      if (els.has('C') && els.has('O')) {
        nodes.forEach((n) => {
          if (n.el === 'C') { n.valence = 3; n.charge = -1; }
          else if (n.el === 'O') { n.valence = 3; n.charge = 1; }
        });
      }
    }
    const snap = nodes.length;
    for (let i = 0; i < snap; i++) {
      if (nodes[i].el === 'H') continue;
      const used = edges.reduce((s, [a, b, o]) => s + ((a === i || b === i) ? o : 0), 0);
      let rem = nodes[i].valence - used;
      if (rem < 0) return { error: `${nodes[i].el} has too many bonds (${used} > ${nodes[i].valence})!`, close: true };
      while (rem-- > 0) {
        const hid = nodes.length;
        nodes.push({ id: hid, r: nodes[i].r, c: nodes[i].c, el: 'H', valence: 1, charge: 0 });
        edges.push([i, hid, 1]);
      }
    }
    const info = global.ChemRender.analyzeLayout({ nodes, edges });
    if (!info.connected) {
      return { error: `Draw one connected molecule (${info.components} separate fragments right now)!`, close: true };
    }
    const getN = (id) => info.nodes.find((n) => n.id === id);
    return {
      info,
      name: global.ChemNomenclature ? global.ChemNomenclature.commonName(info, getN) : '',
      formula: global.ChemNomenclature ? global.ChemNomenclature.molecularFormula(info.nodes) : ''
    };
  }

  /* =========================================================================
   * 2. SMOOTH LEWIS GROUP GRID (CH3, H3C, CH2, COOH, OH… & DRAG TO CHAIN)
   * ========================================================================= */
  const LEW_W = 680, LEW_H = 290;
  function lewCellXY(r, c) {
    const padX = 56, padY = 40;
    const sx = (LEW_W - padX * 2) / (padState.lewCols - 1);
    const sy = (LEW_H - padY * 2) / (padState.lewRows - 1);
    return { x: padX + c * sx, y: padY + r * sy };
  }
  function lewClear() {
    padState.lewNodes.clear();
    padState.lewEdges.clear();
    padState.lewUndo = [];
    padState.lewDragFrom = null;
    padState.lewDragPt = null;
    padState.lewDragSnap = null;
    padState.lewAutoBondFromId = null;
    hideLewInput();
    renderLewisGrid();
  }
  function lewPushUndo() {
    padState.lewUndo.push({
      nodes: [...padState.lewNodes.entries()].map(([k, v]) => [k, { ...v }]),
      edges: [...padState.lewEdges.entries()].map(([k, v]) => [k, { ...v }])
    });
    if (padState.lewUndo.length > 30) padState.lewUndo.shift();
  }
  function lewDoUndo() {
    const s = padState.lewUndo.pop();
    if (!s) return;
    padState.lewNodes = new Map(s.nodes);
    padState.lewEdges = new Map(s.edges);
    hideLewInput();
    renderLewisGrid();
  }

  function hideLewInput() {
    const w = $('qLewInline');
    if (w) w.classList.remove('show');
    padState.lewEditCell = null;
    padState.lewAutoBondFromId = null;
  }

  function ensureLewQuickChips() {
    const wrap = $('qLewInline');
    if (!wrap || wrap.querySelector('.lew-quick-chips')) return;
    const chips = [
      { v:'CH3', t:'CH₃' }, { v:'CH2', t:'CH₂' }, { v:'CH', t:'CH' }, { v:'C', t:'C' }, { v:'H', t:'H' },
      { v:'OH', t:'OH' }, { v:'O', t:'O' }, { v:'COOH', t:'COOH' }, { v:'NH2', t:'NH₂' }, { v:'Cl', t:'Cl' },
      { v:'__DEL__', t:'🗑️', cls:'del' }
    ];
    const bar = document.createElement('div');
    bar.className = 'lew-quick-chips';
    bar.innerHTML = chips.map((ch) => `<button type="button" class="lew-qchip ${ch.cls || ''}" data-qchip="${ch.v}">${ch.t}</button>`).join('');
    const hint = document.createElement('div');
    hint.className = 'lew-quick-hint';
    hint.textContent = 'Enter = Save • Tab = Next box & bond • Drag box→dot = Connect';
    wrap.appendChild(bar);
    wrap.appendChild(hint);

    bar.addEventListener('pointerdown', (ev) => {
      const btn = ev.target.closest('[data-qchip]');
      if (!btn) return;
      ev.preventDefault();
      const val = btn.dataset.qchip;
      const inp = $('qLewInput');
      if (val === '__DEL__') {
        if (inp) inp.value = '';
        commitLewInput({ keepFocus: false });
      } else {
        if (inp) inp.value = val;
        commitLewInput({ keepFocus: false });
      }
    });
  }

  function openLewInput(r, c, existing = null, opts = {}) {
    const svg = $('qLewSvg'), wrap = $('qLewInline'), inp = $('qLewInput');
    if (!svg || !wrap || !inp) return;
    ensureLewQuickChips();
    padState.lewEditCell = { r, c };
    padState.lewAutoBondFromId = opts.autoBondFromId ?? null;

    const xy = lewCellXY(r, c), rect = svg.getBoundingClientRect();
    const rawLeft = (xy.x / LEW_W) * rect.width;
    const rawTop = (xy.y / LEW_H) * rect.height;
    const clampedLeft = Math.max(132, Math.min(Math.max(132, rect.width - 132), rawLeft));
    const clampedTop = Math.max(46, Math.min(Math.max(46, rect.height - 96), rawTop));

    wrap.style.left = `${clampedLeft}px`;
    wrap.style.top = `${clampedTop}px`;
    wrap.classList.add('show');
    inp.value = opts.prefill !== undefined ? opts.prefill : (existing ? existing.label : '');
    setTimeout(() => { inp.focus(); inp.select(); }, 15);
  }

  function syncLewToolBtns() {
    document.querySelectorAll('#qLewTools [data-ltool]').forEach((b) => b.classList.toggle('active', b.dataset.ltool === padState.lewTool));
  }

  function expandGroupSpec(rawLabel) {
    const s = String(rawLabel || '').trim()
      .replace(/[₀-₉]/g, (c) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c)))
      .replace(/\s+/g, '');
    if (!s) return null;
    const u = s.toUpperCase(), vMap = valMap(), ci = elCI();

    // Common multi-atom functional groups & Pre-Organic small molecules
    if (u === 'COOH' || u === 'HOOC') return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'O',v:2,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,2],[0,2,1],[2,3,1]], anchor:0 };
    if (u === 'SO3H' || u === 'HO3S') return { atoms:[{el:'S',v:6,q:0},{el:'O',v:2,q:0},{el:'O',v:2,q:0},{el:'O',v:2,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,2],[0,2,2],[0,3,1],[3,4,1]], anchor:0 };
    if (u === 'COOCH3' || u === 'COOME') return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'O',v:2,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,2],[0,2,1],[2,3,1],[3,4,1],[3,5,1],[3,6,1]], anchor:0 };
    if (u === 'COOC2H5' || u === 'COOCH2CH3' || u === 'COOET') {
      return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'O',v:2,q:0},{el:'C',v:4,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,2],[0,2,1],[2,3,1],[3,4,1],[3,5,1],[3,6,1],[4,7,1],[4,8,1],[4,9,1]], anchor:0 };
    }
    if (u === 'OCOCH3' || u === 'OAC') return { atoms:[{el:'O',v:2,q:0},{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[1,2,2],[1,3,1],[3,4,1],[3,5,1],[3,6,1]], anchor:0 };
    if (u === 'COCL' || u === 'COBR' || u === 'COF' || u === 'COI') {
      const hal = ci[u.slice(2).toLowerCase()];
      return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:hal,v:1,q:0}], bonds:[[0,1,2],[0,2,1]], anchor:0 };
    }
    if (u === 'COO' || u === 'OOC')   return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'O',v:2,q:0}], bonds:[[0,1,2],[0,2,1]], anchor:0 };
    if (u === 'CO2' || u === 'OCO')   return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'O',v:2,q:0}], bonds:[[0,1,2],[0,2,2]], anchor:0 };
    if (u === 'SO2')                  return { atoms:[{el:'S',v:4,q:0},{el:'O',v:2,q:0},{el:'O',v:2,q:0}], bonds:[[0,1,2],[0,2,2]], anchor:0 };
    if (u === 'BF3')                  return { atoms:[{el:'B',v:3,q:0},{el:'F',v:1,q:0},{el:'F',v:1,q:0},{el:'F',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[0,3,1]], anchor:0 };
    if (u === 'BECL2')                return { atoms:[{el:'Be',v:2,q:0},{el:'Cl',v:1,q:0},{el:'Cl',v:1,q:0}], bonds:[[0,1,1],[0,2,1]], anchor:0 };
    if (u === 'HCN')                  return { atoms:[{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'N',v:3,q:0}], bonds:[[0,1,1],[0,2,3]], anchor:0 };
    if (u === 'CO' || u === 'OC')     return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0}], bonds:[[0,1,2]], anchor:0 };
    if (u === 'H2O2' || u === 'HOOH') return { atoms:[{el:'O',v:2,q:0},{el:'O',v:2,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[1,3,1]], anchor:0 };
    if (u === 'OOH' || u === 'HOO')   return { atoms:[{el:'O',v:2,q:0},{el:'O',v:2,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[1,2,1]], anchor:0 };
    if (u === 'CHO' || u === 'OHC')   return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,2],[0,2,1]], anchor:0 };
    if (u === 'CN' || u === 'NC')     return { atoms:[{el:'C',v:4,q:0},{el:'N',v:3,q:0}], bonds:[[0,1,3]], anchor:0 };
    if (u === 'NO2' || u === 'O2N')   return { atoms:[{el:'N',v:4,q:1},{el:'O',v:2,q:0},{el:'O',v:1,q:-1}], bonds:[[0,1,2],[0,2,1]], anchor:0 };
    if (u === 'CONH2' || u === 'H2NOC') return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'N',v:3,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,2],[0,2,1],[2,3,1],[2,4,1]], anchor:0 };
    if (u === 'OCH3' || u === 'H3CO' || u === 'CH3O' || u === 'OME') return { atoms:[{el:'O',v:2,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[1,2,1],[1,3,1],[1,4,1]], anchor:0 };
    if (u === 'SCH3' || u === 'CH3S') return { atoms:[{el:'S',v:2,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[1,2,1],[1,3,1],[1,4,1]], anchor:0 };
    if (u === 'OC2H5' || u === 'OCH2CH3' || u === 'C2H5O' || u === 'CH3CH2O' || u === 'OET') {
      return { atoms:[{el:'O',v:2,q:0},{el:'C',v:4,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[1,2,1],[1,3,1],[1,4,1],[2,5,1],[2,6,1],[2,7,1]], anchor:0 };
    }
    if (u === 'CH2OH' || u === 'HOCH2') return { atoms:[{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'O',v:2,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[0,3,1],[3,4,1]], anchor:0 };
    if (u === 'CH2NH2' || u === 'NH2CH2') return { atoms:[{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'N',v:3,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[0,3,1],[3,4,1],[3,5,1]], anchor:0 };
    if (u === 'NHCH3' || u === 'CH3NH') return { atoms:[{el:'N',v:3,q:0},{el:'H',v:1,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[2,3,1],[2,4,1],[2,5,1]], anchor:0 };
    if (u === 'N(CH3)2') return { atoms:[{el:'N',v:3,q:0},{el:'C',v:4,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[1,3,1],[1,4,1],[1,5,1],[2,6,1],[2,7,1],[2,8,1]], anchor:0 };
    if (u === 'C2H5' || u === 'CH2CH3' || u === 'CH3CH2' || u === 'ET') {
      return { atoms:[{el:'C',v:4,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[0,3,1],[1,4,1],[1,5,1],[1,6,1]], anchor:0 };
    }
    if (u === 'CH(CH3)2' || u === 'IPR') {
      return { atoms:[{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[2,3,1],[2,4,1],[2,5,1],[0,6,1],[6,7,1],[6,8,1],[6,9,1]], anchor:0 };
    }
    if (u === 'C(CH3)3' || u === 'TBU') {
      const atoms = [{el:'C',v:4,q:0}], bonds = [];
      for (let m = 0; m < 3; m++) {
        const ci0 = atoms.length; atoms.push({el:'C',v:4,q:0}); bonds.push([0, ci0, 1]);
        for (let h = 0; h < 3; h++) { const hi = atoms.length; atoms.push({el:'H',v:1,q:0}); bonds.push([ci0, hi, 1]); }
      }
      return { atoms, bonds, anchor: 0 };
    }
    if (u === 'C6H5' || u === 'PH') {
      const atoms = [], bonds = [];
      for (let i = 0; i < 6; i++) atoms.push({el:'C',v:4,q:0});
      for (let i = 0; i < 6; i++) bonds.push([i, (i + 1) % 6, i % 2 === 0 ? 2 : 1]);
      for (let i = 1; i < 6; i++) { const hi = atoms.length; atoms.push({el:'H',v:1,q:0}); bonds.push([i, hi, 1]); }
      return { atoms, bonds, anchor: 0 };
    }
    // Halomethyl groups: CH2Cl, CHCl2, CCl3, CF3, CCl4, CHCl3, etc.
    const mHal = s.match(/^C(?:H(\d*))?(Cl|Br|F|I)(\d*)$/i);
    if (mHal && ci[mHal[2].toLowerCase()]) {
      const hCnt = mHal[0].toLowerCase().includes('h') ? (mHal[1] ? Number(mHal[1]) : 1) : 0;
      const hal = ci[mHal[2].toLowerCase()], halCnt = mHal[3] ? Number(mHal[3]) : 1;
      if (hCnt + halCnt <= 4) {
        const atoms = [{el:'C',v:4,q:0}], bonds = [];
        for (let i = 0; i < hCnt; i++) { atoms.push({el:'H',v:1,q:0}); bonds.push([0, atoms.length - 1, 1]); }
        for (let i = 0; i < halCnt; i++) { atoms.push({el:hal,v:1,q:0}); bonds.push([0, atoms.length - 1, 1]); }
        return { atoms, bonds, anchor: 0 };
      }
    }
    // Standard XHn (e.g., CH3, CH2, CH, C, OH, NH2, SH, H, Cl, O, N, SiH4, BH3)
    const mFwd = s.match(/^([A-Za-z]{1,2})(?:H(\d*))?$/i);
    if (mFwd && ci[mFwd[1].toLowerCase()]) {
      const el = ci[mFwd[1].toLowerCase()];
      const hasH = mFwd[0].length > mFwd[1].length;
      const hCnt = hasH ? (mFwd[2] ? Number(mFwd[2]) : 1) : 0;
      const atoms = [{ el, v: vMap[el] || 1, q: 0 }], bonds = [];
      for (let i = 0; i < hCnt; i++) { atoms.push({el:'H',v:1,q:0}); bonds.push([0, i + 1, 1]); }
      return { atoms, bonds, anchor: 0 };
    }
    // Reversed HnX (e.g., H3C, H2C, HO, H2N, HS, H2O)
    const mRev = s.match(/^H(\d*)([A-Za-z]{1,2})$/i);
    if (mRev && ci[mRev[2].toLowerCase()]) {
      const el = ci[mRev[2].toLowerCase()];
      const hCnt = mRev[1] ? Number(mRev[1]) : 1;
      const atoms = [{ el, v: vMap[el] || 1, q: 0 }], bonds = [];
      for (let i = 0; i < hCnt; i++) { atoms.push({el:'H',v:1,q:0}); bonds.push([0, i + 1, 1]); }
      return { atoms, bonds, anchor: 0 };
    }
    return null;
  }

  function normalizeGroupLabel(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const low = s.toLowerCase();
    const ci = elCI();
    if (ci[low]) return ci[low];
    const EXACT_SHORTHAND = {
      ph:'Ph', ipr:'iPr', tbu:'tBu', et:'Et', ome:'OMe', oet:'OEt', oac:'OAc',
      coome:'COOMe', cooet:'COOEt', becl2:'BeCl2'
    };
    if (EXACT_SHORTHAND[low]) return EXACT_SHORTHAND[low];

    return s
      .toUpperCase()
      .replace(/CL/g, 'Cl')
      .replace(/BR/g, 'Br')
      .replace(/SI/g, 'Si')
      .replace(/AL/g, 'Al')
      .replace(/BE/g, 'Be')
      .replace(/NA/g, 'Na')
      .replace(/MG/g, 'Mg');
  }

  function commitLewInput(opts = {}) {
    if (!padState.lewEditCell) return true;
    const { r, c } = padState.lewEditCell;
    const inp = $('qLewInput');
    const rawInput = inp ? inp.value.trim() : '';
    const k = `${r},${c}`;

    if (!rawInput) {
      if (padState.lewNodes.has(k)) {
        lewPushUndo();
        const did = padState.lewNodes.get(k).id;
        padState.lewNodes.delete(k);
        for (const [ek, e] of padState.lewEdges.entries()) if (e.a === did || e.b === did) padState.lewEdges.delete(ek);
      }
      hideLewInput();
      renderLewisGrid();
      return true;
    }

    const clean = normalizeGroupLabel(rawInput);
    if (!expandGroupSpec(clean)) {
      if (!opts.silent) {
        const fb = $('qsFeedback');
        if (fb) { fb.textContent = `⚠️ Unknown group "${rawInput}" — try CH3, H3C, CH2, CH, C, H, OH, COOH, COCl, NH2, O, Cl`; fb.style.color = '#fca5a5'; }
      }
      return false;
    }

    lewPushUndo();
    let nodeId;
    if (padState.lewNodes.has(k)) {
      padState.lewNodes.get(k).label = clean;
      nodeId = padState.lewNodes.get(k).id;
    } else {
      nodeId = padState.lewNextId++;
      padState.lewNodes.set(k, { id: nodeId, r, c, label: clean });
    }

    // Auto-connect if arrived via Tab or drag-to-empty-dot
    if (padState.lewAutoBondFromId !== null && padState.lewAutoBondFromId !== nodeId) {
      const a = Math.min(padState.lewAutoBondFromId, nodeId);
      const b = Math.max(padState.lewAutoBondFromId, nodeId);
      const ek = `${a}-${b}`;
      if (!padState.lewEdges.has(ek)) padState.lewEdges.set(ek, { a, b, order: 1 });
    }

    hideLewInput();
    renderLewisGrid();
    pulseHaptic(8);

    if (opts.advanceRight) {
      const nc = c + 1;
      if (nc < padState.lewCols) {
        const nextExisting = padState.lewNodes.get(`${r},${nc}`) || null;
        openLewInput(r, nc, nextExisting, { autoBondFromId: nodeId });
      }
    }
    return true;
  }

  function isStandaloneCarbonMonoxide() {
    if (padState.lewNodes.size !== 2 || padState.lewEdges.size !== 1) return false;
    const edge = [...padState.lewEdges.values()][0];
    if (!edge || edge.order !== 3) return false;
    const lbls = new Set([...padState.lewNodes.values()].map((n) => n.label.toUpperCase()));
    return lbls.has('C') && lbls.has('O');
  }

  function getLewisNodeValenceStatus(gn) {
    if (isStandaloneCarbonMonoxide()) return { rem: 0, over: false, sat: true };
    const spec = expandGroupSpec(gn.label);
    if (!spec) return { rem: 0, over: false, sat: false };
    const anchor = spec.atoms[spec.anchor];
    let usedInternal = 0;
    for (const [a, b, o] of spec.bonds) {
      if (a === spec.anchor || b === spec.anchor) usedInternal += o;
    }
    let usedExternal = 0;
    for (const e of padState.lewEdges.values()) {
      if (e.a === gn.id || e.b === gn.id) usedExternal += e.order;
    }
    const rem = anchor.v - (usedInternal + usedExternal);
    return { rem, over: rem < 0, sat: rem === 0 };
  }

  function renderLewisGrid() {
    const svg = $('qLewSvg');
    if (!svg) return;
    const isPaper = document.body.classList.contains('paper-theme');
    svg.dataset.chemTheme = isPaper ? 'paper' : 'dark';
    const gridCol = isPaper ? 'rgba(15,23,42,0.14)' : 'rgba(148,163,184,0.14)';
    const parts = [`<g stroke="${gridCol}" stroke-width="1">`];
    for (let r = 0; r < padState.lewRows; r++) {
      const a = lewCellXY(r, 0), b = lewCellXY(r, padState.lewCols - 1);
      parts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`);
    }
    for (let c = 0; c < padState.lewCols; c++) {
      const a = lewCellXY(0, c), b = lewCellXY(padState.lewRows - 1, c);
      parts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`);
    }
    parts.push('</g>');

    const byId = new Map();
    for (const n of padState.lewNodes.values()) byId.set(n.id, n);

    for (let r = 0; r < padState.lewRows; r++) for (let c = 0; c < padState.lewCols; c++) {
      if (!padState.lewNodes.has(`${r},${c}`)) {
        const xy = lewCellXY(r, c);
        const isSnap = padState.lewDragSnap && padState.lewDragSnap.r === r && padState.lewDragSnap.c === c;
        parts.push(`<circle cx="${xy.x.toFixed(1)}" cy="${xy.y.toFixed(1)}" r="${isSnap ? 9.5 : 4.6}" fill="${isSnap ? 'rgba(56,189,248,0.32)' : 'rgba(56,189,248,0.22)'}" stroke="${isSnap ? '#38bdf8' : 'rgba(56,189,248,0.52)'}" stroke-width="${isSnap ? 2 : 1}"/>`);
      }
    }

    parts.push('<g>');
    for (const e of padState.lewEdges.values()) {
      const a = byId.get(e.a), b = byId.get(e.b);
      if (!a || !b) continue;
      const pa = lewCellXY(a.r, a.c), pb = lewCellXY(b.r, b.c), dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const col = e.order === 1 ? (isPaper ? '#1e293b' : '#e2e8f0') : e.order === 2 ? '#3b82f6' : '#f97316';
      for (const o of (e.order === 1 ? [0] : e.order === 2 ? [-3.8, 3.8] : [-6, 0, 6])) {
        parts.push(`<line x1="${(pa.x + nx * o).toFixed(1)}" y1="${(pa.y + ny * o).toFixed(1)}" x2="${(pb.x + nx * o).toFixed(1)}" y2="${(pb.y + ny * o).toFixed(1)}" stroke="${col}" stroke-width="3.2" stroke-linecap="round"/>`);
      }
    }
    parts.push('</g>');

    if (padState.lewDragFrom !== null && padState.lewDragMoved && padState.lewDragPt) {
      const a = byId.get(padState.lewDragFrom);
      if (a) {
        const pa = lewCellXY(a.r, a.c);
        const snapXY = padState.lewDragSnap ? lewCellXY(padState.lewDragSnap.r, padState.lewDragSnap.c) : padState.lewDragPt;
        parts.push(`<line x1="${pa.x}" y1="${pa.y}" x2="${snapXY.x.toFixed(1)}" y2="${snapXY.y.toFixed(1)}" stroke="#38bdf8" stroke-width="3.8" stroke-dasharray="6 4" stroke-linecap="round"/>`);
      }
    }

    parts.push('<g>');
    for (const n of padState.lewNodes.values()) {
      const p = lewCellXY(n.r, n.c), disp = n.label.replace(/\d/g, (d) => toSub(Number(d))), bw = Math.max(38, disp.length * 9.5 + 16);
      const isO = /O/.test(n.label), isN = /N/.test(n.label), isHal = /Cl|Br|F|I/.test(n.label), isH = /^H\d*$/i.test(n.label);
      const st = getLewisNodeValenceStatus(n);
      const isSnap = padState.lewDragSnap && padState.lewDragSnap.r === n.r && padState.lewDragSnap.c === n.c;

      let stroke = isO ? (isPaper ? '#dc2626' : '#f8fafc') : isN ? '#eab308' : isHal ? '#0d9488' : isH ? '#3b82f6' : (isPaper ? '#15803d' : '#4ade80');
      if (st.over) stroke = '#ef4444';
      else if (isSnap) stroke = '#38bdf8';

      const fill = isPaper
        ? (isO ? '#fef2f2' : isN ? '#fefce8' : isHal ? '#f0fdfa' : isH ? '#eff6ff' : '#f0fdf4')
        : (isO ? '#1e293b' : isN ? '#3b2f0b' : isHal ? '#0c3b36' : isH ? '#172554' : '#0f291e');
      const txtCol = isPaper ? '#0f172a' : '#f8fafc';

      if (isSnap) {
        parts.push(`<rect x="${(p.x - bw / 2 - 4).toFixed(1)}" y="${(p.y - 19).toFixed(1)}" width="${(bw + 8).toFixed(1)}" height="38" rx="11" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 3"/>`);
      }
      parts.push(`<rect x="${(p.x - bw / 2).toFixed(1)}" y="${(p.y - 15).toFixed(1)}" width="${bw.toFixed(1)}" height="30" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${st.over || isSnap ? 2.6 : 2}"/><text x="${p.x.toFixed(1)}" y="${(p.y + 5).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="800" font-family="ui-monospace, monospace" fill="${txtCol}">${disp}</text>`);
      if (st.sat) {
        parts.push(`<circle cx="${(p.x + bw / 2 - 2).toFixed(1)}" cy="${(p.y - 13).toFixed(1)}" r="4.5" fill="#10b981" stroke="${isPaper ? '#fff' : '#0f172a'}" stroke-width="1.2"/>`);
      } else if (st.over) {
        parts.push(`<circle cx="${(p.x + bw / 2 - 2).toFixed(1)}" cy="${(p.y - 13).toFixed(1)}" r="5" fill="#ef4444" stroke="${isPaper ? '#fff' : '#0f172a'}" stroke-width="1.2"/>`);
      }
    }
    parts.push('</g>');
    svg.innerHTML = parts.join('');
  }

  function evaluateLewis() {
    if (padState.lewEditCell) commitLewInput({ silent: true });
    if (!padState.lewNodes.size || !global.ChemRender || !global.ChemRender.analyzeLayout) return null;

    const nodes = [], edges = [], anchorOf = new Map();
    for (const gn of padState.lewNodes.values()) {
      const spec = expandGroupSpec(gn.label);
      if (!spec) return { error: `Invalid group "${gn.label}"` };
      const base = nodes.length;
      spec.atoms.forEach((a, i) => nodes.push({ id: base + i, r: gn.r, c: gn.c, el: a.el, valence: a.v, charge: a.q }));
      spec.bonds.forEach(([a, b, o]) => edges.push([base + a, base + b, o]));
      anchorOf.set(gn.id, base + spec.anchor);
    }
    for (const e of padState.lewEdges.values()) {
      if (anchorOf.has(e.a) && anchorOf.has(e.b)) edges.push([anchorOf.get(e.a), anchorOf.get(e.b), e.order]);
    }

    // Special valence allowance for Carbon Monoxide (C≡O → ⁻C≡O⁺)
    if (nodes.length === 2 && edges.length === 1 && edges[0][2] === 3) {
      const els = new Set([nodes[0].el, nodes[1].el]);
      if (els.has('C') && els.has('O')) {
        nodes.forEach((n) => {
          if (n.el === 'C') { n.valence = 3; n.charge = -1; }
          else if (n.el === 'O') { n.valence = 3; n.charge = 1; }
        });
      }
    }

    const info = global.ChemRender.analyzeLayout({ nodes, edges }), getN = (id) => info.nodes.find((n) => n.id === id);
    if (!info.connected) return { error: `Groups aren’t all connected yet (${info.components} fragments) — drag box→box to bond!`, close: true };
    if (!info.allSatisfied) {
      for (const gn of padState.lewNodes.values()) {
        const st = getLewisNodeValenceStatus(gn);
        if (st.over) return { error: `"${gn.label}" has too many bonds (${Math.abs(st.rem)} extra) — tap a bond to adjust!`, close: true };
        if (st.rem > 0) return { error: `"${gn.label}" needs ${st.rem} more bond${st.rem > 1 ? 's' : ''} (or more H's) — tap a bond for = / ≡!`, close: true };
      }
      return { error: 'Check your hydrogen counts or double/triple bonds — some atoms have open valence!', close: true };
    }
    return {
      info,
      name: global.ChemNomenclature ? global.ChemNomenclature.commonName(info, getN) : '',
      formula: global.ChemNomenclature ? global.ChemNomenclature.molecularFormula(info.nodes) : ''
    };
  }

  function init() {
    injectPadStyles();
    initHexLattice();

    const hexSvg = $('qHexSvg');
    if (hexSvg) {
      hexSvg.style.touchAction = 'none';
      let hexRaf = 0;

      hexSvg.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        const pt = hexSvgPt(hexSvg, ev), dot = findNearestHexDot(pt, 22);
        if (!dot) {
          const bk = hitHexBond(pt);
          if (bk) {
            hexPushUndo();
            const ex = padState.hexEdges.get(bk);
            if (padState.hexTool === 'ERASE' || ex.order >= 3) padState.hexEdges.delete(bk);
            else ex.order += 1;
            pulseHaptic(10);
            renderHexPad();
          }
          return;
        }
        if (padState.hexTool === 'ERASE') {
          hexPushUndo();
          padState.hexNodes.delete(dot.id);
          for (const [k, e] of padState.hexEdges.entries()) if (e.a === dot.id || e.b === dot.id) padState.hexEdges.delete(k);
          renderHexPad();
          return;
        }
        if (padState.hexTool !== 'BOND') {
          hexPushUndo();
          padState.hexNodes.set(dot.id, { el: padState.hexTool });
          pulseHaptic(8);
          renderHexPad();
          return;
        }
        padState.hexDragFrom = dot.id;
        padState.hexDragPt = pt;
        padState.hexDragSnapId = null;
        try { hexSvg.setPointerCapture(ev.pointerId); } catch (_) {}
        renderHexPad();
      });

      hexSvg.addEventListener('pointermove', (ev) => {
        if (padState.hexDragFrom === null) return;
        ev.preventDefault();
        const pt = hexSvgPt(hexSvg, ev);
        padState.hexDragPt = pt;
        const cand = findNearestHexDot(pt, 26);
        padState.hexDragSnapId = (cand && cand.id !== padState.hexDragFrom && padState.hexAdjMap.get(padState.hexDragFrom).has(cand.id)) ? cand.id : null;
        if (!hexRaf) hexRaf = requestAnimationFrame(() => { hexRaf = 0; renderHexPad(); });
      });

      const endHex = (ev) => {
        if (padState.hexDragFrom === null) return;
        const fromId = padState.hexDragFrom;
        const snapId = padState.hexDragSnapId;
        padState.hexDragFrom = null;
        padState.hexDragPt = null;
        padState.hexDragSnapId = null;
        const target = snapId !== null ? padState.hexDots[snapId] : findNearestHexDot(hexSvgPt(hexSvg, ev), 26);
        if (target && target.id !== fromId && padState.hexAdjMap.get(fromId).has(target.id)) {
          hexPushUndo();
          if (!padState.hexNodes.has(fromId)) padState.hexNodes.set(fromId, { el: 'C' });
          if (!padState.hexNodes.has(target.id)) padState.hexNodes.set(target.id, { el: 'C' });
          const a = Math.min(fromId, target.id), b = Math.max(fromId, target.id), k = `${a}-${b}`, ex = padState.hexEdges.get(k);
          if (!ex) padState.hexEdges.set(k, { a, b, order: 1 });
          else if (ex.order < 3) ex.order += 1;
          else padState.hexEdges.delete(k);
          pulseHaptic(10);
        }
        renderHexPad();
      };
      hexSvg.addEventListener('pointerup', endHex);
      hexSvg.addEventListener('pointercancel', endHex);
    }

    if ($('qHexTools')) {
      $('qHexTools').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-htool]');
        if (!b) return;
        padState.hexTool = b.dataset.htool;
        syncHexToolBtns();
      });
    }
    const applyHexEl = () => {
      const inp = $('qHexSearchEl');
      if (!inp) return;
      const raw = inp.value.trim(), el = elCI()[raw.toLowerCase()], fb = $('qsFeedback');
      if (!el) { if (fb) { fb.textContent = `⚠️ Element "${raw}" not found`; fb.style.color = '#fca5a5'; } return; }
      padState.hexTool = el;
      syncHexToolBtns();
      if (fb) { fb.textContent = `✓ Selected ${el} — tap any hex dot!`; fb.style.color = '#6ee7b7'; }
    };
    if ($('qHexSearchBtn')) $('qHexSearchBtn').addEventListener('click', applyHexEl);
    if ($('qHexSearchEl')) $('qHexSearchEl').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyHexEl(); } });
    if ($('qHexUndoBtn')) $('qHexUndoBtn').addEventListener('click', hexDoUndo);
    if ($('qHexClearBtn')) $('qHexClearBtn').addEventListener('click', hexClear);

    const lewSvg = $('qLewSvg');
    if (lewSvg) {
      lewSvg.style.touchAction = 'none';
      let lewRaf = 0;
      const lewPt = (ev) => {
        const r = lewSvg.getBoundingClientRect();
        return { x: (ev.clientX - r.left) * (LEW_W / (r.width || 1)), y: (ev.clientY - r.top) * (LEW_H / (r.height || 1)) };
      };
      const hitLewCell = (pt, radius = 30) => {
        let best = null, bd = radius;
        for (let r = 0; r < padState.lewRows; r++) for (let c = 0; c < padState.lewCols; c++) {
          const xy = lewCellXY(r, c), d = Math.hypot(pt.x - xy.x, pt.y - xy.y);
          if (d <= bd) { bd = d; best = { r, c }; }
        }
        return best;
      };
      const hitLewBond = (pt) => {
        const byId = new Map();
        for (const n of padState.lewNodes.values()) byId.set(n.id, n);
        let best = null, bd = 12;
        for (const [k, e] of padState.lewEdges.entries()) {
          const a = byId.get(e.a), b = byId.get(e.b);
          if (!a || !b) continue;
          const pa = lewCellXY(a.r, a.c), pb = lewCellXY(b.r, b.c);
          const d = ptSegDist(pt.x, pt.y, pa.x, pa.y, pb.x, pb.y);
          if (d < bd) { bd = d; best = k; }
        }
        return best;
      };

      lewSvg.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        if (padState.lewEditCell) commitLewInput({ silent: true });

        const pt = lewPt(ev), cell = hitLewCell(pt, 28);
        if (!cell) {
          const bk = hitLewBond(pt);
          if (bk) {
            lewPushUndo();
            const ex = padState.lewEdges.get(bk);
            if (padState.lewTool === 'ERASE' || ex.order >= 3) padState.lewEdges.delete(bk);
            else ex.order += 1;
            pulseHaptic(10);
            renderLewisGrid();
          }
          return;
        }

        const k = `${cell.r},${cell.c}`, node = padState.lewNodes.get(k);
        if (padState.lewTool === 'ERASE') {
          if (node) {
            lewPushUndo();
            padState.lewNodes.delete(k);
            for (const [ek, e] of padState.lewEdges.entries()) if (e.a === node.id || e.b === node.id) padState.lewEdges.delete(ek);
            renderLewisGrid();
          }
          return;
        }

        if (node) {
          padState.lewDragFrom = node.id;
          padState.lewDragStart = pt;
          padState.lewDragPt = pt;
          padState.lewDragMoved = false;
          padState.lewDragNode = node;
          padState.lewDragSnap = null;
          try { lewSvg.setPointerCapture(ev.pointerId); } catch (_) {}
        } else {
          if (padState.lewTool === 'TYPE') {
            openLewInput(cell.r, cell.c, null);
          } else {
            lewPushUndo();
            padState.lewNodes.set(k, { id: padState.lewNextId++, r: cell.r, c: cell.c, label: padState.lewTool });
            pulseHaptic(8);
            renderLewisGrid();
          }
        }
      });

      lewSvg.addEventListener('pointermove', (ev) => {
        if (padState.lewDragFrom === null) return;
        ev.preventDefault();
        const pt = lewPt(ev);
        padState.lewDragPt = pt;
        if (!padState.lewDragMoved && Math.hypot(pt.x - padState.lewDragStart.x, pt.y - padState.lewDragStart.y) > 12) {
          padState.lewDragMoved = true;
        }
        if (padState.lewDragMoved) {
          const snap = hitLewCell(pt, 34);
          padState.lewDragSnap = (snap && !(snap.r === padState.lewDragNode.r && snap.c === padState.lewDragNode.c)) ? snap : null;
          if (!lewRaf) lewRaf = requestAnimationFrame(() => { lewRaf = 0; renderLewisGrid(); });
        }
      });

      const endLew = (ev) => {
        if (padState.lewDragFrom === null) return;
        const fromId = padState.lewDragFrom, moved = padState.lewDragMoved, srcNode = padState.lewDragNode;
        const snap = padState.lewDragSnap || hitLewCell(lewPt(ev), 34);
        padState.lewDragFrom = null;
        padState.lewDragPt = null;
        padState.lewDragSnap = null;

        if (!moved) {
          if (padState.lewTool !== 'TYPE' && padState.lewTool !== 'ERASE' && srcNode.label !== padState.lewTool) {
            lewPushUndo();
            srcNode.label = padState.lewTool;
            renderLewisGrid();
          } else {
            openLewInput(srcNode.r, srcNode.c, srcNode);
          }
          return;
        }

        if (snap && !(snap.r === srcNode.r && snap.c === srcNode.c)) {
          const dk = `${snap.r},${snap.c}`;
          const dst = padState.lewNodes.get(dk);
          if (dst && dst.id !== fromId) {
            lewPushUndo();
            const a = Math.min(fromId, dst.id), b = Math.max(fromId, dst.id), ek = `${a}-${b}`, ex = padState.lewEdges.get(ek);
            if (!ex) padState.lewEdges.set(ek, { a, b, order: 1 });
            else if (ex.order < 3) ex.order += 1;
            else padState.lewEdges.delete(ek);
            pulseHaptic(10);
            renderLewisGrid();
          } else if (!dst) {
            if (padState.lewTool !== 'TYPE' && padState.lewTool !== 'ERASE') {
              lewPushUndo();
              const newId = padState.lewNextId++;
              padState.lewNodes.set(dk, { id: newId, r: snap.r, c: snap.c, label: padState.lewTool });
              const a = Math.min(fromId, newId), b = Math.max(fromId, newId);
              padState.lewEdges.set(`${a}-${b}`, { a, b, order: 1 });
              pulseHaptic(10);
              renderLewisGrid();
            } else {
              const guess = /C/.test(srcNode.label) ? 'CH2' : 'C';
              renderLewisGrid();
              openLewInput(snap.r, snap.c, null, { autoBondFromId: fromId, prefill: guess });
            }
          }
        } else {
          renderLewisGrid();
        }
      };

      lewSvg.addEventListener('pointerup', endLew);
      lewSvg.addEventListener('pointercancel', endLew);
    }

    if ($('qLewTools')) {
      $('qLewTools').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-ltool]');
        if (!b) return;
        if (padState.lewEditCell) commitLewInput({ silent: true });
        padState.lewTool = b.dataset.ltool;
        syncLewToolBtns();
      });
    }
    if ($('qLewOkBtn')) $('qLewOkBtn').addEventListener('click', () => commitLewInput());
    if ($('qLewInput')) {
      $('qLewInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); commitLewInput(); }
        else if (e.key === 'Tab') { e.preventDefault(); commitLewInput({ advanceRight: true }); }
        else if (e.key === 'Escape') { e.preventDefault(); hideLewInput(); renderLewisGrid(); }
      });
    }
    if ($('qLewUndoBtn')) $('qLewUndoBtn').addEventListener('click', lewDoUndo);
    if ($('qLewClearBtn')) $('qLewClearBtn').addEventListener('click', lewClear);

    // Re-render both pads cleanly whenever Light/Dark theme toggles
    if (typeof MutationObserver !== 'undefined' && document.body) {
      new MutationObserver(() => {
        if ($('qLewSvg')) renderLewisGrid();
        if ($('qHexSvg')) renderHexPad();
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    syncHexToolBtns();
    syncLewToolBtns();
  }

  global.ChemQuizPads = {
    init, hexClear, lewClear, evaluateHex, evaluateLewis,
    renderLewisGrid, renderHexPad,
    version: '1.2.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);