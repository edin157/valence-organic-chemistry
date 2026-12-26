/**
 * ui_sidebar.js v1.0 — Unified ☰ Slide-Out Sidebar (Play / Codex / Settings / Account)
 * & Tucked ⓘ Info Popover Engine for Valence Chemistry Lab.
 * Keeps all existing app.js / ChemSubjects / ChemStorage hooks 100% intact.
 */
(function (global) {
  'use strict';

  const ORGANIC_MODES = [
    { id: 'demo',      icon: '🎓', label: 'Demo',      th: 'สาธิต',    desc: 'Guided step-by-step bonding lessons' },
    { id: 'unlimited', icon: '∞',  label: 'Unlimited', th: 'สุ่ม',     desc: 'Endless topic-based puzzle generator' },
    { id: 'manualh',   icon: '🧪', label: 'Manual H',  th: 'เติม H',   desc: 'Place Hydrogens & complete valences' },
    { id: 'builder',   icon: '🛠️', label: 'Builder',   th: 'สร้างสาร', desc: 'Draw, scan, type formulas & 3D view' },
    { id: 'react',     icon: '⚗️', label: 'React',     th: 'ปฏิกิริยา', desc: 'Mix reagents & discover organic reactions' },
    { id: 'quiz',      icon: '🎯', label: 'Quiz',      th: 'แบบทดสอบ', desc: 'Adaptive drills, 60s Sprint & 3-Hearts' }
  ];

  let drawerEl = null, backdropEl = null, bodyEl = null, topbarTitleEl = null, infoPopEl = null;
  let activeTab = 'play'; // 'play' | 'codex' | 'settings' | 'account'

  /* =========================================================================
   * 1. TUCKED ⓘ INFO POPOVER ENGINE (Used by VSEPR, Moles, Acid-Base, IMF)
   * ========================================================================= */
  function ensureInfoPop() {
    if (infoPopEl) return infoPopEl;
    infoPopEl = document.createElement('div');
    infoPopEl.id = 'vhInfoPopover';
    infoPopEl.className = 'vh-info-pop';
    infoPopEl.innerHTML = `
      <div class="vh-info-head">
        <span id="vhInfoTitle">Info</span>
        <button type="button" class="btn xs" id="vhInfoClose">✕</button>
      </div>
      <div id="vhInfoBody" class="vh-info-body"></div>`;
    document.body.appendChild(infoPopEl);
    infoPopEl.querySelector('#vhInfoClose').addEventListener('click', hideInfoPop);
    document.addEventListener('pointerdown', (ev) => {
      if (!infoPopEl.classList.contains('show')) return;
      if (infoPopEl.contains(ev.target) || ev.target.closest('.vh-info-btn')) return;
      hideInfoPop();
    });
    return infoPopEl;
  }

  function showInfoPop(anchorEl, title, html) {
    const pop = ensureInfoPop();
    pop.querySelector('#vhInfoTitle').textContent = title || 'Explanation';
    pop.querySelector('#vhInfoBody').innerHTML = html || '';
    pop.classList.add('show');
    if (anchorEl && anchorEl.getBoundingClientRect) {
      const r = anchorEl.getBoundingClientRect();
      const pw = Math.min(320, window.innerWidth - 24);
      const left = Math.max(12, Math.min(window.innerWidth - pw - 12, r.left - pw + 28));
      const top = Math.min(window.innerHeight - 180, r.bottom + 8);
      pop.style.width = `${pw}px`;
      pop.style.left = `${left}px`;
      pop.style.top = `${Math.max(12, top)}px`;
    }
  }

  function hideInfoPop() {
    if (infoPopEl) infoPopEl.classList.remove('show');
  }

  /* =========================================================================
   * 2. SLIDE-OUT SIDEBAR DRAWER (☰)
   * ========================================================================= */
  function openDrawer(tab) {
    if (tab) activeTab = tab;
    if (!drawerEl) buildDrawer();
    renderDrawerContent();
    backdropEl.classList.add('show');
    drawerEl.classList.add('show');
    document.body.classList.add('sidebar-open');
  }

  function closeDrawer() {
    if (backdropEl) backdropEl.classList.remove('show');
    if (drawerEl) drawerEl.classList.remove('show');
    document.body.classList.remove('sidebar-open');
  }

  function buildDrawer() {
    backdropEl = document.createElement('div');
    backdropEl.className = 'vh-drawer-backdrop';
    backdropEl.addEventListener('click', closeDrawer);

    drawerEl = document.createElement('aside');
    drawerEl.id = 'vhSidebarDrawer';
    drawerEl.className = 'vh-drawer';
    drawerEl.setAttribute('aria-label', 'Main Navigation Drawer');
    drawerEl.innerHTML = `
      <div class="vh-drawer-head">
        <div style="display:flex;align-items:center;gap:8px;">
          <div class="brand-icon" style="width:30px;height:30px;font-size:11px;">VOC</div>
          <div>
            <div style="font-weight:800;font-size:14px;">Valence Lab</div>
            <div class="hint-text" style="font-size:10px;">Offline Chemistry Studio</div>
          </div>
        </div>
        <button type="button" class="btn xs" id="vhDrawerClose">✕</button>
      </div>
      <div class="vh-drawer-tabs" id="vhDrawerTabs">
        <button type="button" class="vh-dtab active" data-dtab="play">🎮 Play</button>
        <button type="button" class="vh-dtab" data-dtab="codex">📖 Codex</button>
        <button type="button" class="vh-dtab" data-dtab="settings">⚙️ Settings</button>
        <button type="button" class="vh-dtab" data-dtab="account">👤 Account</button>
      </div>
      <div class="vh-drawer-body" id="vhDrawerBody"></div>`;

    document.body.appendChild(backdropEl);
    document.body.appendChild(drawerEl);
    bodyEl = drawerEl.querySelector('#vhDrawerBody');

    drawerEl.querySelector('#vhDrawerClose').addEventListener('click', closeDrawer);
    drawerEl.querySelector('#vhDrawerTabs').addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-dtab]');
      if (!btn) return;
      activeTab = btn.dataset.dtab;
      renderDrawerContent();
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { closeDrawer(); hideInfoPop(); }
    });
  }

  function renderDrawerContent() {
    if (!drawerEl || !bodyEl) return;
    drawerEl.querySelectorAll('.vh-dtab').forEach((b) => b.classList.toggle('active', b.dataset.dtab === activeTab));

    const curSubj = global.ChemSubjects ? global.ChemSubjects.getActive() : 'organic';
    const curMode = document.body.dataset.mode || 'demo';

    if (activeTab === 'play') {
      const subjects = global.ChemSubjects ? global.ChemSubjects.list().filter((s) => s.id !== 'organic') : [];
      const modeCards = ORGANIC_MODES.map((m) => {
        const isAct = curSubj === 'organic' && curMode === m.id;
        return `<button type="button" class="vh-nav-item ${isAct ? 'active' : ''}" data-pickmode="${m.id}">
          <span class="vh-nav-ic">${m.icon}</span>
          <span class="vh-nav-txt"><b>${m.label} <span class="th-lbl">${m.th}</span></b><small>${m.desc}</small></span>
        </button>`;
      }).join('');

      const subjCards = subjects.map((s) => {
        const isAct = curSubj === s.id;
        const stars = global.ChemSubjects ? global.ChemSubjects.getStars(s.id) : 0;
        const starStr = '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
        return `<button type="button" class="vh-nav-item ${isAct ? 'active' : ''}" data-picksubj="${s.id}">
          <span class="vh-nav-ic">${s.icon}</span>
          <span class="vh-nav-txt"><b>${s.label} <span class="th-lbl">${s.th}</span></b><small style="color:#fbbf24;">${starStr}</small></span>
        </button>`;
      }).join('');

      bodyEl.innerHTML = `
        <div class="vh-sec-lbl">🧪 Organic Chemistry Lab</div>
        <div class="vh-nav-list">${modeCards}</div>
        <div class="vh-sec-lbl" style="margin-top:12px;">⚛️ Pre-Organic Foundations (All Unlocked)</div>
        <div class="vh-nav-list">${subjCards}</div>
        <div class="vh-sec-lbl" style="margin-top:12px;">🚀 Smart Tools</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn sm emerald" style="flex:1;justify-content:center;" id="vhSideWeakBtn">🎯 Fix Weak Spots</button>
          <button type="button" class="btn sm purple" style="flex:1;justify-content:center;" id="vhSideLabBtn">🔬 Lab Pro</button>
        </div>`;

      bodyEl.querySelectorAll('[data-pickmode]').forEach((b) => {
        b.addEventListener('click', () => {
          if (global.ChemSubjects) global.ChemSubjects.switchTo('organic');
          if (global.ChemApp && global.ChemApp.switchToMode) global.ChemApp.switchToMode(b.dataset.pickmode);
          updateCompactHeader();
          closeDrawer();
        });
      });
      bodyEl.querySelectorAll('[data-picksubj]').forEach((b) => {
        b.addEventListener('click', () => {
          if (global.ChemSubjects) global.ChemSubjects.switchTo(b.dataset.picksubj);
          updateCompactHeader();
          closeDrawer();
        });
      });
      bodyEl.querySelector('#vhSideWeakBtn')?.addEventListener('click', () => {
        closeDrawer();
        global.ChemSubjects && global.ChemSubjects.launchWeakSpotDrill();
      });
      bodyEl.querySelector('#vhSideLabBtn')?.addEventListener('click', () => {
        closeDrawer();
        global.ChemSubjects && global.ChemSubjects.openLabBenchModal();
      });
    } else if (activeTab === 'codex') {
      const st = global.ChemStorage ? global.ChemStorage.getStatus() : null;
      const pr = (st && st.progress) || { xp: 0, level: 1, rankTitle: 'Lab Apprentice', nextXp: 80, pct: 0, demosDone: 0, solves: {} };
      const stats = (st && st.stats) || { discoveredCount: 0, masteryCount: 0, savedCount: 0 };

      bodyEl.innerHTML = `
        <div class="acc-status-box">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <b>Lv.${pr.level} ${pr.rankTitle}</b>
            <span style="font-family:var(--font-mono);color:#10b981;font-weight:800;">${pr.xp}/${pr.nextXp} XP</span>
          </div>
          <div class="acc-xp-bar"><div class="acc-xp-fill" style="width:${pr.pct}%;"></div></div>
          <div class="acc-stat-grid">
            <div class="acc-stat-pill"><b>${stats.discoveredCount}</b><span>Discovered</span></div>
            <div class="acc-stat-pill"><b>${stats.masteryCount}</b><span>Mastered</span></div>
            <div class="acc-stat-pill"><b>${stats.savedCount}</b><span>Saved</span></div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:7px;margin-top:8px;">
          <button type="button" class="btn sm emerald" id="vhOpenDexSide" style="justify-content:center;">📖 Open ChemDex Encyclopedia</button>
          <button type="button" class="btn sm amber" id="vhOpenDailySide" style="justify-content:center;">🔥 Daily Streak &amp; Missions</button>
          <button type="button" class="btn sm primary" id="vhOpenWeakSide" style="justify-content:center;">🎯 Fix My Weak Spots</button>
        </div>`;

      bodyEl.querySelector('#vhOpenDexSide')?.addEventListener('click', () => {
        closeDrawer();
        document.getElementById('openChemDexBtn')?.click();
      });
      bodyEl.querySelector('#vhOpenDailySide')?.addEventListener('click', () => {
        closeDrawer();
        global.ChemSubjects && global.ChemSubjects.openDailyModal();
      });
      bodyEl.querySelector('#vhOpenWeakSide')?.addEventListener('click', () => {
        closeDrawer();
        global.ChemSubjects && global.ChemSubjects.launchWeakSpotDrill();
      });
    } else if (activeTab === 'settings') {
      const isPaper = document.body.classList.contains('paper-theme');
      const isTH = document.body.classList.contains('show-th');
      const lpActive = document.getElementById('toggleLPBtn')?.classList.contains('active');
      const dispTxt = document.getElementById('toggleDisplayBtn')?.textContent || 'El ⇄ 4,3,2,1';
      const canInstall = document.getElementById('installAppBtn')?.style.display !== 'none';

      bodyEl.innerHTML = `
        <div class="vh-sec-lbl">🎨 Appearance &amp; Language</div>
        <div class="vh-set-list">
          <div class="vh-set-row">
            <span>Theme (Dark / Paper)</span>
            <button type="button" class="btn xs primary" id="vhSetTheme">${isPaper ? '🌙 Dark' : '☀️ Paper'}</button>
          </div>
          <div class="vh-set-row">
            <span>Bilingual Thai (EN/ไทย)</span>
            <button type="button" class="btn xs ${isTH ? 'emerald active' : ''}" id="vhSetLang">${isTH ? 'ON (EN/ไทย)' : 'OFF (EN)'}</button>
          </div>
          <div class="vh-set-row">
            <span>Show Lone Pairs (•• LP)</span>
            <button type="button" class="btn xs ${lpActive ? 'active' : ''}" id="vhSetLP">${lpActive ? 'ON' : 'OFF'}</button>
          </div>
          <div class="vh-set-row">
            <span>Atom Labels</span>
            <button type="button" class="btn xs" id="vhSetDisp">${dispTxt}</button>
          </div>
          ${canInstall ? `<div class="vh-set-row"><span>Offline App</span><button type="button" class="btn xs emerald" id="vhSetInstall">⬇ Install PWA</button></div>` : ''}
        </div>
        <div class="vh-sec-lbl" style="margin-top:12px;">🎓 Tutorials</div>
        <button type="button" class="btn sm purple" id="vhReplayTutBtn" style="width:100%;justify-content:center;">🖐️ Replay First-Time Hand Guides</button>`;

      bodyEl.querySelector('#vhSetTheme')?.addEventListener('click', () => { document.getElementById('toggleThemeBtn')?.click(); renderDrawerContent(); });
      bodyEl.querySelector('#vhSetLang')?.addEventListener('click', () => { document.getElementById('toggleLangBtn')?.click(); renderDrawerContent(); });
      bodyEl.querySelector('#vhSetLP')?.addEventListener('click', () => { document.getElementById('toggleLPBtn')?.click(); renderDrawerContent(); });
      bodyEl.querySelector('#vhSetDisp')?.addEventListener('click', () => { document.getElementById('toggleDisplayBtn')?.click(); renderDrawerContent(); });
      bodyEl.querySelector('#vhSetInstall')?.addEventListener('click', () => { closeDrawer(); document.getElementById('installAppBtn')?.click(); });
      bodyEl.querySelector('#vhReplayTutBtn')?.addEventListener('click', () => {
        closeDrawer();
        if (global.TutorialHand && global.TutorialHand.resetAllTutorials) global.TutorialHand.resetAllTutorials();
        if (global.ChemApp && global.ChemApp.showToast) global.ChemApp.showToast('🖐️ Tutorials reset! Switch modes or reload to see guides.', 'success');
      });
    } else {
      const st = global.ChemStorage ? global.ChemStorage.getStatus() : { username: 'Guest', mode: 'guest', cloudStatus: 'Offline' };
      bodyEl.innerHTML = `
        <div class="acc-status-box">
          <div><b>👤 ${st.username}</b></div>
          <div class="hint-text">${st.mode === 'account' ? 'Registered Account' : 'Guest Mode (This Device)'} • ${st.cloudStatus}</div>
        </div>
        <button type="button" class="btn sm primary" id="vhOpenFullAccBtn" style="width:100%;justify-content:center;margin-top:8px;">
          🔐 Manage Account, Email &amp; Sync Code
        </button>`;
      bodyEl.querySelector('#vhOpenFullAccBtn')?.addEventListener('click', () => {
        closeDrawer();
        document.getElementById('openAccountBtn')?.click();
      });
    }
  }

  /* =========================================================================
   * 3. COMPACT SINGLE-ROW TOPBAR HEADER
   * ========================================================================= */
  function updateCompactHeader() {
    if (!topbarTitleEl) return;
    const curSubj = global.ChemSubjects ? global.ChemSubjects.getActive() : 'organic';
    if (curSubj === 'organic') {
      const m = ORGANIC_MODES.find((x) => x.id === (document.body.dataset.mode || 'demo')) || ORGANIC_MODES[0];
      topbarTitleEl.innerHTML = `🧪 Organic Lab <span class="vh-crumb-sep">›</span> <b>${m.icon} ${m.label}</b>`;
    } else {
      const s = global.ChemSubjects.list().find((x) => x.id === curSubj);
      topbarTitleEl.innerHTML = s ? `${s.icon} <b>${s.label}</b>` : 'Valence Lab';
    }
  }

  function mountCompactTopbar() {
    const shell = document.querySelector('.app-shell');
    if (!shell || document.getElementById('vhCompactBar')) return;

    const bar = document.createElement('header');
    bar.id = 'vhCompactBar';
    bar.className = 'vh-compact-bar';
    bar.innerHTML = `
      <div class="vh-cb-left">
        <button type="button" id="vhMenuBtn" class="btn sm primary vh-menu-btn" aria-label="Open Menu">☰</button>
        <div id="vhActiveTitle" class="vh-active-title">🧪 Organic Lab › <b>🎓 Demo</b></div>
      </div>
      <div class="vh-cb-right">
        <button type="button" id="vhTopStreakBtn" class="btn xs amber" title="Daily Streak">🔥</button>
        <button type="button" id="vhTopLabBtn" class="btn xs purple" title="Pro Lab-Bench">🔬 Lab</button>
        <button type="button" id="vhTopHelpBtn" class="btn xs" title="Mode Guide">?</button>
      </div>`;

    shell.prepend(bar);
    topbarTitleEl = bar.querySelector('#vhActiveTitle');
    document.body.classList.add('has-sidebar-nav');

    bar.querySelector('#vhMenuBtn').addEventListener('click', () => openDrawer('play'));
    bar.querySelector('#vhTopStreakBtn').addEventListener('click', () => global.ChemSubjects && global.ChemSubjects.openDailyModal());
    bar.querySelector('#vhTopLabBtn').addEventListener('click', () => global.ChemSubjects && global.ChemSubjects.openLabBenchModal());
    bar.querySelector('#vhTopHelpBtn').addEventListener('click', () => global.ChemApp && global.ChemApp.openModeHelp && global.ChemApp.openModeHelp());

    // Keep header breadcrumb synced when mode or subject changes
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(updateCompactHeader).observe(document.body, {
        attributes: true, attributeFilter: ['data-mode', 'data-subject']
      });
    }
    updateCompactHeader();
  }

  function boot() {
    mountCompactTopbar();
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();

  global.ChemSidebar = { open: openDrawer, close: closeDrawer, refreshHeader: updateCompactHeader, version: '1.0.0' };
  global.ChemInfoPop = { show: showInfoPop, hide: hideInfoPop };
})(typeof window !== 'undefined' ? window : globalThis);