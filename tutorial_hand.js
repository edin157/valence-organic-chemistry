/**
 * tutorial_hand.js v1.1 — First-time demo hand guide + on-demand Hint animation
 * Standalone helper with optional bridge to ChemUI when loaded.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'valence_first_demo_guided_v1';

  let layer = null;
  let trailLine = null;
  let startRing = null;
  let endRing = null;
  let handWrap = null;
  let labelEl = null;

  let active = false;
  let isFirstDemoSession = false;
  let currentFrom = null;
  let currentTo = null;
  let currentOptions = {};
  let delayTimer = null;
  let idleRetryTimer = null;
  let autoHideTimer = null;

  const hasUI = () => !!(global.ChemUI && typeof global.ChemUI.showHand === 'function');

  function hasSeenFirstDemo() {
    if (global.ChemUI && typeof global.ChemUI.hasCompletedFirstDemo === 'function') {
      return global.ChemUI.hasCompletedFirstDemo();
    }
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function markFirstDemoDone() {
    isFirstDemoSession = false;
    if (global.ChemUI && typeof global.ChemUI.markFirstDemoDone === 'function') {
      global.ChemUI.markFirstDemoDone();
    }
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch (_) {}
  }

  function ensureLayer() {
    if (layer) return layer;

    layer = document.createElement('div');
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
          <circle cx="21.5" cy="7" r="4.5" fill="#34d399" opacity="0.35"/>
        </svg>
      </div>
    `;

    document.body.appendChild(layer);
    trailLine = layer.querySelector('.tut-hand-trail');
    startRing = layer.querySelector('.tut-hand-ring-start');
    endRing = layer.querySelector('.tut-hand-ring-end');
    handWrap = layer.querySelector('.tut-hand-cursor');
    labelEl = layer.querySelector('.tut-hand-label');

    window.addEventListener('resize', repositionIfActive);
    window.addEventListener('scroll', repositionIfActive, true);
    return layer;
  }

  function resolvePoint(target) {
    if (!target) return null;

    if (typeof target === 'function') {
      return resolvePoint(target());
    }

    if (typeof Element !== 'undefined' && target instanceof Element) {
      const r = target.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return null;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }

    if (target.svg && typeof target.svg.createSVGPoint === 'function') {
      const pt = target.svg.createSVGPoint();
      pt.x = target.x;
      pt.y = target.y;
      const ctm = target.svg.getScreenCTM();
      if (!ctm) return null;
      const screenPt = pt.matrixTransform(ctm);
      return { x: screenPt.x, y: screenPt.y };
    }

    if (target.canvas && typeof target.canvas.getBoundingClientRect === 'function') {
      const r = target.canvas.getBoundingClientRect();
      const sx = target.cssCoords ? 1 : r.width / (target.canvas.width || r.width);
      const sy = target.cssCoords ? 1 : r.height / (target.canvas.height || r.height);
      return { x: r.left + target.x * sx, y: r.top + target.y * sy };
    }

    if (typeof target.x === 'number' && typeof target.y === 'number') {
      return { x: target.x, y: target.y };
    }

    return null;
  }

  function applyPositions() {
    const start = resolvePoint(currentFrom);
    if (!start) return false;

    const kind = currentOptions.kind || 'drag';
    const isRemove = !!currentOptions.isRemove;
    const labelText = currentOptions.label !== undefined ? currentOptions.label : 'Drag H → C';

    layer.classList.toggle('is-tap', kind === 'tap');
    layer.classList.toggle('is-remove', isRemove);

    startRing.style.left = start.x + 'px';
    startRing.style.top = start.y + 'px';
    handWrap.style.left = start.x + 'px';
    handWrap.style.top = start.y + 'px';

    if (kind === 'tap') {
      handWrap.style.setProperty('--tut-dx', '0px');
      handWrap.style.setProperty('--tut-dy', '0px');
      if (labelText) {
        labelEl.textContent = labelText;
        labelEl.style.left = start.x + 'px';
        labelEl.style.top = Math.max(18, start.y - 38) + 'px';
        labelEl.style.display = 'block';
      } else {
        labelEl.style.display = 'none';
      }
      return true;
    }

    const end = resolvePoint(currentTo);
    if (!end) return false;

    const dx = end.x - start.x;
    const dy = end.y - start.y;

    trailLine.setAttribute('x1', start.x);
    trailLine.setAttribute('y1', start.y);
    trailLine.setAttribute('x2', end.x);
    trailLine.setAttribute('y2', end.y);

    endRing.style.left = end.x + 'px';
    endRing.style.top = end.y + 'px';
    handWrap.style.setProperty('--tut-dx', dx + 'px');
    handWrap.style.setProperty('--tut-dy', dy + 'px');

    if (labelText) {
      const midX = (start.x + end.x) / 2;
      const midY = Math.min(start.y, end.y) - 34;
      labelEl.textContent = labelText;
      labelEl.style.left = midX + 'px';
      labelEl.style.top = Math.max(18, midY) + 'px';
      labelEl.style.display = 'block';
    } else {
      labelEl.style.display = 'none';
    }

    return true;
  }

  function repositionIfActive() {
    if (active) applyPositions();
  }

  function show(fromTarget, toTarget, options = {}) {
    if (hasUI()) {
      global.ChemUI.showHand(fromTarget, toTarget, options);
      return;
    }

    clearTimeout(delayTimer);
    clearTimeout(idleRetryTimer);
    clearTimeout(autoHideTimer);
    ensureLayer();

    currentFrom = fromTarget;
    currentTo = toTarget;
    currentOptions = { ...options, label: options.label !== undefined ? options.label : 'Drag H → C' };

    const delay = options.delay ?? 250;
    delayTimer = setTimeout(() => {
      if (currentFrom !== fromTarget || currentTo !== toTarget) return;
      if (!applyPositions()) return;

      layer.classList.remove('active');
      void layer.offsetWidth;
      layer.classList.add('active');
      active = true;

      if (options.duration > 0) {
        autoHideTimer = setTimeout(() => hide(), options.duration);
      }
    }, delay);
  }

  function hide() {
    clearTimeout(delayTimer);
    clearTimeout(idleRetryTimer);
    clearTimeout(autoHideTimer);
    active = false;
    if (layer) layer.classList.remove('active');
    if (hasUI() && typeof global.ChemUI.hideHand === 'function') {
      global.ChemUI.hideHand();
    }
  }

  function startDemoIfFirstTime(fromTarget, toTarget, options = {}) {
    if (hasSeenFirstDemo()) {
      isFirstDemoSession = false;
      hide();
      return false;
    }
    isFirstDemoSession = true;
    show(fromTarget, toTarget, {
      ...options,
      label: options.label || 'Drag H → C to bond',
      delay: options.delay ?? 350,
      isFirstDemoGuide: true
    });
    return true;
  }

  function showHint(fromTarget, toTarget, options = {}) {
    show(fromTarget, toTarget, {
      ...options,
      label: options.label || 'Connect these atoms',
      delay: options.delay ?? 60
    });
  }

  function onUserInteract() {
    if (hasUI() && typeof global.ChemUI.pauseHandForInteraction === 'function') {
      global.ChemUI.pauseHandForInteraction(() => {
        if (isFirstDemoSession && !hasSeenFirstDemo() && currentFrom && currentTo) {
          show(currentFrom, currentTo, { ...currentOptions, delay: 0 });
        }
      });
      return;
    }
    if (!active) return;
    hide();
    if (isFirstDemoSession && !hasSeenFirstDemo() && currentFrom && currentTo) {
      idleRetryTimer = setTimeout(() => {
        if (isFirstDemoSession && !hasSeenFirstDemo()) {
          show(currentFrom, currentTo, { ...currentOptions, delay: 0 });
        }
      }, 4000);
    }
  }

  function onFirstBondOrDemoComplete() {
    markFirstDemoDone();
    hide();
  }

  function findHCElements(containerSelector = 'svg, #board, .board') {
    const root = document.querySelector(containerSelector) || document;
    const nodes = Array.from(
      root.querySelectorAll('[data-element], [data-atom], .atom-node, g.atom')
    );
    const getSym = (el) =>
      (el.dataset.element || el.dataset.atom || el.textContent || '').trim().toUpperCase();

    const hNode = nodes.find((el) => getSym(el) === 'H');
    const cNode = nodes.find((el) => getSym(el) === 'C');
    return hNode && cNode ? { from: hNode, to: cNode } : null;
  }

  function resetFirstDemo() {
    if (global.ChemUI && typeof global.ChemUI.resetFirstDemoFlag === 'function') {
      global.ChemUI.resetFirstDemoFlag();
    }
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    isFirstDemoSession = false;
    hide();
  }

  global.TutorialHand = {
    startDemoIfFirstTime,
    showHint,
    onUserInteract,
    onFirstBondOrDemoComplete,
    hide,
    hasSeenFirstDemo,
    findHCElements,
    resetFirstDemo,
    version: '1.1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);