/**
 * subj_router.js v1.0 — Central Subject Switcher & Screen Registry
 * Coordinates Organic Lab + all General/Pre-Organic Chemistry modules cleanly.
 * Features:
 *  - Deterministic ordered tab bar (no setTimeout race conditions)
 *  - Automatically pauses 3D rendering when viewing General Chemistry subjects
 *  - Auto-refreshes active subject SVGs when Paper/Dark theme toggles
 *  - Cross-module helper: ChemSubjects.openInOrganicBuilder(query)
 */
(function(global) {
  'use strict';
  
  const registry = new Map();
  let activeId = 'organic';
  let barEl = null;
  let pillsEl = null;
  let mounted = false;
  
  const ORGANIC_IDS = ['subbar', 'stampBar', 'mainWorkspace', 'reactScreen', 'quizScreen'];
  
  function getOrganicEls() {
    const out = [];
    const modeTabs = document.querySelector('.mode-tabs');
    if (modeTabs) out.push(modeTabs);
    for (const id of ORGANIC_IDS) {
      const el = document.getElementById(id);
      if (el) out.push(el);
    }
    return out;
  }
  
  function ensureBar() {
    if (mounted && barEl && pillsEl) return true;
    const shell = document.querySelector('.app-shell');
    const topbar = document.querySelector('.topbar');
    if (!shell || !topbar) return false;
    
    barEl = shell.querySelector('.subject-bar');
    if (!barEl) {
      barEl = document.createElement('nav');
      barEl.className = 'subject-bar';
      barEl.setAttribute('aria-label', 'Chemistry Curriculum Subjects');
      barEl.innerHTML = `<div class="subject-pills"></div>`;
      shell.insertBefore(barEl, topbar);
    }
    pillsEl = barEl.querySelector('.subject-pills');
    if (!pillsEl) {
      pillsEl = document.createElement('div');
      pillsEl.className = 'subject-pills';
      barEl.prepend(pillsEl);
    }
    
    if (!barEl.dataset.routerBound) {
      barEl.dataset.routerBound = '1';
      barEl.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-subj]');
        if (btn && btn.dataset.subj) switchTo(btn.dataset.subj);
      });
    }
    
    // Re-render active subject SVGs immediately whenever Dark <-> Paper theme toggles
    if (typeof MutationObserver !== 'undefined' && !document.body.dataset.subjThemeObs) {
      document.body.dataset.subjThemeObs = '1';
      new MutationObserver(() => {
        if (activeId !== 'organic') refreshActive();
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    
    mounted = true;
    return true;
  }
  
  function renderPills() {
    if (!ensureBar()) return;
    const items = [...registry.values()].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    pillsEl.innerHTML = items.map((s) => `
      <button type="button" class="subj-btn ${s.id === activeId ? 'active' : ''}" data-subj="${s.id}" title="${s.title || s.label}">
        ${s.icon || '🧪'} ${s.label}${s.th ? ` <span class="th-lbl">${s.th}</span>` : ''}
      </button>`).join('');
  }
  
  function register(cfg) {
    if (!cfg || !cfg.id) return null;
    const shell = document.querySelector('.app-shell');
    let screenEl = cfg.screenEl || null;
    
    if (!screenEl && cfg.id !== 'organic' && shell) {
      screenEl = document.getElementById(cfg.screenId || `subjScreen_${cfg.id}`);
      if (!screenEl) {
        screenEl = document.createElement('section');
        screenEl.id = cfg.screenId || `subjScreen_${cfg.id}`;
        screenEl.className = 'genchem-screen';
        shell.appendChild(screenEl);
      }
    }
    
    const entry = {
      id: cfg.id,
      order: cfg.order ?? 50,
      icon: cfg.icon || '🧪',
      label: cfg.label || cfg.id,
      th: cfg.th || '',
      title: cfg.title || cfg.label || cfg.id,
      screenEl,
      render: typeof cfg.render === 'function' ? cfg.render : null,
      onHide: typeof cfg.onHide === 'function' ? cfg.onHide : null
    };
    
    registry.set(cfg.id, entry);
    if (mounted) renderPills();
    return screenEl;
  }
  
  function switchTo(id) {
    if (!registry.has(id)) return false;
    const prev = registry.get(activeId);
    if (prev && prev.onHide && activeId !== id) {
      try { prev.onHide(); } catch (_) {}
    }
    
    activeId = id;
    const isOrg = id === 'organic';
    
    // Toggle Organic Lab workspace vs. General Chemistry screens
    for (const el of getOrganicEls()) {
      if (!isOrg) {
        if (el.dataset.prevDisp === undefined) el.dataset.prevDisp = el.style.display;
        el.style.display = 'none';
      } else {
        el.style.display = el.dataset.prevDisp !== undefined ? el.dataset.prevDisp : '';
        delete el.dataset.prevDisp;
      }
    }
    
    for (const entry of registry.values()) {
      if (entry.screenEl) entry.screenEl.classList.toggle('show', entry.id === id);
    }
    
    if (global.ChemApp && global.ChemApp.setOrganicVisible) {
      global.ChemApp.setOrganicVisible(isOrg);
    }
    
    renderPills();
    
    if (isOrg) {
      if (global.ChemApp && global.ChemApp.renderAll) global.ChemApp.renderAll();
    } else {
      const cur = registry.get(id);
      if (cur && cur.render) cur.render();
    }
    return true;
  }
  
  function refreshActive() {
    const cur = registry.get(activeId);
    if (cur && cur.render && activeId !== 'organic') cur.render();
  }
  
  function openInOrganicBuilder(nameOrSpec) {
    switchTo('organic');
    if (global.ChemApp && global.ChemApp.switchToMode) {
      global.ChemApp.switchToMode('builder');
      if (nameOrSpec && global.ChemBuilder) {
        const lay = global.ChemBuilder.buildFromName(nameOrSpec) || global.ChemBuilder.buildFromSpec(nameOrSpec);
        if (lay) global.ChemApp.applyBuiltLayout(lay, nameOrSpec);
      }
    }
  }
  
  // Register flagship Organic Lab tab first
  registry.set('organic', {
    id: 'organic',
    order: 0,
    icon: '🧪',
    label: 'Organic Lab',
    th: 'เคมีอินทรีย์',
    title: 'Valence Organic Chemistry Lab',
    screenEl: null,
    render: null
  });
  
  function boot() {
    ensureBar();
    // Attach screens for any subjects that registered before DOMContentLoaded
    const shell = document.querySelector('.app-shell');
    if (shell) {
      for (const entry of registry.values()) {
        if (entry.id !== 'organic' && !entry.screenEl) {
          const sec = document.createElement('section');
          sec.id = `subjScreen_${entry.id}`;
          sec.className = 'genchem-screen';
          shell.appendChild(sec);
          entry.screenEl = sec;
        }
      }
    }
    renderPills();
  }
  
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  
  global.ChemSubjects = {
    register,
    switchTo,
    refreshActive,
    openInOrganicBuilder,
    getActive: () => activeId,
    list: () => [...registry.values()].sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    version: '1.0.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);