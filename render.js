/**
 * render.js v1.5 — Shared Skeletal, Condensed & Overlap-Free Full C&H / Lewis SVG Renderer
 * Upgrades in v1.5:
 *  - Draws a clean aromatic π-delocalization ring in 'condensed' mode (while keeping CH/C labels)
 *  - Fixes nested-branch coordinate guard in layoutStraightFullCoords() (falls back cleanly to layoutLewisCoords)
 *  - Adds optional lone-pair dots (showLonePairs in 'lewis' mode) & chirality star (★) markers
 *  - Escapes SVG text safely & preserves full backwards compatibility with ChemRender
 */
(function (global) {
  'use strict';

  const HALOGENS = new Set(['F','Cl','Br','I','At']);
  const NONMETALS = new Set(['H','C','N','O','F','P','S','Cl','Se','Br','I','He','Ne','Ar','Kr','Xe','Rn']);
  const METALLOIDS = new Set(['B','Si','Ge','As','Sb','Te','At']);
  const GROUP_VE = { H:1, B:3, C:4, N:5, O:6, F:7, P:5, S:6, Cl:7, Br:7, I:7, Si:4, Ge:4, As:5, Se:6, Te:6 };

  function toSubscript(n) {
    const s = '₀₁₂₃₄₅₆₇₈₉';
    return String(n).split('').map((c) => s[Number(c)] || c).join('');
  }
  function toSupCharge(q) {
    if (!q) return '';
    const s = '⁰¹²³⁴⁵⁶⁷⁸⁹', m = Math.abs(q);
    return (m > 1 ? String(m).split('').map((c) => s[Number(c)] || c).join('') : '') + (q > 0 ? '⁺' : '⁻');
  }
  function escSvg(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getAtomColor(el, isPaper) {
    if (el === 'H') return '#3b82f6';
    if (el === 'C') return isPaper ? '#15803d' : '#4ade80';
    if (el === 'O') return isPaper ? '#dc2626' : '#f8fafc';
    if (el === 'N') return '#ca8a04';
    if (HALOGENS.has(el)) return '#0d9488';
    if (NONMETALS.has(el) || METALLOIDS.has(el)) return '#ea580c';
    return '#9333ea';
  }

  function analyzeLayout(layout) {
    const nodes = (layout.nodes || []).map((n) => ({ charge: 0, ...n }));
    const adj = new Map(nodes.map((n) => [n.id, []])), activeEdges = [];
    let totalOrder = 0;
    for (const edge of (layout.edges || [])) {
      const a = Array.isArray(edge) ? edge[0] : edge.a;
      const b = Array.isArray(edge) ? edge[1] : edge.b;
      const order = Array.isArray(edge) ? edge[2] : edge.order;
      if (order > 0 && adj.has(a) && adj.has(b)) {
        activeEdges.push({ a, b, order });
        adj.get(a).push({ to: b, order });
        adj.get(b).push({ to: a, order });
        totalOrder += order;
      }
    }
    const vis = new Set(); let components = 0;
    for (const n of nodes) {
      if (vis.has(n.id)) continue;
      components++;
      const q = [n.id]; vis.add(n.id);
      while (q.length) {
        const u = q.shift();
        for (const nb of adj.get(u)) if (!vis.has(nb.to)) { vis.add(nb.to); q.push(nb.to); }
      }
    }
    const connected = nodes.length > 0 && components === 1;
    const rings = Math.max(0, activeEdges.length - nodes.length + components);
    const deg = new Map(nodes.map((n) => [n.id, adj.get(n.id).length])), pq = [], rem = new Set();
    for (const [id, d] of deg) if (d <= 1) pq.push(id);
    while (pq.length) {
      const u = pq.shift(); if (rem.has(u)) continue; rem.add(u);
      for (const nb of adj.get(u)) if (!rem.has(nb.to)) {
        const nd = deg.get(nb.to) - 1; deg.set(nb.to, nd);
        if (nd <= 1) pq.push(nb.to);
      }
    }
    const cycleNodes = new Set(nodes.filter((n) => !rem.has(n.id)).map((n) => n.id));
    let allSatisfied = nodes.length > 0;
    for (const n of nodes) {
      if (n.valence - adj.get(n.id).reduce((s, x) => s + x.order, 0) !== 0) allSatisfied = false;
    }
    return {
      nodes, adj, activeEdges, totalOrder, components, connected, rings, cycleNodes, allSatisfied,
      netCharge: nodes.reduce((s, n) => s + Number(n.charge || 0), 0)
    };
  }

  function ptSegDist2D(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    if (l2 < 1e-6) return { d: Math.hypot(px - ax, py - ay), cx: ax, cy: ay };
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    const cx = ax + t * dx, cy = ay + t * dy;
    return { d: Math.hypot(px - cx, py - cy), cx, cy };
  }

  function layoutStraightFullCoords(info) {
    const getN = (id) => info.nodes.find((n) => n.id === id);
    const heavy = info.nodes.filter((n) => n.el !== 'H');
    if (!heavy.length || info.rings > 0) return null;

    const hIds = heavy.map((n) => n.id), hSet = new Set(hIds);
    const hAdj = new Map(hIds.map((id) => [id, (info.adj.get(id) || []).filter((nb) => hSet.has(nb.to)).map((nb) => nb.to)]));
    let bestPath = [hIds[0]];
    function dfs(u, path, seen) {
      if (path.length > bestPath.length) bestPath = path.slice();
      for (const v of (hAdj.get(u) || [])) {
        if (!seen.has(v)) { seen.add(v); path.push(v); dfs(v, path, seen); path.pop(); seen.delete(v); }
      }
    }
    for (const s of hIds) dfs(s, [s], new Set([s]));

    const bSet = new Set(bestPath);
    const bIndex = new Map(bestPath.map((id, i) => [id, i]));
    const pos = new Map();
    const step = 1.24;
    bestPath.forEach((id, i) => { pos.set(id, { x: i * step, y: 0 }); });

    const sideCountAt = new Map();
    for (const n of heavy) {
      if (pos.has(n.id)) continue;
      const anc = (hAdj.get(n.id) || []).find((id) => bSet.has(id));
      if (anc === undefined) return null; // nested branch -> use radial spring layout
      const pa = pos.get(anc), colIdx = bIndex.get(anc) ?? 0;
      const usedSides = sideCountAt.get(anc) || 0;
      const dirY = usedSides === 0 ? (colIdx % 2 === 0 ? -step : step) : (colIdx % 2 === 0 ? step : -step);
      sideCountAt.set(anc, usedSides + 1);
      pos.set(n.id, { x: pa.x, y: pa.y + dirY });
    }

    const hLen = 0.72;
    const candDirs = [
      [0, -1], [0, 1], [-1, 0], [1, 0],
      [-0.707, -0.707], [0.707, -0.707], [-0.707, 0.707], [0.707, 0.707],
      [-0.5, -0.866], [0.5, -0.866], [-0.5, 0.866], [0.5, 0.866]
    ];

    for (const n of heavy) {
      const pu = pos.get(n.id);
      const hNbs = (info.adj.get(n.id) || []).filter((nb) => getN(nb.to).el === 'H');
      for (const nb of hNbs) {
        let bestPt = null, bestScore = -1e9;
        for (const [dx, dy] of candDirs) {
          const cx = pu.x + dx * hLen, cy = pu.y + dy * hLen;
          let minD = Infinity;
          for (const [oid, po] of pos.entries()) {
            if (oid === n.id) continue;
            const d = Math.hypot(cx - po.x, cy - po.y);
            if (d < minD) minD = d;
          }
          const orthoBonus = (dx === 0 || dy === 0) ? 0.16 : 0;
          const score = minD + orthoBonus;
          if (score > bestScore) { bestScore = score; bestPt = { x: cx, y: cy }; }
        }
        pos.set(nb.to, bestPt || { x: pu.x, y: pu.y - hLen });
      }
    }
    for (const n of info.nodes) if (!pos.has(n.id)) pos.set(n.id, { x: n.c, y: n.r });
    return pos;
  }

  function layoutLewisCoords(info) {
    const getN = (id) => info.nodes.find((n) => n.id === id);
    const heavy = info.nodes.filter((n) => n.el !== 'H');
    if (!heavy.length) return new Map(info.nodes.map((n) => [n.id, { x: n.c, y: n.r }]));

    const heavyPos = (global.ChemBuilder && global.ChemBuilder.beautifySkeletalCoords)
      ? global.ChemBuilder.beautifySkeletalCoords(heavy, info)
      : new Map(heavy.map((n) => [n.id, { x: n.c, y: n.r }]));

    const ringBoost = info.rings > 0 ? 1.28 : 1.18;
    const pos = new Map();
    for (const n of heavy) {
      const p = heavyPos.get(n.id) || { x: n.c, y: n.r };
      pos.set(n.id, { x: p.x * ringBoost, y: p.y * ringBoost });
    }

    const heavyIds = heavy.map((n) => n.id), heavySet = new Set(heavyIds);
    const hAdj = new Map(heavyIds.map((id) => [id, (info.adj.get(id) || []).filter((nb) => heavySet.has(nb.to))]));
    let ringLists = [];
    if (global.ChemBuilderLayout && global.ChemBuilderLayout.findSSSR && info.rings > 0) {
      ringLists = global.ChemBuilderLayout.findSSSR(heavyIds, (id) => hAdj.get(id) || []);
    } else if (info.cycleNodes && info.cycleNodes.size >= 3) {
      ringLists = [[...info.cycleNodes].filter((id) => heavySet.has(id))];
    }
    const ringInfo = ringLists.map((ids) => {
      let sx = 0, sy = 0;
      ids.forEach((id) => { const p = pos.get(id); if (p) { sx += p.x; sy += p.y; } });
      const cx = sx / Math.max(1, ids.length), cy = sy / Math.max(1, ids.length);
      const rad = ids.reduce((s, id) => { const p = pos.get(id); return s + (p ? Math.hypot(p.x - cx, p.y - cy) : 0); }, 0) / Math.max(1, ids.length);
      return { ids: new Set(ids), cx, cy, rad };
    });

    const L_H = info.rings > 0 ? 0.80 : 0.74;
    const hMeta = [];
    for (const n of heavy) {
      const pu = pos.get(n.id);
      const nbs = info.adj.get(n.id) || [];
      const hNbs = nbs.filter((nb) => getN(nb.to).el === 'H');
      if (!hNbs.length) continue;

      const heavyAngs = nbs
        .filter((nb) => getN(nb.to).el !== 'H' && pos.has(nb.to))
        .map((nb) => Math.atan2(pos.get(nb.to).y - pu.y, pos.get(nb.to).x - pu.x))
        .sort((a, b) => a - b);

      const myRings = ringInfo.filter((rg) => rg.ids.has(n.id));
      let mid = 0, usable = Math.PI * 2;

      if (myRings.length) {
        let ox = 0, oy = 0;
        myRings.forEach((rg) => {
          const dx = pu.x - rg.cx, dy = pu.y - rg.cy, l = Math.hypot(dx, dy) || 1;
          ox += dx / l; oy += dy / l;
        });
        mid = Math.hypot(ox, oy) > 1e-4 ? Math.atan2(oy, ox) : 0;
        usable = hNbs.length === 2 ? Math.PI * 0.36 : Math.PI * 0.65;
      } else if (heavyAngs.length === 1) {
        mid = heavyAngs[0] + Math.PI;
        usable = hNbs.length === 3 ? Math.PI * 1.25 : Math.PI * 0.72;
      } else if (heavyAngs.length >= 2) {
        let bestG = -1, bestS = 0;
        for (let k = 0; k < heavyAngs.length; k++) {
          const a1 = heavyAngs[k];
          const a2 = heavyAngs[(k + 1) % heavyAngs.length] + (k === heavyAngs.length - 1 ? Math.PI * 2 : 0);
          if (a2 - a1 > bestG) { bestG = a2 - a1; bestS = a1; }
        }
        mid = bestS + bestG / 2;
        usable = Math.min(bestG * 0.72, Math.PI * 1.15);
      }

      const kh = hNbs.length;
      hNbs.forEach((nb, idx) => {
        let ang;
        if (kh === 1) ang = mid;
        else if (!heavyAngs.length) ang = -Math.PI / 2 + idx * ((Math.PI * 2) / kh);
        else ang = mid - usable / 2 + idx * (usable / (kh - 1));
        pos.set(nb.to, { x: pu.x + L_H * Math.cos(ang), y: pu.y + L_H * Math.sin(ang) });
        hMeta.push({ id: nb.to, par: n.id, inRing: myRings.length > 0 });
      });
    }

    for (const n of info.nodes) if (!pos.has(n.id)) pos.set(n.id, { x: n.c, y: n.r });

    const heavyEdges = info.activeEdges.filter((e) => heavySet.has(e.a) && heavySet.has(e.b));
    const allIds = [...pos.keys()];
    for (let it = 0; it < 34; it++) {
      for (const hm of hMeta) {
        const ph = pos.get(hm.id), pp = pos.get(hm.par);
        let fx = 0, fy = 0;
        for (const oid of allIds) {
          if (oid === hm.id || oid === hm.par) continue;
          const po = pos.get(oid);
          const dx = ph.x - po.x, dy = ph.y - po.y, d = Math.hypot(dx, dy) || 1e-4;
          const minD = 0.78;
          if (d < minD) { const push = ((minD - d) * 0.36) / d; fx += dx * push; fy += dy * push; }
        }
        for (const e of heavyEdges) {
          if (e.a === hm.par || e.b === hm.par) continue;
          const pa = pos.get(e.a), pb = pos.get(e.b);
          if (!pa || !pb) continue;
          const seg = ptSegDist2D(ph.x, ph.y, pa.x, pa.y, pb.x, pb.y);
          if (seg.d < 0.64) {
            const dx = ph.x - seg.cx, dy = ph.y - seg.cy, l = Math.hypot(dx, dy) || 1e-4;
            const push = ((0.64 - seg.d) * 0.38) / l; fx += dx * push; fy += dy * push;
          }
        }
        for (const rg of ringInfo) {
          const dx = ph.x - rg.cx, dy = ph.y - rg.cy, d = Math.hypot(dx, dy) || 1e-4;
          const minRingR = rg.rad + 0.34;
          if (d < minRingR) { const push = ((minRingR - d) * 0.55) / d; fx += dx * push; fy += dy * push; }
        }
        const nx = ph.x + fx - pp.x, ny = ph.y + fy - pp.y, nl = Math.hypot(nx, ny) || 1e-4;
        ph.x = pp.x + (nx / nl) * L_H;
        ph.y = pp.y + (ny / nl) * L_H;
      }
    }
    return pos;
  }

  function estimateLonePairs(node, info) {
    const gv = GROUP_VE[node.el];
    if (!gv || node.el === 'H' || node.el === 'C') return 0;
    const q = Number(node.charge || 0);
    const bo = (info.adj.get(node.id) || []).reduce((s, x) => s + x.order, 0);
    const effVal = Math.max(node.valence || 0, bo);
    return Math.max(0, Math.floor((gv - q - effVal) / 2));
  }

  function renderGraphSVG(info, opts = {}) {
    const W = opts.width || 240, H = opts.height || 115;
    const wrap = opts.wrap !== false;
    if (!info || !info.nodes || !info.nodes.length) {
      const empty = opts.emptyText ? `<text x="${(W / 2).toFixed(0)}" y="${(H / 2 + 4).toFixed(0)}" text-anchor="middle" fill="#64748b" font-size="11.5">${escSvg(opts.emptyText)}</text>` : '';
      return wrap ? `<svg viewBox="0 0 ${W} ${H}">${empty}</svg>` : empty;
    }

    const isPaper = typeof document !== 'undefined' && document.body && document.body.classList.contains('paper-theme');
    const bgPill = opts.bgPill || (isPaper ? '#ffffff' : '#09101d');
    const style = opts.style || 'ring';
    const showAll = style === 'full' || style === 'lewis';
    const isCond = style === 'condensed';
    const drawAromaticRing = !showAll && info.rings === 1;
    const hasC = info.nodes.some((n) => n.el === 'C');
    const getN = (id) => info.nodes.find((n) => n.id === id);

    const ringCs = info.nodes.filter((n) => (n.el === 'C' || n.el === 'N') && info.cycleNodes && info.cycleNodes.has(n.id));
    let aroSet = null;
    if (drawAromaticRing && ringCs.length === 6) {
      const rs = new Set(ringCs.map((n) => n.id));
      const re = info.activeEdges.filter((e) => rs.has(e.a) && rs.has(e.b));
      if (re.length === 6 && re.filter((e) => e.order === 2).length === 3) aroSet = rs;
    }

    const vis = info.nodes.filter((n) => showAll || !hasC || n.el !== 'H' || (info.adj.get(n.id) || []).length === 0);
    const vSet = new Set(vis.map((n) => n.id));

    let rawM;
    if (opts.preserveCoords || opts.textbook === false) {
      rawM = new Map(vis.map((n) => [n.id, { x: n.c, y: n.r }]));
    } else if (showAll) {
      rawM = layoutStraightFullCoords(info) || layoutLewisCoords(info);
    } else if (global.ChemBuilder && global.ChemBuilder.beautifySkeletalCoords) {
      rawM = global.ChemBuilder.beautifySkeletalCoords(vis, info);
    } else {
      rawM = new Map(vis.map((n) => [n.id, { x: n.c, y: n.r }]));
    }

    let mnX = Infinity, mxX = -Infinity, mnY = Infinity, mxY = -Infinity;
    for (const n of vis) {
      const p = rawM.get(n.id) || { x: n.c, y: n.r };
      if (p.x < mnX) mnX = p.x; if (p.x > mxX) mxX = p.x;
      if (p.y < mnY) mnY = p.y; if (p.y > mxY) mxY = p.y;
    }
    const padX = opts.padX ?? (showAll ? 34 : 50);
    const padY = opts.padY ?? (showAll ? 24 : 32);
    const maxScale = opts.maxScale || (W >= 300 ? (showAll ? 34 : 46) : (showAll ? 26 : 32));
    const sc = Math.min((W - padX) / Math.max(1, mxX - mnX), (H - padY) / Math.max(1, mxY - mnY), maxScale);
    const ox = (W - (mxX - mnX) * sc) / 2, oy = (H - (mxY - mnY) * sc) / 2;
    const toP = (n) => { const p = rawM.get(n.id) || { x: n.c, y: n.r }; return { x: ox + (p.x - mnX) * sc, y: oy + (p.y - mnY) * sc }; };

    const hlCol = opts.highlightReactiveColor || null;
    const out = [];
    for (const e of info.activeEdges) {
      if (!vSet.has(e.a) || !vSet.has(e.b)) continue;
      const na = getN(e.a), nb = getN(e.b);
      const pa = toP(na), pb = toP(nb), dx = pb.x - pa.x, dy = pb.y - pa.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      const ord = (aroSet && aroSet.has(e.a) && aroSet.has(e.b)) ? 1 : e.order;
      const isReactive = e.order >= 2 || na.el !== 'C' || nb.el !== 'C';
      const isCH = (na.el === 'H' || nb.el === 'H') && showAll;
      const col = (hlCol && isReactive) ? hlCol : (ord === 1 ? (isPaper ? (isCH ? '#64748b' : '#1e293b') : (isCH ? '#94a3b8' : '#cbd5e1')) : ord === 2 ? '#3b82f6' : '#f97316');
      const sw = (hlCol && isReactive) ? 2.6 : (isCH ? 1.5 : 2.0);
      const offs = ord === 1 ? [0] : ord === 2 ? [-2.4, 2.4] : [-4.0, 0, 4.0];
      for (const o of offs) {
        out.push(`<line x1="${(pa.x + nx * o).toFixed(1)}" y1="${(pa.y + ny * o).toFixed(1)}" x2="${(pb.x + nx * o).toFixed(1)}" y2="${(pb.y + ny * o).toFixed(1)}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`);
      }
    }

    if (aroSet) {
      let cx = 0, cy = 0; const pts = ringCs.map(toP);
      pts.forEach((p) => { cx += p.x; cy += p.y; }); cx /= 6; cy /= 6;
      const r = pts.reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / 6;
      const dash = isCond ? ' stroke-dasharray="3.5 2.5"' : '';
      out.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 0.56).toFixed(1)}" fill="none" stroke="#3b82f6" stroke-width="1.85"${dash}/>`);
    }

    const selId = opts.selectedAtomId;
    const chiralSet = opts.chiralIds instanceof Set ? opts.chiralIds : null;
    const baseFS = opts.fontSize || (showAll ? Math.max(8.5, Math.min(11, sc * 0.36)) : (W >= 300 ? (isCond ? 10.6 : 12.0) : 10.2));

    for (const n of vis) {
      const p = toP(n), vd = (info.adj.get(n.id) || []).filter((nb) => vSet.has(nb.to)).length;
      if (selId !== null && selId !== undefined && selId === n.id) {
        out.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="12" fill="rgba(245,158,11,0.28)" stroke="#f59e0b" stroke-width="2.2"/>`);
      }
      if (!showAll && !isCond && hasC && n.el === 'C' && vd >= 1 && !n.charge) continue;
      const hs = (info.adj.get(n.id) || []).filter((nb) => getN(nb.to).el === 'H').length;
      const q = Number(n.charge || 0);
      let baseTxt = n.el;
      if (!showAll && hasC && n.el !== 'H') {
        if (isCond || (n.el === 'C' && vd === 0) || n.el !== 'C') {
          baseTxt = hs > 0 ? n.el + 'H' + (hs > 1 ? toSubscript(hs) : '') : n.el;
        }
      }
      const fs = (showAll && n.el === 'H') ? Math.max(8, baseFS * 0.88) : baseFS;
      const pw = Math.max(9.5, baseTxt.length * (fs * 0.62) + 2.5);
      const ph = fs + 2.5;
      out.push(`<rect x="${(p.x - pw / 2).toFixed(1)}" y="${(p.y - ph / 2).toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="3" fill="${bgPill}"/><text x="${p.x.toFixed(1)}" y="${(p.y + fs * 0.35).toFixed(1)}" text-anchor="middle" font-size="${fs.toFixed(1)}" font-weight="800" fill="${getAtomColor(n.el, isPaper)}">${escSvg(baseTxt)}</text>`);

      if (q !== 0) {
        const qTxt = (Math.abs(q) > 1 ? Math.abs(q) : '') + (q > 0 ? '+' : '−');
        const qCol = q > 0 ? '#f87171' : '#60a5fa';
        out.push(`<text x="${(p.x + pw / 2 + 1.5).toFixed(1)}" y="${(p.y - fs * 0.25).toFixed(1)}" text-anchor="start" font-size="${Math.max(7.5, fs * 0.72).toFixed(1)}" font-weight="900" fill="${qCol}">${escSvg(qTxt)}</text>`);
      }

      if (opts.showLonePairs && style === 'lewis') {
        const lps = estimateLonePairs(n, info);
        if (lps > 0) {
          const lpCol = isPaper ? '#334155' : '#e2e8f0';
          const dotY = p.y - ph / 2 - 3;
          for (let k = 0; k < Math.min(lps, 2); k++) {
            const cx = p.x + (k === 0 && lps > 1 ? -5 : k === 1 ? 5 : 0);
            out.push(`<circle cx="${(cx - 1.6).toFixed(1)}" cy="${dotY.toFixed(1)}" r="1.4" fill="${lpCol}"/><circle cx="${(cx + 1.6).toFixed(1)}" cy="${dotY.toFixed(1)}" r="1.4" fill="${lpCol}"/>`);
          }
        }
      }

      if (chiralSet && chiralSet.has(n.id)) {
        out.push(`<text x="${(p.x - pw / 2 - 2).toFixed(1)}" y="${(p.y - fs * 0.25).toFixed(1)}" text-anchor="end" font-size="${Math.max(8, fs * 0.78).toFixed(1)}" font-weight="900" fill="#f59e0b">★</text>`);
      }
    }

    const inner = out.join('');
    return wrap ? `<svg viewBox="0 0 ${W} ${H}">${inner}</svg>` : inner;
  }

  function renderLayoutSVG(layout, opts = {}) {
    if (!layout || !layout.nodes || !layout.nodes.length) return renderGraphSVG(null, opts);
    return renderGraphSVG(analyzeLayout(layout), opts);
  }

  function renderSpecSVG(spec, opts = {}) {
    if (!spec || !global.ChemBuilder) {
      return `<div style="font-family:var(--font-mono);font-size:15px;font-weight:800;color:var(--accent);">${escSvg(spec || '—')}</div>`;
    }
    const lay = global.ChemBuilder.buildFromSpec(spec);
    if (!lay || !lay.nodes || !lay.nodes.length) return `<div class="hint-text">${escSvg(spec)}</div>`;
    return renderLayoutSVG(lay, opts);
  }

  global.ChemRender = {
    analyzeLayout,
    layoutLewisCoords,
    renderGraphSVG,
    renderLayoutSVG,
    renderSpecSVG,
    toSubscript,
    toSupCharge,
    getAtomColor,
    version: '1.5.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);