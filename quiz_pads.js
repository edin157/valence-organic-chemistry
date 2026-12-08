/**
 * quiz_pads.js v1.0 — Interactive Drawing Pads for Quiz Mode
 * Contains:
 *  - HexPad: Black hexagonal dot-grid skeletal drawing canvas + element search/stamping
 *  - LewisPad: Square group-Lewis grid (CH3, H3C, CH2, COOH, OH… & drag box-to-box)
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const toSub = (n) => (global.ChemRender ? global.ChemRender.toSubscript(n) : String(n));
  const valMap = () => (global.ChemQuizData ? global.ChemQuizData.VALENCE_MAP : { H:1, C:4, N:3, O:2, Cl:1, Br:1, F:1, S:2 });
  const elCI = () => (global.ChemQuizData ? global.ChemQuizData.EL_CI : { h:'H', c:'C', n:'N', o:'O', cl:'Cl', br:'Br', f:'F', s:'S' });

  const padState = {
    hexDots: [], hexAdjMap: new Map(), hexNodes: new Map(), hexEdges: new Map(),
    hexTool: 'BOND', hexDragFrom: null, hexDragPt: null, hexUndo: [],
    lewRows: 5, lewCols: 7, lewNodes: new Map(), lewEdges: new Map(), lewNextId: 1,
    lewTool: 'TYPE', lewDragFrom: null, lewDragStart: null, lewDragPt: null, lewDragMoved: false, lewDragNode: null,
    lewEditCell: null, lewUndo: []
  };

  /* =========================================================================
   * 1. BLACK HEXAGONAL DOT-GRID SKELETAL PAD
   * ========================================================================= */
  const HEX_W = 680, HEX_H = 300;
  function initHexLattice() {
    padState.hexDots = []; padState.hexAdjMap = new Map();
    const L = 40, dx = L * Math.sqrt(3) / 2, dy = L * 0.5, cols = 17, rows = 7;
    const ox = (HEX_W - (cols - 1) * dx) / 2, oy = (HEX_H - (rows - 1) * L) / 2;
    let id = 0;
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const x = ox + c * dx, y = oy + r * L + (c % 2 === 1 ? dy : 0);
      if (y < 16 || y > HEX_H - 16) continue;
      padState.hexDots.push({ id, x, y, r, c }); padState.hexAdjMap.set(id, new Set()); id++;
    }
    for (let i = 0; i < padState.hexDots.length; i++) for (let j = i + 1; j < padState.hexDots.length; j++) {
      const d = Math.hypot(padState.hexDots[i].x - padState.hexDots[j].x, padState.hexDots[i].y - padState.hexDots[j].y);
      if (d > L * 0.85 && d < L * 1.15) { padState.hexAdjMap.get(i).add(j); padState.hexAdjMap.get(j).add(i); }
    }
  }
  function hexClear() { padState.hexNodes.clear(); padState.hexEdges.clear(); padState.hexUndo = []; padState.hexDragFrom = null; padState.hexDragPt = null; renderHexPad(); }
  function hexPushUndo() { padState.hexUndo.push({ nodes:[...padState.hexNodes.entries()].map(([k,v])=>[k,{...v}]), edges:[...padState.hexEdges.entries()].map(([k,v])=>[k,{...v}]) }); if (padState.hexUndo.length > 30) padState.hexUndo.shift(); }
  function hexDoUndo() { const s = padState.hexUndo.pop(); if (!s) return; padState.hexNodes = new Map(s.nodes); padState.hexEdges = new Map(s.edges); renderHexPad(); }

  function renderHexPad() {
    const svg = $('qHexSvg'); if (!svg) return;
    const parts = ['<g stroke="rgba(148,163,184,0.06)" stroke-width="1">'];
    for (const dot of padState.hexDots) for (const nbId of padState.hexAdjMap.get(dot.id)) if (nbId > dot.id) { const nb = padState.hexDots[nbId]; parts.push(`<line x1="${dot.x.toFixed(1)}" y1="${dot.y.toFixed(1)}" x2="${nb.x.toFixed(1)}" y2="${nb.y.toFixed(1)}"/>`); }
    parts.push('</g><g>');
    for (const d of padState.hexDots) { const has = padState.hexNodes.has(d.id); parts.push(`<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${has?4.2:2.5}" fill="${has?'rgba(74,222,128,0.65)':'rgba(148,163,184,0.34)'}"/>`); }
    parts.push('</g><g>');
    for (const e of padState.hexEdges.values()) {
      const a = padState.hexDots[e.a], b = padState.hexDots[e.b]; if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy/len, ny = dx/len;
      const col = e.order === 1 ? '#f8fafc' : e.order === 2 ? '#60a5fa' : '#fb923c';
      for (const o of (e.order===1?[0]:e.order===2?[-3.4,3.4]:[-5.4,0,5.4])) parts.push(`<line x1="${(a.x+nx*o).toFixed(1)}" y1="${(a.y+ny*o).toFixed(1)}" x2="${(b.x+nx*o).toFixed(1)}" y2="${(b.y+ny*o).toFixed(1)}" stroke="${col}" stroke-width="${e.order===1?3:2.5}" stroke-linecap="round"/>`);
    }
    parts.push('</g>');
    if (padState.hexDragFrom !== null && padState.hexDragPt) { const a = padState.hexDots[padState.hexDragFrom]; parts.push(`<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${padState.hexDragPt.x.toFixed(1)}" y2="${padState.hexDragPt.y.toFixed(1)}" stroke="#38bdf8" stroke-width="3" stroke-dasharray="6 4"/>`); }
    const colOf = { O:'#f8fafc', N:'#facc15', Cl:'#2dd4bf', Br:'#fb923c', F:'#2dd4bf', S:'#fbbf24', I:'#d8b4fe', P:'#fdba74', H:'#60a5fa' };
    parts.push('<g>');
    for (const [dotId, info] of padState.hexNodes.entries()) {
      if (info.el === 'C') continue;
      const d = padState.hexDots[dotId], lbl = info.el, w = Math.max(20, lbl.length * 8.5 + 8);
      parts.push(`<rect x="${(d.x-w/2).toFixed(1)}" y="${(d.y-10).toFixed(1)}" width="${w.toFixed(1)}" height="20" rx="6" fill="#05070c" stroke="${colOf[lbl]||'#38bdf8'}" stroke-width="1.4"/><text x="${d.x.toFixed(1)}" y="${(d.y+4.5).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="${colOf[lbl]||'#f8fafc'}">${lbl}</text>`);
    }
    parts.push('</g>'); svg.innerHTML = parts.join('');
  }

  function hexSvgPt(svg, ev) { const r = svg.getBoundingClientRect(); return { x:(ev.clientX-r.left)*(HEX_W/(r.width||1)), y:(ev.clientY-r.top)*(HEX_H/(r.height||1)) }; }
  function findNearestHexDot(pt, maxR = 20) { let best = null, bd = maxR; for (const d of padState.hexDots) { const dist = Math.hypot(d.x - pt.x, d.y - pt.y); if (dist < bd) { bd = dist; best = d; } } return best; }

  function syncHexToolBtns() {
    document.querySelectorAll('#qHexTools [data-htool]').forEach(b => b.classList.toggle('active', b.dataset.htool === padState.hexTool));
    const lbl = $('qHexActiveLbl');
    if (lbl) lbl.textContent = padState.hexTool === 'BOND' ? 'Drag dot→dot for C–C / = / ≡' : padState.hexTool === 'ERASE' ? 'Tap dot to erase atom & bonds' : `Tap any hex dot to stamp "${padState.hexTool}"`;
  }

  function evaluateHex() {
    if (!padState.hexNodes.size) return null;
    const vMap = valMap(), idMap = new Map(), nodes = [], edges = [];
    for (const [dotId, info] of padState.hexNodes.entries()) {
      const nid = nodes.length; idMap.set(dotId, nid); const d = padState.hexDots[dotId];
      nodes.push({ id:nid, r:d.r, c:d.c, el:info.el, valence:vMap[info.el]??4, charge:0 });
    }
    for (const e of padState.hexEdges.values()) if (idMap.has(e.a) && idMap.has(e.b)) edges.push([idMap.get(e.a), idMap.get(e.b), e.order]);
    const snap = nodes.length;
    for (let i = 0; i < snap; i++) {
      if (nodes[i].el === 'H') continue;
      const used = edges.reduce((s, [a, b, o]) => s + ((a===i||b===i)?o:0), 0);
      let rem = nodes[i].valence - used;
      if (rem < 0) return { error: `${nodes[i].el} has too many bonds (${used} > ${nodes[i].valence})!`, close: true };
      while (rem-- > 0) { const hid = nodes.length; nodes.push({ id:hid, r:nodes[i].r, c:nodes[i].c, el:'H', valence:1, charge:0 }); edges.push([i, hid, 1]); }
    }
    const info = global.ChemRender.analyzeLayout({ nodes, edges }), getN = (id) => info.nodes.find(n => n.id === id);
    return {
      info,
      name: global.ChemNomenclature ? global.ChemNomenclature.commonName(info, getN) : '',
      formula: global.ChemNomenclature ? global.ChemNomenclature.molecularFormula(info.nodes) : ''
    };
  }

  /* =========================================================================
   * 2. LEWIS GROUP GRID (CH3, H3C, CH2, COOH, OH… & DRAG TO CHAIN)
   * ========================================================================= */
  const LEW_W = 680, LEW_H = 290;
  function lewCellXY(r, c) { const padX = 56, padY = 42, sx = (LEW_W - padX * 2) / (padState.lewCols - 1), sy = (LEW_H - padY * 2) / (padState.lewRows - 1); return { x: padX + c * sx, y: padY + r * sy }; }
  function lewClear() { padState.lewNodes.clear(); padState.lewEdges.clear(); padState.lewUndo = []; padState.lewDragFrom = null; padState.lewDragPt = null; hideLewInput(); renderLewisGrid(); }
  function lewPushUndo() { padState.lewUndo.push({ nodes:[...padState.lewNodes.entries()].map(([k,v])=>[k,{...v}]), edges:[...padState.lewEdges.entries()].map(([k,v])=>[k,{...v}]) }); if (padState.lewUndo.length > 30) padState.lewUndo.shift(); }
  function lewDoUndo() { const s = padState.lewUndo.pop(); if (!s) return; padState.lewNodes = new Map(s.nodes); padState.lewEdges = new Map(s.edges); hideLewInput(); renderLewisGrid(); }
  function hideLewInput() { const w = $('qLewInline'); if (w) w.classList.remove('show'); padState.lewEditCell = null; }
  function openLewInput(r, c, existing = null) {
    const svg = $('qLewSvg'), wrap = $('qLewInline'), inp = $('qLewInput'); if (!svg || !wrap || !inp) return;
    padState.lewEditCell = { r, c }; const xy = lewCellXY(r, c), rect = svg.getBoundingClientRect();
    wrap.style.left = `${(xy.x / LEW_W) * rect.width}px`; wrap.style.top = `${(xy.y / LEW_H) * rect.height}px`;
    wrap.classList.add('show'); inp.value = existing ? existing.label : '';
    setTimeout(() => { inp.focus(); inp.select(); }, 10);
  }
  function syncLewToolBtns() { document.querySelectorAll('#qLewTools [data-ltool]').forEach(b => b.classList.toggle('active', b.dataset.ltool === padState.lewTool)); }

  function expandGroupSpec(rawLabel) {
    const s = String(rawLabel || '').trim().replace(/[₀-₉]/g, c => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c))).replace(/\s+/g, ''); if (!s) return null;
    const u = s.toUpperCase(), vMap = valMap(), ci = elCI();
    if (u === 'COOH' || u === 'HOOC') return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'O',v:2,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,2],[0,2,1],[2,3,1]], anchor:0 };
    if (u === 'CHO' || u === 'OHC')   return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,2],[0,2,1]], anchor:0 };
    if (u === 'CN' || u === 'NC')     return { atoms:[{el:'C',v:4,q:0},{el:'N',v:3,q:0}], bonds:[[0,1,3]], anchor:0 };
    if (u === 'NO2' || u === 'O2N')   return { atoms:[{el:'N',v:4,q:1},{el:'O',v:2,q:0},{el:'O',v:1,q:-1}], bonds:[[0,1,2],[0,2,1]], anchor:0 };
    if (u === 'CONH2' || u === 'H2NOC') return { atoms:[{el:'C',v:4,q:0},{el:'O',v:2,q:0},{el:'N',v:3,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,2],[0,2,1],[2,3,1],[2,4,1]], anchor:0 };
    if (u === 'OCH3' || u === 'H3CO' || u === 'CH3O') return { atoms:[{el:'O',v:2,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[1,2,1],[1,3,1],[1,4,1]], anchor:0 };
    if (u === 'CH2OH' || u === 'HOCH2') return { atoms:[{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'O',v:2,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[0,3,1],[3,4,1]], anchor:0 };
    if (u === 'C2H5' || u === 'CH2CH3') return { atoms:[{el:'C',v:4,q:0},{el:'C',v:4,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0},{el:'H',v:1,q:0}], bonds:[[0,1,1],[0,2,1],[0,3,1],[1,4,1],[1,5,1],[1,6,1]], anchor:0 };
    const mFwd = s.match(/^([A-Za-z]{1,2})(?:H(\d*))?$/);
    if (mFwd && ci[mFwd[1].toLowerCase()]) { const el = ci[mFwd[1].toLowerCase()], hCnt = mFwd[0].length > mFwd[1].length ? (mFwd[2] ? Number(mFwd[2]) : 1) : 0, atoms = [{ el, v:vMap[el]||1, q:0 }], bonds = []; for (let i=0;i<hCnt;i++) { atoms.push({el:'H',v:1,q:0}); bonds.push([0,i+1,1]); } return { atoms, bonds, anchor:0 }; }
    const mRev = s.match(/^H(\d*)([A-Za-z]{1,2})$/);
    if (mRev && ci[mRev[2].toLowerCase()]) { const el = ci[mRev[2].toLowerCase()], hCnt = mRev[1] ? Number(mRev[1]) : 1, atoms = [{ el, v:vMap[el]||1, q:0 }], bonds = []; for (let i=0;i<hCnt;i++) { atoms.push({el:'H',v:1,q:0}); bonds.push([0,i+1,1]); } return { atoms, bonds, anchor:0 }; }
    return null;
  }

  function commitLewInput() {
    if (!padState.lewEditCell) return;
    const { r, c } = padState.lewEditCell, raw = $('qLewInput').value.trim(), k = `${r},${c}`;
    if (!raw) {
      if (padState.lewNodes.has(k)) { lewPushUndo(); const did = padState.lewNodes.get(k).id; padState.lewNodes.delete(k); for (const [ek, e] of padState.lewEdges.entries()) if (e.a===did||e.b===did) padState.lewEdges.delete(ek); }
      hideLewInput(); renderLewisGrid(); return;
    }
    if (!expandGroupSpec(raw)) {
      const fb = $('qsFeedback'); if (fb) { fb.textContent = `⚠️ Unknown group "${raw}" — try CH3, H3C, CH2, CH, C, OH, COOH, NH2, O, Cl`; fb.style.color = '#fca5a5'; }
      return;
    }
    lewPushUndo();
    if (padState.lewNodes.has(k)) padState.lewNodes.get(k).label = raw;
    else padState.lewNodes.set(k, { id:padState.lewNextId++, r, c, label:raw });
    hideLewInput(); renderLewisGrid();
  }

  function renderLewisGrid() {
    const svg = $('qLewSvg'); if (!svg) return;
    const parts = ['<g stroke="rgba(148,163,184,0.11)" stroke-width="1">'];
    for (let r = 0; r < padState.lewRows; r++) { const a = lewCellXY(r, 0), b = lewCellXY(r, padState.lewCols - 1); parts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`); }
    for (let c = 0; c < padState.lewCols; c++) { const a = lewCellXY(0, c), b = lewCellXY(padState.lewRows - 1, c); parts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`); }
    parts.push('</g>');
    const byId = new Map(); for (const n of padState.lewNodes.values()) byId.set(n.id, n);
    for (let r = 0; r < padState.lewRows; r++) for (let c = 0; c < padState.lewCols; c++) if (!padState.lewNodes.has(`${r},${c}`)) { const xy = lewCellXY(r, c); parts.push(`<circle cx="${xy.x.toFixed(1)}" cy="${xy.y.toFixed(1)}" r="4.2" fill="rgba(56,189,248,0.22)" stroke="rgba(56,189,248,0.48)" stroke-width="1"/>`); }
    parts.push('<g>');
    for (const e of padState.lewEdges.values()) {
      const a = byId.get(e.a), b = byId.get(e.b); if (!a || !b) continue;
      const pa = lewCellXY(a.r, a.c), pb = lewCellXY(b.r, b.c), dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1, nx = -dy/len, ny = dx/len;
      const col = e.order === 1 ? '#e2e8f0' : e.order === 2 ? '#3b82f6' : '#f97316';
      for (const o of (e.order===1?[0]:e.order===2?[-3.8,3.8]:[-6,0,6])) parts.push(`<line x1="${(pa.x+nx*o).toFixed(1)}" y1="${(pa.y+ny*o).toFixed(1)}" x2="${(pb.x+nx*o).toFixed(1)}" y2="${(pb.y+ny*o).toFixed(1)}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`);
    }
    parts.push('</g>');
    if (padState.lewDragFrom !== null && padState.lewDragPt) { const a = byId.get(padState.lewDragFrom); if (a) { const pa = lewCellXY(a.r, a.c); parts.push(`<line x1="${pa.x}" y1="${pa.y}" x2="${padState.lewDragPt.x.toFixed(1)}" y2="${padState.lewDragPt.y.toFixed(1)}" stroke="#38bdf8" stroke-width="3.5" stroke-dasharray="6 4"/>`); } }
    parts.push('<g>');
    for (const n of padState.lewNodes.values()) {
      const p = lewCellXY(n.r, n.c), disp = n.label.replace(/\d/g, d => toSub(Number(d))), bw = Math.max(36, disp.length * 9.5 + 14);
      const isO = /O/.test(n.label), isN = /N/.test(n.label), isHal = /Cl|Br|F|I/.test(n.label);
      const stroke = isO ? '#f8fafc' : isN ? '#facc15' : isHal ? '#2dd4bf' : '#4ade80';
      const fill = isO ? '#1e293b' : isN ? '#3b2f0b' : isHal ? '#0c3b36' : '#0f291e';
      parts.push(`<rect x="${(p.x-bw/2).toFixed(1)}" y="${(p.y-15).toFixed(1)}" width="${bw.toFixed(1)}" height="30" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="2"/><text x="${p.x.toFixed(1)}" y="${(p.y+5).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="800" font-family="ui-monospace, monospace" fill="#f8fafc">${disp}</text>`);
    }
    parts.push('</g>'); svg.innerHTML = parts.join('');
  }

  function evaluateLewis() {
    if (!padState.lewNodes.size) return null;
    const nodes = [], edges = [], anchorOf = new Map();
    for (const gn of padState.lewNodes.values()) {
      const spec = expandGroupSpec(gn.label); if (!spec) return { error:`Invalid group "${gn.label}"` };
      const base = nodes.length;
      spec.atoms.forEach((a, i) => nodes.push({ id:base+i, r:gn.r, c:gn.c, el:a.el, valence:a.v, charge:a.q }));
      spec.bonds.forEach(([a, b, o]) => edges.push([base+a, base+b, o]));
      anchorOf.set(gn.id, base + spec.anchor);
    }
    for (const e of padState.lewEdges.values()) if (anchorOf.has(e.a) && anchorOf.has(e.b)) edges.push([anchorOf.get(e.a), anchorOf.get(e.b), e.order]);
    const info = global.ChemRender.analyzeLayout({ nodes, edges }), getN = (id) => info.nodes.find(n => n.id === id);
    if (!info.connected) return { error:`Groups aren’t all connected yet (${info.components} fragments)!`, close: true };
    if (!info.allSatisfied) return { error:'Check your hydrogen counts or double/triple bonds — some atoms have open valence!', close: true };
    return {
      info,
      name: global.ChemNomenclature ? global.ChemNomenclature.commonName(info, getN) : '',
      formula: global.ChemNomenclature ? global.ChemNomenclature.molecularFormula(info.nodes) : ''
    };
  }

  function init() {
    initHexLattice();

    const hexSvg = $('qHexSvg');
    if (hexSvg) {
      hexSvg.addEventListener('pointerdown', (ev) => {
        ev.preventDefault(); const pt = hexSvgPt(hexSvg, ev), dot = findNearestHexDot(pt, 22); if (!dot) return;
        if (padState.hexTool === 'ERASE') { hexPushUndo(); padState.hexNodes.delete(dot.id); for (const [k, e] of padState.hexEdges.entries()) if (e.a===dot.id||e.b===dot.id) padState.hexEdges.delete(k); renderHexPad(); return; }
        if (padState.hexTool !== 'BOND') { hexPushUndo(); padState.hexNodes.set(dot.id, { el:padState.hexTool }); renderHexPad(); return; }
        padState.hexDragFrom = dot.id; padState.hexDragPt = pt; try { hexSvg.setPointerCapture(ev.pointerId); } catch (_) {} renderHexPad();
      });
      hexSvg.addEventListener('pointermove', (ev) => { if (padState.hexDragFrom === null) return; ev.preventDefault(); padState.hexDragPt = hexSvgPt(hexSvg, ev); renderHexPad(); });
      const endHex = (ev) => {
        if (padState.hexDragFrom === null) return;
        const fromId = padState.hexDragFrom; padState.hexDragFrom = null; padState.hexDragPt = null;
        const target = findNearestHexDot(hexSvgPt(hexSvg, ev), 24);
        if (target && target.id !== fromId && padState.hexAdjMap.get(fromId).has(target.id)) {
          hexPushUndo();
          if (!padState.hexNodes.has(fromId)) padState.hexNodes.set(fromId, { el:'C' });
          if (!padState.hexNodes.has(target.id)) padState.hexNodes.set(target.id, { el:'C' });
          const a = Math.min(fromId, target.id), b = Math.max(fromId, target.id), k = `${a}-${b}`, ex = padState.hexEdges.get(k);
          if (!ex) padState.hexEdges.set(k, { a, b, order:1 }); else if (ex.order < 3) ex.order += 1; else padState.hexEdges.delete(k);
        }
        renderHexPad();
      };
      hexSvg.addEventListener('pointerup', endHex);
      hexSvg.addEventListener('pointercancel', endHex);
    }

    $('qHexTools').addEventListener('click', (ev) => { const b = ev.target.closest('[data-htool]'); if (!b) return; padState.hexTool = b.dataset.htool; syncHexToolBtns(); });
    const applyHexEl = () => {
      const raw = $('qHexSearchEl').value.trim(), el = elCI()[raw.toLowerCase()], fb = $('qsFeedback');
      if (!el) { if (fb) { fb.textContent = `⚠️ Element "${raw}" not found`; fb.style.color = '#fca5a5'; } return; }
      padState.hexTool = el; syncHexToolBtns();
      if (fb) { fb.textContent = `✓ Selected ${el} — tap any hex dot!`; fb.style.color = '#6ee7b7'; }
    };
    $('qHexSearchBtn').addEventListener('click', applyHexEl);
    $('qHexSearchEl').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyHexEl(); } });
    $('qHexUndoBtn').addEventListener('click', hexDoUndo);
    $('qHexClearBtn').addEventListener('click', hexClear);

    const lewSvg = $('qLewSvg');
    if (lewSvg) {
      const lewPt = (ev) => { const r = lewSvg.getBoundingClientRect(); return { x:(ev.clientX-r.left)*(LEW_W/(r.width||1)), y:(ev.clientY-r.top)*(LEW_H/(r.height||1)) }; };
      const hitLewCell = (pt) => { for (let r = 0; r < padState.lewRows; r++) for (let c = 0; c < padState.lewCols; c++) { const xy = lewCellXY(r, c); if (Math.hypot(pt.x - xy.x, pt.y - xy.y) <= 26) return { r, c }; } return null; };
      lewSvg.addEventListener('pointerdown', (ev) => {
        ev.preventDefault(); const pt = lewPt(ev), cell = hitLewCell(pt); if (!cell) { hideLewInput(); return; }
        const k = `${cell.r},${cell.c}`, node = padState.lewNodes.get(k);
        if (padState.lewTool === 'ERASE') { if (node) { lewPushUndo(); padState.lewNodes.delete(k); for (const [ek, e] of padState.lewEdges.entries()) if (e.a===node.id||e.b===node.id) padState.lewEdges.delete(ek); renderLewisGrid(); } return; }
        if (node) { hideLewInput(); padState.lewDragFrom = node.id; padState.lewDragStart = pt; padState.lewDragPt = pt; padState.lewDragMoved = false; padState.lewDragNode = node; try { lewSvg.setPointerCapture(ev.pointerId); } catch (_) {} }
        else { if (padState.lewTool === 'TYPE') openLewInput(cell.r, cell.c, null); else { lewPushUndo(); padState.lewNodes.set(k, { id:padState.lewNextId++, r:cell.r, c:cell.c, label:padState.lewTool }); renderLewisGrid(); } }
      });
      lewSvg.addEventListener('pointermove', (ev) => { if (padState.lewDragFrom === null) return; ev.preventDefault(); const pt = lewPt(ev); padState.lewDragPt = pt; if (!padState.lewDragMoved && Math.hypot(pt.x - padState.lewDragStart.x, pt.y - padState.lewDragStart.y) > 10) padState.lewDragMoved = true; if (padState.lewDragMoved) renderLewisGrid(); });
      const endLew = (ev) => {
        if (padState.lewDragFrom === null) return;
        const fromId = padState.lewDragFrom, moved = padState.lewDragMoved, srcNode = padState.lewDragNode; padState.lewDragFrom = null; padState.lewDragPt = null;
        if (!moved) { openLewInput(srcNode.r, srcNode.c, srcNode); return; }
        const cell = hitLewCell(lewPt(ev)), dst = cell ? padState.lewNodes.get(`${cell.r},${cell.c}`) : null;
        if (dst && dst.id !== fromId) { lewPushUndo(); const a = Math.min(fromId, dst.id), b = Math.max(fromId, dst.id), ek = `${a}-${b}`, ex = padState.lewEdges.get(ek); if (!ex) padState.lewEdges.set(ek, { a, b, order:1 }); else if (ex.order < 3) ex.order += 1; else padState.lewEdges.delete(ek); }
        renderLewisGrid();
      };
      lewSvg.addEventListener('pointerup', endLew);
      lewSvg.addEventListener('pointercancel', endLew);
    }

    $('qLewTools').addEventListener('click', (ev) => { const b = ev.target.closest('[data-ltool]'); if (!b) return; padState.lewTool = b.dataset.ltool; syncLewToolBtns(); });
    $('qLewOkBtn').addEventListener('click', commitLewInput);
    $('qLewInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commitLewInput(); } else if (e.key === 'Escape') hideLewInput(); });
    $('qLewUndoBtn').addEventListener('click', lewDoUndo);
    $('qLewClearBtn').addEventListener('click', lewClear);

    syncHexToolBtns(); syncLewToolBtns();
  }

  global.ChemQuizPads = {
    init, hexClear, lewClear, evaluateHex, evaluateLewis,
    version: '1.0.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);