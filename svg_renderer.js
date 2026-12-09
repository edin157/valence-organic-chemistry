/**
 * svg_renderer.js v1.2 — Shared Skeletal, Condensed & Overlap-Free Lewis SVG Renderer
 * New in v1.2:
 *  - Straight horizontal chain & orthogonal H layout for style === 'full' (Full C&H)
 *    on acyclic molecules so chains read cleanly left-to-right
 *  - Keeps exact preserved coordinates when opts.preserveCoords = true (cis/trans)
 *  - Keeps 26-pass radial gap + spring repulsion for style === 'lewis'
 */
(function (global) {
  'use strict';

  const HALOGENS = new Set(['F','Cl','Br','I','At']);
  const NONMETALS = new Set(['H','C','N','O','F','P','S','Cl','Se','Br','I','He','Ne','Ar','Kr','Xe','Rn']);
  const METALLOIDS = new Set(['B','Si','Ge','As','Sb','Te','At']);

  function toSubscript(n) {
    const s = '₀₁₂₃₄₅₆₇₈₉';
    return String(n).split('').map(c => s[Number(c)] || c).join('');
  }
  function toSupCharge(q) {
    if (!q) return '';
    const s = '⁰¹²³⁴⁵⁶⁷⁸⁹', m = Math.abs(q);
    return (m > 1 ? String(m).split('').map(c => s[Number(c)] || c).join('') : '') + (q > 0 ? '⁺' : '⁻');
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
    const nodes = (layout.nodes || []).map(n => ({ charge: 0, ...n }));
    const adj = new Map(nodes.map(n => [n.id, []])), activeEdges = [];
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
    const deg = new Map(nodes.map(n => [n.id, adj.get(n.id).length])), pq = [], rem = new Set();
    for (const [id, d] of deg) if (d <= 1) pq.push(id);
    while (pq.length) {
      const u = pq.shift(); if (rem.has(u)) continue; rem.add(u);
      for (const nb of adj.get(u)) if (!rem.has(nb.to)) {
        const nd = deg.get(nb.to) - 1; deg.set(nb.to, nd);
        if (nd <= 1) pq.push(nb.to);
      }
    }
    const cycleNodes = new Set(nodes.filter(n => !rem.has(n.id)).map(n => n.id));
    let allSatisfied = nodes.length > 0;
    for (const n of nodes) {
      if (n.valence - adj.get(n.id).reduce((s, x) => s + x.order, 0) !== 0) allSatisfied = false;
    }
    return {
      nodes, adj, activeEdges, totalOrder, components, connected, rings, cycleNodes, allSatisfied,
      netCharge: nodes.reduce((s, n) => s + Number(n.charge || 0), 0)
    };
  }

  function layoutStraightFullCoords(info) {
    const getN = (id) => info.nodes.find(n => n.id === id);
    const heavy = info.nodes.filter(n => n.el !== 'H');
    if (!heavy.length || info.rings > 0) return null;

    // Find longest heavy-atom path
    const hIds = heavy.map(n => n.id), hSet = new Set(hIds);
    const hAdj = new Map(hIds.map(id => [id, (info.adj.get(id) || []).filter(nb => hSet.has(nb.to)).map(nb => nb.to)]));
    let bestPath = [hIds[0]];
    function dfs(u, path, seen) {
      if (path.length > bestPath.length) bestPath = path.slice();
      for (const v of (hAdj.get(u) || [])) {
        if (!seen.has(v)) { seen.add(v); path.push(v); dfs(v, path, seen); path.pop(); seen.delete(v); }
      }
    }
    for (const s of hIds) dfs(s, [s], new Set([s]));

    const pos = new Map(), placedHeavy = new Set();
    const step = 1.05;
    bestPath.forEach((id, i) => { pos.set(id, { x: i * step, y: 0 }); placedHeavy.add(id); });

    // Place side-chain heavy atoms cleanly above/below
    const bSet = new Set(bestPath);
    const bIndex = new Map(bestPath.map((id, i) => [id, i]));
    for (const n of heavy) {
      if (pos.has(n.id)) continue;
      const anc = (hAdj.get(n.id) || []).find(id => bSet.has(id));
      if (anc !== undefined) {
        const pa = pos.get(anc), colIdx = bIndex.get(anc) ?? 0;
        const dirY = colIdx % 2 === 0 ? -step : step;
        pos.set(n.id, { x: pa.x, y: pa.y + dirY });
        placedHeavy.add(n.id);
      }
    }
    for (const n of heavy) if (!pos.has(n.id)) pos.set(n.id, { x: pos.size * step, y: 0 });

    // Place attached H atoms orthogonally (top/bottom/left/right) without overlap
    const hLen = 0.72;
    for (const n of heavy) {
      const pu = pos.get(n.id);
      const nbs = info.adj.get(n.id) || [];
      const hNbs = nbs.filter(nb => getN(nb.to).el === 'H');
      if (!hNbs.length) continue;

      const occAngs = nbs
        .filter(nb => getN(nb.to).el !== 'H' && pos.has(nb.to))
        .map(nb => Math.atan2(pos.get(nb.to).y - pu.y, pos.get(nb.to).x - pu.x));

      const candDirs = [
        [0, -1], [0, 1], [-1, 0], [1, 0],
        [-0.707, -0.707], [0.707, -0.707], [-0.707, 0.707], [0.707, 0.707]
      ];
      const ranked = candDirs.slice().sort((d1, d2) => {
        const a1 = Math.atan2(d1[1], d1[0]), a2 = Math.atan2(d2[1], d2[0]);
        const min1 = occAngs.length ? Math.min(...occAngs.map(oa => Math.abs(((a1 - oa + Math.PI * 3) % (Math.PI * 2)) - Math.PI))) : Math.PI;
        const min2 = occAngs.length ? Math.min(...occAngs.map(oa => Math.abs(((a2 - oa + Math.PI * 3) % (Math.PI * 2)) - Math.PI))) : Math.PI;
        return min2 - min1;
      });

      hNbs.forEach((nb, idx) => {
        const [dx, dy] = ranked[idx % ranked.length];
        pos.set(nb.to, { x: pu.x + dx * hLen, y: pu.y + dy * hLen });
      });
    }
    for (const n of info.nodes) if (!pos.has(n.id)) pos.set(n.id, { x: n.c, y: n.r });
    return pos;
  }

  function layoutLewisCoords(info) {
    const getN = (id) => info.nodes.find(n => n.id === id);
    const heavy = info.nodes.filter(n => n.el !== 'H');
    if (!heavy.length) return new Map(info.nodes.map(n => [n.id, { x: n.c, y: n.r }]));

    const heavyPos = (global.ChemBuilder && global.ChemBuilder.beautifySkeletalCoords)
      ? global.ChemBuilder.beautifySkeletalCoords(heavy, info)
      : new Map(heavy.map(n => [n.id, { x: n.c, y: n.r }]));

    const pos = new Map();
    for (const n of heavy) {
      const p = heavyPos.get(n.id) || { x: n.c, y: n.r };
      pos.set(n.id, { x: p.x, y: p.y });
    }

    const L_H = 0.72;
    const hMeta = [];
    for (const n of heavy) {
      const pu = pos.get(n.id);
      const nbs = info.adj.get(n.id) || [];
      const hNbs = nbs.filter(nb => getN(nb.to).el === 'H');
      if (!hNbs.length) continue;

      const heavyAngs = nbs
        .filter(nb => getN(nb.to).el !== 'H' && pos.has(nb.to))
        .map(nb => Math.atan2(pos.get(nb.to).y - pu.y, pos.get(nb.to).x - pu.x))
        .sort((a, b) => a - b);

      let startA = -Math.PI, gap = Math.PI * 2;
      if (heavyAngs.length === 1) {
        startA = heavyAngs[0];
        gap = Math.PI * 2;
      } else if (heavyAngs.length >= 2) {
        let bestG = -1, bestS = 0;
        for (let k = 0; k < heavyAngs.length; k++) {
          const a1 = heavyAngs[k];
          const a2 = heavyAngs[(k + 1) % heavyAngs.length] + (k === heavyAngs.length - 1 ? Math.PI * 2 : 0);
          if (a2 - a1 > bestG) { bestG = a2 - a1; bestS = a1; }
        }
        startA = bestS; gap = bestG;
      }

      const kh = hNbs.length;
      const usable = heavyAngs.length ? Math.min(gap * 0.80, Math.PI * 1.40) : Math.PI * 2;
      const mid = startA + gap / 2;
      hNbs.forEach((nb, idx) => {
        let ang;
        if (kh === 1) ang = mid;
        else if (!heavyAngs.length) ang = -Math.PI / 2 + idx * ((Math.PI * 2) / kh);
        else ang = mid - usable / 2 + idx * (usable / (kh - 1));
        pos.set(nb.to, { x: pu.x + L_H * Math.cos(ang), y: pu.y + L_H * Math.sin(ang) });
        hMeta.push({ id: nb.to, par: n.id });
      });
    }

    for (const n of info.nodes) if (!pos.has(n.id)) pos.set(n.id, { x: n.c, y: n.r });

    const allIds = [...pos.keys()];
    for (let it = 0; it < 26; it++) {
      for (const hm of hMeta) {
        const ph = pos.get(hm.id), pp = pos.get(hm.par);
        let fx = 0, fy = 0;
        for (const oid of allIds) {
          if (oid === hm.id || oid === hm.par) continue;
          const po = pos.get(oid);
          const dx = ph.x - po.x, dy = ph.y - po.y, d = Math.hypot(dx, dy) || 1e-4;
          const minD = 0.68;
          if (d < minD) {
            const push = ((minD - d) * 0.36) / d;
            fx += dx * push; fy += dy * push;
          }
        }
        const nx = ph.x + fx - pp.x, ny = ph.y + fy - pp.y, nl = Math.hypot(nx, ny) || 1e-4;
        ph.x = pp.x + (nx / nl) * L_H;
        ph.y = pp.y + (ny / nl) * L_H;
      }
    }
    return pos;
  }

  function renderGraphSVG(info, opts = {}) {
    const W = opts.width || 240, H = opts.height || 115;
    const wrap = opts.wrap !== false;
    if (!info || !info.nodes || !info.nodes.length) {
      const empty = opts.emptyText ? `<text x="${(W/2).toFixed(0)}" y="${(H/2+4).toFixed(0)}" text-anchor="middle" fill="#64748b" font-size="11.5">${opts.emptyText}</text>` : '';
      return wrap ? `<svg viewBox="0 0 ${W} ${H}">${empty}</svg>` : empty;
    }

    const isPaper = typeof document !== 'undefined' && document.body && document.body.classList.contains('paper-theme');
    const bgPill = opts.bgPill || (isPaper ? '#ffffff' : '#09101d');
    const style = opts.style || 'ring';
    const showAll = style === 'full' || style === 'lewis';
    const isCond = style === 'condensed';
    const useCircle = style === 'ring' || style === 'condensed';
    const hasC = info.nodes.some(n => n.el === 'C');
    const getN = (id) => info.nodes.find(n => n.id === id);

    const ringCs = info.nodes.filter(n => n.el === 'C' && info.cycleNodes && info.cycleNodes.has(n.id));
    let aroSet = null;
    if (useCircle && !showAll && info.rings === 1 && ringCs.length === 6) {
      const rs = new Set(ringCs.map(n => n.id));
      const re = info.activeEdges.filter(e => rs.has(e.a) && rs.has(e.b));
      if (re.length === 6 && re.filter(e => e.order === 2).length === 3) aroSet = rs;
    }

    const vis = info.nodes.filter(n => showAll || !hasC || n.el !== 'H' || (info.adj.get(n.id) || []).length === 0);
    const vSet = new Set(vis.map(n => n.id));

    let rawM;
    if (opts.preserveCoords || opts.textbook === false) {
      rawM = new Map(vis.map(n => [n.id, { x: n.c, y: n.r }]));
    } else if (style === 'full') {
      rawM = layoutStraightFullCoords(info) || layoutLewisCoords(info);
    } else if (style === 'lewis') {
      rawM = layoutLewisCoords(info);
    } else if (global.ChemBuilder && global.ChemBuilder.beautifySkeletalCoords) {
      rawM = global.ChemBuilder.beautifySkeletalCoords(vis, info);
    } else {
      rawM = new Map(vis.map(n => [n.id, { x: n.c, y: n.r }]));
    }

    let mnX = Infinity, mxX = -Infinity, mnY = Infinity, mxY = -Infinity;
    for (const n of vis) {
      const p = rawM.get(n.id) || { x: n.c, y: n.r };
      if (p.x < mnX) mnX = p.x; if (p.x > mxX) mxX = p.x;
      if (p.y < mnY) mnY = p.y; if (p.y > mxY) mxY = p.y;
    }
    const padX = opts.padX ?? (showAll ? 36 : 52);
    const padY = opts.padY ?? (showAll ? 24 : 34);
    const maxScale = opts.maxScale || (W >= 300 ? (showAll ? 36 : 46) : (showAll ? 28 : 30));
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
      pts.forEach(p => { cx += p.x; cy += p.y; }); cx /= 6; cy /= 6;
      const r = pts.reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / 6;
      out.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 0.57).toFixed(1)}" fill="none" stroke="#3b82f6" stroke-width="1.9"/>`);
    }

    const selId = opts.selectedAtomId;
    const baseFS = opts.fontSize || (showAll ? Math.max(8.5, Math.min(11, sc * 0.36)) : (W >= 300 ? (isCond ? 11.2 : 12.2) : 10.5));
    for (const n of vis) {
      const p = toP(n), vd = (info.adj.get(n.id) || []).filter(nb => vSet.has(nb.to)).length;
      if (selId !== null && selId !== undefined && selId === n.id) {
        out.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="12" fill="rgba(245,158,11,0.28)" stroke="#f59e0b" stroke-width="2.2"/>`);
      }
      if ((!showAll && !isCond && hasC && n.el === 'C' && vd >= 1 && !n.charge) || (isCond && aroSet && aroSet.has(n.id))) continue;
      const hs = (info.adj.get(n.id) || []).filter(nb => getN(nb.to).el === 'H').length;
      let t = n.el + toSupCharge(Number(n.charge || 0));
      if (!showAll && hasC && n.el !== 'H') {
        if (isCond || (n.el === 'C' && vd === 0) || n.el !== 'C') {
          t = (hs > 0 ? n.el + 'H' + (hs > 1 ? toSubscript(hs) : '') : n.el) + toSupCharge(Number(n.charge || 0));
        }
      }
      const fs = (showAll && n.el === 'H') ? Math.max(8, baseFS * 0.88) : baseFS;
      const pw = Math.max(11, t.length * (fs * 0.68) + 4);
      const ph = fs + 4;
      out.push(`<rect x="${(p.x - pw / 2).toFixed(1)}" y="${(p.y - ph / 2).toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="3.5" fill="${bgPill}"/><text x="${p.x.toFixed(1)}" y="${(p.y + fs * 0.35).toFixed(1)}" text-anchor="middle" font-size="${fs.toFixed(1)}" font-weight="800" fill="${getAtomColor(n.el, isPaper)}">${t}</text>`);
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
      return `<div style="font-family:var(--font-mono);font-size:15px;font-weight:800;color:var(--accent);">${spec || '—'}</div>`;
    }
    const lay = global.ChemBuilder.buildFromSpec(spec);
    if (!lay || !lay.nodes || !lay.nodes.length) return `<div class="hint-text">${spec}</div>`;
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
    version: '1.2.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);