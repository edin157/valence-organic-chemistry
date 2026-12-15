/**
 * renderer_3d.js v1.4 — Offline 3D VSEPR Coordinate Generator & Touch Renderer
 * Upgrades in v1.4:
 *  - Fixed electrostatic delta sign ((enSelf - enNb) instead of (enNb - enSelf)) so δ− is red & δ+ is blue
 *  - Added Beryllium (Be) CPK/EN/bond-length + Seesaw (AX₄E) & T-shaped (AX₃E₂) VSEPR directions
 *  - Added touch-action: none on attached canvases for smooth mobile rotation & pinch-zoom
 */
(function (global) {
  'use strict';

  const CPK = {
    H:  { main:'#3b82f6', hi:'#93c5fd', dark:'#1e3a8a', text:'#f8fafc', r:0.32, vdw:1.10 },
    Be: { main:'#84cc16', hi:'#bef264', dark:'#365314', text:'#0f172a', r:0.46, vdw:1.50 },
    C:  { main:'#22c55e', hi:'#86efac', dark:'#14532d', text:'#f8fafc', r:0.48, vdw:1.55 },
    N:  { main:'#eab308', hi:'#fef08a', dark:'#713f12', text:'#0f172a', r:0.46, vdw:1.45 },
    O:  { main:'#f1f5f9', hi:'#ffffff', dark:'#64748b', text:'#0f172a', r:0.44, vdw:1.40 },
    F:  { main:'#2dd4bf', hi:'#99f6e4', dark:'#115e59', text:'#0f172a', r:0.42, vdw:1.35 },
    Cl: { main:'#14b8a6', hi:'#5eead4', dark:'#134e4a', text:'#f8fafc', r:0.54, vdw:1.68 },
    Br: { main:'#b45309', hi:'#fbbf24', dark:'#451a03', text:'#f8fafc', r:0.58, vdw:1.78 },
    I:  { main:'#9333ea', hi:'#d8b4fe', dark:'#3b0764', text:'#f8fafc', r:0.62, vdw:1.88 },
    S:  { main:'#f59e0b', hi:'#fde68a', dark:'#78350f', text:'#0f172a', r:0.54, vdw:1.70 },
    P:  { main:'#f97316', hi:'#fdba74', dark:'#7c2d12', text:'#f8fafc', r:0.54, vdw:1.70 },
    B:  { main:'#fb7185', hi:'#fecdd3', dark:'#881337', text:'#f8fafc', r:0.48, vdw:1.60 },
    Si: { main:'#d97706', hi:'#fcd34d', dark:'#78350f', text:'#f8fafc', r:0.56, vdw:1.75 }
  };
  const O_PAPER = { main:'#dc2626', hi:'#fca5a5', dark:'#7f1d1d', text:'#ffffff', r:0.44, vdw:1.40 };
  const EN = {
    F:3.98, O:3.44, Cl:3.16, N:3.04, Br:2.96, I:2.66, S:2.58, C:2.55, Se:2.55,
    H:2.20, P:2.19, As:2.18, Te:2.10, Sb:2.05, B:2.04, Ge:2.01, Sn:1.96, Si:1.90, Ga:1.81, In:1.78, Al:1.61, Be:1.57
  };
  const METAL_STYLE = { main:'#a855f7', hi:'#e9d5ff', dark:'#4c1d95', text:'#f8fafc', r:0.58, vdw:1.85 };
  const NONMETALS = new Set(['H','C','N','O','F','P','S','Cl','Se','Br','I','He','Ne','Ar','Kr','Xe','Rn','B','Si','Ge','As','Sb','Te','At']);
  const GROUP_VE = {
    H:1,He:2,Li:1,Be:2,B:3,C:4,N:5,O:6,F:7,Ne:8,
    Na:1,Mg:2,Al:3,Si:4,P:5,S:6,Cl:7,Ar:8,K:1,Ca:2,Ga:3,Ge:4,As:5,Se:6,Br:7,In:3,Sn:4,Sb:5,Te:6,I:7,Pb:4,Bi:5
  };
  function getCPK(el, isPaper = false) {
    if (el === 'O' && isPaper) return O_PAPER;
    return CPK[el] || (!NONMETALS.has(el) ? METAL_STYLE : { main:'#fb923c', hi:'#fed7aa', dark:'#7c2d12', text:'#f8fafc', r:0.50, vdw:1.65 });
  }

  function getPolarityStyle(delta, baseR, baseVdw) {
    if (delta <= -0.18) return { main:'#ef4444', hi:'#fca5a5', dark:'#7f1d1d', text:'#fff', r:baseR, vdw:baseVdw, tag:'δ−' };
    if (delta <= -0.07) return { main:'#f97316', hi:'#fdba74', dark:'#7c2d12', text:'#fff', r:baseR, vdw:baseVdw, tag:'δ−' };
    if (delta >= 0.18)  return { main:'#2563eb', hi:'#93c5fd', dark:'#1e3a8a', text:'#fff', r:baseR, vdw:baseVdw, tag:'δ+' };
    if (delta >= 0.07)  return { main:'#38bdf8', hi:'#bae6fd', dark:'#0c4a6e', text:'#0f172a', r:baseR, vdw:baseVdw, tag:'δ+' };
    return { main:'#94a3b8', hi:'#e2e8f0', dark:'#475569', text:'#0f172a', r:baseR, vdw:baseVdw, tag:'' };
  }

  const vAdd = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const vSub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const vScale = (a, s) => [a[0]*s, a[1]*s, a[2]*s];
  const vDot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const vCross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const vLen = (a) => Math.hypot(a[0], a[1], a[2]);
  const vNorm = (a) => { const l = vLen(a); return l > 1e-6 ? [a[0]/l, a[1]/l, a[2]/l] : [1,0,0]; };
  function orthoBasis(u) { const n = vNorm(u), ref = Math.abs(n[2]) < 0.85 ? [0,0,1] : [1,0,0], b1 = vNorm(vCross(n, ref)); return [n, b1, vCross(n, b1)]; }
  function matMul(A, B) { const C = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) C[r*3+c] = A[r*3]*B[c] + A[r*3+1]*B[3+c] + A[r*3+2]*B[6+c]; return C; }
  const matRotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1,0,0, 0,c,-s, 0,s,c]; };
  const matRotY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c,0,s, 0,1,0, -s,0,c]; };
  const matVec  = (M, v) => [M[0]*v[0] + M[1]*v[1] + M[2]*v[2], M[3]*v[0] + M[4]*v[1] + M[5]*v[2], M[6]*v[0] + M[7]*v[1] + M[8]*v[2]];

  function targetBondLen(elA, elB, order) {
    if (elA === 'H' || elB === 'H') {
      const o = elA === 'H' ? elB : elA;
      if (o === 'O') return 0.96; if (o === 'N') return 1.01; if (o === 'B') return 1.19;
      if (o === 'S') return 1.34; if (o === 'P') return 1.42; if (o === 'Si') return 1.48; if (o === 'Al') return 1.58;
      return 1.09;
    }
    if (order >= 3) return (elA === 'O' || elB === 'O') ? 1.13 : 1.20;
    if (order === 2) return (elA === 'O' && elB === 'O') ? 1.21 : (elA === 'O' || elB === 'O') ? 1.23 : 1.34;
    if (elA === 'Be' || elB === 'Be') return 1.77;
    if (!NONMETALS.has(elA) || !NONMETALS.has(elB)) return 2.02;
    if (['Cl','S','Br','P','Si'].includes(elA) || ['Cl','S','Br','P','Si'].includes(elB)) return 1.76;
    if (elA === 'O' && elB === 'O') return 1.45;
    if (elA === 'O' || elB === 'O') return 1.43;
    if (elA === 'N' || elB === 'N') return 1.47;
    return 1.54;
  }

  function atomElectronic(node, info, fn) {
    if (global.ChemNomenclature && global.ChemNomenclature.inspectAtom) {
      const e = global.ChemNomenclature.inspectAtom(node, info, fn);
      return { hyb: String(e.hybridization || 'sp3').replace('²', '2').replace('³', '3'), lp: e.lonePairs || 0 };
    }
    const nbs = info.adj.get(node.id) || [], bo = nbs.reduce((s, x) => s + x.order, 0), gv = GROUP_VE[node.el];
    const lp = (gv !== undefined && NONMETALS.has(node.el) && node.el !== 'H') ? Math.max(0, Math.floor((gv - (node.charge || 0) - Math.max(node.valence || 0, bo)) / 2)) : 0;
    const sn = nbs.length + lp;
    return { hyb: node.el === 'H' ? '1s' : sn <= 2 ? 'sp' : sn === 3 ? 'sp2' : sn === 4 ? 'sp3' : sn === 5 ? 'sp3d' : 'sp3d2', lp };
  }

  function build3DModel(info, fn) {
    if (!info || !info.nodes || !info.nodes.length) return null;
    const nodes = info.nodes, n = nodes.length, idxOf = new Map(nodes.map((nd, i) => [nd.id, i]));
    const adj = Array.from({ length: n }, () => []), bonds = [], is12 = new Set();
    for (const e of info.activeEdges) {
      const a = idxOf.get(e.a), b = idxOf.get(e.b); if (a === undefined || b === undefined) continue;
      adj[a].push({ to: b, order: e.order }); adj[b].push({ to: a, order: e.order }); bonds.push({ a, b, order: e.order }); is12.add(a < b ? `${a}-${b}` : `${b}-${a}`);
    }
    const meta = nodes.map((nd, i) => {
      const e = atomElectronic(nd, info, fn);
      const enSelf = EN[nd.el] ?? 1.4;
      let delta = Number(nd.charge || 0) * 0.7;
      for (const nb of adj[i]) {
        const enNb = EN[nodes[nb.to].el] ?? 1.4;
        // Negative delta = electron-rich (δ−, red); positive delta = electron-poor (δ+, blue)
        delta += (enSelf - enNb) * 0.28 * Math.min(2, nb.order);
      }
      return { id: nd.id, el: nd.el, charge: Number(nd.charge || 0), hyb: e.hyb, lp: e.lp, delta };
    });

    const heavyNodes = nodes.filter((nd) => nd.el !== 'H');
    const seed2D = (global.ChemBuilder && global.ChemBuilder.beautifySkeletalCoords && heavyNodes.length) ? global.ChemBuilder.beautifySkeletalCoords(heavyNodes, info) : new Map(heavyNodes.map((nd) => [nd.id, { x: nd.c, y: nd.r }]));
    const pos = new Array(n).fill(null), hIdxs = heavyNodes.map((nd) => idxOf.get(nd.id));

    if (hIdxs.length) {
      const depth = new Int32Array(n).fill(-1);
      for (const hI of hIdxs) {
        if (depth[hI] !== -1) continue; depth[hI] = 0; const q = [hI];
        while (q.length) { const u = q.shift(); for (const nb of adj[u]) if (nodes[nb.to].el !== 'H' && depth[nb.to] === -1) { depth[nb.to] = depth[u] + 1; q.push(nb.to); } }
      }
      for (const hI of hIdxs) {
        const nd = nodes[hI], p2 = seed2D.get(nd.id) || { x: nd.c, y: nd.r }, inR = info.cycleNodes && info.cycleNodes.has(nd.id);
        const z = meta[hI].hyb === 'sp3' ? ((depth[hI] % 2 === 0 ? 1 : -1) * (inR ? 0.36 : 0.22)) : 0;
        pos[hI] = [p2.x * 1.48, -p2.y * 1.48, z];
      }
    }
    let isoX = 0; for (let i = 0; i < n; i++) if (!pos[i] && adj[i].every((nb) => !pos[nb.to])) { pos[i] = [isoX, 0, 0]; isoX += 2.2; }

    const TET = [vNorm([1,1,1]), vNorm([1,-1,-1]), vNorm([-1,1,-1]), vNorm([-1,-1,1])];
    const TRIG = [[1,0,0], [-0.5,Math.sqrt(3)/2,0], [-0.5,-Math.sqrt(3)/2,0]];
    const TBP = [[1,0,0], [-0.5,Math.sqrt(3)/2,0], [-0.5,-Math.sqrt(3)/2,0], [0,0,1], [0,0,-1]];
    const OCT = [[1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1]];
    const pq = []; for (let i = 0; i < n; i++) if (pos[i]) pq.push(i);
    while (pq.length) {
      const u = pq.shift(), unp = adj[u].filter((nb) => !pos[nb.to]); if (!unp.length) continue;
      const pl = adj[u].filter((nb) => !!pos[nb.to]), hyb = meta[u].hyb, lp = meta[u].lp; let dirs = [];
      if (!pl.length) dirs = hyb === 'sp' ? [[1,0,0], [-1,0,0]] : hyb === 'sp2' ? TRIG : hyb === 'sp3d' ? TBP : hyb === 'sp3d2' ? OCT : TET;
      else if (pl.length === 1) {
        const uV = vNorm(vSub(pos[pl[0].to], pos[u])), [, b1, b2] = orthoBasis(uV);
        if (hyb === 'sp') dirs = [vScale(uV, -1)];
        else if (hyb === 'sp2') {
          let pb = b1; const pn = adj[pl[0].to].find((x) => x.to !== u && pos[x.to]);
          if (pn) { const rv = vSub(pos[pn.to], pos[pl[0].to]), pr = vSub(rv, vScale(uV, vDot(rv, uV))); if (vLen(pr) > 1e-4) pb = vNorm(pr); }
          dirs = [vAdd(vScale(uV, -0.5), vScale(pb, Math.sqrt(3) / 2)), vAdd(vScale(uV, -0.5), vScale(pb, -Math.sqrt(3) / 2))];
        } else if (hyb === 'sp3d' && lp === 2) {
          // T-shaped (AX3E2): two axial (~180°) + one equatorial
          dirs = [vScale(uV, -1), b1, b2];
        } else {
          for (let k = 0; k < 3; k++) {
            const ph = k * 2 * Math.PI / 3 + (u % 2) * Math.PI / 3;
            dirs.push(vAdd(vScale(uV, -1 / 3), vScale(vAdd(vScale(b1, Math.cos(ph)), vScale(b2, Math.sin(ph))), Math.sqrt(8) / 3)));
          }
        }
      } else if (pl.length === 2) {
        const v1 = vNorm(vSub(pos[pl[0].to], pos[u])), v2 = vNorm(vSub(pos[pl[1].to], pos[u])), bis = vAdd(v1, v2), away = vLen(bis) > 1e-4 ? vScale(vNorm(bis), -1) : [0,1,0];
        const nr = vCross(v1, v2), nrm = vLen(nr) > 1e-4 ? vNorm(nr) : orthoBasis(away)[1];
        if (hyb === 'sp2') dirs = [away];
        else if (hyb === 'sp3d' && lp === 1) dirs = [nrm, vScale(nrm, -1)]; // Seesaw (AX4E)
        else dirs = [vNorm(vAdd(vScale(away, Math.cos(54.75 * Math.PI / 180)), vScale(nrm, Math.sin(54.75 * Math.PI / 180)))), vNorm(vAdd(vScale(away, Math.cos(54.75 * Math.PI / 180)), vScale(nrm, -Math.sin(54.75 * Math.PI / 180))))];
      } else {
        let sv = [0,0,0]; for (const nb of pl) sv = vAdd(sv, vNorm(vSub(pos[nb.to], pos[u])));
        dirs = [vLen(sv) > 1e-4 ? vScale(vNorm(sv), -1) : [0,0,1]];
      }
      unp.forEach((nb, idx) => { pos[nb.to] = vAdd(pos[u], vScale(vNorm(dirs[idx % dirs.length]), targetBondLen(meta[u].el, meta[nb.to].el, nb.order))); pq.push(nb.to); });
    }
    for (let i = 0; i < n; i++) if (!pos[i]) pos[i] = [i * 1.5, 0, 0];

    const angles = [], is13 = new Set();
    for (let i = 0; i < n; i++) {
      const nbs = adj[i]; if (nbs.length < 2) continue;
      const hyb = meta[i].hyb, lp = meta[i].lp, deg = hyb === 'sp' ? 180 : hyb === 'sp2' ? 120 : lp >= 2 ? 104.5 : lp === 1 ? 107 : 109.47;
      for (let a = 0; a < nbs.length; a++) for (let b = a + 1; b < nbs.length; b++) {
        const j = nbs[a].to, k = nbs[b].to, jk = j < k ? `${j}-${k}` : `${k}-${j}`; if (is12.has(jk)) continue;
        const Lj = targetBondLen(meta[i].el, meta[j].el, nbs[a].order), Lk = targetBondLen(meta[i].el, meta[k].el, nbs[b].order);
        angles.push({ j, k, dTgt: Math.sqrt(Math.max(0.01, Lj * Lj + Lk * Lk - 2 * Lj * Lk * Math.cos(deg * Math.PI / 180))) }); is13.add(jk);
      }
    }
    const forces = Array.from({ length: n }, () => [0,0,0]), ITERS = n > 50 ? 85 : 140;
    for (let it = 0; it < ITERS; it++) {
      for (let i = 0; i < n; i++) forces[i][0] = forces[i][1] = forces[i][2] = 0;
      for (const e of bonds) { const t = targetBondLen(meta[e.a].el, meta[e.b].el, e.order), dx = pos[e.b][0] - pos[e.a][0], dy = pos[e.b][1] - pos[e.a][1], dz = pos[e.b][2] - pos[e.a][2], d = Math.hypot(dx, dy, dz) || 1e-4, m = ((d - t) * 0.44) / d; forces[e.a][0] += dx * m; forces[e.a][1] += dy * m; forces[e.a][2] += dz * m; forces[e.b][0] -= dx * m; forces[e.b][1] -= dy * m; forces[e.b][2] -= dz * m; }
      for (const ag of angles) { const dx = pos[ag.k][0] - pos[ag.j][0], dy = pos[ag.k][1] - pos[ag.j][1], dz = pos[ag.k][2] - pos[ag.j][2], d = Math.hypot(dx, dy, dz) || 1e-4, m = ((d - ag.dTgt) * 0.20) / d; forces[ag.j][0] += dx * m; forces[ag.j][1] += dy * m; forces[ag.j][2] += dz * m; forces[ag.k][0] -= dx * m; forces[ag.k][1] -= dy * m; forces[ag.k][2] -= dz * m; }
      for (let i = 0; i < n; i++) if (meta[i].hyb === 'sp2' && adj[i].length === 3) { const pA = pos[adj[i][0].to], pB = pos[adj[i][1].to], pC = pos[adj[i][2].to], nr = vCross(vSub(pB, pA), vSub(pC, pA)), nl = vLen(nr); if (nl > 1e-4) { const uN = vScale(nr, 1 / nl), dp = vDot(vSub(pos[i], pA), uN) * 0.34; forces[i][0] -= uN[0] * dp; forces[i][1] -= uN[1] * dp; forces[i][2] -= uN[2] * dp; } }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const k = `${i}-${j}`; if (is12.has(k) || is13.has(k)) continue; const dx = pos[j][0] - pos[i][0], dy = pos[j][1] - pos[i][1], dz = pos[j][2] - pos[i][2], d = Math.hypot(dx, dy, dz) || 1e-4, rm = (meta[i].el === 'H' || meta[j].el === 'H') ? 1.72 : 2.35; if (d < rm) { const m = ((rm - d) * 0.11) / d; forces[i][0] -= dx * m; forces[i][1] -= dy * m; forces[i][2] -= dz * m; forces[j][0] += dx * m; forces[j][1] += dy * m; forces[j][2] += dz * m; } }
      for (let i = 0; i < n; i++) { const fl = vLen(forces[i]), cap = fl > 0.32 ? 0.32 / fl : 1; pos[i][0] += forces[i][0] * cap; pos[i][1] += forces[i][1] * cap; pos[i][2] += forces[i][2] * cap; }
    }
    let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += pos[i][0]; cy += pos[i][1]; cz += pos[i][2]; } cx /= n; cy /= n; cz /= n;
    let maxR = 1.2; for (let i = 0; i < n; i++) { pos[i][0] -= cx; pos[i][1] -= cy; pos[i][2] -= cz; const r = vLen(pos[i]) + getCPK(meta[i].el).r; if (r > maxR) maxR = r; }

    const lonePairLobes = [];
    for (let i = 0; i < n; i++) {
      const lp = meta[i].lp; if (lp <= 0) continue;
      const nbs = adj[i]; let dirs = [];
      if (!nbs.length) dirs = TET.slice(0, lp);
      else if (nbs.length === 1) { const uV = vNorm(vSub(pos[nbs[0].to], pos[i])), [, b1, b2] = orthoBasis(uV); if (lp === 1) dirs = [vScale(uV, -1)]; else if (lp === 2) dirs = [vAdd(vScale(uV, -0.5), vScale(b1, Math.sqrt(3) / 2)), vAdd(vScale(uV, -0.5), vScale(b1, -Math.sqrt(3) / 2))]; else for (let k = 0; k < 3; k++) { const ph = k * 2 * Math.PI / 3; dirs.push(vAdd(vScale(uV, -1 / 3), vScale(vAdd(vScale(b1, Math.cos(ph)), vScale(b2, Math.sin(ph))), Math.sqrt(8) / 3))); } }
      else if (nbs.length === 2) { const v1 = vNorm(vSub(pos[nbs[0].to], pos[i])), v2 = vNorm(vSub(pos[nbs[1].to], pos[i])), bis = vAdd(v1, v2), away = vLen(bis) > 1e-4 ? vScale(vNorm(bis), -1) : [0,1,0], nr = vCross(v1, v2), nrm = vLen(nr) > 1e-4 ? vNorm(nr) : orthoBasis(away)[1]; dirs = lp === 1 ? [away] : [vNorm(vAdd(vScale(away, Math.cos(54.75 * Math.PI / 180)), vScale(nrm, Math.sin(54.75 * Math.PI / 180)))), vNorm(vAdd(vScale(away, Math.cos(54.75 * Math.PI / 180)), vScale(nrm, -Math.sin(54.75 * Math.PI / 180))))]; }
      else { let sv = [0,0,0]; for (const nb of nbs) sv = vAdd(sv, vNorm(vSub(pos[nb.to], pos[i]))); dirs = [vLen(sv) > 1e-4 ? vScale(vNorm(sv), -1) : [0,0,1]]; }
      for (let k = 0; k < Math.min(lp, dirs.length); k++) lonePairLobes.push({ atomIdx: i, dir: vNorm(dirs[k]) });
    }
    return { atoms: meta, pos, bonds, lonePairLobes, radius: maxR };
  }

  function toSupQ(q) { if (!q) return ''; const m = Math.abs(q); return (m > 1 ? String(m) : '') + (q > 0 ? '+' : '−'); }

  function renderSubScene(ctx, model, rotMat, cx, cy, camDist, fov, opts, mirrorX, isPaper) {
    const style = opts.style || 'ball-stick', showLP = !!opts.showLonePairs && style !== 'space-fill', showLabels = !!opts.showLabels;
    const polMode = !!opts.polarityMode, selId = opts.selectedAtomId;
    const project = (v3) => {
      const mV = mirrorX ? [-v3[0], v3[1], v3[2]] : v3;
      const r = matVec(rotMat, mV), pScale = fov / Math.max(1.2, camDist - r[2]);
      return { x: cx + r[0] * pScale, y: cy - r[1] * pScale, z: r[2], s: pScale };
    };
    const pAtoms = model.pos.map(project), list = [];
    for (let i = 0; i < model.atoms.length; i++) {
      const a = model.atoms[i], p = pAtoms[i], baseCpk = getCPK(a.el, isPaper);
      const cpk = polMode ? getPolarityStyle(a.delta, baseCpk.r, baseCpk.vdw) : baseCpk;
      const baseR = style === 'space-fill' ? cpk.vdw * 0.88 : cpk.r;
      list.push({ type: 'atom', z: p.z, p, rad: Math.max(4, baseR * p.s), a, cpk, isSel: selId !== null && selId !== undefined && selId === a.id });
    }
    if (style !== 'space-fill') for (const b of model.bonds) list.push({ type: 'bond', z: (pAtoms[b.a].z + pAtoms[b.b].z) / 2 - 0.04, pa: pAtoms[b.a], pb: pAtoms[b.b], order: b.order });
    if (showLP) for (const lp of model.lonePairLobes) { const p0 = pAtoms[lp.atomIdx], pt = project(vAdd(model.pos[lp.atomIdx], vScale(lp.dir, 0.88))); list.push({ type: 'lp', z: (p0.z + pt.z) / 2 - 0.02, p0, pt }); }
    list.sort((a, b) => a.z - b.z);

    for (const it of list) {
      if (it.type === 'bond') {
        const { pa, pb, order } = it, dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, aS = (pa.s + pb.s) * 0.5;
        const w = Math.max(2, Math.min(7.5, aS * (order === 1 ? 0.13 : 0.09))), sep = Math.max(3, aS * 0.13);
        const offs = order === 1 ? [0] : order === 2 ? [-sep * 0.55, sep * 0.55] : [-sep * 0.95, 0, sep * 0.95];
        const col = order === 1 ? (isPaper ? '#475569' : '#94a3b8') : order === 2 ? '#3b82f6' : '#f97316';
        const hi = order === 1 ? (isPaper ? '#94a3b8' : '#e2e8f0') : order === 2 ? '#93c5fd' : '#fed7aa';
        ctx.lineCap = 'round';
        for (const off of offs) {
          const x1 = pa.x + nx * off, y1 = pa.y + ny * off, x2 = pb.x + nx * off, y2 = pb.y + ny * off;
          ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.strokeStyle = hi; ctx.lineWidth = Math.max(1, w * 0.32); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
      } else if (it.type === 'lp') {
        const { p0, pt } = it, dx = pt.x - p0.x, dy = pt.y - p0.y, dist = Math.hypot(dx, dy) || 1, lr = Math.max(5, pt.s * 0.28), nx = -dy / dist, ny = dx / dist;
        ctx.save(); ctx.fillStyle = 'rgba(251,191,36,0.24)'; ctx.strokeStyle = 'rgba(251,191,36,0.62)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo(pt.x + nx * lr * 1.15, pt.y + ny * lr * 1.15, pt.x, pt.y); ctx.quadraticCurveTo(pt.x - nx * lr * 1.15, pt.y - ny * lr * 1.15, p0.x, p0.y); ctx.fill(); ctx.stroke();
        const mx = p0.x + dx * 0.68, my = p0.y + dy * 0.68; ctx.fillStyle = '#eab308';
        ctx.beginPath(); ctx.arc(mx + nx * lr * 0.34, my + ny * lr * 0.34, Math.max(1.7, lr * 0.21), 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(mx - nx * lr * 0.34, my - ny * lr * 0.34, Math.max(1.7, lr * 0.21), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        const { p, rad, a, cpk, isSel } = it;
        if (isSel) {
          ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, rad + 5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(245, 158, 11, 0.25)'; ctx.fill();
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
        }
        const grad = ctx.createRadialGradient(p.x - rad * 0.34, p.y - rad * 0.34, rad * 0.08, p.x, p.y, rad);
        grad.addColorStop(0, cpk.hi); grad.addColorStop(0.45, cpk.main); grad.addColorStop(1, cpk.dark);
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(15,23,42,0.5)'; ctx.stroke();
        if (showLabels && rad >= 8.5) {
          const txt = polMode && cpk.tag ? cpk.tag : (a.el + (a.charge ? toSupQ(a.charge) : ''));
          const fs = Math.max(8.5, Math.min(16, Math.round(rad * (txt.length > 1 ? 0.72 : 0.9))));
          ctx.font = `800 ${fs}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = cpk.text; ctx.fillText(txt, p.x, p.y + 0.5);
        }
      }
    }
  }

  function renderModelToCanvas(canvas, model, rotMat, zoom, opts) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect(), cssW = Math.max(100, rect.width || 330), cssH = Math.max(100, rect.height || 175);
    const dpr = Math.min(2, global.devicePixelRatio || 1), tW = Math.round(cssW * dpr), tH = Math.round(cssH * dpr);
    if (canvas.width !== tW || canvas.height !== tH) { canvas.width = tW; canvas.height = tH; }
    const ctx = canvas.getContext('2d'); ctx.save(); ctx.scale(dpr, dpr);
    const isPaper = typeof document !== 'undefined' && document.body && document.body.classList.contains('paper-theme');
    const bg = ctx.createRadialGradient(cssW * 0.5, cssH * 0.45, 10, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.72);
    if (isPaper) { bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#e2e8f0'); }
    else { bg.addColorStop(0, '#12203b'); bg.addColorStop(1, '#070d19'); }
    ctx.fillStyle = bg; ctx.fillRect(0, 0, cssW, cssH);

    if (!model || !model.atoms.length) {
      ctx.fillStyle = '#64748b'; ctx.font = '12px -apple-system, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Build or load a molecule for 3D view', cssW / 2, cssH / 2 + 4); ctx.restore(); return;
    }
    const camDist = Math.max(6.5, model.radius * 3.15);
    if (opts.mirrorMode) {
      const fov = Math.min(cssW * 0.46, cssH) * 0.40 * zoom * (camDist / Math.max(1.8, model.radius * 1.15));
      renderSubScene(ctx, model, rotMat, cssW * 0.25, cssH * 0.52, camDist, fov, opts, false, isPaper);
      ctx.save(); ctx.strokeStyle = 'rgba(168,85,247,0.75)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(cssW * 0.5, 14); ctx.lineTo(cssW * 0.5, cssH - 14); ctx.stroke();
      ctx.fillStyle = isPaper ? '#6b21a8' : '#e9d5ff'; ctx.font = '700 10px -apple-system, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Original', cssW * 0.25, 16); ctx.fillText('🪞 Mirror (Enantiomer)', cssW * 0.75, 16); ctx.restore();
      renderSubScene(ctx, model, rotMat, cssW * 0.75, cssH * 0.52, camDist, fov, opts, true, isPaper);
    } else {
      const fov = Math.min(cssW, cssH) * 0.42 * zoom * (camDist / Math.max(1.8, model.radius * 1.12));
      renderSubScene(ctx, model, rotMat, cssW * 0.5, cssH * 0.5, camDist, fov, opts, false, isPaper);
    }

    if (opts.polarityMode && !opts.mirrorMode) {
      ctx.save();
      const lgW = Math.min(180, cssW - 24), lx = (cssW - lgW) / 2, ly = cssH - 14;
      const g = ctx.createLinearGradient(lx, 0, lx + lgW, 0);
      g.addColorStop(0, '#ef4444'); g.addColorStop(0.5, '#94a3b8'); g.addColorStop(1, '#2563eb');
      ctx.fillStyle = g; ctx.fillRect(lx, ly, lgW, 6);
      ctx.font = '700 9.5px -apple-system, sans-serif'; ctx.fillStyle = isPaper ? '#0f172a' : '#e2e8f0';
      ctx.textAlign = 'left'; ctx.fillText('δ− Rich', lx, ly - 3);
      ctx.textAlign = 'right'; ctx.fillText('δ+ Poor', lx + lgW, ly - 3);
      ctx.restore();
    }
    ctx.restore();
  }

  const ctrl = {
    model: null, fingerprint: '', rotMat: matMul(matRotX(0.35), matRotY(-0.45)), zoom: 1.0,
    opts: { style: 'ball-stick', showLonePairs: true, showLabels: true, autoSpin: true, mirrorMode: false, polarityMode: false, selectedAtomId: null },
    canvases: new Set(), rafId: null, draggingCount: 0
  };

  function computeFP(info) {
    if (!info || !info.nodes || !info.nodes.length) return '';
    return info.nodes.map((n) => `${n.id}:${n.el}:${n.valence}:${n.charge || 0}`).join(',') + '|' + info.activeEdges.map((e) => `${e.a}-${e.b}:${e.order}`).sort().join(',');
  }
  function redrawAll() { for (const c of ctrl.canvases) if (c.offsetParent !== null) renderModelToCanvas(c, ctrl.model, ctrl.rotMat, ctrl.zoom, ctrl.opts); }
  function startLoop() {
    if (ctrl.rafId !== null) return; let lastT = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
      if (![...ctrl.canvases].some((c) => c.offsetParent !== null) || (!ctrl.opts.autoSpin && !ctrl.draggingCount)) { ctrl.rafId = null; return; }
      if (ctrl.opts.autoSpin && !ctrl.draggingCount && ctrl.model) { ctrl.rotMat = matMul(matRotY(dt * 0.55), ctrl.rotMat); redrawAll(); }
      ctrl.rafId = requestAnimationFrame(tick);
    }
    ctrl.rafId = requestAnimationFrame(tick);
  }

  function attachCanvas(canvas) {
    if (!canvas || ctrl.canvases.has(canvas)) return;
    canvas.style.touchAction = 'none';
    ctrl.canvases.add(canvas);
    const ptrs = new Map(); let lastPt = null, lastPinch = 0;
    canvas.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); ctrl.draggingCount = ptrs.size;
      if (ptrs.size === 1) lastPt = { x: ev.clientX, y: ev.clientY };
      else if (ptrs.size === 2) { const [p1, p2] = [...ptrs.values()]; lastPinch = Math.hypot(p2.x - p1.x, p2.y - p1.y); }
      try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (!ptrs.has(ev.pointerId)) return; ev.preventDefault(); ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (ptrs.size === 1 && lastPt) {
        const dx = ev.clientX - lastPt.x, dy = ev.clientY - lastPt.y; lastPt = { x: ev.clientX, y: ev.clientY };
        ctrl.rotMat = matMul(matRotY(dx * 0.012), ctrl.rotMat); ctrl.rotMat = matMul(matRotX(dy * 0.012), ctrl.rotMat); redrawAll();
      } else if (ptrs.size === 2) {
        const [p1, p2] = [...ptrs.values()], dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (lastPinch > 10 && dist > 10) { ctrl.zoom = Math.max(0.45, Math.min(2.6, ctrl.zoom * (dist / lastPinch))); redrawAll(); }
        lastPinch = dist;
      }
    });
    const endP = (ev) => { ptrs.delete(ev.pointerId); ctrl.draggingCount = ptrs.size; if (ptrs.size === 1) { const r = [...ptrs.values()][0]; lastPt = { x: r.x, y: r.y }; } else lastPt = null; if (ctrl.opts.autoSpin) startLoop(); };
    canvas.addEventListener('pointerup', endP); canvas.addEventListener('pointercancel', endP);
    canvas.addEventListener('wheel', (ev) => { ev.preventDefault(); ctrl.zoom = Math.max(0.45, Math.min(2.6, ctrl.zoom * (ev.deltaY < 0 ? 1.09 : 0.92))); redrawAll(); }, { passive: false });
  }

  global.Chem3D = {
    attach: attachCanvas,
    update(info, fn) { const fp = computeFP(info); if (fp !== ctrl.fingerprint) { ctrl.fingerprint = fp; ctrl.model = fp ? build3DModel(info, fn) : null; } redrawAll(); if (ctrl.opts.autoSpin && ctrl.model) startLoop(); },
    setOptions(patch) { Object.assign(ctrl.opts, patch || {}); redrawAll(); if (ctrl.opts.autoSpin) startLoop(); },
    getOptions() { return { ...ctrl.opts }; },
    resetCamera() { ctrl.rotMat = matMul(matRotX(0.35), matRotY(-0.45)); ctrl.zoom = 1.0; redrawAll(); },
    zoomBy(f) { ctrl.zoom = Math.max(0.45, Math.min(2.6, ctrl.zoom * f)); redrawAll(); },
    redraw: redrawAll,
    version: '1.4.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);