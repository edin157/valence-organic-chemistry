/**
 * ui_enhancements.js v1.0 — Extracted UI Helpers for Valence Organic Chemistry
 * Contains:
 *  - Smooth Light ↔ Dark theme shift + live SVG palette sync across Quiz/React/Builder
 *  - Quiz Thai-input capture bridge (delegates to ChemI18nTH)
 *  - Persistent Demo ✓ completion checkmarks
 *  - First-visit moving pointing-hand guide (Demo 1: H → C) + on-demand Hint hand
 */
(function (global) {
  'use strict';

  const COMPLETED_DEMOS_KEY = 'valence_completed_demos_v1';
  const FIRST_DEMO_GUIDE_KEY = 'valence_first_demo_guided_v1';

  /* --- 1. PERSISTENT DEMO CHECKMARKS --- */
  const completedDemos = new Set();
  (function loadCompletedDemos() {
    try {
      const raw = JSON.parse(localStorage.getItem(COMPLETED_DEMOS_KEY) || '[]');
      if (Array.isArray(raw)) raw.forEach(i => { const n = Number(i); if (!Number.isNaN(n)) completedDemos.add(n); });
    } catch (_) {}
  })();

  function isDemoCompleted(idx) { return completedDemos.has(idx); }
  function markDemoCompleted(idx, totalDemos) {
    if (idx < 0 || (totalDemos && idx >= totalDemos) || completedDemos.has(idx)) return false;
    completedDemos.add(idx);
    try { localStorage.setItem(COMPLETED_DEMOS_KEY, JSON.stringify([...completedDemos])); } catch (_) {}
    return true;
  }
  function completedDemoCount() { return completedDemos.size; }
  function clearDemoCheckmarks() {
    completedDemos.clear();
    try { localStorage.removeItem(COMPLETED_DEMOS_KEY); } catch (_) {}
  }

  /* --- 2. SMOOTH THEME SHIFT & LIVE SVG PALETTE SYNC --- */
  const chemSvgRegistry = new Map();
  let chemSvgSeq = 0;

  function wrapChemRenderForTheme() {
    if (!global.ChemRender || global.ChemRender.__themeWrapped) return;
    const orig = global.ChemRender.renderGraphSVG;
    if (typeof orig === 'function') {
      global.ChemRender.renderGraphSVG = function (info, opts) {
        const html = orig.call(this, info, opts);
        if (!opts || opts.wrap === false || typeof html !== 'string' || !html.trim().startsWith('<svg')) return html;
        const rid = `cr_${++chemSvgSeq}`;
        chemSvgRegistry.set(rid, { fn: orig, ctx: this, info, opts: { ...opts } });
        if (chemSvgRegistry.size > 60) chemSvgRegistry.delete(chemSvgRegistry.keys().next().value);
        const curTheme = document.body.classList.contains('paper-theme') ? 'paper' : 'dark';
        return html.replace(/^<svg\b/, `<svg data-chem-rid="${rid}" data-chem-theme="${curTheme}"`);
      };
    }
    global.ChemRender.__themeWrapped = true;
  }

  function normHex(val) {
    if (!val) return '';
    const s = String(val).trim().toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
    if (/^#[0-9a-f]{6}$/.test(s)) return s;
    const m = s.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
    if (m) { const h = (n) => Number(n).toString(16).padStart(2, '0'); return `#${h(m[1])}${h(m[2])}${h(m[3])}`; }
    return s;
  }

  const LIGHT_BG = new Set(['#ffffff', '#f8fafc', '#f1f5f9', '#edf2f7', '#e2e8f0']);
  const DARK_BG  = new Set(['#09101d', '#0b1220', '#0b1322', '#0f172a', '#111827', '#172033', '#1e293b', '#0a101f']);
  const DARK_INK = new Set(['#000000', '#09101d', '#0f172a', '#111827', '#1e293b', '#334155', '#475569']);
  const LIGHT_INK = new Set(['#ffffff', '#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1']);

  function remapUntrackedSvg(svgEl, toPaper) {
    if (!svgEl || svgEl.id === 'boardSvg' || svgEl.id === 'skeletalSvg') return;
    const target = toPaper ? 'paper' : 'dark';
    let pScore = 0, dScore = 0;
    svgEl.querySelectorAll('rect').forEach(el => { const f = normHex(el.getAttribute('fill')); if (LIGHT_BG.has(f)) pScore += 3; else if (DARK_BG.has(f)) dScore += 3; });
    svgEl.querySelectorAll('line, path, polyline').forEach(el => { const st = normHex(el.getAttribute('stroke')); if (DARK_INK.has(st)) pScore++; else if (LIGHT_INK.has(st)) dScore++; });
    const detected = svgEl.dataset.chemTheme || (pScore > dScore ? 'paper' : dScore > pScore ? 'dark' : null);
    if (!detected || detected === target) { svgEl.dataset.chemTheme = target; return; }

    svgEl.querySelectorAll('rect').forEach(el => {
      const f = normHex(el.getAttribute('fill'));
      if (toPaper && DARK_BG.has(f)) el.setAttribute('fill', '#ffffff');
      else if (!toPaper && LIGHT_BG.has(f)) el.setAttribute('fill', '#0f172a');
    });
    svgEl.querySelectorAll('line, path, polyline, polygon').forEach(el => {
      const st = normHex(el.getAttribute('stroke'));
      if (toPaper && LIGHT_INK.has(st)) el.setAttribute('stroke', st === '#cbd5e1' ? '#334155' : '#1e293b');
      else if (!toPaper && DARK_INK.has(st)) el.setAttribute('stroke', (st === '#334155' || st === '#475569') ? '#cbd5e1' : '#e2e8f0');
    });
    svgEl.querySelectorAll('text').forEach(el => {
      if (el.getAttribute('paint-order') === 'stroke') return;
      const f = normHex(el.getAttribute('fill'));
      if (toPaper && LIGHT_INK.has(f)) el.setAttribute('fill', '#0f172a');
      else if (!toPaper && DARK_INK.has(f)) el.setAttribute('fill', '#f8fafc');
    });
    svgEl.dataset.chemTheme = target;
  }

  function refreshAllChemSVGs() {
    const isPaper = document.body.classList.contains('paper-theme'), target = isPaper ? 'paper' : 'dark';
    document.querySelectorAll('svg[data-chem-rid]').forEach(svgEl => {
      const entry = chemSvgRegistry.get(svgEl.getAttribute('data-chem-rid'));
      if (!entry) { remapUntrackedSvg(svgEl, isPaper); return; }
      try {
        const tpl = document.createElement('template');
        tpl.innerHTML = entry.fn.call(entry.ctx, entry.info, entry.opts).trim();
        const fresh = tpl.content.firstElementChild;
        if (fresh && fresh.tagName.toLowerCase() === 'svg') {
          svgEl.innerHTML = fresh.innerHTML;
          svgEl.dataset.chemTheme = target;
        }
      } catch (_) { remapUntrackedSvg(svgEl, isPaper); }
    });
    document.querySelectorAll('#quizScreen svg, #reactScreen svg').forEach(svgEl => {
      if (!svgEl.hasAttribute('data-chem-rid')) remapUntrackedSvg(svgEl, isPaper);
    });
  }

  let themeShiftTimer = null;
  function triggerSmoothThemeShift(nextPaper, toggleBtn, onDone) {
    clearTimeout(themeShiftTimer);
    document.documentElement.classList.add('theme-shifting');
    void document.body.offsetWidth;
    document.body.classList.toggle('paper-theme', nextPaper);
    if (toggleBtn) toggleBtn.textContent = nextPaper ? '🌙 Dark' : '☀️ Paper';
    if (global.ChemStorage) global.ChemStorage.setPref('paperTheme', nextPaper);
    if (typeof onDone === 'function') onDone();
    refreshAllChemSVGs();
    if (global.Chem3D) global.Chem3D.redraw();
    themeShiftTimer = setTimeout(() => { document.documentElement.classList.remove('theme-shifting'); }, 720);
  }

  function setupQuizReactObservers(quizScreen, reactScreen, showToast) {
    const syncRoot = (root) => {
      if (!root) return;
      const isPaper = document.body.classList.contains('paper-theme');
      root.querySelectorAll('svg').forEach(svgEl => {
        if (svgEl.hasAttribute('data-chem-rid')) {
          if (svgEl.dataset.chemTheme !== (isPaper ? 'paper' : 'dark')) refreshAllChemSVGs();
        } else remapUntrackedSvg(svgEl, isPaper);
      });
    };
    [quizScreen, reactScreen].forEach(c => { if (c) new MutationObserver(() => syncRoot(c)).observe(c, { childList: true, subtree: true }); });

    if (quizScreen && global.ChemI18nTH) {
      const translateQuizInputs = () => {
        let msg = '';
        quizScreen.querySelectorAll('input[type="text"], input:not([type])').forEach(inp => {
          const raw = (inp.value || '').trim();
          if (!raw || !global.ChemI18nTH.hasThai(raw)) return;
          const res = global.ChemI18nTH.resolveThaiCompoundName(raw);
          if (!res) return;
          const isCommon = /common|plastic|oil/i.test(inp.getAttribute('placeholder') || '');
          const enVal = isCommon ? (res.display || res.iupac) : (res.iupac || res.display);
          if (enVal) { inp.value = enVal; inp.dispatchEvent(new Event('input', { bubbles: true })); msg = `🇹🇭 ${raw} → ${enVal}`; }
        });
        if (msg && showToast) showToast(msg, 'success');
      };
      quizScreen.addEventListener('click', (ev) => {
        const btn = ev.target.closest('button');
        if (btn && /check|submit|ตรวจ/i.test(btn.textContent || '')) translateQuizInputs();
      }, true);
      quizScreen.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && ev.target && ev.target.tagName === 'INPUT') translateQuizInputs();
      }, true);
    }
  }

  /* --- 3. MOVING POINTING-HAND GUIDE (FIRST DEMO + ON-DEMAND HINT) --- */
  const hand = {
    layer:null, trail:null, startRing:null, endRing:null, cursor:null, label:null,
    active:false, kind:'drag', fromSpec:null, toSpec:null, labelText:'', isRemove:false,
    isFirstDemoGuide:false, showTimer:null, retryTimer:null, autoHideTimer:null, ctx:null
  };

  function hasCompletedFirstDemo() { try { return localStorage.getItem(FIRST_DEMO_GUIDE_KEY) === '1'; } catch (_) { return false; } }
  function markFirstDemoDone() { hand.isFirstDemoGuide = false; try { localStorage.setItem(FIRST_DEMO_GUIDE_KEY, '1'); } catch (_) {} }
  function resetFirstDemoFlag() { try { localStorage.removeItem(FIRST_DEMO_GUIDE_KEY); } catch (_) {} }

  function ensureHandLayer() {
    if (hand.layer) return hand.layer;
    const layer = document.createElement('div');
    layer.id = 'valenceTutHandLayer';
    layer.className = 'tut-hand-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = `
      <svg class="tut-hand-svg"><line class="tut-hand-trail" x1="0" y1="0" x2="0" y2="0"></line></svg>
      <div class="tut-hand-ring tut-hand-ring-start"></div>
      <div class="tut-hand-ring tut-hand-ring-end"></div>
      <div class="tut-hand-label"></div>
      <div class="tut-hand-cursor">
        <svg viewBox="0 0 48 48" width="44" height="44" fill="none">
          <path d="M18 6.5a3.5 3.5 0 0 1 7 0v13.2l1.8-.9a3.2 3.2 0 0 1 4.5 1.8l.4 1.1 1.6-.6a3.1 3.1 0 0 1 4.1 2.2l.4 1.5 1.1-.2a2.9 2.9 0 0 1 3.4 2.8v5.2c0 6.8-5.1 12.4-12.1 12.4h-4.6c-4.7 0-8.4-2.5-10.7-6.8l-5.7-9.8a3.2 3.2 0 0 1 5.4-3.4l3.4 4.3V6.5Z"
                fill="#ffffff" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
          <circle cx="21.5" cy="7" r="4.5" fill="#34d399" opacity="0.38"/>
        </svg>
      </div>`;
    document.body.appendChild(layer);
    hand.layer = layer;
    hand.trail = layer.querySelector('.tut-hand-trail');
    hand.startRing = layer.querySelector('.tut-hand-ring-start');
    hand.endRing = layer.querySelector('.tut-hand-ring-end');
    hand.cursor = layer.querySelector('.tut-hand-cursor');
    hand.label = layer.querySelector('.tut-hand-label');
    window.addEventListener('resize', repositionHand);
    window.addEventListener('scroll', repositionHand, true);
    return layer;
  }

  function resolveSpec(spec) {
    if (!spec || !hand.ctx) return null;
    let r = spec.r, c = spec.c;
    if (spec.nodeId !== undefined) { const n = hand.ctx.getNode(spec.nodeId); if (!n) return null; r = n.r; c = n.c; }
    if (r === undefined || c === undefined) return null;
    const rect = hand.ctx.boardSvg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const xy = hand.ctx.cellToXY(r, c), pos = hand.ctx.svgToStagePx(xy.x, xy.y);
    return { x: rect.left + pos.px, y: rect.top + pos.py };
  }

  function repositionHand() {
    if (!hand.active || !hand.layer || !hand.ctx) return;
    if (hand.ctx.isHiddenMode()) { hideHand(); return; }
    const start = resolveSpec(hand.fromSpec); if (!start) { hideHand(); return; }
    hand.layer.classList.toggle('is-tap', hand.kind === 'tap');
    hand.layer.classList.toggle('is-remove', !!hand.isRemove);
    hand.startRing.style.left = `${start.x}px`; hand.startRing.style.top = `${start.y}px`;
    hand.cursor.style.left = `${start.x}px`; hand.cursor.style.top = `${start.y}px`;

    if (hand.kind === 'tap') {
      hand.cursor.style.setProperty('--tut-dx', '0px'); hand.cursor.style.setProperty('--tut-dy', '0px');
      hand.label.textContent = hand.labelText || 'Tap dot to add H';
      hand.label.style.left = `${start.x}px`; hand.label.style.top = `${Math.max(16, start.y - 44)}px`;
      hand.label.style.display = hand.labelText ? 'block' : 'none';
      return;
    }
    const end = resolveSpec(hand.toSpec); if (!end) { hideHand(); return; }
    hand.trail.setAttribute('x1', start.x); hand.trail.setAttribute('y1', start.y);
    hand.trail.setAttribute('x2', end.x); hand.trail.setAttribute('y2', end.y);
    hand.endRing.style.left = `${end.x}px`; hand.endRing.style.top = `${end.y}px`;
    hand.cursor.style.setProperty('--tut-dx', `${end.x - start.x}px`); hand.cursor.style.setProperty('--tut-dy', `${end.y - start.y}px`);
    hand.label.textContent = hand.labelText;
    hand.label.style.left = `${(start.x + end.x) / 2}px`; hand.label.style.top = `${Math.max(16, Math.min(start.y, end.y) - 40)}px`;
    hand.label.style.display = hand.labelText ? 'block' : 'none';
  }

  function hideHand(keepRetry = false) {
    clearTimeout(hand.showTimer); clearTimeout(hand.autoHideTimer);
    if (!keepRetry) clearTimeout(hand.retryTimer);
    hand.active = false;
    if (hand.layer) hand.layer.classList.remove('active');
  }

  function showHand(fromSpec, toSpec, opts = {}) {
    hideHand(); ensureHandLayer();
    hand.kind = opts.kind || 'drag'; hand.fromSpec = fromSpec; hand.toSpec = toSpec;
    hand.labelText = opts.label || ''; hand.isRemove = !!opts.isRemove; hand.isFirstDemoGuide = !!opts.isFirstDemoGuide;
    hand.showTimer = setTimeout(() => {
      hand.active = true; repositionHand();
      if (!hand.active) return;
      hand.layer.classList.remove('active'); void hand.layer.offsetWidth; hand.layer.classList.add('active');
      if (opts.duration > 0) hand.autoHideTimer = setTimeout(() => hideHand(), opts.duration);
    }, opts.delay ?? 120);
  }

  function pauseHandForInteraction(retryFn) {
    const wasFirst = hand.isFirstDemoGuide && !hasCompletedFirstDemo();
    hideHand();
    if (wasFirst && typeof retryFn === 'function') {
      hand.retryTimer = setTimeout(() => { if (!hasCompletedFirstDemo()) retryFn(); }, 2400);
    }
  }

  global.ChemUI = {
    isDemoCompleted, markDemoCompleted, completedDemoCount, clearDemoCheckmarks,
    wrapChemRenderForTheme, refreshAllChemSVGs, triggerSmoothThemeShift, setupQuizReactObservers,
    attachHandContext(ctx) { hand.ctx = ctx; },
    hasCompletedFirstDemo, markFirstDemoDone, resetFirstDemoFlag,
    showHand, hideHand, repositionHand, pauseHandForInteraction,
    version: '1.0.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);