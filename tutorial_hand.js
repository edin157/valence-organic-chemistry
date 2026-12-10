/**
 * tutorial_hand.js v2.0 — First-Time Per-Mode Tutorial Hand + On-Demand Hint Animator
 * Supports all 6 modes (demo, unlimited, manualh, builder, react, quiz) on first visit.
 * Targets can be:
 *  - Board specs: { nodeId } or { r, c } (via attachBoardContext)
 *  - DOM / SVG Elements or CSS selector strings (e.g. '#alchShelfGrid .alch-block')
 *  - Viewport { x, y }, { svg, x, y }, or { canvas, x, y }
 */
(function (global) {
  'use strict';

  const SEEN_MODES_KEY = 'valence_tut_modes_v2';
  const LEGACY_DEMO_KEY = 'valence_first_demo_guided_v1';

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
    } catch (_) {}
  }

  let layer = null, trailLine = null, startRing = null, endRing = null, handWrap = null, labelEl = null;
  let boardCtx = null;
  let active = false, currentFrom = null, currentTo = null, currentOpts = {};
  let activeMode = null, isModeTutorial = false;
  let delayTimer = null, idleRetryTimer = null, autoHideTimer = null;

  function hasSeenMode(mode) { return seenModes.has(String(mode || '')); }
  function markModeSeen(mode) {
    if (!mode) return;
    seenModes.add(String(mode));
    if (activeMode === mode) isModeTutorial = false;
    saveSeen();
  }
  function resetAllTutorials() {
    seenModes.clear();
    isModeTutorial = false;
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

    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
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
    const pad = 110;
    return Math.max(pad, Math.min((window.innerWidth || 400) - pad, x));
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
      labelEl.style.top = `${Math.max(16, start.y - 44)}px`;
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
    labelEl.style.top = `${Math.max(16, Math.min(start.y, end.y) - 42)}px`;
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
        }, opts.duration);
      }
    }, opts.delay ?? 120);
  }

  function startModeTutorial(mode, fromTarget, toTarget, opts = {}) {
    if (!mode || hasSeenMode(mode)) return false;
    show(fromTarget, toTarget, {
      ...opts,
      mode,
      isModeTutorial: true,
      delay: opts.delay ?? 320,
      duration: opts.duration ?? (mode === 'demo' ? 0 : 6500),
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
    hide();
    if (wasDemo && typeof retryFn === 'function') {
      idleRetryTimer = setTimeout(() => { if (!hasSeenMode('demo')) retryFn(); }, 2400);
    }
  }

  // Auto-dismiss non-demo mode tutorials on first pointer tap anywhere
  document.addEventListener('pointerdown', () => {
    if (active && isModeTutorial && activeMode && activeMode !== 'demo') {
      markModeSeen(activeMode);
      hide();
    }
  }, true);

  global.TutorialHand = {
    attachBoardContext(ctx) { boardCtx = ctx; },
    hasSeenMode,
    markModeSeen,
    resetAllTutorials,
    startModeTutorial,
    showHint,
    show,
    hide,
    reposition,
    pauseForInteraction,
    version: '2.0.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);