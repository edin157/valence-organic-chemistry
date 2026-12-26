/**
 * ui_guides.js v2.2 — Unified UI Theme Sync, Demo Progress, Welcome Tour & Feature Tutorial Hands
 * Consolidates ui_enhancements.js + tutorial_hand.js into one offline-ready module.
 * Upgrades in v2.2:
 *  - Added 3-step First-Time Welcome Tour (☰ Menu → 🔬 Lab Pro → 🔥 Daily Streak)
 *  - Added one-time Feature Hands for 3D VSEPR, Guided Balancer & tucked ⓘ Info popovers
 *  - Full backwards compatibility for window.ChemUI and window.TutorialHand
 */
(function (global) {
  'use strict';

  const COMPLETED_DEMOS_KEY = 'valence_completed_demos_v1';
  const SEEN_MODES_KEY = 'valence_tut_modes_v2';
  const LEGACY_DEMO_KEY = 'valence_first_demo_guided_v1';

  /* =========================================================================
   * 1. PERSISTENT DEMO CHECKMARKS (Synced with localStorage + ChemStorage)
   * ========================================================================= */
  const completedDemos = new Set();

  function loadCompletedDemos() {
    try {
      const raw = JSON.parse(localStorage.getItem(COMPLETED_DEMOS_KEY) || '[]');
      if (Array.isArray(raw)) {
        raw.forEach((i) => { const n = Number(i); if (!Number.isNaN(n)) completedDemos.add(n); });
      }
    } catch (_) {}
    syncCompletedFromStorage();
  }

  function syncCompletedFromStorage() {
    try {
      const d = global.ChemStorage && global.ChemStorage.getData && global.ChemStorage.getData();
      if (d && Array.isArray(d.completedDemos)) {
        d.completedDemos.forEach((i) => { const n = Number(i); if (!Number.isNaN(n)) completedDemos.add(n); });
      }
    } catch (_) {}
  }
  loadCompletedDemos();

  function isDemoCompleted(idx) { syncCompletedFromStorage(); return completedDemos.has(idx); }
  function markDemoCompleted(idx, totalDemos) {
    if (idx < 0 || (totalDemos && idx >= totalDemos) || completedDemos.has(idx)) return false;
    completedDemos.add(idx);
    try { localStorage.setItem(COMPLETED_DEMOS_KEY, JSON.stringify([...completedDemos])); } catch (_) {}
    return true;
  }
  function completedDemoCount() { syncCompletedFromStorage(); return completedDemos.size; }
  function clearDemoCheckmarks() {
    completedDemos.clear();
    try { localStorage.removeItem(COMPLETED_DEMOS_KEY); } catch (_) {}
  }

  /* =========================================================================
   * 2. SMOOTH LIGHT ↔ DARK THEME SHIFT & LIVE SVG PALETTE SYNC
   * ========================================================================= */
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
    if (m) {
      const h = (n) => Number(n).toString(16).padStart(2, '0');
      return `#${h(m[1])}${h(m[2])}${h(m[3])}`;
    }
    return s;
  }

  const LIGHT_BG  = new Set(['#ffffff', '#f8fafc', '#f1f5f9', '#edf2f7', '#e2e8f0']);
  const DARK_BG   = new Set(['#09101d', '#0b1220', '#0b1322', '#0f172a', '#111827', '#172033', '#1e293b', '#0a101f']);
  const DARK_INK  = new Set(['#000000', '#09101d', '#0f172a', '#111827', '#1e293b', '#334155', '#475569']);
  const LIGHT_INK = new Set(['#ffffff', '#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1']);

  function remapUntrackedSvg(svgEl, toPaper) {
    if (!svgEl || svgEl.id === 'boardSvg' || svgEl.id === 'skeletalSvg') return;
    const target = toPaper ? 'paper' : 'dark';
    let pScore = 0, dScore = 0;
    svgEl.querySelectorAll('rect').forEach((el) => {
      const f = normHex(el.getAttribute('fill'));
      if (LIGHT_BG.has(f)) pScore += 3;
      else if (DARK_BG.has(f)) dScore += 3;
    });
    svgEl.querySelectorAll('line, path, polyline').forEach((el) => {
      const st = normHex(el.getAttribute('stroke'));
      if (DARK_INK.has(st)) pScore++;
      else if (LIGHT_INK.has(st)) dScore++;
    });
    const detected = svgEl.dataset.chemTheme || (pScore > dScore ? 'paper' : dScore > pScore ? 'dark' : null);
    if (!detected || detected === target) { svgEl.dataset.chemTheme = target; return; }

    svgEl.querySelectorAll('rect').forEach((el) => {
      const f = normHex(el.getAttribute('fill'));
      if (toPaper && DARK_BG.has(f)) el.setAttribute('fill', '#ffffff');
      else if (!toPaper && LIGHT_BG.has(f)) el.setAttribute('fill', '#0f172a');
    });
    svgEl.querySelectorAll('line, path, polyline, polygon').forEach((el) => {
      const st = normHex(el.getAttribute('stroke'));
      if (toPaper && LIGHT_INK.has(st)) el.setAttribute('stroke', st === '#cbd5e1' ? '#334155' : '#1e293b');
      else if (!toPaper && DARK_INK.has(st)) el.setAttribute('stroke', (st === '#334155' || st === '#475569') ? '#cbd5e1' : '#e2e8f0');
    });
    svgEl.querySelectorAll('text').forEach((el) => {
      if (el.getAttribute('paint-order') === 'stroke') return;
      const f = normHex(el.getAttribute('fill'));
      if (toPaper && LIGHT_INK.has(f)) el.setAttribute('fill', '#0f172a');
      else if (!toPaper && DARK_INK.has(f)) el.setAttribute('fill', '#f8fafc');
    });
    svgEl.dataset.chemTheme = target;
  }

  function refreshAllChemSVGs() {
    const isPaper = document.body.classList.contains('paper-theme');
    const target = isPaper ? 'paper' : 'dark';
    document.querySelectorAll('svg[data-chem-rid]').forEach((svgEl) => {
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
    document.querySelectorAll('#quizScreen svg, #reactScreen svg').forEach((svgEl) => {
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
    if (global.Chem3D && global.Chem3D.redraw) global.Chem3D.redraw();
    themeShiftTimer = setTimeout(() => { document.documentElement.classList.remove('theme-shifting'); }, 650);
  }

  function setupQuizReactObservers(quizScreen, reactScreen, showToast) {
    const syncRoot = (root) => {
      if (!root) return;
      const isPaper = document.body.classList.contains('paper-theme');
      const target = isPaper ? 'paper' : 'dark';
      let needTrackedRefresh = false;
      root.querySelectorAll('svg').forEach((svgEl) => {
        if (svgEl.hasAttribute('data-chem-rid')) {
          if (svgEl.dataset.chemTheme !== target) needTrackedRefresh = true;
        } else {
          remapUntrackedSvg(svgEl, isPaper);
        }
      });
      if (needTrackedRefresh) refreshAllChemSVGs();
    };

    [quizScreen, reactScreen].forEach((c) => {
      if (!c || typeof MutationObserver === 'undefined') return;
      let rafId = 0;
      new MutationObserver(() => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => { rafId = 0; syncRoot(c); });
      }).observe(c, { childList: true, subtree: true });
    });

    if (quizScreen && global.ChemI18nTH) {
      const translateQuizInputs = () => {
        let msg = '';
        quizScreen.querySelectorAll('input[type="text"], input:not([type])').forEach((inp) => {
          const raw = (inp.value || '').trim();
          if (!raw || !global.ChemI18nTH.hasThai(raw)) return;
          const res = global.ChemI18nTH.resolveThaiCompoundName(raw);
          if (!res) return;
          const isCommon = /common|plastic|oil/i.test(inp.getAttribute('placeholder') || '');
          const enVal = isCommon ? (res.display || res.iupac) : (res.iupac || res.display);
          if (enVal) {
            inp.value = enVal;
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            msg = `🇹🇭 ${raw} → ${enVal}`;
          }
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

  /* =========================================================================
   * 3. UNIFIED PER-MODE TUTORIAL HAND, WELCOME TOUR & FEATURE HINTS
   * ========================================================================= */
  const seenModes = new Set();
  (function loadSeen() {
    try {
      if (localStorage.getItem(LEGACY_DEMO_KEY) === '1') seenModes.add('demo');
      const arr = JSON.parse(localStorage.getItem(SEEN_MODES_KEY) || '[]');
      if (Array.isArray(arr)) arr.forEach((m) => seenModes.add(String(m)));
    } catch (_) {}
  })();

  function saveSeen() {
    try {
      localStorage.setItem(SEEN_MODES_KEY, JSON.stringify([...seenModes]));
      if (seenModes.has('demo')) localStorage.setItem(LEGACY_DEMO_KEY, '1');
      else localStorage.removeItem(LEGACY_DEMO_KEY);
    } catch (_) {}
  }

  let layer = null, trailLine = null, startRing = null, endRing = null, handWrap = null, labelEl = null;
  let boardCtx = null;
  let active = false, currentFrom = null, currentTo = null, currentOpts = {};
  let activeMode = null, isModeTutorial = false;
  let delayTimer = null, idleRetryTimer = null, autoHideTimer = null, tourTimer = null, reposRaf = 0;

  function hasSeenMode(mode) { return seenModes.has(String(mode || '')); }
  function markModeSeen(mode) {
    if (!mode) return;
    seenModes.add(String(mode));
    if (activeMode === mode) isModeTutorial = false;
    saveSeen();
  }
  function clearModeSeen(mode) {
    if (!mode) return;
    seenModes.delete(String(mode));
    saveSeen();
  }
  function resetAllTutorials() {
    seenModes.clear();
    isModeTutorial = false;
    clearTimeout(tourTimer);
    try {
      localStorage.removeItem(SEEN_MODES_KEY);
      localStorage.removeItem(LEGACY_DEMO_KEY);
    } catch (_) {}
    hide();
  }

  function ensureLayer() {
    if (layer) return layer;
    layer = document.getElementById('valenceTutHandLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'valenceTutHandLayer';
      layer.className = 'tut-hand-layer';
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML = `
        <svg class="tut-hand-svg" width="100%" height="100%">
          <line class="tut-hand-trail" x1="0" y1="0" x2="0" y2="0"></line>
        </svg>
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
    }
    trailLine = layer.querySelector('.tut-hand-trail');
    startRing = layer.querySelector('.tut-hand-ring-start');
    endRing = layer.querySelector('.tut-hand-ring-end');
    handWrap = layer.querySelector('.tut-hand-cursor');
    labelEl = layer.querySelector('.tut-hand-label');

    const scheduleRepos = () => {
      if (!active || reposRaf) return;
      reposRaf = requestAnimationFrame(() => { reposRaf = 0; reposition(); });
    };
    window.addEventListener('resize', scheduleRepos, { passive: true });
    window.addEventListener('scroll', scheduleRepos, { capture: true, passive: true });
    return layer;
  }

  function resolvePoint(target) {
    if (!target) return null;
    if (typeof target === 'function') return resolvePoint(target());
    if (typeof target === 'string') {
      const el = document.querySelector(target);
      return el ? resolvePoint(el) : null;
    }
    if (typeof Element !== 'undefined' && target instanceof Element) {
      const r = target.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return null;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    if (boardCtx && (target.nodeId !== undefined || (target.r !== undefined && target.c !== undefined))) {
      if (global.ChemSubjects && global.ChemSubjects.getActive && global.ChemSubjects.getActive() !== 'organic') return null;
      let r = target.r, c = target.c;
      if (target.nodeId !== undefined) {
        const n = boardCtx.getNode(target.nodeId);
        if (!n) return null;
        r = n.r; c = n.c;
      }
      const rect = boardCtx.boardSvg && boardCtx.boardSvg.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return null;
      const xy = boardCtx.cellToXY(r, c);
      const pos = boardCtx.svgToStagePx(xy.x, xy.y);
      return { x: rect.left + pos.px, y: rect.top + pos.py };
    }
    if (target.svg && typeof target.svg.createSVGPoint === 'function') {
      const pt = target.svg.createSVGPoint();
      pt.x = target.x; pt.y = target.y;
      const ctm = target.svg.getScreenCTM();
      if (!ctm) return null;
      const spt = pt.matrixTransform(ctm);
      return { x: spt.x, y: spt.y };
    }
    if (target.canvas && typeof target.canvas.getBoundingClientRect === 'function') {
      const r = target.canvas.getBoundingClientRect();
      const sx = target.cssCoords ? 1 : r.width / (target.canvas.width || r.width);
      const sy = target.cssCoords ? 1 : r.height / (target.canvas.height || r.height);
      return { x: r.left + target.x * sx, y: r.top + target.y * sy };
    }
    if (typeof target.x === 'number' && typeof target.y === 'number') return { x: target.x, y: target.y };
    return null;
  }

  function clampLabelX(x) {
    const w = window.innerWidth || 400;
    const pad = Math.min(130, Math.round(w * 0.32));
    return Math.max(pad, Math.min(w - pad, x));
  }
  function clampLabelY(y) {
    const h = window.innerHeight || 600;
    return Math.max(18, Math.min(h - 36, y));
  }

  function applyPositions() {
    const start = resolvePoint(currentFrom);
    if (!start) return false;

    const kind = currentOpts.kind || (currentTo ? 'drag' : 'tap');
    const labelText = currentOpts.label || '';

    layer.classList.toggle('is-tap', kind === 'tap');
    layer.classList.toggle('is-remove', !!currentOpts.isRemove);
    startRing.style.left = `${start.x}px`; startRing.style.top = `${start.y}px`;
    handWrap.style.left = `${start.x}px`; handWrap.style.top = `${start.y}px`;

    if (kind === 'tap') {
      handWrap.style.setProperty('--tut-dx', '0px');
      handWrap.style.setProperty('--tut-dy', '0px');
      labelEl.textContent = labelText;
      labelEl.style.left = `${clampLabelX(start.x)}px`;
      // Place label below target if near top edge (like compact header buttons)
      const ly = start.y < 76 ? start.y + 42 : start.y - 44;
      labelEl.style.top = `${clampLabelY(ly)}px`;
      labelEl.style.display = labelText ? 'block' : 'none';
      return true;
    }

    const end = resolvePoint(currentTo);
    if (!end) return false;
    trailLine.setAttribute('x1', start.x); trailLine.setAttribute('y1', start.y);
    trailLine.setAttribute('x2', end.x); trailLine.setAttribute('y2', end.y);
    endRing.style.left = `${end.x}px`; endRing.style.top = `${end.y}px`;
    handWrap.style.setProperty('--tut-dx', `${end.x - start.x}px`);
    handWrap.style.setProperty('--tut-dy', `${end.y - start.y}px`);
    labelEl.textContent = labelText;
    labelEl.style.left = `${clampLabelX((start.x + end.x) / 2)}px`;
    labelEl.style.top = `${clampLabelY(Math.min(start.y, end.y) - 42)}px`;
    labelEl.style.display = labelText ? 'block' : 'none';
    return true;
  }

  function reposition() {
    if (!active || !layer) return;
    if (!applyPositions()) hide(true);
  }

  function hide(keepRetry = false) {
    clearTimeout(delayTimer);
    clearTimeout(autoHideTimer);
    if (!keepRetry) clearTimeout(idleRetryTimer);
    active = false;
    if (layer) layer.classList.remove('active');
  }

  function show(fromTarget, toTarget, opts = {}) {
    hide();
    ensureLayer();
    currentFrom = fromTarget;
    currentTo = toTarget || null;
    currentOpts = { ...opts };
    isModeTutorial = !!opts.isModeTutorial;
    activeMode = opts.mode || null;

    delayTimer = setTimeout(() => {
      if (currentFrom !== fromTarget || currentTo !== (toTarget || null)) return;
      if (!applyPositions()) return;
      layer.classList.remove('active');
      void layer.offsetWidth;
      layer.classList.add('active');
      active = true;
      if (opts.duration > 0) {
        autoHideTimer = setTimeout(() => {
          if (opts.markOnEnd && activeMode) markModeSeen(activeMode);
          hide();
          if (typeof opts.onEnd === 'function') opts.onEnd();
        }, opts.duration);
      }
    }, opts.delay ?? 120);
  }

  function startModeTutorial(mode, fromTarget, toTarget, opts = {}) {
    if (!mode || (!opts.force && hasSeenMode(mode))) return false;
    show(fromTarget, toTarget, {
      ...opts,
      mode,
      isModeTutorial: true,
      delay: opts.delay ?? 320,
      duration: opts.duration ?? (mode === 'demo' && !opts.force ? 0 : 6500),
      markOnEnd: mode !== 'demo'
    });
    return true;
  }

  function showHint(fromTarget, toTarget, opts = {}) {
    show(fromTarget, toTarget, {
      ...opts,
      isModeTutorial: false,
      delay: opts.delay ?? 40,
      duration: opts.duration ?? 4200
    });
  }

  function pauseForInteraction(retryFn) {
    const wasDemo = isModeTutorial && activeMode === 'demo' && !hasSeenMode('demo');
    if (isModeTutorial && activeMode && activeMode !== 'demo') markModeSeen(activeMode);
    clearTimeout(tourTimer);
    hide();
    if (wasDemo && typeof retryFn === 'function') {
      idleRetryTimer = setTimeout(() => { if (!hasSeenMode('demo')) retryFn(); }, 2400);
    }
  }

  /* --- FIRST-TIME 3-STEP WELCOME TOUR & CONTEXTUAL FEATURE HANDS --- */
  function runWelcomeTour(force = false) {
    if (!force && hasSeenMode('welcome_tour')) return false;
    const steps = [
      { sel: '#vhMenuBtn',      label: '1/3 • Tap ☰ for Modes, Lessons, Codex & Settings' },
      { sel: '#vhTopLabBtn',    label: '2/3 • Pro Lab-Bench: Buffers, IR/NMR & SVG Export' },
      { sel: '#vhTopStreakBtn', label: '3/3 • Track your Daily Streak & Missions!' }
    ];
    let idx = 0;
    const playStep = () => {
      if (!force && hasSeenMode('welcome_tour')) return;
      if (idx >= steps.length) { markModeSeen('welcome_tour'); return; }
      const st = steps[idx++];
      if (!document.querySelector(st.sel)) { playStep(); return; }
      show(st.sel, null, {
        kind: 'tap',
        mode: 'welcome_tour',
        isModeTutorial: true,
        label: st.label,
        delay: idx === 1 ? 650 : 250,
        duration: 3200,
        markOnEnd: idx >= steps.length,
        onEnd: () => { if (idx < steps.length) tourTimer = setTimeout(playStep, 180); }
      });
    };
    playStep();
    return true;
  }

  function checkFeatureHands() {
    if (active) return;
    // Feature Hand 1: 3D VSEPR drag hint
    const v3d = document.getElementById('vsepr3dCanvas');
    if (v3d && v3d.offsetParent !== null && !hasSeenMode('feat_vsepr3d')) {
      const r = v3d.getBoundingClientRect();
      if (r.width > 60) {
        show(
          { x: r.left + r.width * 0.34, y: r.top + r.height * 0.5 },
          { x: r.left + r.width * 0.68, y: r.top + r.height * 0.48 },
          { mode: 'feat_vsepr3d', isModeTutorial: true, label: 'Drag to spin 3D VSEPR model!', delay: 350, duration: 4200, markOnEnd: true }
        );
        return;
      }
    }
    // Feature Hand 2: Guided Balancer Next Step coach
    const gBtn = document.getElementById('meGuideStepBtn');
    if (gBtn && gBtn.offsetParent !== null && !hasSeenMode('feat_balancer')) {
      show('#meGuideStepBtn', null, {
        kind: 'tap', mode: 'feat_balancer', isModeTutorial: true,
        label: 'Tap 💡 Next Step for guided balancing hints!', delay: 350, duration: 4200, markOnEnd: true
      });
      return;
    }
    // Feature Hand 3: Tucked ⓘ info popover button
    const infoBtn = document.querySelector('.genchem-screen.show .vh-info-btn');
    if (infoBtn && infoBtn.offsetParent !== null && !hasSeenMode('feat_infopop')) {
      show(infoBtn, null, {
        kind: 'tap', mode: 'feat_infopop', isModeTutorial: true,
        label: 'Tap ⓘ anytime for deeper explanations!', delay: 500, duration: 3800, markOnEnd: true
      });
    }
  }

  // Dismiss non-demo tutorials on first pointer tap anywhere
  document.addEventListener('pointerdown', () => {
    clearTimeout(tourTimer);
    if (active && isModeTutorial && activeMode && activeMode !== 'demo') {
      markModeSeen(activeMode);
      hide();
    }
  }, true);

  function bootGuides() {
    // Run welcome tour shortly after sidebar mounts on very first launch
    if (!hasSeenMode('welcome_tour')) {
      setTimeout(() => runWelcomeTour(false), 900);
    }
    if (typeof MutationObserver !== 'undefined' && document.body) {
      let checkTimer = null;
      new MutationObserver(() => {
        clearTimeout(checkTimer);
        checkTimer = setTimeout(checkFeatureHands, 420);
      }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', bootGuides);
  else bootGuides();

  /* =========================================================================
   * 4. EXPORTS (Unified ChemUI + TutorialHand)
   * ========================================================================= */
  global.ChemUI = {
    isDemoCompleted,
    markDemoCompleted,
    completedDemoCount,
    clearDemoCheckmarks,
    wrapChemRenderForTheme,
    refreshAllChemSVGs,
    triggerSmoothThemeShift,
    setupQuizReactObservers,
    hasCompletedFirstDemo: () => hasSeenMode('demo'),
    markFirstDemoDone: () => markModeSeen('demo'),
    resetFirstDemoFlag: () => clearModeSeen('demo'),
    version: '2.2.0'
  };

  global.TutorialHand = {
    attachBoardContext(ctx) { boardCtx = ctx; },
    hasSeenMode,
    markModeSeen,
    clearModeSeen,
    resetAllTutorials,
    runWelcomeTour,
    startModeTutorial,
    showHint,
    show,
    hide,
    reposition,
    pauseForInteraction,
    version: '2.2.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);