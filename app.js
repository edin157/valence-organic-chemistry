/**
 * app.js v4.5 — Slim Valence Organic Chemistry 6-Mode PWA Orchestrator
 * New in v4.5:
 *  - Framed "Mode / โหมด" display section with high-contrast borders
 *  - Per-mode color themes (Demo=Emerald, Unlimited=Blue, ManualH=Rose,
 *    Builder=Cyan, React=Purple, Quiz=Orange) in Dark & Paper themes
 *  - Persistent ✓ checkmarks after completed Demo questions + progress pill
 *  - Self-contained moving pointing-hand guide on first visit (Demo 1: H → C)
 *  - After Demo 1, pointing-hand animation reveals only when tapping 💡 Hint
 *  - Daily-life icon & usage card inside Sidebar (#dailyLifeCard)
 *  - Daily-life icons in Builder Examples dropdown & ChemDex Compendium cards
 * Delegates:
 *  - Puzzles, levels, geometry & Thai group labels → puzzles.js (ChemPuzzles)
 *  - Skeletal / Lewis SVG rendering → svg_renderer.js (ChemRender)
 *  - Persistence, Guest/Account & Sync → storage_sync.js (ChemStorage)
 *  - Connects: compounds.js v2.1, nomenclature.js v3.3, builder_engine.js v3.2,
 *              viewer_3d.js v1.2, reactions_data.js + react_mode.js v2.3,
 *              quiz_data.js + quiz_pads.js + quiz_mode.js v2.5
 */
(() => {
  'use strict';

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
  }
  let deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    deferredInstallPrompt = ev;
    const btn = document.getElementById('installAppBtn');
    if (btn) btn.style.display = 'inline-flex';
  });

  const P = window.ChemPuzzles || {};
  const R = window.ChemRender || {};
  const DEMOS = P.DEMOS || [];
  const MANUAL_H_LEVELS = P.MANUAL_H_LEVELS || [];
  const FG_TH = P.FG_TH || {};
  const getBridgeDir = P.getBridgeDir || (() => null);
  const segsCross = P.segsCross || (() => false);
  const toSubscript = R.toSubscript || ((n) => String(n));
  const toSupCharge = R.toSupCharge || ((q) => (q ? String(q) : ''));

  const ELEMENTS = {
    H:1,He:0,Li:1,Be:2,B:3,C:4,N:3,O:2,F:1,Ne:0,Na:1,Mg:2,Al:3,Si:4,P:3,S:2,Cl:1,Ar:0,
    K:1,Ca:2,Ti:4,Cr:3,Mn:2,Fe:3,Co:2,Ni:2,Cu:2,Zn:2,Ga:3,Ge:4,As:3,Se:2,Br:1,Kr:0,
    Rb:1,Sr:2,Ag:1,Cd:2,Sn:4,I:1,Cs:1,Ba:2,Pt:2,Au:3,Hg:2,Pb:2,Bi:3,U:6
  };
  const GROUP_VE = { H:1,He:2,Li:1,Be:2,B:3,C:4,N:5,O:6,F:7,Ne:8,Na:1,Mg:2,Al:3,Si:4,P:5,S:6,Cl:7,Ar:8,K:1,Ca:2,Br:7,I:7 };
  const EL_CI = {}; Object.keys(ELEMENTS).forEach(k => { EL_CI[k.toLowerCase()] = k; });
  const HALOGENS = new Set(['F','Cl','Br','I','At']);
  const NONMETALS = new Set(['H','C','N','O','F','P','S','Cl','Se','Br','I','He','Ne','Ar','Kr','Xe','Rn']);
  const METALLOIDS = new Set(['B','Si','Ge','As','Sb','Te','At']);
  const isMetal = (el) => !NONMETALS.has(el) && !METALLOIDS.has(el);

  function octetTargetValence(el, q) {
    if (isMetal(el)) return q > 0 ? q : (ELEMENTS[el] || 1);
    const gv = GROUP_VE[el];
    if (gv === 4) return q === 0 ? 4 : 3;
    if (gv >= 5 && gv <= 7) return Math.max(0, Math.min(6, (8 - gv) + q));
    return ELEMENTS[el] ?? 1;
  }

  function getElementStyle(el, showEl) {
    const isPaper = document.body.classList.contains('paper-theme');
    if (!showEl) return { fill:isPaper?'#e2e8f0':'#1e293b', stroke:'#64748b', text:isPaper?'#0f172a':'#f8fafc', textStroke:isPaper?'#fff':'#09101d', isLight:isPaper };
    if (el === 'H') return { fill:'#1e3a8a', stroke:'#60a5fa', text:'#f8fafc', textStroke:'#0f172a', isLight:false };
    if (el === 'C') return { fill:'#15803d', stroke:'#4ade80', text:'#f8fafc', textStroke:'#052e16', isLight:false };
    if (el === 'O') return { fill:'#f8fafc', stroke:'#94a3b8', text:'#0f172a', textStroke:'#ffffff', isLight:true };
    if (el === 'N') return { fill:'#eab308', stroke:'#fef08a', text:'#0f172a', textStroke:'#fef9c3', isLight:true };
    if (HALOGENS.has(el)) return { fill:'#0f766e', stroke:'#5eead4', text:'#f0fdfa', textStroke:'#042f2e', isLight:false };
    if (NONMETALS.has(el) || METALLOIDS.has(el)) return { fill:'#9a3412', stroke:'#fdba74', text:'#fff7ed', textStroke:'#431407', isLight:false };
    return { fill:'#475569', stroke:'#c084fc', text:'#f8fafc', textStroke:'#1e1b4b', isLight:false };
  }

  const SKEL_STYLES = ['ring', 'condensed', 'full', 'skeletal'];
  const SKEL_LABELS = { ring:'⭕ Ring', condensed:'CH₃–CH₂', full:'Full C&H', skeletal:'Skeletal' };

  const state = {
    mode:'demo', showElements:true, showLonePairs:true, show3D:false,
    textbookSkeletal:true, skeletalStyle:'ring', showExplainOverlay:false,
    stampEl:'C', pinnedCompare:null,
    resData:null, resIdx:0, resHybrid:false, resFP:'',
    rows:5, cols:5, nodes:[], edges:new Map(), nextNodeId:100,
    undoStack:[], redoStack:[], zoom:1, panX:0, panY:0,
    demoIndex:0, autoPlayTimer:null, virtualCursor:null,
    unlimitedSize:'medium', unlimitedSolution:[],
    manualHIndex:0, manualHHeavySol:[],
    builderSubmode:'edit', builderSavedEdges:null, builderSkeletalTab:'auto', builderImageDataUrl:null, traceUnderlayActive:false,
    isomerLayouts:[], isomerIdx:0,
    drawTool:'pen', drawStrokes:[], drawStamps:[], drawActions:[], activeStroke:null,
    drag:null, inlineTarget:null, selectedAtomId:null, popoverAtomId:null, movingAtomId:null, hintPair:null,
    solvedBannerDismissed:false, wasSolved:false
  };

  const $ = (id) => document.getElementById(id);
  const boardSvg = $('boardSvg'), boardToast = $('boardToast');
  const completeBanner = $('completeBanner'), bannerSub = $('bannerSub'), bannerActions = $('bannerActions');
  const inlineInputWrap = $('inlineInputWrap'), inlineSymbolInput = $('inlineSymbolInput'), inlineOkBtn = $('inlineOkBtn');
  const atomPopover = $('atomPopover'), popTitle = $('popTitle'), moveHintPill = $('moveHintPill');
  const resonancePill = $('resonancePill'), resIdxLbl = $('resIdxLbl'), resHybridBtn = $('resHybridBtn');
  const subbar = $('subbar'), stampBar = $('stampBar');
  const mainWorkspace = $('mainWorkspace'), reactScreen = $('reactScreen'), quizScreen = $('quizScreen');
  const toggleDisplayBtn = $('toggleDisplayBtn'), toggleLPBtn = $('toggleLPBtn'), toggleThemeBtn = $('toggleThemeBtn'), toggleLangBtn = $('toggleLangBtn');
  const openAccountBtn = $('openAccountBtn'), installAppBtn = $('installAppBtn');
  const toggle3dBtn = $('toggle3dBtn'), toggleTextbookBtn = $('toggleTextbookBtn'), toggleSkeletalCHBtn = $('toggleSkeletalCHBtn');
  const skeletalSvg = $('skeletalSvg'), skeletalTabs = $('skeletalTabs');
  const drawCanvas = $('drawCanvas'), drawCtx = drawCanvas.getContext('2d');
  const viewer3dCanvas = $('viewer3dCanvas'), toolbar3d = $('toolbar3d'), modal3d = $('modal3d'), modal3dCanvas = $('modal3dCanvas'), modal3dTitle = $('modal3dTitle');
  const drawToolbar = $('drawToolbar'), imageToolbar = $('imageToolbar'), drawDetectStat = $('drawDetectStat');
  const skeletalImgWrap = $('skeletalImgWrap'), skeletalImg = $('skeletalImg'), uploadPlaceholder = $('uploadPlaceholder');
  const skeletalFileInput = $('skeletalFileInput'), skeletalCameraInput = $('skeletalCameraInput');
  const demoFocusCard = $('demoFocusCard'), demoFocusBadge = $('demoFocusBadge'), demoFocusTitle = $('demoFocusTitle'), demoFocusDesc = $('demoFocusDesc');
  const boxMol = $('boxMol'), boxCond = $('boxCond'), boxName = $('boxName');
  const molFormulaVal = $('molFormulaVal'), condFormulaVal = $('condFormulaVal'), commonNameVal = $('commonNameVal'), thaiNameVal = $('thaiNameVal');
  const molFormulaInput = $('molFormulaInput'), condFormulaInput = $('condFormulaInput'), commonNameInput = $('commonNameInput');
  const nextIsomerBtn = $('nextIsomerBtn'), explainNameBtn = $('explainNameBtn'), iupacExplainBox = $('iupacExplainBox'), iupacChips = $('iupacChips');
  const compareDrawer = $('compareDrawer'), compareGrid = $('compareGrid');
  const inspectorContent = $('inspectorContent'), clearInspectBtn = $('clearInspectBtn'), fgChips = $('fgChips');
  const chiralCountBadge = $('chiralCountBadge'), propPolarity = $('propPolarity'), propHBond = $('propHBond'), propSolubility = $('propSolubility'), propBP = $('propBP'), propPKa = $('propPKa'), propCisTrans = $('propCisTrans');
  const undoBtn = $('undoBtn'), redoBtn = $('redoBtn'), zoomLbl = $('zoomLbl');
  const libraryModal = $('libraryModal'), libList = $('libList'), saveTitleInput = $('saveTitleInput'), libJsonArea = $('libJsonArea');
  const chemDexModal = $('chemDexModal'), dexGrid = $('dexGrid'), dexSearchInp = $('dexSearchInp'), dexCountBadge = $('dexCountBadge');
  const accountModal = $('accountModal'), accStatusBox = $('accStatusBox'), accMsg = $('accMsg'), accSyncArea = $('accSyncArea');

  if (window.Chem3D) { window.Chem3D.attach(viewer3dCanvas); window.Chem3D.attach(modal3dCanvas); }

  /* --- COMPLETED DEMO CHECKMARKS (PERSISTENT) --- */
  const COMPLETED_DEMOS_KEY = 'valence_completed_demos_v1';
  const completedDemos = new Set();
  (function loadCompletedDemos() {
    try {
      const raw = JSON.parse(localStorage.getItem(COMPLETED_DEMOS_KEY) || '[]');
      if (Array.isArray(raw)) raw.forEach(i => { const n = Number(i); if (!Number.isNaN(n)) completedDemos.add(n); });
    } catch (_) {}
  })();

  function isDemoCompleted(idx) { return completedDemos.has(idx); }
  function markDemoCompleted(idx) {
    if (idx < 0 || idx >= DEMOS.length || completedDemos.has(idx)) return false;
    completedDemos.add(idx);
    try { localStorage.setItem(COMPLETED_DEMOS_KEY, JSON.stringify([...completedDemos])); } catch (_) {}
    return true;
  }
  function syncDemoCheckmarkUI() {
    if (state.mode !== 'demo' || !DEMOS.length) return;
    const sel = $('demoSelect');
    if (sel) {
      Array.from(sel.options).forEach((opt, i) => {
        if (DEMOS[i]) opt.textContent = `${DEMOS[i].title}${isDemoCompleted(i) ? ' ✓' : ''}`;
      });
    }
    const pill = $('demoProgressPill');
    if (pill) {
      pill.textContent = `✓ ${completedDemos.size}/${DEMOS.length}`;
      pill.classList.toggle('all-done', completedDemos.size >= DEMOS.length && DEMOS.length > 0);
    }
    const d = DEMOS[state.demoIndex];
    if (d && demoFocusTitle) {
      demoFocusTitle.innerHTML = isDemoCompleted(state.demoIndex)
        ? `${d.title} <span class="demo-done-badge">✓ Played</span>`
        : d.title;
    }
  }

  /* --- MODE TRAY, PER-MODE COLOR THEMES & HIGH-CONTRAST BORDERS --- */
  function ensureModeThemeUI() {
    if (!document.getElementById('valenceThemeContrastCSS')) {
      const style = document.createElement('style');
      style.id = 'valenceThemeContrastCSS';
      style.textContent = `
        /* 1. High-Contrast Borders (Dark & Paper) */
        :root {
          --border: rgba(148, 163, 184, 0.36);
          --line: rgba(148, 163, 184, 0.36);
          --ui-border: rgba(148, 163, 184, 0.38);
          --ui-border-strong: rgba(203, 213, 225, 0.56);
          --mode-accent: #10b981;
          --mode-accent-strong: #059669;
          --mode-soft: rgba(16, 185, 129, 0.16);
          --mode-border: rgba(52, 211, 153, 0.72);
          --mode-glow: rgba(16, 185, 129, 0.32);
        }
        body.paper-theme {
          --border: rgba(15, 23, 42, 0.28);
          --line: rgba(15, 23, 42, 0.28);
          --ui-border: rgba(15, 23, 42, 0.28);
          --ui-border-strong: rgba(15, 23, 42, 0.48);
        }

        /* 2. Per-Mode Color Theme Tokens */
        body[data-mode="demo"] {
          --mode-accent: #10b981; --mode-accent-strong: #047857;
          --mode-soft: rgba(16, 185, 129, 0.16); --mode-border: rgba(52, 211, 153, 0.75); --mode-glow: rgba(16, 185, 129, 0.35);
        }
        body[data-mode="unlimited"] {
          --mode-accent: #38bdf8; --mode-accent-strong: #0369a1;
          --mode-soft: rgba(56, 189, 248, 0.16); --mode-border: rgba(56, 189, 248, 0.75); --mode-glow: rgba(14, 165, 233, 0.35);
        }
        body[data-mode="manualh"] {
          --mode-accent: #f43f5e; --mode-accent-strong: #be123c;
          --mode-soft: rgba(244, 63, 94, 0.16); --mode-border: rgba(251, 113, 133, 0.75); --mode-glow: rgba(244, 63, 94, 0.35);
        }
        body[data-mode="builder"] {
          --mode-accent: #06b6d4; --mode-accent-strong: #0e7490;
          --mode-soft: rgba(6, 182, 212, 0.16); --mode-border: rgba(34, 211, 238, 0.75); --mode-glow: rgba(6, 182, 212, 0.35);
        }
        body[data-mode="react"] {
          --mode-accent: #a855f7; --mode-accent-strong: #7e22ce;
          --mode-soft: rgba(168, 85, 247, 0.18); --mode-border: rgba(192, 132, 252, 0.78); --mode-glow: rgba(168, 85, 247, 0.38);
        }
        body[data-mode="quiz"] {
          --mode-accent: #f97316; --mode-accent-strong: #c2410c;
          --mode-soft: rgba(249, 115, 22, 0.18); --mode-border: rgba(251, 146, 60, 0.78); --mode-glow: rgba(249, 115, 22, 0.38);
        }

        /* 3. Framed Mode Display Section + Left "Mode / โหมด" Strip */
        .mode-tabs {
          display: inline-flex !important;
          align-items: center;
          flex-wrap: wrap;
          gap: 5px !important;
          padding: 4px 7px 4px 0 !important;
          border-radius: 12px !important;
          background: rgba(15, 23, 42, 0.92) !important;
          border: 1.5px solid var(--mode-border) !important;
          box-shadow: 0 2px 12px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        body.paper-theme .mode-tabs {
          background: #edf2f7 !important;
          border: 1.5px solid var(--mode-accent-strong) !important;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12) !important;
        }
        .mode-tray-label {
          display: inline-flex;
          align-items: center;
          align-self: stretch;
          padding: 4px 10px;
          margin-right: 2px;
          border-radius: 10px 0 0 10px;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.35px;
          white-space: nowrap;
          user-select: none;
          color: var(--mode-accent);
          background: var(--mode-soft);
          border-right: 1.5px solid var(--mode-border);
        }
        body.paper-theme .mode-tray-label {
          color: var(--mode-accent-strong);
          border-right-color: rgba(15, 23, 42, 0.2);
        }

        /* Individual Mode Buttons — Distinct Color Identity Even When Inactive */
        .mode-tabs [data-mode] {
          position: relative;
          border-width: 1.5px !important;
          border-style: solid !important;
          font-weight: 700 !important;
          background: rgba(30, 41, 59, 0.92) !important;
          color: #e2e8f0 !important;
          transition: background 0.18s ease, border-color 0.18s ease, transform 0.12s ease, box-shadow 0.18s ease;
        }
        body.paper-theme .mode-tabs [data-mode] {
          background: #ffffff !important;
          color: #1e293b !important;
        }
        .mode-tabs [data-mode]:hover { transform: translateY(-1px); }

        .mode-tabs [data-mode="demo"]      { border-color: rgba(16, 185, 129, 0.58) !important; }
        .mode-tabs [data-mode="unlimited"] { border-color: rgba(56, 189, 248, 0.58) !important; }
        .mode-tabs [data-mode="manualh"]   { border-color: rgba(244, 63, 94, 0.58) !important; }
        .mode-tabs [data-mode="builder"]   { border-color: rgba(6, 182, 212, 0.58) !important; }
        .mode-tabs [data-mode="react"]     { border-color: rgba(168, 85, 247, 0.62) !important; }
        .mode-tabs [data-mode="quiz"]      { border-color: rgba(249, 115, 22, 0.62) !important; }

        .mode-tabs [data-mode="demo"]:hover      { background: rgba(16, 185, 129, 0.2) !important; }
        .mode-tabs [data-mode="unlimited"]:hover { background: rgba(56, 189, 248, 0.2) !important; }
        .mode-tabs [data-mode="manualh"]:hover   { background: rgba(244, 63, 94, 0.2) !important; }
        .mode-tabs [data-mode="builder"]:hover   { background: rgba(6, 182, 212, 0.2) !important; }
        .mode-tabs [data-mode="react"]:hover     { background: rgba(168, 85, 247, 0.22) !important; }
        .mode-tabs [data-mode="quiz"]:hover      { background: rgba(249, 115, 22, 0.22) !important; }

        .mode-tabs [data-mode].active {
          color: #ffffff !important;
          font-weight: 800 !important;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.28);
        }
        .mode-tabs [data-mode="demo"].active {
          background: linear-gradient(135deg, #10b981, #059669) !important;
          border-color: #6ee7b7 !important;
          box-shadow: 0 0 12px rgba(16, 185, 129, 0.45) !important;
        }
        .mode-tabs [data-mode="unlimited"].active {
          background: linear-gradient(135deg, #0ea5e9, #0284c7) !important;
          border-color: #7dd3fc !important;
          box-shadow: 0 0 12px rgba(14, 165, 233, 0.45) !important;
        }
        .mode-tabs [data-mode="manualh"].active {
          background: linear-gradient(135deg, #f43f5e, #e11d48) !important;
          border-color: #fda4af !important;
          box-shadow: 0 0 12px rgba(244, 63, 94, 0.45) !important;
        }
        .mode-tabs [data-mode="builder"].active {
          background: linear-gradient(135deg, #06b6d4, #0891b2) !important;
          border-color: #67e8f9 !important;
          box-shadow: 0 0 12px rgba(6, 182, 212, 0.45) !important;
        }
        .mode-tabs [data-mode="react"].active {
          background: linear-gradient(135deg, #a855f7, #7e22ce) !important;
          border-color: #d8b4fe !important;
          box-shadow: 0 0 12px rgba(168, 85, 247, 0.5) !important;
        }
        .mode-tabs [data-mode="quiz"].active {
          background: linear-gradient(135deg, #f97316, #ea580c) !important;
          border-color: #fdba74 !important;
          box-shadow: 0 0 12px rgba(249, 115, 22, 0.5) !important;
        }

        /* 4. Mode-Themed Subbar, Demo Focus Card & Progress Checkmarks */
        #subbar {
          border-top: 1.5px solid var(--ui-border) !important;
          border-bottom: 2px solid var(--mode-border) !important;
          box-shadow: inset 4px 0 0 var(--mode-accent);
        }
        #stampBar {
          border-bottom: 1.5px solid var(--mode-border) !important;
        }
        #demoFocusCard {
          border: 1.5px solid var(--mode-border) !important;
          box-shadow: inset 3px 0 0 var(--mode-accent);
        }
        .demo-progress-pill {
          display: inline-flex;
          align-items: center;
          padding: 3px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 800;
          color: #34d399;
          background: rgba(16, 185, 129, 0.14);
          border: 1.5px solid rgba(52, 211, 153, 0.55);
          white-space: nowrap;
        }
        .demo-progress-pill.all-done {
          color: #ecfdf5;
          background: #059669;
          border-color: #6ee7b7;
        }
        body.paper-theme .demo-progress-pill {
          color: #047857;
          background: rgba(16, 185, 129, 0.12);
          border-color: rgba(4, 120, 87, 0.45);
        }
        .demo-done-badge {
          display: inline-flex;
          align-items: center;
          margin-left: 6px;
          padding: 1px 7px;
          border-radius: 999px;
          font-size: 10.5px;
          font-weight: 800;
          color: #34d399;
          background: rgba(16, 185, 129, 0.16);
          border: 1px solid rgba(52, 211, 153, 0.55);
          vertical-align: middle;
        }
        body.paper-theme .demo-done-badge {
          color: #047857;
          border-color: rgba(4, 120, 87, 0.5);
        }

        /* 5. Higher-Contrast Borders Across Workspace Cards, Controls & Modals */
        .btn, .ctrl-select,
        #boxMol, #boxCond, #boxName,
        #compareDrawer, #iupacExplainBox, #atomPopover, #completeBanner,
        .dex-card, .lib-item,
        .panel, .card, .sidebar, .board-panel, .board-stage, .stage-card,
        .skeletal-card, .viewer-card, .props-box, .stats-box, .inspector-bar,
        .modal-card, .modal-box, .modal-content {
          border-color: var(--ui-border) !important;
        }
        .btn, .ctrl-select {
          border-width: 1.5px !important;
        }
        .btn:hover, .ctrl-select:focus {
          border-color: var(--ui-border-strong) !important;
        }
        #boxMol, #boxCond, #boxName, .dex-card, .lib-item, #atomPopover, #completeBanner {
          border-width: 1.5px !important;
        }
        .dex-card.discovered {
          border-color: rgba(16, 185, 129, 0.65) !important;
        }
        #boardSvg {
          border-color: var(--mode-border) !important;
        }
      `;
      document.head.appendChild(style);
    }

    const modeTabsEl = document.querySelector('.mode-tabs');
    if (modeTabsEl && !modeTabsEl.querySelector('.mode-tray-label')) {
      const lbl = document.createElement('span');
      lbl.className = 'mode-tray-label';
      lbl.textContent = 'Mode / โหมด';
      modeTabsEl.insertBefore(lbl, modeTabsEl.firstChild);
    }
    document.body.dataset.mode = state.mode;
  }

  /* --- MOVING POINTING-HAND GUIDE (FIRST DEMO AUTO + ON-DEMAND HINT) --- */
  const FIRST_DEMO_GUIDE_KEY = 'valence_first_demo_guided_v1';
  const tutHand = {
    layer: null, trail: null, startRing: null, endRing: null, cursor: null, label: null,
    active: false, kind: 'drag', // 'drag' | 'tap'
    fromSpec: null, toSpec: null, labelText: '', isRemove: false, isFirstDemoGuide: false,
    showTimer: null, retryTimer: null, autoHideTimer: null
  };

  function hasCompletedFirstDemo() {
    try { return localStorage.getItem(FIRST_DEMO_GUIDE_KEY) === '1'; } catch (_) { return false; }
  }
  function markFirstDemoDone() {
    tutHand.isFirstDemoGuide = false;
    try { localStorage.setItem(FIRST_DEMO_GUIDE_KEY, '1'); } catch (_) {}
  }

  function ensureTutHandLayer() {
    if (!document.getElementById('valenceTutHandCSS')) {
      const style = document.createElement('style');
      style.id = 'valenceTutHandCSS';
      style.textContent = `
        .tut-hand-layer { position:fixed; inset:0; pointer-events:none; z-index:9999; opacity:0; visibility:hidden; transition:opacity .2s ease; }
        .tut-hand-layer.active { opacity:1; visibility:visible; }
        .tut-hand-svg { position:absolute; inset:0; width:100%; height:100%; }
        .tut-hand-trail { stroke:#34d399; stroke-width:3.5; stroke-linecap:round; stroke-dasharray:8 7; opacity:.82; animation:tutTrailFlow 1.2s linear infinite; }
        .tut-hand-layer.is-remove .tut-hand-trail { stroke:#f87171; }
        body.paper-theme .tut-hand-trail { stroke:#047857; }
        body.paper-theme .tut-hand-layer.is-remove .tut-hand-trail { stroke:#dc2626; }
        .tut-hand-ring { position:absolute; width:42px; height:42px; margin-left:-21px; margin-top:-21px; border-radius:50%; border:2.5px solid #34d399; opacity:0; }
        .tut-hand-layer.is-remove .tut-hand-ring { border-color:#f87171; }
        .tut-hand-layer.active .tut-hand-ring-start { animation:tutStartPulse 2.1s ease-out infinite; }
        .tut-hand-layer.active .tut-hand-ring-end { border-color:#38bdf8; animation:tutEndPulse 2.1s ease-out infinite; }
        .tut-hand-layer.is-tap .tut-hand-svg, .tut-hand-layer.is-tap .tut-hand-ring-end { display:none; }
        .tut-hand-layer.is-tap.active .tut-hand-ring-start { animation:tutTapPulse 1.3s ease-out infinite; }
        .tut-hand-cursor { position:absolute; width:44px; height:44px; margin-left:-20px; margin-top:-6px; filter:drop-shadow(0 4px 10px rgba(0,0,0,.45)); will-change:transform,opacity; }
        .tut-hand-layer.active .tut-hand-cursor { animation:tutHandGlide 2.1s cubic-bezier(.4,0,.2,1) infinite; }
        .tut-hand-layer.is-tap.active .tut-hand-cursor { animation:tutHandTap 1.3s ease-in-out infinite; }
        .tut-hand-label { position:absolute; transform:translateX(-50%); padding:5px 11px; border-radius:999px; font-size:12px; font-weight:800; letter-spacing:.2px; white-space:nowrap; color:#ecfdf5; background:rgba(15,23,42,.92); border:1.5px solid rgba(52,211,153,.65); box-shadow:0 4px 14px rgba(0,0,0,.35); }
        .tut-hand-layer.is-remove .tut-hand-label { color:#fee2e2; border-color:rgba(248,113,113,.65); }
        body.paper-theme .tut-hand-label { color:#065f46; background:rgba(255,255,255,.96); border-color:rgba(4,120,87,.5); }
        body.paper-theme .tut-hand-layer.is-remove .tut-hand-label { color:#b91c1c; border-color:rgba(220,38,38,.5); }
        @keyframes tutHandGlide {
          0%   { opacity:0; transform:translate3d(0,10px,0) scale(1.06); }
          12%  { opacity:1; transform:translate3d(0,0,0) scale(1); }
          22%  { opacity:1; transform:translate3d(0,0,0) scale(.86); }
          70%  { opacity:1; transform:translate3d(var(--tut-dx,0px),var(--tut-dy,0px),0) scale(.86); }
          82%  { opacity:1; transform:translate3d(var(--tut-dx,0px),var(--tut-dy,0px),0) scale(1.04); }
          96%,100% { opacity:0; transform:translate3d(var(--tut-dx,0px),var(--tut-dy,0px),0) scale(1.04); }
        }
        @keyframes tutHandTap {
          0%,100% { opacity:.95; transform:translate3d(0,8px,0) scale(1.05); }
          45%     { opacity:1; transform:translate3d(0,0,0) scale(.86); }
          65%     { opacity:1; transform:translate3d(0,4px,0) scale(1); }
        }
        @keyframes tutStartPulse { 0%,14%{opacity:0;transform:scale(.65);} 22%{opacity:.9;transform:scale(.95);} 45%{opacity:0;transform:scale(1.55);} 100%{opacity:0;} }
        @keyframes tutEndPulse   { 0%,66%{opacity:0;transform:scale(.65);} 74%{opacity:.95;transform:scale(1);} 94%{opacity:0;transform:scale(1.6);} 100%{opacity:0;} }
        @keyframes tutTapPulse   { 0%,35%{opacity:0;transform:scale(.6);} 45%{opacity:.95;transform:scale(.95);} 90%,100%{opacity:0;transform:scale(1.6);} }
        @keyframes tutTrailFlow  { to { stroke-dashoffset:-30; } }
      `;
      document.head.appendChild(style);
    }
    if (tutHand.layer) return tutHand.layer;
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
      </div>
    `;
    document.body.appendChild(layer);
    tutHand.layer = layer;
    tutHand.trail = layer.querySelector('.tut-hand-trail');
    tutHand.startRing = layer.querySelector('.tut-hand-ring-start');
    tutHand.endRing = layer.querySelector('.tut-hand-ring-end');
    tutHand.cursor = layer.querySelector('.tut-hand-cursor');
    tutHand.label = layer.querySelector('.tut-hand-label');
    window.addEventListener('resize', repositionTutHand);
    window.addEventListener('scroll', repositionTutHand, true);
    return layer;
  }

  function resolveTutSpec(spec) {
    if (!spec) return null;
    let r = spec.r, c = spec.c;
    if (spec.nodeId !== undefined) {
      const n = getNode(spec.nodeId);
      if (!n) return null;
      r = n.r; c = n.c;
    }
    if (r === undefined || c === undefined) return null;
    const rect = boardSvg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const xy = cellToXY(r, c), pos = svgToStagePx(xy.x, xy.y);
    return { x: rect.left + pos.px, y: rect.top + pos.py };
  }

  function repositionTutHand() {
    if (!tutHand.active || !tutHand.layer) return;
    if (state.mode === 'react' || state.mode === 'quiz') { hideTutHand(); return; }
    const start = resolveTutSpec(tutHand.fromSpec);
    if (!start) { hideTutHand(); return; }

    tutHand.layer.classList.toggle('is-tap', tutHand.kind === 'tap');
    tutHand.layer.classList.toggle('is-remove', !!tutHand.isRemove);
    tutHand.startRing.style.left = `${start.x}px`;
    tutHand.startRing.style.top = `${start.y}px`;
    tutHand.cursor.style.left = `${start.x}px`;
    tutHand.cursor.style.top = `${start.y}px`;

    if (tutHand.kind === 'tap') {
      tutHand.cursor.style.setProperty('--tut-dx', '0px');
      tutHand.cursor.style.setProperty('--tut-dy', '0px');
      tutHand.label.textContent = tutHand.labelText || 'Tap dot to add H';
      tutHand.label.style.left = `${start.x}px`;
      tutHand.label.style.top = `${Math.max(16, start.y - 44)}px`;
      tutHand.label.style.display = tutHand.labelText ? 'block' : 'none';
      return;
    }

    const end = resolveTutSpec(tutHand.toSpec);
    if (!end) { hideTutHand(); return; }
    tutHand.trail.setAttribute('x1', start.x);
    tutHand.trail.setAttribute('y1', start.y);
    tutHand.trail.setAttribute('x2', end.x);
    tutHand.trail.setAttribute('y2', end.y);
    tutHand.endRing.style.left = `${end.x}px`;
    tutHand.endRing.style.top = `${end.y}px`;
    tutHand.cursor.style.setProperty('--tut-dx', `${end.x - start.x}px`);
    tutHand.cursor.style.setProperty('--tut-dy', `${end.y - start.y}px`);
    if (tutHand.labelText) {
      tutHand.label.textContent = tutHand.labelText;
      tutHand.label.style.left = `${(start.x + end.x) / 2}px`;
      tutHand.label.style.top = `${Math.max(16, Math.min(start.y, end.y) - 40)}px`;
      tutHand.label.style.display = 'block';
    } else {
      tutHand.label.style.display = 'none';
    }
  }

  function hideTutHand(keepRetry = false) {
    clearTimeout(tutHand.showTimer);
    clearTimeout(tutHand.autoHideTimer);
    if (!keepRetry) clearTimeout(tutHand.retryTimer);
    tutHand.active = false;
    if (tutHand.layer) tutHand.layer.classList.remove('active');
  }

  function showTutHand(fromSpec, toSpec, opts = {}) {
    hideTutHand();
    ensureTutHandLayer();
    tutHand.kind = opts.kind || 'drag';
    tutHand.fromSpec = fromSpec;
    tutHand.toSpec = toSpec;
    tutHand.labelText = opts.label || '';
    tutHand.isRemove = !!opts.isRemove;
    tutHand.isFirstDemoGuide = !!opts.isFirstDemoGuide;

    const delay = opts.delay ?? 120;
    tutHand.showTimer = setTimeout(() => {
      tutHand.active = true;
      repositionTutHand();
      if (!tutHand.active) return;
      tutHand.layer.classList.remove('active');
      void tutHand.layer.offsetWidth;
      tutHand.layer.classList.add('active');
      if (opts.duration > 0) {
        tutHand.autoHideTimer = setTimeout(() => hideTutHand(), opts.duration);
      }
    }, delay);
  }

  function orientHCIds(aId, bId) {
    const na = getNode(aId), nb = getNode(bId);
    if (na && nb && nb.el === 'H' && na.el !== 'H') return [bId, aId];
    return [aId, bId];
  }

  function findFirstDemoHCPair() {
    if (state.mode !== 'demo' || state.demoIndex !== 0 || !DEMOS[0]) return null;
    const sol = DEMOS[0].solution || [];
    const missing = sol.filter(([a, b, o]) => ((state.edges.get(edgeKey(a, b)) || { order: 0 }).order) < o);
    if (!missing.length) return null;
    const hc = missing.find(([a, b]) => {
      const na = getNode(a), nb = getNode(b);
      return na && nb && ((na.el === 'H' && nb.el === 'C') || (na.el === 'C' && nb.el === 'H'));
    });
    const [a, b] = hc || missing[0];
    const [fromId, toId] = orientHCIds(a, b);
    const nf = getNode(fromId), nt = getNode(toId);
    return (nf && nt) ? { fromId, toId, fromEl: nf.el, toEl: nt.el } : null;
  }

  function maybeStartFirstDemoGuide(delay = 280) {
    if (state.mode !== 'demo' || state.demoIndex !== 0 || hasCompletedFirstDemo()) return;
    if (state.edges.size > 0) return;
    const pair = findFirstDemoHCPair();
    if (!pair) return;
    showTutHand(
      { nodeId: pair.fromId },
      { nodeId: pair.toId },
      { label: `Drag ${pair.fromEl} → ${pair.toEl} to bond`, delay, isFirstDemoGuide: true }
    );
  }

  function pauseTutHandForInteraction() {
    const wasFirstGuide = tutHand.isFirstDemoGuide && !hasCompletedFirstDemo();
    hideTutHand();
    if (wasFirstGuide && state.mode === 'demo' && state.demoIndex === 0 && state.edges.size === 0) {
      tutHand.retryTimer = setTimeout(() => {
        if (state.mode === 'demo' && state.demoIndex === 0 && !hasCompletedFirstDemo() && state.edges.size === 0 && !state.drag) {
          maybeStartFirstDemoGuide(0);
        }
      }, 2400);
    }
  }

  // Console helpers for testing first-visit hand & demo checkmarks
  window.resetValenceTutorial = () => {
    try { localStorage.removeItem(FIRST_DEMO_GUIDE_KEY); } catch (_) {}
    loadDemo(0);
  };
  window.resetDemoCheckmarks = () => {
    completedDemos.clear();
    try { localStorage.removeItem(COMPLETED_DEMOS_KEY); } catch (_) {}
    renderAll();
  };

  let toastTimer = null;
  function showToast(msg, kind = '') {
    boardToast.textContent = msg; boardToast.className = 'show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { boardToast.className = ''; }, 2600);
  }

  function applySavedPrefs() {
    if (!window.ChemStorage) return;
    const p = window.ChemStorage.getPrefs();
    document.body.classList.toggle('paper-theme', !!p.paperTheme);
    document.body.classList.toggle('show-th', !!p.bilingualTH);
    toggleThemeBtn.textContent = p.paperTheme ? '🌙 Dark' : '☀️ Paper';
    toggleLangBtn.classList.toggle('active', !!p.bilingualTH);
    syncAccountBadge();
  }

  function syncAccountBadge() {
    if (!window.ChemStorage) return;
    const st = window.ChemStorage.getStatus();
    openAccountBtn.textContent = st.mode === 'account' ? `👤 ${st.username}` : '👤 Guest';
    openAccountBtn.classList.toggle('emerald', st.mode === 'account');
    openAccountBtn.classList.toggle('primary', st.mode !== 'account');
    if (accountModal.classList.contains('show')) renderAccountModal();
  }

  function updateEngineBadges() {
    const setP = (id, ok, txt) => { const el = $(id); el.textContent = ok ? `✓ ${txt}` : `Add ${txt}`; el.className = ok ? 'engine-pill' : 'engine-pill fallback'; };
    setP('compoundsBadge', Array.isArray(window.CUSTOM_COMPOUNDS), `${(window.CUSTOM_COMPOUNDS || []).length} items`);
    setP('engineBadge', !!(window.ChemNomenclature && window.ChemNomenclature.predictProperties), 'nomenclature');
    setP('builderBadge', !!(window.ChemBuilder && window.ChemBuilder.buildFromName), 'builder');
    setP('viewer3dBadge', !!(window.Chem3D && window.Chem3D.update), '3D');
  }

  /* --- HISTORY & VIEWPORT --- */
  function snapshotBoard() { return { rows:state.rows, cols:state.cols, nodes:state.nodes.map(n=>({...n})), edges:[...state.edges.entries()].map(([k,e])=>[k,{...e}]) }; }
  function pushUndo() { state.undoStack.push(snapshotBoard()); if (state.undoStack.length > 40) state.undoStack.shift(); state.redoStack = []; syncUndoButtons(); }
  function restoreSnap(s) { if (!s) return; state.rows=s.rows; state.cols=s.cols; state.nodes=s.nodes.map(n=>({...n})); state.edges=new Map(s.edges.map(([k,e])=>[k,{...e}])); state.resHybrid=false; closeAtomPopover(); cancelMoveMode(); clearHint(); renderAll(); }
  function doUndo() { if (!state.undoStack.length) return; state.redoStack.push(snapshotBoard()); restoreSnap(state.undoStack.pop()); }
  function doRedo() { if (!state.redoStack.length) return; state.undoStack.push(snapshotBoard()); restoreSnap(state.redoStack.pop()); }
  function clearHistory() { state.undoStack = []; state.redoStack = []; syncUndoButtons(); }
  function syncUndoButtons() { undoBtn.disabled = !state.undoStack.length; redoBtn.disabled = !state.redoStack.length; }

  const SVG_W = 760, SVG_H = 520;
  function getViewBox() { const vw = SVG_W / state.zoom, vh = SVG_H / state.zoom; return { vx:(SVG_W - vw)/2 + state.panX, vy:(SVG_H - vh)/2 + state.panY, vw, vh }; }
  function applyZoomViewBox() { const { vx, vy, vw, vh } = getViewBox(); boardSvg.setAttribute('viewBox', `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`); zoomLbl.textContent = `${Math.round(state.zoom * 100)}%`; repositionTutHand(); }
  function resetZoom() { state.zoom = 1; state.panX = 0; state.panY = 0; applyZoomViewBox(); }
  function getLayout() { const step = Math.min(state.cols > 1 ? (SVG_W - 104) / (state.cols - 1) : SVG_W, state.rows > 1 ? (SVG_H - 88) / (state.rows - 1) : SVG_H, 96); return { step, ox:(SVG_W - step*(state.cols-1))/2, oy:(SVG_H - step*(state.rows-1))/2, nodeR:Math.max(12, Math.min(25, step*0.31)) }; }
  function cellToXY(r, c) { const { step, ox, oy } = getLayout(); return { x:ox + c*step, y:oy + r*step }; }
  function clientToSvg(cx, cy) { const rect = boardSvg.getBoundingClientRect(); if (!rect.width||!rect.height) return { x:0, y:0 }; const { vx, vy, vw, vh } = getViewBox(), sc = Math.min(rect.width/vw, rect.height/vh); return { x:vx + (cx - rect.left - (rect.width - vw*sc)/2)/sc, y:vy + (cy - rect.top - (rect.height - vh*sc)/2)/sc }; }
  function svgToStagePx(x, y) { const rect = boardSvg.getBoundingClientRect(); if (!rect.width||!rect.height) return { px:0, py:0, w:300, h:200 }; const { vx, vy, vw, vh } = getViewBox(), sc = Math.min(rect.width/vw, rect.height/vh); return { px:(rect.width - vw*sc)/2 + (x-vx)*sc, py:(rect.height - vh*sc)/2 + (y-vy)*sc, w:rect.width, h:rect.height }; }

  /* --- GRAPH GEOMETRY & ANALYSIS --- */
  const edgeKey = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
  const getNode = (id) => state.nodes.find(n => n.id === id) || null;
  const getNodeAtCell = (r, c) => state.nodes.find(n => n.r === r && n.c === c) || null;
  const isClear = (a, b, list = state.nodes) => (P.isClear ? P.isClear(a, b, list) : false);
  function wouldCross(a, b, ign = null) { for (const [k, e] of state.edges.entries()) { if (e.order<=0||(ign&&ign.has(k))||(e.a===a.id&&e.b===b.id)||(e.a===b.id&&e.b===a.id)) continue; const na=getNode(e.a), nb=getNode(e.b); if (na&&nb&&segsCross(a,b,na,nb)) return true; } return false; }
  function onInteriorEdge(r, c) { for (const e of state.edges.values()) { if (e.order<=0) continue; const na=getNode(e.a), nb=getNode(e.b); if (!na||!nb) continue; const d=getBridgeDir(na,nb); if (!d) continue; for (let s=1;s<d.steps;s++) if (na.r+d.dr*s===r&&na.c+d.dc*s===c) return true; } return false; }
  function ptSegDist(px,py,x1,y1,x2,y2) { const dx=x2-x1, dy=y2-y1, l2=dx*dx+dy*dy; if (!l2) return Math.hypot(px-x1,py-y1); const t=Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/l2)); return Math.hypot(px-(x1+t*dx),py-(y1+t*dy)); }
  function usedValence(id) { let s = 0; for (const e of state.edges.values()) if (e.order > 0 && (e.a === id || e.b === id)) s += e.order; return s; }

  function analyzeGraph() {
    const base = R.analyzeLayout ? R.analyzeLayout({ nodes:state.nodes, edges:[...state.edges.values()] }) : { nodes:[], adj:new Map(), activeEdges:[], totalOrder:0, components:0, connected:false, rings:0, cycleNodes:new Set(), allSatisfied:false, netCharge:0 };
    let freeElectrons = 0;
    for (const n of base.nodes) freeElectrons += Math.max(0, n.valence - (base.adj.get(n.id) || []).reduce((s, nb) => s + nb.order, 0));
    base.freeElectrons = freeElectrons;
    return base;
  }

  function autoFillHydrogensOnBoard() {
    const heavy = state.nodes.filter(n => n.el !== 'H' && !isMetal(n.el));
    if (!heavy.length) return showToast('Place C, N, or O atoms first', 'danger');
    pushUndo();
    const needBorder = heavy.some(n => (n.valence - usedValence(n.id)) > 0 && (n.r === 0 || n.r === state.rows - 1 || n.c === 0 || n.c === state.cols - 1));
    if (needBorder && state.rows <= 16 && state.cols <= 18) { state.rows += 2; state.cols += 2; state.nodes.forEach(n => { n.r += 1; n.c += 1; }); }
    const D8 = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
    let added = 0;
    for (const hN of heavy) {
      let rem = hN.valence - usedValence(hN.id);
      while (rem > 0) {
        let pl = false;
        for (const st of [1, 2]) {
          for (const [dr, dc] of D8) {
            const nr = hN.r + dr*st, nc = hN.c + dc*st;
            if (nr<0||nr>=state.rows||nc<0||nc>=state.cols||getNodeAtCell(nr,nc)||onInteriorEdge(nr,nc)) continue;
            const cand = { id:state.nextNodeId++, r:nr, c:nc, el:'H', valence:1, charge:0 };
            if (!isClear(hN, cand) || wouldCross(hN, cand)) continue;
            state.nodes.push(cand); state.edges.set(edgeKey(hN.id, cand.id), { a:Math.min(hN.id,cand.id), b:Math.max(hN.id,cand.id), order:1, fixed:false });
            rem--; added++; pl = true; break;
          }
          if (pl) break;
        }
        if (!pl) break;
      }
    }
    renderAll(); showToast(added > 0 ? `Added ${added} H!` : 'All valences full!', added > 0 ? 'success' : '');
  }

  function stripHydrogensFromBoard() {
    const hs = state.nodes.filter(n => n.el === 'H');
    if (!hs.length) return showToast('No H atoms to remove');
    pushUndo(); const hSet = new Set(hs.map(n => n.id));
    state.nodes = state.nodes.filter(n => !hSet.has(n.id));
    for (const [k, e] of state.edges.entries()) if (hSet.has(e.a) || hSet.has(e.b)) state.edges.delete(k);
    if (hSet.has(state.selectedAtomId)) state.selectedAtomId = null;
    closeAtomPopover(); renderAll(); showToast(`Stripped ${hs.length} H`, 'success');
  }

  const inspectAtomLocal = (n, info) => (window.ChemNomenclature && window.ChemNomenclature.inspectAtom) ? window.ChemNomenclature.inspectAtom(n, info, getNode) : { el:n.el, lonePairs:0, formalCharge:Number(n.charge||0), hybridization:'—', geometry:'—' };
  const computeMolFormula = (nodes) => (window.ChemNomenclature && window.ChemNomenclature.molecularFormula) ? window.ChemNomenclature.molecularFormula(nodes) : '—';
  const computeCommonName = (info) => (window.ChemNomenclature && window.ChemNomenclature.commonName) ? window.ChemNomenclature.commonName(info, getNode) : '—';
  const computeExplain = (info) => (window.ChemNomenclature && window.ChemNomenclature.explainName) ? window.ChemNomenclature.explainName(info, getNode) : { name:'—', chainIds:[], parts:[] };

  function computeCondensedFromGraph(nodes, adj, rings) {
    if (!nodes.length) return '—';
    const getN = (id) => nodes.find(n => n.id === id);
    const heavy = nodes.filter(n => n.el !== 'H'); if (!heavy.length) return computeMolFormula(nodes);
    const getNbs = (id) => (adj.get(id)||[]).map(nb=>({...nb,node:getN(nb.to)}));
    const unit = (id) => { const n = getN(id), hs = getNbs(id).filter(x=>x.node.el==='H').length; return n.el + (hs>0?'H'+(hs>1?toSubscript(hs):''):'') + toSupCharge(Number(n.charge||0)); };
    if (rings === 0) {
      const hSet = new Set(heavy.map(n=>n.id)), hd = (id) => getNbs(id).filter(x=>hSet.has(x.to)).length;
      const start = heavy.slice().sort((a,b)=>hd(a.id)-hd(b.id)||(a.el==='C'?0:1)-(b.el==='C'?0:1)||a.c-b.c)[0];
      const bSym = (o) => o===2?'=':o===3?'≡':'';
      function bt(u, p) {
        const chs = getNbs(u).filter(x=>hSet.has(x.to)&&x.to!==p);
        const sz = (id, par) => 1 + getNbs(id).filter(x=>hSet.has(x.to)&&x.to!==par).reduce((s,x)=>s+sz(x.to,id),0);
        chs.sort((a,b)=>((a.node.el==='O'&&a.order===2)?0:1)-((b.node.el==='O'&&b.order===2)?0:1)||sz(a.to,u)-sz(b.to,u));
        let o = unit(u);
        chs.forEach((ch, i) => { const sub = bt(ch.to, u), sym = bSym(ch.order); o += (i<chs.length-1||(ch.node.el==='O'&&ch.order===2&&chs.length>1)) ? `(${sym}${sub})` : `${sym}${sub}`; });
        return o;
      }
      return bt(start.id, -1);
    }
    return computeMolFormula(nodes);
  }
  function computeCondensed(info) { return info.connected ? computeCondensedFromGraph(info.nodes, info.adj, info.rings) : '—'; }
  function computeCondensedForLayout(layout) {
    const info = R.analyzeLayout ? R.analyzeLayout(layout) : { nodes:[], adj:new Map(), rings:0 };
    return computeCondensedFromGraph(info.nodes, info.adj, info.rings);
  }

  /* --- RESONANCE & HINTS --- */
  function refreshResonance(info) {
    if (!window.ChemReact || !window.ChemReact.detectResonanceStates) { resonancePill.classList.remove('show'); return; }
    const fp = info.nodes.map(n=>`${n.id}:${n.el}`).join(',') + '|' + info.activeEdges.length;
    if (fp !== state.resFP) { state.resFP = fp; state.resData = window.ChemReact.detectResonanceStates(info, getNode); state.resIdx = 0; state.resHybrid = false; }
    const show = !!(state.resData && state.resData.states.length >= 2);
    resonancePill.classList.toggle('show', show);
    if (show) { resIdxLbl.textContent = `${state.resIdx + 1}/${state.resData.states.length}`; resHybridBtn.classList.toggle('active', state.resHybrid); }
  }
  function stepResonance(delta) {
    if (!state.resData || state.resData.states.length < 2) return;
    state.resHybrid = false; state.resIdx = (state.resIdx + delta + state.resData.states.length) % state.resData.states.length;
    const st = state.resData.states[state.resIdx];
    for (const [id, cv] of st.charges.entries()) { const n = getNode(id); if (n) { n.charge = cv.q; n.valence = cv.v; } }
    for (const [k, ord] of st.orders.entries()) { const e = state.edges.get(k); if (e) e.order = ord; }
    renderAll(); showToast(`${state.resData.label} — ${state.resIdx + 1}/${state.resData.states.length}`, 'success');
  }

  function clearHint() {
    if (state.hintPair && state.hintPair.timer) clearTimeout(state.hintPair.timer);
    state.hintPair = null;
    hideTutHand();
  }

  function findOpenCellNear(atom) {
    const D8 = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
    for (const st of [1, 2]) {
      for (const [dr, dc] of D8) {
        const nr = atom.r + dr * st, nc = atom.c + dc * st;
        if (nr < 0 || nr >= state.rows || nc < 0 || nc >= state.cols || getNodeAtCell(nr, nc) || onInteriorEdge(nr, nc)) continue;
        const cand = { id: -999, r: nr, c: nc, el: 'H', valence: 1, charge: 0 };
        if (isClear(atom, cand) && !wouldCross(atom, cand)) return { r: nr, c: nc };
      }
    }
    return null;
  }

  function triggerSmartHint() {
    clearHint(); let sol = null;
    if (state.mode === 'demo' && DEMOS[state.demoIndex]) sol = DEMOS[state.demoIndex].solution;
    else if (state.mode === 'unlimited') sol = state.unlimitedSolution;
    else if (state.mode === 'builder' && state.builderSubmode === 'play' && state.builderSavedEdges) sol = [...state.builderSavedEdges.values()].filter(e=>e.order>0).map(e=>[e.a,e.b,e.order]);
    else if (state.mode === 'manualh') {
      for (const [a,b,o] of state.manualHHeavySol) {
        if (((state.edges.get(edgeKey(a,b))||{order:0}).order) < o) {
          const [fromId, toId] = orientHCIds(a, b);
          const nf = getNode(fromId), nt = getNode(toId);
          state.hintPair={a:fromId,b:toId,timer:setTimeout(()=>{state.hintPair=null;hideTutHand();renderBoard();},4200)};
          showToast(`💡 Bond ${nf.el}–${nt.el} (order ${o})`,'success');
          renderBoard();
          showTutHand({ nodeId: fromId }, { nodeId: toId }, { label: `Drag ${nf.el} → ${nt.el}`, delay: 40, duration: 4200 });
          return;
        }
      }
      const nh = state.nodes.find(n=>n.el!=='H'&&(n.valence-usedValence(n.id))>0);
      if (nh) {
        const openCell = findOpenCellNear(nh);
        if (openCell) showTutHand(openCell, null, { kind: 'tap', label: `Tap dot to place H`, delay: 40, duration: 3800 });
      }
      return showToast(nh ? `💡 ${nh.el} needs ${nh.valence-usedValence(nh.id)} more H!` : 'Already satisfied!', 'success');
    }
    if (sol) {
      const sm = new Map(sol.map(([a,b,o])=>[edgeKey(a,b),o]));
      for (const [k,e] of state.edges.entries()) {
        if (e.order>(sm.get(k)||0)) {
          const [fromId, toId] = orientHCIds(e.a, e.b);
          const nf = getNode(fromId), nt = getNode(toId);
          state.hintPair={a:fromId,b:toId,isRemove:true,timer:setTimeout(()=>{state.hintPair=null;hideTutHand();renderBoard();},4200)};
          showToast(`💡 Reduce bond between ${nf.el} and ${nt.el}`,'danger');
          renderBoard();
          showTutHand({ nodeId: fromId }, { nodeId: toId }, { label: `Reduce ${nf.el}–${nt.el}`, isRemove: true, delay: 40, duration: 4200 });
          return;
        }
      }
      const miss = sol.filter(([a,b,o])=>((state.edges.get(edgeKey(a,b))||{order:0}).order)<o);
      if (miss.length) {
        const [a,b,o] = miss[0];
        const [fromId, toId] = orientHCIds(a, b);
        const nf = getNode(fromId), nt = getNode(toId);
        state.hintPair={a:fromId,b:toId,timer:setTimeout(()=>{state.hintPair=null;hideTutHand();renderBoard();},4200)};
        showToast(`💡 Slide ${nf.el} → ${nt.el} (order ${o})`,'success');
        renderBoard();
        showTutHand({ nodeId: fromId }, { nodeId: toId }, { label: `Drag ${nf.el} → ${nt.el}`, delay: 40, duration: 4200 });
        return;
      }
      showToast('Already complete!', 'success');
    }
  }

  /* --- BUILDER BRIDGE --- */
  function applyBuiltLayout(layout, srcLabel, opts = {}) {
    if (!layout || !layout.nodes || !layout.nodes.length) { if (!opts.silent) showToast(`Could not build from ${srcLabel}`, 'danger'); return false; }
    if (!opts.skipUndo) pushUndo();
    if (!opts.keepIso) { state.isomerLayouts = []; state.isomerIdx = 0; }
    state.rows = layout.rows; state.cols = layout.cols;
    state.nodes = layout.nodes.map(n => ({ charge:0, ...n })); state.edges = new Map();
    if (!opts.clearBonds) for (const [a,b,o] of layout.edges) state.edges.set(edgeKey(a,b), { a:Math.min(a,b), b:Math.max(a,b), order:o, fixed:false });
    state.nextNodeId = Math.max(200, state.nodes.length + 50);
    state.builderSkeletalTab = 'auto'; state.traceUnderlayActive = false; state.selectedAtomId = null; state.resFP = ''; state.resHybrid = false;
    closeAtomPopover(); cancelMoveMode(); clearHint(); resetZoom(); renderAll();
    const info = analyzeGraph(), nm = computeCommonName(info);
    molFormulaInput.value = computeMolFormula(info.nodes); condFormulaInput.value = computeCondensed(info); commonNameInput.value = nm;
    if (window.ChemStorage && info.connected && info.allSatisfied) window.ChemStorage.recordDiscovery(nm.replace(/\s*\([^)]*\)$/, ''));
    if (!opts.silent) showToast(`Built ${nm}!`, 'success');
    return true;
  }

  function runBuilderAction(kind) {
    if (!window.ChemBuilder) return showToast('Add builder_engine.js first!', 'danger');
    if (kind === 'mol') {
      const val = molFormulaInput.value.trim(); if (!val) return showToast('Type a formula (e.g. C4H8)', 'danger');
      const lays = window.ChemBuilder.buildAllIsomersFromMolecularFormula(val);
      if (!lays.length) return showToast('Could not parse formula', 'danger');
      state.isomerLayouts = lays; state.isomerIdx = 0; applyBuiltLayout(lays[0], 'formula', { keepIso:true });
    } else if (kind === 'cond') applyBuiltLayout(window.ChemBuilder.buildFromCondensed(condFormulaInput.value.trim()), 'condensed');
    else if (kind === 'name') applyBuiltLayout(window.ChemBuilder.buildFromName(commonNameInput.value.trim()), 'name');
    else if (kind === 'draw') { if (!state.drawStrokes.length) return showToast('Sketch bonds first', 'danger'); applyBuiltLayout(window.ChemBuilder.buildFromDrawing(state.drawStrokes, state.drawStamps), 'drawing'); }
    else if (kind === 'image') { if (!state.builderImageDataUrl) return showToast('Take a photo first', 'danger'); if (!applyBuiltLayout(window.ChemBuilder.buildFromImage(skeletalImg), 'scan')) showToast('Try ✏️ Trace over photo!', 'danger'); }
  }

  /* --- POPOVER & BOARD MUTATIONS --- */
  function closeAtomPopover() { atomPopover.classList.remove('show', 'below'); state.popoverAtomId = null; }
  function cancelMoveMode() { state.movingAtomId = null; moveHintPill.classList.remove('show'); }
  function openAtomPopover(node) {
    hideTutHand();
    state.popoverAtomId = node.id; state.selectedAtomId = node.id;
    const p = cellToXY(node.r, node.c), pos = svgToStagePx(p.x, p.y);
    atomPopover.style.left = `${Math.max(106, Math.min(pos.w - 106, pos.px))}px`; atomPopover.style.top = `${pos.py}px`;
    atomPopover.classList.toggle('below', pos.py < 82);
    popTitle.textContent = `${node.el}${toSupCharge(node.charge || 0)} (val ${node.valence})`;
    atomPopover.classList.add('show'); renderInspector(analyzeGraph()); renderSkeletal(analyzeGraph()); sync3DHighlight();
  }
  function adjustAtomCharge(id, delta) { const n = getNode(id); if (!n) return; pushUndo(); n.charge = Math.max(-3, Math.min(3, Number(n.charge||0)+delta)); n.valence = Math.max(usedValence(n.id), octetTargetValence(n.el, n.charge)); popTitle.textContent = `${n.el}${toSupCharge(n.charge)} (val ${n.valence})`; renderAll(); }
  function moveAtomToCell(id, r, c) {
    const n = getNode(id); if (!n || getNodeAtCell(r, c)) return showToast('Cell occupied', 'danger');
    pushUndo(); n.r = r; n.c = c; const att = new Set();
    for (const [k, e] of state.edges.entries()) if (e.a===id||e.b===id) att.add(k);
    for (const k of att) { const e = state.edges.get(k), o = getNode(e.a===id?e.b:e.a); if (!getBridgeDir(n,o)||!isClear(n,o)||wouldCross(n,o,att)) state.edges.delete(k); }
    cancelMoveMode(); renderAll();
  }
  function deleteNode(id) { pushUndo(); state.nodes = state.nodes.filter(n=>n.id!==id); for (const [k,e] of state.edges.entries()) if (e.a===id||e.b===id) state.edges.delete(k); if (state.selectedAtomId===id) state.selectedAtomId=null; closeAtomPopover(); }
  function resizeGrid(dR, dC) { const nr=Math.max(4,Math.min(18,state.rows+dR)), nc=Math.max(4,Math.min(20,state.cols+dC)); if (state.nodes.some(n=>n.r>=nr||n.c>=nc)) return showToast('Edge atoms block shrink','danger'); pushUndo(); state.rows=nr; state.cols=nc; renderAll(); }

  function tryToggleBridge(aId, bId, opts = {}) {
    const a = getNode(aId), b = getNode(bId); if (!a || !b || a.id === b.id) return false;
    if (!getBridgeDir(a, b) || !isClear(a, b) || wouldCross(a, b)) { if (!opts.silent) showToast('Invalid or crossing bond path', 'danger'); return false; }
    const key = edgeKey(a.id, b.id), ex = state.edges.get(key) || { a:Math.min(a.id,b.id), b:Math.max(a.id,b.id), order:0, fixed:false };
    if (ex.fixed && !(state.mode==='builder'&&state.builderSubmode==='edit')) { if (!opts.silent) showToast('🔒 Fixed bond', 'danger'); return false; }
    if (!opts.skipUndo) pushUndo(); clearHint();
    if (ex.order >= 3) { state.edges.delete(key); return true; }
    if (a.valence - usedValence(a.id) <= 0 || b.valence - usedValence(b.id) <= 0) {
      if (ex.order > 0) { state.edges.delete(key); return true; }
      if (!opts.skipUndo) state.undoStack.pop(); if (!opts.silent) showToast('Insufficient electrons', 'danger'); return false;
    }
    state.edges.set(key, { a:Math.min(a.id,b.id), b:Math.max(a.id,b.id), order:ex.order+1, fixed:ex.fixed }); return true;
  }

  /* --- MODE LOADERS --- */
  function stopAutoPlay() { if (state.autoPlayTimer) { clearTimeout(state.autoPlayTimer); state.autoPlayTimer = null; } state.virtualCursor = null; }
  function hideBanner() { completeBanner.classList.remove('show'); }
  function hideInlineInput() { inlineInputWrap.classList.remove('show'); state.inlineTarget = null; }
  function resetEdges(keepF = true) { if (!keepF) { state.edges.clear(); return; } for (const [k,e] of state.edges.entries()) if (!e.fixed) state.edges.delete(k); }

  function switchToMode(m) {
    stopAutoPlay(); hideInlineInput(); closeAtomPopover(); cancelMoveMode(); clearHint();
    if (window.ChemQuiz && window.ChemQuiz.stop) window.ChemQuiz.stop();
    state.mode = m;
    document.body.dataset.mode = m;
    document.querySelectorAll('.mode-tabs [data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
    if (m === 'demo') loadDemo(state.demoIndex);
    else if (m === 'unlimited') generateUnlimited(state.unlimitedSize);
    else if (m === 'manualh') loadManualH(state.manualHIndex);
    else if (m === 'builder') loadEmptyBuilder();
    else if (m === 'react') { renderAll(); if (window.ChemReact) window.ChemReact.start(); }
    else if (m === 'quiz') { renderAll(); if (window.ChemQuiz) window.ChemQuiz.start(); }
  }

  function loadDemo(idx) {
    if (!DEMOS.length) return;
    stopAutoPlay(); hideInlineInput(); closeAtomPopover(); cancelMoveMode(); clearHint(); clearHistory(); resetZoom();
    state.resFP = ''; state.resHybrid = false; state.demoIndex = ((idx % DEMOS.length) + DEMOS.length) % DEMOS.length;
    document.body.dataset.mode = state.mode;
    if (state.demoIndex > 0) markFirstDemoDone();
    const d = DEMOS[state.demoIndex];
    state.rows = d.rows; state.cols = d.cols; state.nodes = d.nodes.map(n=>({charge:0,...n})); state.edges = new Map();
    state.selectedAtomId = null; state.solvedBannerDismissed = false; state.wasSolved = false; hideBanner(); renderAll();
    if (state.demoIndex === 0 && !hasCompletedFirstDemo()) {
      requestAnimationFrame(() => maybeStartFirstDemoGuide(260));
    }
  }
  function autoCompleteDemo() {
    stopAutoPlay(); pushUndo(); clearHint();
    if (state.demoIndex === 0) markFirstDemoDone();
    state.edges = new Map(); for (const [a,b,o] of DEMOS[state.demoIndex].solution) state.edges.set(edgeKey(a,b),{a:Math.min(a,b),b:Math.max(a,b),order:o,fixed:false});
    state.solvedBannerDismissed=false; renderAll();
  }
  function startAutoPlayDemo() {
    stopAutoPlay(); const d = DEMOS[state.demoIndex];
    if (state.demoIndex === 0) markFirstDemoDone();
    loadDemo(state.demoIndex);
    const steps = []; for (const [a,b,o] of d.solution) for (let k=0;k<o;k++) steps.push([a,b]);
    let i = 0;
    function next() {
      if (state.mode!=='demo'||i>=steps.length) { state.virtualCursor=null; state.autoPlayTimer=null; renderBoard(); return; }
      const [a,b] = steps[i++]; state.virtualCursor = cellToXY(getNode(a).r, getNode(a).c); renderBoard();
      state.autoPlayTimer = setTimeout(() => { tryToggleBridge(a,b,{silent:true,skipUndo:true}); state.virtualCursor=cellToXY(getNode(b).r,getNode(b).c); renderAll(); state.autoPlayTimer=setTimeout(next,300); }, 280);
    }
    next();
  }

  function generateUnlimited(size = state.unlimitedSize) {
    stopAutoPlay(); hideInlineInput(); closeAtomPopover(); cancelMoveMode(); clearHint(); clearHistory(); resetZoom(); state.unlimitedSize = size; state.resFP = ''; state.resHybrid = false;
    const puz = P.generateUnlimitedPuzzle ? P.generateUnlimitedPuzzle(size) : null;
    if (!puz) return loadDemo(0);
    state.rows = puz.rows; state.cols = puz.cols; state.nodes = puz.nodes; state.edges = new Map();
    state.unlimitedSolution = puz.solution; state.selectedAtomId = null; state.solvedBannerDismissed = false; state.wasSolved = false;
    hideBanner(); renderAll();
  }

  function loadManualH(idx) {
    if (!MANUAL_H_LEVELS.length) return;
    stopAutoPlay(); hideInlineInput(); closeAtomPopover(); cancelMoveMode(); clearHint(); clearHistory(); resetZoom(); state.manualHIndex = idx; state.resFP = ''; state.resHybrid = false;
    const lvl = MANUAL_H_LEVELS[((idx%MANUAL_H_LEVELS.length)+MANUAL_H_LEVELS.length)%MANUAL_H_LEVELS.length];
    state.rows=lvl.rows; state.cols=lvl.cols; state.nodes=lvl.heavy.map(n=>({charge:0,...n})); state.edges=new Map(); state.manualHHeavySol=lvl.heavySol.map(x=>[...x]);
    state.nextNodeId=100; state.selectedAtomId=null; state.solvedBannerDismissed=false; state.wasSolved=false; hideBanner(); renderAll();
  }

  function loadEmptyBuilder() {
    stopAutoPlay(); hideInlineInput(); closeAtomPopover(); cancelMoveMode(); clearHint(); clearHistory(); resetZoom(); state.resFP = ''; state.resHybrid = false;
    state.rows=7; state.cols=9; state.nodes=[]; state.edges=new Map(); state.nextNodeId=200; state.builderSubmode='edit'; state.isomerLayouts=[]; state.selectedAtomId=null;
    molFormulaInput.value=''; condFormulaInput.value=''; commonNameInput.value=''; hideBanner(); renderAll();
  }

  function setBuilderSubmode(sub) {
    hideInlineInput(); closeAtomPopover(); cancelMoveMode(); clearHint();
    if (sub === 'play') {
      if (state.nodes.length < 2) return showToast('Place at least 2 atoms first', 'danger');
      state.builderSavedEdges = new Map([...state.edges.entries()].map(([k,e])=>[k,{...e}]));
      resetEdges(true); state.builderSubmode='play'; state.solvedBannerDismissed=false; state.wasSolved=false; hideBanner();
    } else { state.builderSubmode='edit'; if (state.builderSavedEdges) { state.edges=state.builderSavedEdges; state.builderSavedEdges=null; } hideBanner(); }
    renderAll();
  }

  function commitInlineSymbol() {
    if (!state.inlineTarget) return;
    const m = inlineSymbolInput.value.trim().match(/^([A-Za-z]{1,2})(\d)?([+-])?$/);
    const sym = m ? EL_CI[m[1].toLowerCase()] : null;
    if (!sym) return showToast('Enter valid symbol (e.g. C, O-, N+, Fe2, S6)', 'danger');
    const q = m[3]==='+'?1:m[3]==='-'?-1:0, val = m[2]!==undefined?Number(m[2]):octetTargetValence(sym,q);
    pushUndo();
    if (state.inlineTarget.editNodeId !== undefined) { const n = getNode(state.inlineTarget.editNodeId); if (n) { n.el=sym; n.valence=Math.max(usedValence(n.id),val); n.charge=q; } }
    else if (!getNodeAtCell(state.inlineTarget.r, state.inlineTarget.c)) state.nodes.push({ id:state.nextNodeId++, r:state.inlineTarget.r, c:state.inlineTarget.c, el:sym, valence:val, charge:q });
    hideInlineInput(); renderAll();
  }

  function openInlineInputAt(r, c, editNode = null) {
    hideTutHand();
    closeAtomPopover(); state.inlineTarget = editNode ? { r, c, editNodeId:editNode.id } : { r, c };
    const pos = svgToStagePx(cellToXY(r, c).x, cellToXY(r, c).y);
    inlineInputWrap.style.left = `${pos.px}px`; inlineInputWrap.style.top = `${pos.py}px`;
    inlineInputWrap.classList.add('show');
    inlineSymbolInput.value = editNode ? `${editNode.el}${editNode.valence!==ELEMENTS[editNode.el]?editNode.valence:''}${editNode.charge>0?'+':editNode.charge<0?'-':''}` : '';
    setTimeout(() => { inlineSymbolInput.focus(); inlineSymbolInput.select(); }, 10);
  }

  /* --- 2D BOARD & SHARED SKELETAL RENDERING --- */
  function buildPie(cx, cy, r, ratio) {
    if (ratio <= 0.001) return { w:'', a:'' };
    if (ratio >= 0.999) return { w:`M ${cx} ${cy-r} A ${r} ${r} 0 1 1 ${cx-0.01} ${cy-r} Z`, a:`M ${cx} ${cy-r} A ${r} ${r} 0 1 1 ${cx-0.01} ${cy-r}` };
    const ang = ratio * Math.PI * 2, ex = cx + r*Math.sin(ang), ey = cy - r*Math.cos(ang), la = ang > Math.PI ? 1 : 0;
    return { a:`M ${cx.toFixed(1)} ${(cy-r).toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 ${la} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`, w:`M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${cx.toFixed(1)} ${(cy-r).toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 ${la} 1 ${ex.toFixed(1)} ${ey.toFixed(1)} Z` };
  }

  function pickLPAngs(node, info, count) {
    if (count <= 0) return [];
    const p0 = cellToXY(node.r, node.c), bAngs = (info.adj.get(node.id)||[]).map(nb => { const p1 = cellToXY(getNode(nb.to).r, getNode(nb.to).c); return Math.atan2(p1.y-p0.y, p1.x-p0.x); });
    const dA = (a, b) => { const d = Math.abs(a-b)%(Math.PI*2); return d>Math.PI?Math.PI*2-d:d; };
    const sc = [0,1,2,3,4,5,6,7].map(k=>-Math.PI/2+k*Math.PI/4).map(a=>({a,m:bAngs.length?Math.min(...bAngs.map(ba=>dA(a,ba))):Math.PI})).sort((x,y)=>y.m-x.m);
    const out = []; for (const s of sc) { if (out.length>=count) break; if (out.every(ca=>dA(ca,s.a)>=0.95)) out.push(s.a); }
    return out;
  }

  function renderBoard(infoOpt) {
    const info = infoOpt || analyzeGraph(), { step, ox, oy, nodeR } = getLayout();
    applyZoomViewBox();
    const isPaper = document.body.classList.contains('paper-theme');
    const chiralSet = (window.ChemNomenclature && window.ChemNomenclature.findChiralCenters) ? window.ChemNomenclature.findChiralCenters(info, getNode) : new Set();
    const exData = state.showExplainOverlay ? computeExplain(info) : null;
    const cIds = exData ? (exData.chainIds || []) : [], cSet = new Set(cIds), cEdges = new Set();
    for (let i = 0; i < cIds.length - 1; i++) cEdges.add(edgeKey(cIds[i], cIds[i+1]));
    if (cIds.length >= 3 && info.rings >= 1 && state.edges.has(edgeKey(cIds[0], cIds[cIds.length-1]))) cEdges.add(edgeKey(cIds[0], cIds[cIds.length-1]));

    const wedgeKeys = new Set(), dashKeys = new Set();
    for (const cid of chiralSet) {
      const nbs = (info.adj.get(cid) || []).slice().sort((a, b) => (getNode(a.to).el === 'H' ? 1 : 0) - (getNode(b.to).el === 'H' ? 1 : 0));
      if (nbs.length === 4) { wedgeKeys.add(edgeKey(cid, nbs[2].to)); dashKeys.add(edgeKey(cid, nbs[3].to)); }
    }

    const hybridKeys = (state.resHybrid && state.resData) ? state.resData.hybridKeys : null;
    const gridCol = isPaper ? 'rgba(15,23,42,0.16)' : 'rgba(148,163,184,0.16)';
    const p = ['<g class="grid">'];
    for (let r=0;r<state.rows;r++) p.push(`<line x1="${ox}" y1="${oy+r*step}" x2="${ox+(state.cols-1)*step}" y2="${oy+r*step}" stroke="${gridCol}" stroke-width="1"/>`);
    for (let c=0;c<state.cols;c++) p.push(`<line x1="${ox+c*step}" y1="${oy}" x2="${ox+c*step}" y2="${oy+(state.rows-1)*step}" stroke="${gridCol}" stroke-width="1"/>`);
    if (state.mode==='manualh'||(state.mode==='builder'&&state.builderSubmode==='edit')) {
      for (let r=0;r<state.rows;r++) for (let c=0;c<state.cols;c++) if (!getNodeAtCell(r,c)) { const xy=cellToXY(r,c); p.push(`<circle cx="${xy.x}" cy="${xy.y}" r="${state.movingAtomId!==null?5.2:3.8}" fill="rgba(56,189,248,${state.movingAtomId!==null?0.42:0.2})" stroke="rgba(56,189,248,0.55)" stroke-width="1"/>`); }
    }
    p.push('</g><g class="bonds">');
    for (const [k,e] of state.edges.entries()) {
      if (e.order<=0) continue; const na=getNode(e.a), nb=getNode(e.b); if (!na||!nb) continue;
      const pa=cellToXY(na.r,na.c), pb=cellToXY(nb.r,nb.c), dx=pb.x-pa.x, dy=pb.y-pa.y, len=Math.hypot(dx,dy)||1, nx=-dy/len, ny=dx/len;
      if (cEdges.has(k)) p.push(`<line x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}" stroke="rgba(168,85,247,0.42)" stroke-width="13" stroke-linecap="round"/>`);
      if (hybridKeys && hybridKeys.has(k)) {
        p.push(`<line x1="${(pa.x-nx*3.5).toFixed(1)}" y1="${(pa.y-ny*3.5).toFixed(1)}" x2="${(pb.x-nx*3.5).toFixed(1)}" y2="${(pb.y-ny*3.5).toFixed(1)}" stroke="${isPaper?'#1e293b':'#e2e8f0'}" stroke-width="3.2" stroke-linecap="round"/>`);
        p.push(`<line x1="${(pa.x+nx*3.5).toFixed(1)}" y1="${(pa.y+ny*3.5).toFixed(1)}" x2="${(pb.x+nx*3.5).toFixed(1)}" y2="${(pb.y+ny*3.5).toFixed(1)}" stroke="#a855f7" stroke-width="2.8" stroke-dasharray="6 5" stroke-linecap="round"/>`);
      } else if (wedgeKeys.has(k) && e.order === 1) {
        const chA = chiralSet.has(e.a), p1 = chA ? pa : pb, p2 = chA ? pb : pa;
        p.push(`<polygon points="${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${(p2.x+nx*6.5).toFixed(1)},${(p2.y+ny*6.5).toFixed(1)} ${(p2.x-nx*6.5).toFixed(1)},${(p2.y-ny*6.5).toFixed(1)}" fill="${isPaper?'#0f172a':'#e2e8f0'}" opacity="0.9"/>`);
      } else if (dashKeys.has(k) && e.order === 1) {
        p.push(`<line x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}" stroke="${isPaper?'#334155':'#cbd5e1'}" stroke-width="5.5" stroke-dasharray="3 4"/>`);
      } else {
        const col = e.order===1?(isPaper?'#1e293b':'#e2e8f0'):e.order===2?'#3b82f6':'#f97316';
        for (const off of (e.order===1?[0]:e.order===2?[-4,4]:[-6.5,0,6.5])) p.push(`<line x1="${(pa.x+nx*off).toFixed(1)}" y1="${(pa.y+ny*off).toFixed(1)}" x2="${(pb.x+nx*off).toFixed(1)}" y2="${(pb.y+ny*off).toFixed(1)}" stroke="${col}" stroke-width="${e.order===1?3.6:3}" stroke-linecap="round"/>`);
      }
      if (e.fixed) { const mx=(pa.x+pb.x)/2, my=(pa.y+pb.y)/2; p.push(`<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="8.5" fill="#0f172a" stroke="#f59e0b" stroke-width="1.5"/><text x="${mx.toFixed(1)}" y="${(my+3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#fde68a">🔒</text>`); }
    }
    p.push('</g>');
    if (state.hintPair) { const na=getNode(state.hintPair.a), nb=getNode(state.hintPair.b); if (na&&nb) { const pa=cellToXY(na.r,na.c), pb=cellToXY(nb.r,nb.c); p.push(`<line class="hint-pulse" x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}" stroke="${state.hintPair.isRemove?'#ef4444':'#10b981'}" stroke-width="7" stroke-dasharray="8 6" stroke-linecap="round"/>`); } }
    if (state.drag && state.drag.moved && getNode(state.drag.fromId)) {
      const src=getNode(state.drag.fromId), ps=cellToXY(src.r,src.c);
      let tx=state.drag.x, ty=state.drag.y, st='rgba(56,189,248,0.65)';
      if (state.drag.snapToId!==null && getNode(state.drag.snapToId)) { const pd=cellToXY(getNode(state.drag.snapToId).r,getNode(state.drag.snapToId).c); tx=pd.x; ty=pd.y; st='#38bdf8'; }
      p.push(`<line x1="${ps.x}" y1="${ps.y}" x2="${tx}" y2="${ty}" stroke="${st}" stroke-width="4" stroke-dasharray="7 5" stroke-linecap="round"/>`);
    }

    p.push('<g class="atoms">');
    for (const n of state.nodes) {
      const { x, y } = cellToXY(n.r, n.c), used = usedValence(n.id), rem = Math.max(0, n.valence - used), over = used > n.valence;
      const sat = !over && ((n.valence>0&&rem===0)||(n.valence===0&&used===0)), st = getElementStyle(n.el, state.showElements);
      if (state.drag && state.drag.snapToId===n.id) p.push(`<circle cx="${x}" cy="${y}" r="${nodeR+5}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`);
      if (state.selectedAtomId===n.id||state.movingAtomId===n.id) p.push(`<circle cx="${x}" cy="${y}" r="${nodeR+5.5}" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="4 3"/>`);
      if (cSet.has(n.id)) p.push(`<circle cx="${x}" cy="${y}" r="${nodeR+4.5}" fill="none" stroke="#c084fc" stroke-width="3"/>`);
      p.push(`<circle cx="${x}" cy="${y}" r="${nodeR}" fill="${st.fill}" stroke="${over?'#ef4444':sat?'#10b981':st.stroke}" stroke-width="${over||sat?2.8:2}"/>`);
      const rIn = Math.max(6, nodeR - 4.2), ratio = n.valence > 0 ? rem / n.valence : 0;
      p.push(`<circle cx="${x}" cy="${y}" r="${rIn.toFixed(1)}" fill="none" stroke="${st.isLight?'rgba(15,23,42,0.18)':'rgba(255,255,255,0.16)'}" stroke-width="2"/>`);
      if (ratio > 0) { const { w, a } = buildPie(x, y, rIn, ratio); p.push(`<path d="${w}" fill="${st.isLight?'rgba(37,99,235,0.22)':'rgba(56,189,248,0.28)'}"/><path d="${a}" fill="none" stroke="${st.isLight?'#1d4ed8':'#38bdf8'}" stroke-width="2.2" stroke-linecap="round"/>`); }
      if (state.showLonePairs && state.showElements) {
        const elec = inspectAtomLocal(n, info);
        for (const a of pickLPAngs(n, info, elec.lonePairs)) { const cx0=x+Math.cos(a)*(nodeR+5.2), cy0=y+Math.sin(a)*(nodeR+5.2), tx=-Math.sin(a)*3.2, ty=Math.cos(a)*3.2; p.push(`<circle cx="${(cx0+tx).toFixed(1)}" cy="${(cy0+ty).toFixed(1)}" r="2.3" fill="#eab308" stroke="#09101d" stroke-width="0.9"/><circle cx="${(cx0-tx).toFixed(1)}" cy="${(cy0-ty).toFixed(1)}" r="2.3" fill="#eab308" stroke="#09101d" stroke-width="0.9"/>`); }
      }
      if (rem > 0) for (let i=0;i<rem;i++) { const a=-Math.PI/2+(i*Math.PI*2)/rem; p.push(`<circle cx="${(x+Math.cos(a)*(nodeR+2.6)).toFixed(1)}" cy="${(y+Math.sin(a)*(nodeR+2.6)).toFixed(1)}" r="2" fill="#38bdf8" stroke="#09101d" stroke-width="0.7"/>`); }
      const lbl = state.showElements ? n.el : String(n.valence), fs = lbl.length > 1 ? Math.round(nodeR*0.78) : Math.round(nodeR*0.92);
      p.push(`<text x="${x}" y="${y+fs*0.35}" text-anchor="middle" font-size="${fs}" font-weight="800" fill="${st.text}" stroke="${st.textStroke}" stroke-width="2.4" paint-order="stroke">${lbl}</text>`);
      const q = Number(n.charge || 0);
      if (q !== 0 && state.showElements) { const bx=x+nodeR*0.78, by=y-nodeR*0.78; p.push(`<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="8.5" fill="${q>0?'#dc2626':'#2563eb'}" stroke="#f8fafc" stroke-width="1.2"/><text x="${bx.toFixed(1)}" y="${(by+3.3).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff">${(Math.abs(q)>1?Math.abs(q):'')+(q>0?'+':'−')}</text>`); }
      if (chiralSet.has(n.id) && state.showElements) { const sx=x-nodeR*0.82, sy=y-nodeR*0.82; p.push(`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="8.5" fill="#7c3aed" stroke="#fde047" stroke-width="1.3"/><text x="${sx.toFixed(1)}" y="${(sy+3.6).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#fde047">★</text>`); }
      if (cSet.has(n.id)) { const lx=x-nodeR*0.78, ly=y+nodeR*0.78; p.push(`<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="8.5" fill="#7e22ce" stroke="#f3e8ff" stroke-width="1.3"/><text x="${lx.toFixed(1)}" y="${(ly+3.2).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff">${cIds.indexOf(n.id)+1}</text>`); }
    }
    p.push('</g>');
    if (state.virtualCursor) p.push(`<circle cx="${state.virtualCursor.x}" cy="${state.virtualCursor.y}" r="10" fill="rgba(56,189,248,0.35)" stroke="#38bdf8" stroke-width="2"/>`);
    boardSvg.innerHTML = p.join('');
  }

  function renderSkeletal(info) {
    if (!R.renderGraphSVG) return;
    skeletalSvg.innerHTML = R.renderGraphSVG(info, {
      width: 330, height: 175, wrap: false,
      style: state.skeletalStyle || 'ring',
      textbook: state.textbookSkeletal,
      selectedAtomId: state.selectedAtomId,
      padX: 84, padY: 54, maxScale: 46,
      emptyText: 'Stamp atoms, sketch, or pick an example'
    });
  }

  function renderInspector(info) {
    const n = state.selectedAtomId !== null ? getNode(state.selectedAtomId) : null;
    if (!n) { inspectorContent.innerHTML = `<span class="hint-text">Tap atom to sync 2D↔Skeletal↔3D &amp; inspect Hybridization • 2-finger pan/pinch</span>`; clearInspectBtn.style.display='none'; return; }
    const e = inspectAtomLocal(n, info), qStr = e.formalCharge===0?'0':(e.formalCharge>0?`+${e.formalCharge}`:String(e.formalCharge));
    const hAttached = (info.adj.get(n.id)||[]).filter(nb => getNode(nb.to).el === 'H').length;
    const hNote = n.el === 'C' ? `<span class="insp-chip">Hidden H: <b>${hAttached}</b></span>` : '';
    inspectorContent.innerHTML = `<span class="insp-chip"><b>${n.el}${toSupCharge(e.formalCharge)}</b></span><span class="insp-chip">Hybrid: <b>${e.hybridization}</b></span><span class="insp-chip">Shape: <b>${e.geometry}</b></span><span class="insp-chip">LP: <b>${e.lonePairs}</b></span>${hNote}<span class="insp-chip">FC: <b>${qStr}</b></span>`;
    clearInspectBtn.style.display = 'inline-flex';
  }

  function renderCompareDrawer(info) {
    if (!state.pinnedCompare) { compareDrawer.classList.remove('show'); return; }
    compareDrawer.classList.add('show');
    const a = state.pinnedCompare;
    const propsB = (window.ChemNomenclature && window.ChemNomenclature.predictProperties) ? window.ChemNomenclature.predictProperties(info, getNode) : {};
    const b = { name:computeCommonName(info), formula:computeMolFormula(info.nodes), bp:propsB.bpEst||'—', pol:propsB.polarity||'—', pka:propsB.pKa||'—' };
    const isIso = a.formula === b.formula && a.name !== b.name;
    compareGrid.innerHTML = `
      <div class="compare-col"><b style="color:var(--amber);">📌 ${a.name}</b><span>${a.formula}</span><span>BP: ${a.bp}</span><span>${a.pol}</span><span>${a.pka}</span></div>
      <div class="compare-col"><b style="color:var(--accent);">Current: ${b.name}</b><span>${b.formula} ${isIso?'<b style="color:#10b981;">(ISOMER!)</b>':''}</span><span>BP: ${b.bp}</span><span>${b.pol}</span><span>${b.pka}</span></div>`;
  }

  function sync3DHighlight() { if (window.Chem3D) window.Chem3D.setOptions({ selectedAtomId: state.selectedAtomId }); }
  function sync3DControls() {
    const o = window.Chem3D ? window.Chem3D.getOptions() : { style:'ball-stick', autoSpin:true, showLabels:true, mirrorMode:false, polarityMode:false };
    const sf = o.style === 'space-fill';
    ['style3dBtn','mStyle3dBtn'].forEach(id => { $(id).textContent = sf ? 'Space-Fill' : 'Ball-Stick'; $(id).classList.toggle('active', sf); });
    ['spin3dBtn','mSpin3dBtn'].forEach(id => $(id).classList.toggle('active', o.autoSpin));
    ['labels3dBtn','mLabels3dBtn'].forEach(id => $(id).classList.toggle('active', o.showLabels));
    ['mirror3dBtn','mMirror3dBtn'].forEach(id => $(id).classList.toggle('active', !!o.mirrorMode));
    ['polarity3dBtn','mPolarity3dBtn'].forEach(id => $(id).classList.toggle('active', !!o.polarityMode));
  }

  function syncViewerLayers(infoOpt) {
    const info = infoOpt || analyzeGraph(), isB = state.mode==='builder', isEdit = isB && state.builderSubmode==='edit', tab = isB ? state.builderSkeletalTab : 'auto';
    skeletalTabs.classList.toggle('show', isEdit);
    skeletalTabs.querySelectorAll('[data-skeltab]').forEach(b => b.classList.toggle('active', !state.show3D && b.dataset.skeltab === state.builderSkeletalTab));
    toggle3dBtn.classList.toggle('active', state.show3D); viewer3dCanvas.classList.toggle('show', state.show3D); toolbar3d.classList.toggle('show', state.show3D);
    skeletalImgWrap.classList.remove('show','trace-underlay'); drawCanvas.classList.remove('show','locked'); drawToolbar.classList.remove('show'); imageToolbar.classList.remove('show');
    if (state.show3D) { skeletalSvg.style.display='none'; toggleSkeletalCHBtn.style.display='none'; toggleTextbookBtn.style.display='none'; }
    else {
      toggleSkeletalCHBtn.style.display = tab==='auto'?'inline-flex':'none'; toggleTextbookBtn.style.display = tab==='auto'?'inline-flex':'none'; toggleTextbookBtn.classList.toggle('active', state.textbookSkeletal);
      if (tab === 'auto') skeletalSvg.style.display = 'block';
      else if (tab === 'draw') {
        skeletalSvg.style.display='none'; drawCanvas.classList.add('show'); drawCanvas.classList.toggle('locked', !isEdit);
        if (state.traceUnderlayActive && state.builderImageDataUrl) { skeletalImgWrap.classList.add('trace-underlay'); skeletalImg.src=state.builderImageDataUrl; skeletalImg.classList.add('has-img'); uploadPlaceholder.style.display='none'; }
        if (isEdit) drawToolbar.classList.add('show'); redrawSketchCanvas();
      } else if (tab === 'image') {
        skeletalSvg.style.display='none'; skeletalImgWrap.classList.add('show'); const has=!!state.builderImageDataUrl;
        skeletalImg.classList.toggle('has-img', has); if (has) skeletalImg.src=state.builderImageDataUrl;
        uploadPlaceholder.style.display = has?'none':'flex'; if (isEdit) imageToolbar.classList.add('show');
      }
    }
    $('drawToolRow').querySelectorAll('[data-dtool]').forEach(b => b.classList.toggle('active', b.dataset.dtool === state.drawTool));
    if (window.Chem3D && (state.show3D || modal3d.classList.contains('show'))) {
      window.Chem3D.setOptions({ showLonePairs: state.showLonePairs, selectedAtomId: state.selectedAtomId });
      window.Chem3D.update(info, getNode);
      modal3dTitle.textContent = `🧊 ${computeCommonName(info)} — ${computeMolFormula(info.nodes)}`;
    }
    sync3DControls();
  }

  function redrawSketchCanvas() {
    drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height); drawCtx.save();
    const prev = (window.ChemBuilder && window.ChemBuilder.analyzeDrawingPreview) ? window.ChemBuilder.analyzeDrawingPreview(state.drawStrokes, state.drawStamps) : { vertices:[], edges:[] };
    if (prev.vertices.length) {
      drawCtx.strokeStyle='rgba(56,189,248,0.48)'; drawCtx.lineWidth=2; drawCtx.setLineDash([6,4]);
      for (const e of prev.edges) { const a=prev.vertices[e.u], b=prev.vertices[e.v]; if (!a||!b) continue; drawCtx.beginPath(); drawCtx.moveTo(a.x,a.y); drawCtx.lineTo(b.x,b.y); drawCtx.stroke(); }
      drawCtx.setLineDash([]);
      for (const v of prev.vertices) { drawCtx.beginPath(); drawCtx.arc(v.x,v.y,7,0,Math.PI*2); drawCtx.fillStyle='rgba(74,222,128,0.72)'; drawCtx.fill(); }
      drawDetectStat.textContent = `Detected: ${prev.vertices.length} atoms, ${prev.edges.length} bonds`;
    } else drawDetectStat.textContent = 'Sketch bonds (2 parallel = double)';
    drawCtx.lineCap='round'; drawCtx.lineJoin='round'; drawCtx.strokeStyle='#f8fafc'; drawCtx.lineWidth=4.2;
    for (const st of (state.activeStroke ? [...state.drawStrokes, state.activeStroke] : state.drawStrokes)) { if (!st||st.length<2) continue; drawCtx.beginPath(); drawCtx.moveTo(st[0].x,st[0].y); for (let i=1;i<st.length;i++) drawCtx.lineTo(st[i].x,st[i].y); drawCtx.stroke(); }
    for (const s of state.drawStamps) { const st=getElementStyle(s.el,true); drawCtx.beginPath(); drawCtx.arc(s.x,s.y,17,0,Math.PI*2); drawCtx.fillStyle=st.fill; drawCtx.fill(); drawCtx.strokeStyle=st.stroke; drawCtx.lineWidth=2.5; drawCtx.stroke(); drawCtx.fillStyle=st.text; drawCtx.font='bold 18px sans-serif'; drawCtx.textAlign='center'; drawCtx.textBaseline='middle'; drawCtx.fillText(s.el,s.x,s.y+1); }
    drawCtx.restore();
  }

  function renderSidebarAndBanner(info) {
    if (state.mode === 'demo' && DEMOS[state.demoIndex]) {
      const d = DEMOS[state.demoIndex];
      demoFocusCard.style.display='flex';
      demoFocusBadge.textContent=d.group;
      demoFocusTitle.innerHTML = isDemoCompleted(state.demoIndex)
        ? `${d.title} <span class="demo-done-badge">✓ Played</span>`
        : d.title;
      demoFocusDesc.textContent=d.desc;
    } else {
      demoFocusCard.style.display='none';
    }

    renderSkeletal(info); syncViewerLayers(info); renderInspector(info); refreshResonance(info); renderCompareDrawer(info);

    const fgs = (window.ChemNomenclature && window.ChemNomenclature.detectFunctionalGroups) ? window.ChemNomenclature.detectFunctionalGroups(info, getNode) : [];
    fgChips.innerHTML = fgs.length
      ? fgs.map(f => `<span class="fg-tag ${f.cls}">${f.label}${FG_TH[f.label] ? ` <span class="th-lbl">${FG_TH[f.label]}</span>` : ''}</span>`).join('')
      : `<span class="hint-text" style="font-size:11px;">—</span>`;

    const chiralSet = (window.ChemNomenclature && window.ChemNomenclature.findChiralCenters) ? window.ChemNomenclature.findChiralCenters(info, getNode) : new Set();
    chiralCountBadge.style.display = chiralSet.size > 0 ? 'inline-flex' : 'none';
    chiralCountBadge.textContent = `★ ${chiralSet.size} Chiral`;
    const props = (window.ChemNomenclature && window.ChemNomenclature.predictProperties) ? window.ChemNomenclature.predictProperties(info, getNode) : { polarity:'—', hBond:'—', solubility:'—', bpEst:'—', pKa:'—', cisTrans:'—' };
    propPolarity.textContent = props.polarity; propHBond.textContent = props.hBond; propSolubility.textContent = props.solubility; propBP.textContent = props.bpEst; propPKa.textContent = props.pKa; propCisTrans.textContent = props.cisTrans;

    const autoMol = computeMolFormula(info.nodes), autoCond = computeCondensed(info), autoName = computeCommonName(info);
    const meta = (window.ChemNomenclature && window.ChemNomenclature.lookupCompoundMeta) ? window.ChemNomenclature.lookupCompoundMeta(info, getNode) : null;
    thaiNameVal.textContent = meta && meta.th ? `🇹🇭 ${meta.th}` : '';
    thaiNameVal.classList.toggle('has-th', !!(meta && meta.th));

    // Daily-Life Icon & Everyday Usage Card inside boxName
    let dailyEl = $('dailyLifeCard');
    if (!dailyEl && boxName) {
      dailyEl = document.createElement('div');
      dailyEl.id = 'dailyLifeCard';
      dailyEl.className = 'daily-life-card';
      boxName.appendChild(dailyEl);
    }
    if (dailyEl) {
      if (meta && (meta.icon || meta.daily || meta.use)) {
        dailyEl.innerHTML = `<span class="daily-icon">${meta.icon || '🧪'}</span><div class="daily-body"><span class="daily-title">Daily Life: ${meta.daily || meta.display || meta.iupac}</span><span class="daily-use">${meta.use || ''}</span></div>`;
        dailyEl.classList.add('show');
      } else {
        dailyEl.classList.remove('show');
      }
    }

    const isEdit = state.mode === 'builder' && state.builderSubmode === 'edit';
    boxMol.classList.toggle('editable', isEdit); boxCond.classList.toggle('editable', isEdit); boxName.classList.toggle('editable', isEdit);
    molFormulaVal.textContent = autoMol; condFormulaVal.textContent = autoCond; commonNameVal.textContent = autoName;

    if (isEdit) {
      if (document.activeElement !== molFormulaInput) molFormulaInput.value = info.nodes.length ? autoMol : '';
      if (document.activeElement !== condFormulaInput) condFormulaInput.value = (info.nodes.length && info.connected) ? autoCond : '';
      if (document.activeElement !== commonNameInput) commonNameInput.value = info.nodes.length ? autoName : '';
    }
    if (isEdit && state.isomerLayouts.length >= 2) { nextIsomerBtn.style.display='inline-flex'; nextIsomerBtn.textContent=`⇄ ${state.isomerIdx+1}/${state.isomerLayouts.length}`; }
    else nextIsomerBtn.style.display = 'none';

    explainNameBtn.classList.toggle('active', state.showExplainOverlay);
    if (state.showExplainOverlay && info.nodes.length) {
      const ex = computeExplain(info);
      iupacChips.innerHTML = ex.parts.map(p => `<span class="iupac-chip role-${p.role||'root'}">${p.text}<small>${p.desc||''}</small></span>`).join('');
      iupacExplainBox.classList.add('show');
    } else iupacExplainBox.classList.remove('show');

    const mw = (window.ChemNomenclature && window.ChemNomenclature.computeMolarMass) ? window.ChemNomenclature.computeMolarMass(info.nodes) : 0;
    const ihd = (window.ChemNomenclature && window.ChemNomenclature.computeIHD) ? window.ChemNomenclature.computeIHD(info.nodes) : null;
    $('statVE').textContent = `${info.nodes.length} / ${info.activeEdges.length}`;
    $('statRings').textContent = info.rings;
    $('statIHD').textContent = ihd !== null ? String(ihd) : '—';
    $('statMass').textContent = mw > 0 ? `${mw.toFixed(1)} g` : '0.0 g';
    $('statFree').textContent = info.freeElectrons;
    $('statFree').className = 'stat-v ' + (info.freeElectrons === 0 && info.nodes.length ? 'ok' : 'warn');
    $('statCharge').textContent = info.netCharge === 0 ? '0' : (info.netCharge > 0 ? `+${info.netCharge}` : String(info.netCharge));

    const solved = info.nodes.length >= 2 && info.connected && info.allSatisfied, topSt = $('topologyStatus');
    if (!info.nodes.length) { topSt.textContent = 'Empty board'; topSt.style.color = 'var(--muted)'; }
    else if (solved) { topSt.textContent = '✓ Satisfied'; topSt.style.color = '#10b981'; }
    else if (!info.connected) { topSt.textContent = `${info.components} fragments`; topSt.style.color = '#f59e0b'; }
    else { topSt.textContent = `${info.freeElectrons} free e⁻`; topSt.style.color = '#38bdf8'; }

    if (solved && !isEdit && state.mode !== 'react' && state.mode !== 'quiz') {
      if (!state.wasSolved) {
        if (state.mode === 'demo') {
          if (state.demoIndex === 0) { markFirstDemoDone(); hideTutHand(); }
          markDemoCompleted(state.demoIndex);
          syncDemoCheckmarkUI();
        }
        state.solvedBannerDismissed = false;
        if (window.ChemStorage) window.ChemStorage.recordDiscovery(autoName.replace(/\s*\([^)]*\)$/, ''));
      }
      state.wasSolved = true;
      if (!state.solvedBannerDismissed) {
        bannerSub.textContent = `${meta && meta.icon ? meta.icon + ' ' : ''}${autoName} — ${autoMol}`;
        let act = state.mode==='demo' ? `<button class="btn primary sm" data-banner="nextDemo">Next →</button>` : state.mode==='unlimited' ? `<button class="btn primary sm" data-banner="nextUnlimited">Next →</button>` : state.mode==='manualh' ? `<button class="btn primary sm" data-banner="nextManualH">Next →</button>` : `<button class="btn primary sm" data-banner="backEditor">✏️ Editor</button>`;
        act += `<button class="btn sm" data-banner="dismiss">✕</button>`;
        bannerActions.innerHTML = act; completeBanner.classList.add('show');
      }
    } else { state.wasSolved = false; hideBanner(); }
  }

  function buildCustomExamplesOptions() {
    const list = Array.isArray(window.CUSTOM_COMPOUNDS) ? window.CUSTOM_COMPOUNDS : [];
    const groups = new Map();
    list.forEach((item, idx) => {
      const g = item.tag || 'Custom Library'; if (!groups.has(g)) groups.set(g, []);
      const ic = item.icon ? `${item.icon} ` : '';
      groups.get(g).push({ idx, label: ic + (item.display ? `${item.iupac} (${item.display})` : item.iupac) });
    });
    let html = `<option value="">Examples (All ${list.length} Unlocked)…</option>`;
    for (const [grp, items] of groups.entries()) html += `<optgroup label="${grp}">` + items.map(it => `<option value="${it.idx}">${it.label}</option>`).join('') + `</optgroup>`;
    return html;
  }

  function renderSubbar() {
    mainWorkspace.style.display = (state.mode === 'react' || state.mode === 'quiz') ? 'none' : '';
    reactScreen.classList.toggle('show', state.mode === 'react');
    quizScreen.classList.toggle('show', state.mode === 'quiz');
    stampBar.classList.toggle('show', state.mode === 'builder' && state.builderSubmode === 'edit');
    $('elStampGroup').querySelectorAll('[data-stamp]').forEach(b => b.classList.toggle('active', b.dataset.stamp === state.stampEl));

    if (state.mode === 'demo' && DEMOS.length) {
      const opts = DEMOS.map((d, i) => `<option value="${i}" ${i===state.demoIndex?'selected':''}>${d.title}${isDemoCompleted(i) ? ' ✓' : ''}</option>`).join('');
      const doneCls = completedDemos.size >= DEMOS.length ? ' all-done' : '';
      subbar.innerHTML = `<div class="subbar-group"><select id="demoSelect" class="ctrl-select">${opts}</select><span id="demoProgressPill" class="demo-progress-pill${doneCls}">✓ ${completedDemos.size}/${DEMOS.length}</span><span class="fg-pill">${DEMOS[state.demoIndex].group}</span></div><div class="subbar-group"><button class="btn sm" data-act="demoPrev">◀</button><button class="btn sm" data-act="demoNext">▶</button><button class="btn amber sm" data-act="hint">💡 Hint <span class="th-lbl">ใบ้</span></button><button class="btn primary sm" data-act="demoPlay">▶ Play <span class="th-lbl">เล่น</span></button><button class="btn emerald sm" data-act="demoComplete">✨ Solve <span class="th-lbl">เฉลย</span></button><button class="btn sm" data-act="reset">↺</button></div>`;
    } else if (state.mode === 'unlimited') {
      subbar.innerHTML = `<div class="subbar-group"><select id="unlimitedSizeSel" class="ctrl-select"><option value="small" ${state.unlimitedSize==='small'?'selected':''}>Small (3 Heavy)</option><option value="medium" ${state.unlimitedSize==='medium'?'selected':''}>Medium (4 Heavy)</option><option value="large" ${state.unlimitedSize==='large'?'selected':''}>Large (5 Heavy)</option><option value="ring" ${state.unlimitedSize==='ring'?'selected':''}>Closed Ring</option></select><button class="btn primary sm" data-act="newUnlimited">🎲 New <span class="th-lbl">สุ่มใหม่</span></button></div><div class="subbar-group"><button class="btn amber sm" data-act="hint">💡 Hint <span class="th-lbl">ใบ้</span></button><button class="btn emerald sm" data-act="unlimitedComplete">✨ Solve <span class="th-lbl">เฉลย</span></button><button class="btn sm" data-act="reset">↺</button></div>`;
    } else if (state.mode === 'manualh' && MANUAL_H_LEVELS.length) {
      const opts = MANUAL_H_LEVELS.map((l, i) => `<option value="${i}" ${state.manualHIndex===i?'selected':''}>${i+1}. ${l.name}</option>`).join('');
      subbar.innerHTML = `<div class="subbar-group"><select id="manualHSelect" class="ctrl-select">${opts}</select><span class="hint-text">Tap dot = H • Drag = bond <span class="th-lbl">(แตะจุดเพื่อวาง H • ลากเชื่อมพันธะ)</span></span></div><div class="subbar-group"><button class="btn amber sm" data-act="hint">💡 Hint <span class="th-lbl">ใบ้</span></button><button class="btn emerald sm" data-act="manualHComplete">✨ Solve <span class="th-lbl">เฉลย</span></button><button class="btn sm" data-act="resetManualH">↺</button></div>`;
    } else if (state.mode === 'builder') {
      subbar.innerHTML = `<div class="subbar-group"><button class="btn sm ${state.builderSubmode==='edit'?'active':''}" data-act="builderEdit">✏️ Edit <span class="th-lbl">แก้ไข</span></button><button class="btn sm ${state.builderSubmode==='play'?'active':''}" data-act="builderPlay">▶ Play <span class="th-lbl">เล่น</span></button><select id="builderPresetSel" class="ctrl-select">${buildCustomExamplesOptions()}</select><button class="btn emerald sm" data-act="openLib">📂 Saved <span class="th-lbl">คลัง</span></button></div><div class="subbar-group">${state.builderSubmode==='edit'?`<button class="btn xs" data-act="rowMinus">−R</button><button class="btn xs" data-act="rowPlus">+R</button><button class="btn xs" data-act="colMinus">−C</button><button class="btn xs" data-act="colPlus">+C</button><span class="hint-text">${state.rows}×${state.cols}</span><button class="btn danger xs" data-act="builderClear">Clear</button>`:`<button class="btn amber sm" data-act="hint">💡 Hint</button><button class="btn sm" data-act="reset">↺</button>`}</div>`;
    } else if (state.mode === 'react' && window.ChemReact) subbar.innerHTML = window.ChemReact.renderSubbarHTML();
    else if (state.mode === 'quiz' && window.ChemQuiz) subbar.innerHTML = window.ChemQuiz.renderSubbarHTML();
  }

  function renderAll() {
    document.body.dataset.mode = state.mode;
    updateEngineBadges(); syncUndoButtons(); syncAccountBadge();
    toggleDisplayBtn.textContent = state.showElements ? 'El ⇄ 4,3,2,1' : '4,3,2,1 ⇄ El';
    toggleLPBtn.classList.toggle('active', state.showLonePairs);
    toggleSkeletalCHBtn.textContent = SKEL_LABELS[state.skeletalStyle || 'ring'];
    toggleSkeletalCHBtn.classList.toggle('active', state.skeletalStyle !== 'skeletal');
    renderSubbar();
    if (state.mode !== 'react' && state.mode !== 'quiz') { const info = analyzeGraph(); renderBoard(info); renderSidebarAndBanner(info); }
  }

  /* --- MODALS: CHEMDEX (WITH DAILY-LIFE ICONS), ACCOUNT & SAVED LIBRARY --- */
  function renderChemDex() {
    const list = Array.isArray(window.CUSTOM_COMPOUNDS) ? window.CUSTOM_COMPOUNDS : [];
    const disc = new Set(window.ChemStorage ? window.ChemStorage.getDiscoveries() : []);
    const q = (dexSearchInp.value || '').toLowerCase();
    const filtered = list.filter(it => !q || (it.iupac||'').toLowerCase().includes(q) || (it.display||'').toLowerCase().includes(q) || (it.daily||'').toLowerCase().includes(q) || (it.use||'').toLowerCase().includes(q) || (it.tag||'').toLowerCase().includes(q) || (it.th||'').toLowerCase().includes(q));
    dexCountBadge.textContent = `${disc.size} Discovered • ${list.length} Unlocked`;
    dexGrid.innerHTML = filtered.map((it) => {
      const idx = list.indexOf(it), isD = disc.has((it.iupac||'').toLowerCase());
      return `<div class="dex-card ${isD?'discovered':''}" data-dexidx="${idx}">
        <div class="dex-top-row">
          <span class="dex-icon">${it.icon || '🧪'}</span>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;">
            <span class="fg-pill" style="font-size:9.5px;">${it.tag || 'Compound'}</span>
            ${isD ? '<span style="font-size:10px;color:#10b981;font-weight:800;">✓ Seen</span>' : ''}
          </div>
        </div>
        <h4>${it.iupac}${it.display && it.display!==it.iupac ? ` (${it.display})` : ''}</h4>
        ${it.daily ? `<div class="dex-daily">${it.daily}</div>` : ''}
        ${it.th ? `<div style="font-size:11px;color:var(--amber);font-weight:700;">🇹🇭 ${it.th}</div>` : ''}
        <p>${it.use || 'Tap to open in Builder & 3D Viewer.'}</p>
      </div>`;
    }).join('');
  }

  function renderAccountModal() {
    if (!window.ChemStorage) return;
    const st = window.ChemStorage.getStatus();
    accStatusBox.innerHTML = `<div><b>Current Profile:</b> <span style="color:var(--accent);">${st.username}</span> (${st.mode === 'account' ? 'Account Mode' : 'Guest — This Device Only'})</div><div><b>Sync Status:</b> ${st.cloudStatus}</div><div class="hint-text">Saved Molecules: <b>${st.stats.savedCount}</b> • Discovered: <b>${st.stats.discoveredCount}</b> • Quiz Mastered: <b>${st.stats.masteryCount}</b></div>`;
  }

  /* --- POINTER HANDLING --- */
  function hitTestAtom(x, y) { const { nodeR } = getLayout(); let best=null, bd=nodeR+9; for (const n of state.nodes) { const d=Math.hypot(x-cellToXY(n.r,n.c).x,y-cellToXY(n.r,n.c).y); if (d<=bd) { bd=d; best=n; } } return best; }
  function hitTestCell(x, y) { const { step, ox, oy, nodeR } = getLayout(); const c=Math.round((x-ox)/step), r=Math.round((y-oy)/step); if (r<0||r>=state.rows||c<0||c>=state.cols||getNodeAtCell(r,c)) return null; return Math.hypot(x-cellToXY(r,c).x,y-cellToXY(r,c).y)<=Math.max(16,nodeR*0.88)?{r,c}:null; }
  function hitTestBridge(x, y) { let bk=null, bd=12; for (const [k,e] of state.edges.entries()) { if (e.order<=0) continue; const na=getNode(e.a), nb=getNode(e.b); if (!na||!nb) continue; const d=ptSegDist(x,y,cellToXY(na.r,na.c).x,cellToXY(na.r,na.c).y,cellToXY(nb.r,nb.c).x,cellToXY(nb.r,nb.c).y); if (d<=bd) { bd=d; bk=k; } } return bk; }
  function findSnap(fromNode, x, y) {
    const dir = hitTestAtom(x, y); if (dir && dir.id!==fromNode.id && getBridgeDir(fromNode,dir)) return dir.id;
    const p0 = cellToXY(fromNode.r,fromNode.c), dx=x-p0.x, dy=y-p0.y; if (Math.hypot(dx,dy)<18) return null;
    const D = [[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]], [dr,dc] = D[((Math.round(Math.atan2(dy,dx)/(Math.PI/4))%8)+8)%8];
    let r=fromNode.r+dr, c=fromNode.c+dc; while (r>=0&&r<state.rows&&c>=0&&c<state.cols) { const h=getNodeAtCell(r,c); if (h) return h.id; r+=dr; c+=dc; }
    return null;
  }

  const boardPtrs = new Map(); let pinchStartDist = 0, pinchStartZoom = 1, panLastMid = null;
  boardSvg.addEventListener('pointerdown', (ev) => {
    if (ev.button === 2) return;
    pauseTutHandForInteraction();
    stopAutoPlay(); boardPtrs.set(ev.pointerId, { x:ev.clientX, y:ev.clientY });
    try { boardSvg.setPointerCapture(ev.pointerId); } catch (_) {}
    if (boardPtrs.size === 2) { state.drag = null; hideInlineInput(); closeAtomPopover(); const [p1, p2] = [...boardPtrs.values()]; pinchStartDist = Math.hypot(p2.x-p1.x,p2.y-p1.y)||1; pinchStartZoom = state.zoom; panLastMid = { x:(p1.x+p2.x)/2, y:(p1.y+p2.y)/2 }; return; }
    if (boardPtrs.size > 2) return;
    const pt = clientToSvg(ev.clientX, ev.clientY);
    if (state.movingAtomId !== null) { const cell = hitTestCell(pt.x, pt.y); if (cell) { moveAtomToCell(state.movingAtomId, cell.r, cell.c); return; } cancelMoveMode(); renderBoard(); return; }
    const atom = hitTestAtom(pt.x, pt.y);
    if (atom) { hideInlineInput(); closeAtomPopover(); state.drag = { fromId:atom.id, startX:pt.x, startY:pt.y, x:pt.x, y:pt.y, snapToId:null, moved:false }; return; }
    closeAtomPopover();
    if (state.mode==='builder' && state.builderSubmode==='edit') { const bk = hitTestBridge(pt.x, pt.y); if (bk) { const e=state.edges.get(bk); pushUndo(); e.fixed=!e.fixed; showToast(e.fixed?'🔒 Bond locked':'🔓 Bond unlocked','success'); renderAll(); return; } }
    const cell = hitTestCell(pt.x, pt.y);
    if (cell) {
      if (onInteriorEdge(cell.r, cell.c)) return showToast('Cannot place atom on a bond', 'danger');
      if (state.mode === 'manualh') { pushUndo(); state.nodes.push({ id:state.nextNodeId++, r:cell.r, c:cell.c, el:'H', valence:1, charge:0, userPlaced:true }); renderAll(); }
      else if (state.mode === 'builder' && state.builderSubmode === 'edit') {
        if (state.stampEl === 'TYPE') openInlineInputAt(cell.r, cell.c);
        else { pushUndo(); const el = state.stampEl; state.nodes.push({ id:state.nextNodeId++, r:cell.r, c:cell.c, el, valence:ELEMENTS[el] || 4, charge:0 }); renderAll(); }
      }
    } else { hideInlineInput(); state.selectedAtomId = null; renderInspector(analyzeGraph()); renderSkeletal(analyzeGraph()); sync3DHighlight(); renderBoard(); }
  });

  window.addEventListener('pointermove', (ev) => {
    if (boardPtrs.has(ev.pointerId)) boardPtrs.set(ev.pointerId, { x:ev.clientX, y:ev.clientY });
    if (boardPtrs.size === 2 && panLastMid) {
      const [p1, p2] = [...boardPtrs.values()], dist = Math.hypot(p2.x-p1.x,p2.y-p1.y), mid = { x:(p1.x+p2.x)/2, y:(p1.y+p2.y)/2 };
      const rect = boardSvg.getBoundingClientRect(), sc = rect.width ? (SVG_W / state.zoom) / rect.width : 1;
      state.panX = Math.max(-260, Math.min(260, state.panX - (mid.x - panLastMid.x) * sc));
      state.panY = Math.max(-200, Math.min(200, state.panY - (mid.y - panLastMid.y) * sc));
      panLastMid = mid; if (dist > 15 && pinchStartDist > 15) state.zoom = Math.max(0.55, Math.min(2.6, pinchStartZoom * (dist / pinchStartDist)));
      applyZoomViewBox(); return;
    }
    if (!state.drag) return;
    const pt = clientToSvg(ev.clientX, ev.clientY); state.drag.x = pt.x; state.drag.y = pt.y;
    if (!state.drag.moved && Math.hypot(pt.x - state.drag.startX, pt.y - state.drag.startY) > 10) state.drag.moved = true;
    if (state.drag.moved) { const src = getNode(state.drag.fromId); state.drag.snapToId = src ? findSnap(src, pt.x, pt.y) : null; renderBoard(); }
  });

  function endBoardPtr(ev) {
    boardPtrs.delete(ev.pointerId); if (boardPtrs.size < 2) panLastMid = null;
    if (!state.drag) return; const d = state.drag; state.drag = null;
    if (d.moved) { if (d.snapToId !== null && d.snapToId !== d.fromId) tryToggleBridge(d.fromId, d.snapToId); renderAll(); }
    else {
      const t = getNode(d.fromId); if (!t) return;
      if (state.mode==='builder' && state.builderSubmode==='edit') { openAtomPopover(t); renderBoard(); }
      else if (state.mode==='manualh' && t.userPlaced) { deleteNode(t.id); renderAll(); }
      else { state.selectedAtomId = state.selectedAtomId===t.id?null:t.id; renderInspector(analyzeGraph()); renderSkeletal(analyzeGraph()); sync3DHighlight(); renderBoard(); }
    }
  }
  window.addEventListener('pointerup', endBoardPtr);
  window.addEventListener('pointercancel', endBoardPtr);
  boardSvg.addEventListener('contextmenu', (ev) => { ev.preventDefault(); const bk = hitTestBridge(clientToSvg(ev.clientX,ev.clientY).x, clientToSvg(ev.clientX,ev.clientY).y); if (bk) { const e=state.edges.get(bk); pushUndo(); if (e.order>1) e.order--; else state.edges.delete(bk); renderAll(); } });

  /* --- KEYPADS, TOPBAR, MODALS & EVENT LISTENERS --- */
  function insertAtCursor(inp, text) { if (!inp) return; inp.focus(); const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? inp.value.length; inp.value = inp.value.slice(0, s) + text + inp.value.slice(e); const np = text === '()' ? s + 1 : s + text.length; inp.setSelectionRange(np, np); }
  document.querySelectorAll('.chem-kbd').forEach(bar => bar.addEventListener('pointerdown', (ev) => { const btn = ev.target.closest('[data-ins]'); if (!btn) return; ev.preventDefault(); insertAtCursor($(bar.dataset.target), btn.dataset.ins); }));
  if (condFormulaInput) condFormulaInput.addEventListener('input', () => { const pos = condFormulaInput.selectionStart ?? condFormulaInput.value.length, b = condFormulaInput.value, a = b.replace(/===/g, '≡').replace(/#/g, '≡'); if (a !== b) { condFormulaInput.value = a; condFormulaInput.setSelectionRange(Math.max(0, pos-(b.length-a.length)), Math.max(0, pos-(b.length-a.length))); } });

  document.querySelectorAll('.mode-tabs [data-mode]').forEach(btn => btn.addEventListener('click', () => { if (btn.dataset.mode !== state.mode) switchToMode(btn.dataset.mode); }));
  toggleThemeBtn.addEventListener('click', () => { const next = !document.body.classList.contains('paper-theme'); document.body.classList.toggle('paper-theme', next); toggleThemeBtn.textContent = next ? '🌙 Dark' : '☀️ Paper'; if (window.ChemStorage) window.ChemStorage.setPref('paperTheme', next); renderAll(); if (window.Chem3D) window.Chem3D.redraw(); });
  toggleLangBtn.addEventListener('click', () => { const next = !document.body.classList.contains('show-th'); document.body.classList.toggle('show-th', next); toggleLangBtn.classList.toggle('active', next); if (window.ChemStorage) window.ChemStorage.setPref('bilingualTH', next); });
  installAppBtn.addEventListener('click', async () => { if (!deferredInstallPrompt) return; deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; installAppBtn.style.display = 'none'; });

  $('openChemDexBtn').addEventListener('click', () => { hideTutHand(); renderChemDex(); chemDexModal.classList.add('show'); });
  $('closeDexBtn').addEventListener('click', () => chemDexModal.classList.remove('show'));
  chemDexModal.addEventListener('click', (e) => { if (e.target === chemDexModal) chemDexModal.classList.remove('show'); });
  dexSearchInp.addEventListener('input', renderChemDex);
  dexGrid.addEventListener('click', (ev) => { const card = ev.target.closest('[data-dexidx]'); if (!card || !window.ChemBuilder) return; const it = (window.CUSTOM_COMPOUNDS || [])[Number(card.dataset.dexidx)]; if (!it) return; chemDexModal.classList.remove('show'); switchToMode('builder'); applyBuiltLayout(window.ChemBuilder.buildFromSpec(it.build), it.display || it.iupac); });

  openAccountBtn.addEventListener('click', () => { hideTutHand(); accMsg.textContent = ''; renderAccountModal(); accountModal.classList.add('show'); });
  $('closeAccBtn').addEventListener('click', () => accountModal.classList.remove('show'));
  accountModal.addEventListener('click', (e) => { if (e.target === accountModal) accountModal.classList.remove('show'); });
  $('accRegBtn').addEventListener('click', async () => { const res = await window.ChemStorage.registerAccount($('accUserInp').value, $('accPinInp').value, $('accEmailInp').value); accMsg.textContent = res.msg; accMsg.style.color = res.ok ? '#10b981' : '#ef4444'; syncAccountBadge(); });
  $('accSignInBtn').addEventListener('click', async () => { const res = await window.ChemStorage.signInAccount($('accUserInp').value, $('accPinInp').value); accMsg.textContent = res.msg; accMsg.style.color = res.ok ? '#10b981' : '#ef4444'; syncAccountBadge(); applySavedPrefs(); });
  $('accGuestBtn').addEventListener('click', () => { const res = window.ChemStorage.switchToGuest(); accMsg.textContent = res.msg; accMsg.style.color = '#38bdf8'; syncAccountBadge(); applySavedPrefs(); });
  $('accExportCodeBtn').addEventListener('click', () => { const code = window.ChemStorage.exportSyncCode(); accSyncArea.value = code; accSyncArea.select(); try { navigator.clipboard.writeText(code); accMsg.textContent = '✓ Sync Code copied!'; accMsg.style.color = '#10b981'; } catch (_) { accMsg.textContent = 'Sync Code generated above — copy it!'; } });
  $('accImportCodeBtn').addEventListener('click', () => { const res = window.ChemStorage.importSyncCode(accSyncArea.value); accMsg.textContent = res.msg; accMsg.style.color = res.ok ? '#10b981' : '#ef4444'; syncAccountBadge(); applySavedPrefs(); });

  $('pinCompareBtn').addEventListener('click', () => { const info = analyzeGraph(); if (!info.nodes.length) return showToast('Build a molecule first', 'danger'); const props = (window.ChemNomenclature && window.ChemNomenclature.predictProperties) ? window.ChemNomenclature.predictProperties(info, getNode) : {}; state.pinnedCompare = { name:computeCommonName(info), formula:computeMolFormula(info.nodes), bp:props.bpEst||'—', pol:props.polarity||'—', pka:props.pKa||'—' }; renderCompareDrawer(info); showToast(`Pinned ${state.pinnedCompare.name}!`, 'success'); });
  $('clearCompareBtn').addEventListener('click', () => { state.pinnedCompare = null; compareDrawer.classList.remove('show'); });

  $('elStampGroup').addEventListener('click', (ev) => { const b = ev.target.closest('[data-stamp]'); if (!b) return; state.stampEl = b.dataset.stamp; renderSubbar(); });
  $('fillHBtn').addEventListener('click', autoFillHydrogensOnBoard);
  $('stripHBtn').addEventListener('click', stripHydrogensFromBoard);
  $('resPrevBtn').addEventListener('click', () => stepResonance(-1));
  $('resNextBtn').addEventListener('click', () => stepResonance(+1));
  resHybridBtn.addEventListener('click', () => { state.resHybrid = !state.resHybrid; resHybridBtn.classList.toggle('active', state.resHybrid); renderBoard(); });

  toggleDisplayBtn.addEventListener('click', () => { state.showElements = !state.showElements; renderAll(); });
  toggleLPBtn.addEventListener('click', () => { state.showLonePairs = !state.showLonePairs; renderAll(); });
  toggleTextbookBtn.addEventListener('click', () => { state.textbookSkeletal = !state.textbookSkeletal; renderAll(); });
  toggleSkeletalCHBtn.addEventListener('click', () => { state.skeletalStyle = SKEL_STYLES[(SKEL_STYLES.indexOf(state.skeletalStyle||'ring')+1)%SKEL_STYLES.length]; renderAll(); });
  explainNameBtn.addEventListener('click', () => { state.showExplainOverlay = !state.showExplainOverlay; renderAll(); });
  clearInspectBtn.addEventListener('click', () => { state.selectedAtomId = null; renderAll(); });

  toggle3dBtn.addEventListener('click', () => { if (!window.Chem3D) return showToast('Add viewer_3d.js!', 'danger'); state.show3D = !state.show3D; syncViewerLayers(); });
  const tStyle3D  = () => { if (!window.Chem3D) return; window.Chem3D.setOptions({ style:window.Chem3D.getOptions().style==='ball-stick'?'space-fill':'ball-stick' }); sync3DControls(); };
  const tSpin3D   = () => { if (!window.Chem3D) return; window.Chem3D.setOptions({ autoSpin:!window.Chem3D.getOptions().autoSpin }); sync3DControls(); };
  const tLbl3D    = () => { if (!window.Chem3D) return; window.Chem3D.setOptions({ showLabels:!window.Chem3D.getOptions().showLabels }); sync3DControls(); };
  const tMirror3D = () => { if (!window.Chem3D) return; window.Chem3D.setOptions({ mirrorMode:!window.Chem3D.getOptions().mirrorMode }); sync3DControls(); };
  const tPol3D    = () => { if (!window.Chem3D) return; window.Chem3D.setOptions({ polarityMode:!window.Chem3D.getOptions().polarityMode }); sync3DControls(); };
  ['style3dBtn','mStyle3dBtn'].forEach(id => $(id).addEventListener('click', tStyle3D));
  ['spin3dBtn','mSpin3dBtn'].forEach(id => $(id).addEventListener('click', tSpin3D));
  ['labels3dBtn','mLabels3dBtn'].forEach(id => $(id).addEventListener('click', tLbl3D));
  ['mirror3dBtn','mMirror3dBtn'].forEach(id => $(id).addEventListener('click', tMirror3D));
  ['polarity3dBtn','mPolarity3dBtn'].forEach(id => $(id).addEventListener('click', tPol3D));
  ['reset3dBtn','mReset3dBtn'].forEach(id => $(id).addEventListener('click', () => window.Chem3D && window.Chem3D.resetCamera()));
  $('mZoomIn3dBtn').addEventListener('click', () => window.Chem3D && window.Chem3D.zoomBy(1.18));
  $('mZoomOut3dBtn').addEventListener('click', () => window.Chem3D && window.Chem3D.zoomBy(0.85));
  $('expand3dBtn').addEventListener('click', () => { hideTutHand(); modal3d.classList.add('show'); setTimeout(() => syncViewerLayers(), 20); });
  $('close3dModalBtn').addEventListener('click', () => modal3d.classList.remove('show'));
  modal3d.addEventListener('click', (e) => { if (e.target === modal3d) modal3d.classList.remove('show'); });

  undoBtn.addEventListener('click', doUndo); redoBtn.addEventListener('click', doRedo);
  $('zoomInBtn').addEventListener('click', () => { state.zoom = Math.min(2.6, +(state.zoom+0.2).toFixed(2)); applyZoomViewBox(); });
  $('zoomOutBtn').addEventListener('click', () => { state.zoom = Math.max(0.55, +(state.zoom-0.2).toFixed(2)); applyZoomViewBox(); });
  $('zoomFitBtn').addEventListener('click', resetZoom);

  $('popCloseBtn').addEventListener('click', () => { closeAtomPopover(); renderBoard(); });
  $('popMoveBtn').addEventListener('click', () => { state.movingAtomId = state.popoverAtomId; closeAtomPopover(); moveHintPill.classList.add('show'); renderBoard(); });
  $('cancelMoveBtn').addEventListener('click', () => { cancelMoveMode(); renderBoard(); });
  $('popEditBtn').addEventListener('click', () => { const n = getNode(state.popoverAtomId); if (n) openInlineInputAt(n.r, n.c, n); });
  $('popChargeMinus').addEventListener('click', () => adjustAtomCharge(state.popoverAtomId, -1));
  $('popChargePlus').addEventListener('click', () => adjustAtomCharge(state.popoverAtomId, +1));
  $('popDelBtn').addEventListener('click', () => { if (state.popoverAtomId !== null) { deleteNode(state.popoverAtomId); renderAll(); } });

  function cPt(ev) { const r = drawCanvas.getBoundingClientRect(); return { x:(ev.clientX-r.left)*(drawCanvas.width/(r.width||1)), y:(ev.clientY-r.top)*(drawCanvas.height/(r.height||1)) }; }
  drawCanvas.addEventListener('pointerdown', (ev) => { if (state.mode!=='builder'||state.builderSubmode!=='edit'||state.builderSkeletalTab!=='draw'||state.show3D) return; ev.preventDefault(); const pt = cPt(ev); if (state.drawTool!=='pen') { state.drawStamps.push({x:pt.x,y:pt.y,el:state.drawTool}); state.drawActions.push('stamp'); redrawSketchCanvas(); return; } state.activeStroke=[pt]; redrawSketchCanvas(); try { drawCanvas.setPointerCapture(ev.pointerId); } catch (_) {} });
  drawCanvas.addEventListener('pointermove', (ev) => { if (!state.activeStroke) return; ev.preventDefault(); const pt=cPt(ev), l=state.activeStroke[state.activeStroke.length-1]; if (Math.hypot(pt.x-l.x,pt.y-l.y)>=4) { state.activeStroke.push(pt); redrawSketchCanvas(); } });
  const endDraw = () => { if (!state.activeStroke) return; if (state.activeStroke.length>=2) { state.drawStrokes.push(state.activeStroke); state.drawActions.push('stroke'); } state.activeStroke=null; redrawSketchCanvas(); };
  drawCanvas.addEventListener('pointerup', endDraw); drawCanvas.addEventListener('pointercancel', endDraw);
  skeletalTabs.addEventListener('click', (ev) => { const b = ev.target.closest('[data-skeltab]'); if (!b) return; state.show3D=false; state.builderSkeletalTab=b.dataset.skeltab; if (state.builderSkeletalTab!=='draw') state.traceUnderlayActive=false; syncViewerLayers(); });
  $('drawToolRow').addEventListener('click', (ev) => { const b = ev.target.closest('[data-dtool]'); if (!b) return; state.drawTool=b.dataset.dtool; syncViewerLayers(); });
  $('undoDrawBtn').addEventListener('click', () => { const l=state.drawActions.pop(); if (l==='stroke') state.drawStrokes.pop(); else if (l==='stamp') state.drawStamps.pop(); redrawSketchCanvas(); });
  $('clearDrawBtn').addEventListener('click', () => { state.drawStrokes=[]; state.drawStamps=[]; state.drawActions=[]; redrawSketchCanvas(); });
  $('convertDrawBtn').addEventListener('click', () => runBuilderAction('draw'));

  function handleImg(f) { if (!f||!f.type.startsWith('image/')) return; const rd=new FileReader(); rd.onload=()=>{ state.show3D=false; state.builderImageDataUrl=rd.result; state.builderSkeletalTab='image'; syncViewerLayers(); showToast('Photo ready — tap ⚡ Scan or ✏️ Trace','success'); }; rd.readAsDataURL(f); }
  const trigImg = () => { if (state.mode==='builder'&&state.builderSubmode==='edit') skeletalFileInput.click(); };
  const trigCam = () => { if (state.mode==='builder'&&state.builderSubmode==='edit') skeletalCameraInput.click(); };
  $('uploadImgBtn').addEventListener('click', trigImg); $('cameraImgBtn').addEventListener('click', trigCam); uploadPlaceholder.addEventListener('click', trigCam);
  skeletalFileInput.addEventListener('change', (e) => { handleImg(e.target.files&&e.target.files[0]); skeletalFileInput.value=''; });
  skeletalCameraInput.addEventListener('change', (e) => { handleImg(e.target.files&&e.target.files[0]); skeletalCameraInput.value=''; });
  $('scanImgBtn').addEventListener('click', () => runBuilderAction('image'));
  $('traceImgBtn').addEventListener('click', () => { if (!state.builderImageDataUrl) return showToast('Take a photo first','danger'); state.show3D=false; state.traceUnderlayActive=true; state.builderSkeletalTab='draw'; state.drawTool='pen'; syncViewerLayers(); });
  $('removeImgBtn').addEventListener('click', () => { state.builderImageDataUrl=null; state.traceUnderlayActive=false; skeletalImg.removeAttribute('src'); syncViewerLayers(); });

  $('buildFromMolBtn').addEventListener('click', () => runBuilderAction('mol'));
  $('buildFromCondBtn').addEventListener('click', () => runBuilderAction('cond'));
  $('buildFromNameBtn').addEventListener('click', () => runBuilderAction('name'));
  nextIsomerBtn.addEventListener('click', () => { if (state.isomerLayouts.length<2) return; state.isomerIdx=(state.isomerIdx+1)%state.isomerLayouts.length; applyBuiltLayout(state.isomerLayouts[state.isomerIdx],'isomer',{keepIso:true}); });
  molFormulaInput.addEventListener('keydown', (e) => { if (e.key==='Enter') runBuilderAction('mol'); });
  condFormulaInput.addEventListener('keydown', (e) => { if (e.key==='Enter') runBuilderAction('cond'); });
  commonNameInput.addEventListener('keydown', (e) => { if (e.key==='Enter') runBuilderAction('name'); });
  inlineOkBtn.addEventListener('click', commitInlineSymbol);
  inlineSymbolInput.addEventListener('keydown', (e) => { if (e.key==='Enter') commitInlineSymbol(); else if (e.key==='Escape') hideInlineInput(); });

  const getLib = () => window.ChemStorage ? window.ChemStorage.getSavedMolecules() : [];
  const setLib = (a) => { if (window.ChemStorage) window.ChemStorage.setSavedMolecules(a); };
  const serBoard = (t) => { const info=analyzeGraph(); return { id:Date.now(), title:t||computeCommonName(info)||'Custom', formula:computeMolFormula(info.nodes), rows:state.rows, cols:state.cols, nodes:state.nodes.map(n=>({id:n.id,r:n.r,c:n.c,el:n.el,valence:n.valence,charge:n.charge||0})), edges:[...state.edges.values()].filter(e=>e.order>0).map(e=>[e.a,e.b,e.order,!!e.fixed]) }; };
  function loadSer(o) { if (!o||!Array.isArray(o.nodes)) return showToast('Invalid JSON','danger'); pushUndo(); switchToMode('builder'); state.rows=Math.max(4,Math.min(20,Number(o.rows)||7)); state.cols=Math.max(4,Math.min(20,Number(o.cols)||9)); state.nodes=o.nodes.map(n=>({charge:0,...n})); state.edges=new Map(); (o.edges||[]).forEach(([a,b,ord,fx])=>state.edges.set(edgeKey(a,b),{a:Math.min(a,b),b:Math.max(a,b),order:ord,fixed:!!fx})); libraryModal.classList.remove('show'); resetZoom(); renderAll(); }
  function renderLib() { const list=getLib(); saveTitleInput.value=computeCommonName(analyzeGraph()); libList.innerHTML = list.length ? list.map((it,i)=>`<div class="lib-item"><div class="lib-meta"><span class="lib-title">${it.title}</span><span class="lib-sub">${it.formula} • ${it.nodes.length} atoms</span></div><div style="display:flex;gap:4px;"><button class="btn primary xs" data-libload="${i}">Load</button><button class="btn xs danger" data-libdel="${i}">🗑️</button></div></div>`).join('') : `<div class="hint-text" style="padding:10px;text-align:center;">No saved molecules yet.</div>`; }
  $('closeLibBtn').addEventListener('click', () => libraryModal.classList.remove('show'));
  libraryModal.addEventListener('click', (e) => { if (e.target===libraryModal) libraryModal.classList.remove('show'); });
  libList.addEventListener('click', (e) => { const ld=e.target.closest('[data-libload]'), dl=e.target.closest('[data-libdel]'), l=getLib().slice(); if (ld) loadSer(l[Number(ld.dataset.libload)]); else if (dl) { l.splice(Number(dl.dataset.libdel),1); setLib(l); renderLib(); } });
  $('exportJsonBtn').addEventListener('click', () => { const j=JSON.stringify(serBoard(saveTitleInput.value.trim())); libJsonArea.value=j; libJsonArea.select(); try { navigator.clipboard.writeText(j); showToast('Copied JSON!','success'); } catch (_) {} });
  $('importJsonBtn').addEventListener('click', () => { try { loadSer(JSON.parse(libJsonArea.value)); } catch (_) { showToast('Invalid JSON','danger'); } });

  subbar.addEventListener('click', (ev) => {
    const rb = ev.target.closest('[data-ract]');
    if (rb && window.ChemReact && rb.dataset.ract === 'challenge') { window.ChemReact.toggleChallenge(); return; }
    const qm = ev.target.closest('[data-qmode]');
    if (qm && window.ChemQuiz) { window.ChemQuiz.setGameMode(qm.dataset.qmode); renderSubbar(); return; }
    const qb = ev.target.closest('[data-qact]');
    if (qb && window.ChemQuiz) { if (qb.dataset.qact==='newQ') window.ChemQuiz.start(); else if (qb.dataset.qact==='resetMastery') { window.ChemQuiz.resetMastery(); showToast('Mastery reset','success'); } return; }
    const b = ev.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a==='demoPrev') loadDemo(state.demoIndex-1); else if (a==='demoNext') loadDemo(state.demoIndex+1); else if (a==='demoPlay') startAutoPlayDemo(); else if (a==='demoComplete') autoCompleteDemo();
    else if (a==='newUnlimited') generateUnlimited(state.unlimitedSize); else if (a==='unlimitedComplete') { pushUndo(); clearHint(); state.edges=new Map(); for (const [x,y,o] of state.unlimitedSolution) state.edges.set(edgeKey(x,y),{a:Math.min(x,y),b:Math.max(x,y),order:o,fixed:false}); state.solvedBannerDismissed=false; renderAll(); }
    else if (a==='manualHComplete') { pushUndo(); clearHint(); state.nodes=state.nodes.filter(n=>!n.userPlaced); state.edges=new Map(); for (const [x,y,o] of state.manualHHeavySol) state.edges.set(edgeKey(x,y),{a:Math.min(x,y),b:Math.max(x,y),order:o,fixed:false}); autoFillHydrogensOnBoard(); }
    else if (a==='resetManualH') loadManualH(state.manualHIndex);
    else if (a==='builderEdit') setBuilderSubmode('edit'); else if (a==='builderPlay') setBuilderSubmode('play'); else if (a==='builderClear') loadEmptyBuilder();
    else if (a==='openLib') { hideTutHand(); renderLib(); libraryModal.classList.add('show'); }
    else if (a==='rowPlus') resizeGrid(1,0); else if (a==='rowMinus') resizeGrid(-1,0); else if (a==='colPlus') resizeGrid(0,1); else if (a==='colMinus') resizeGrid(0,-1);
    else if (a==='hint') triggerSmartHint(); else if (a==='reset') { stopAutoPlay(); pushUndo(); clearHint(); resetEdges(true); state.solvedBannerDismissed=false; renderAll(); if (state.mode==='demo' && state.demoIndex===0 && !hasCompletedFirstDemo()) maybeStartFirstDemoGuide(180); }
  });

  subbar.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.id==='demoSelect') loadDemo(Number(t.value));
    else if (t.id==='unlimitedSizeSel') generateUnlimited(t.value);
    else if (t.id==='manualHSelect') loadManualH(Number(t.value));
    else if (t.id==='builderPresetSel' && t.value !== '') { const item = (window.CUSTOM_COMPOUNDS || [])[Number(t.value)]; if (item && window.ChemBuilder) applyBuiltLayout(window.ChemBuilder.buildFromSpec(item.build), item.display || item.iupac); }
    else if (t.id==='quizCatSel' && window.ChemQuiz) window.ChemQuiz.setCategory(t.value);
  });

  bannerActions.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-banner]'); if (!b) return; const a = b.dataset.banner;
    if (a==='nextDemo') loadDemo(state.demoIndex+1); else if (a==='nextUnlimited') generateUnlimited(state.unlimitedSize); else if (a==='nextManualH') loadManualH(state.manualHIndex+1); else if (a==='backEditor') setBuilderSubmode('edit'); else if (a==='dismiss') { state.solvedBannerDismissed=true; hideBanner(); }
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.target && ['INPUT','TEXTAREA','SELECT'].includes(ev.target.tagName)) return;
    if (ev.key==='e'||ev.key==='E') { state.showElements=!state.showElements; renderAll(); }
    else if ((ev.metaKey||ev.ctrlKey) && ev.key.toLowerCase()==='z') { ev.preventDefault(); ev.shiftKey ? doRedo() : doUndo(); }
    else if ((ev.metaKey||ev.ctrlKey) && ev.key.toLowerCase()==='y') { ev.preventDefault(); doRedo(); }
  });

  // Init Modules
  if (window.ChemReact && window.ChemReact.init) {
    window.ChemReact.init({
      openProductInBuilder(spec, name) {
        switchToMode('builder');
        if (window.ChemBuilder) applyBuiltLayout(window.ChemBuilder.buildFromSpec(spec), name);
      }
    });
  }
  if (window.ChemQuiz && window.ChemQuiz.init) {
    window.ChemQuiz.init({ computeCondensedForLayout, showToast });
  }
  if (window.ChemStorage) window.ChemStorage.onChange(syncAccountBadge);

  ensureModeThemeUI();
  applySavedPrefs();
  loadDemo(0);
})();