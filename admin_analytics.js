/**
 * admin_analytics.js v1.2 — Offline-Safe Visit Logger & Hidden 5-Tap Editor Analytics Dashboard
 * Unlock: Tap the VOC brand icon 5 times within 2.5 seconds (or run openEditorAnalytics()).
 * Upgrades in v1.2:
 *  - Compatible with Supabase sb_publishable_... keys (no invalid Bearer JWT header)
 *  - 4.5s timeout + offline/maintenance pending-visit queue + Local Stats fallback
 *  - Accurate iPadOS tablet detection, HTML-escaped usernames & XP/Activity sort toggle
 */
(function (global) {
  'use strict';

  const DEVICE_ID_KEY = 'voc_anon_device_id_v1';
  const SESSION_LOG_KEY = 'voc_visit_logged_v1';
  const LOCAL_VISITS_KEY = 'voc_local_visits_v1';
  const PENDING_VISIT_KEY = 'voc_pending_visit_v1';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getLocalDateStamp() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function isOnline() {
    return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  }

  function getCloud() {
    const cfg = global.ChemStorage && global.ChemStorage.getCloudConfig
      ? global.ChemStorage.getCloudConfig()
      : { supabaseUrl: '', supabaseAnonKey: '' };
    return (cfg.supabaseUrl && cfg.supabaseAnonKey) ? cfg : null;
  }

  function buildHeaders(cfg, extra = {}) {
    if (global.ChemStorage && global.ChemStorage.buildApiHeaders) {
      return global.ChemStorage.buildApiHeaders(extra);
    }
    const h = { apikey: cfg.supabaseAnonKey, ...extra };
    if (String(cfg.supabaseAnonKey || '').startsWith('eyJ')) {
      h.Authorization = `Bearer ${cfg.supabaseAnonKey}`;
    }
    return h;
  }

  async function fetchWithTimeout(url, opts = {}, ms = 4500) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
    try {
      return await fetch(url, ctrl ? { ...opts, signal: ctrl.signal } : opts);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function getDeviceId() {
    try {
      let id = localStorage.getItem(DEVICE_ID_KEY);
      if (!id) {
        id = 'dev_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem(DEVICE_ID_KEY, id);
      }
      return id;
    } catch (_) {
      return 'dev_ephemeral';
    }
  }

  function detectDeviceType() {
    const w = Math.min(window.innerWidth || 1024, screen.width || 1024);
    const ua = navigator.userAgent || '';
    const isModernIPad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    if (isModernIPad || /iPad|Tablet/i.test(ua) || (w >= 640 && w <= 1024 && 'ontouchstart' in window)) return 'tablet';
    if (w < 640 || /Mobi|Android|iPhone/i.test(ua)) return 'phone';
    return 'desktop';
  }

  function isInAppBrowser() {
    return /FBAN|FBAV|Line\/|Instagram/i.test(navigator.userAgent || '');
  }

  async function sendVisitPayload(payload) {
    const cfg = getCloud();
    if (!cfg || !isOnline()) return false;
    try {
      const res = await fetchWithTimeout(`${cfg.supabaseUrl}/rest/v1/app_visits`, {
        method: 'POST',
        headers: buildHeaders(cfg, {
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        }),
        body: JSON.stringify(payload)
      }, 4500);
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function flushPendingVisit() {
    let raw = null;
    try { raw = localStorage.getItem(PENDING_VISIT_KEY); } catch (_) {}
    if (!raw) return;
    try {
      const payload = JSON.parse(raw);
      const ok = await sendVisitPayload(payload);
      if (ok) localStorage.removeItem(PENDING_VISIT_KEY);
    } catch (_) {}
  }

  async function logVisitOncePerSession() {
    let alreadyLogged = false;
    try {
      alreadyLogged = sessionStorage.getItem(SESSION_LOG_KEY) === '1';
      if (!alreadyLogged) {
        sessionStorage.setItem(SESSION_LOG_KEY, '1');
        const localCount = Number(localStorage.getItem(LOCAL_VISITS_KEY) || '0') + 1;
        localStorage.setItem(LOCAL_VISITS_KEY, String(localCount));
      }
    } catch (_) {}

    if (alreadyLogged) {
      flushPendingVisit();
      return;
    }

    const cfg = getCloud();
    if (!cfg) return;
    const payload = {
      device_id: getDeviceId(),
      device_type: detectDeviceType(),
      is_inapp: isInAppBrowser()
    };
    const ok = await sendVisitPayload(payload);
    if (!ok) {
      try { localStorage.setItem(PENDING_VISIT_KEY, JSON.stringify(payload)); } catch (_) {}
    } else {
      try { localStorage.removeItem(PENDING_VISIT_KEY); } catch (_) {}
    }
  }

  /* --- HIDDEN EDITOR ANALYTICS MODAL --- */
  let modalEl = null;
  let cachedAccounts = [];
  let sortMode = 'recent'; // 'recent' | 'xp'

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove('show');
    const pinInp = modalEl.querySelector('#adminPinInput');
    if (pinInp) pinInp.value = '';
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement('div');
    modalEl.id = 'editorAnalyticsModal';
    modalEl.className = 'modal-backdrop';
    modalEl.innerHTML = `
      <div class="modal-card" style="width:min(640px,100%);">
        <div class="card-header">
          <span class="card-title" style="color:var(--amber);">🔐 Editor Analytics Dashboard</span>
          <button type="button" class="btn xs" id="closeAdminModalBtn">✕</button>
        </div>

        <div id="adminLockBox" class="acc-form">
          <div class="hint-text" id="adminCloudHint">Enter your secret Editor Passcode to fetch live visits and student progress.</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <input type="password" id="adminPinInput" class="formula-input" placeholder="Editor Passcode…" autocomplete="off" style="flex:1;min-width:160px;" />
            <button type="button" class="btn primary sm" id="adminUnlockBtn">Unlock</button>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <div id="adminErrMsg" class="hint-text" style="color:#f87171;"></div>
            <button type="button" class="btn xs" id="adminLocalFallbackBtn" style="display:none;">📱 View Local Device Stats</button>
          </div>
        </div>

        <div id="adminDashBody" style="display:none;flex-direction:column;gap:9px;">
          <div class="acc-stat-grid" id="adminSummaryGrid"></div>
          <div class="hint-text" id="adminDeviceBreakdown"></div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <input type="text" id="adminSearchInp" class="formula-input" placeholder="Filter accounts by username…" style="flex:1;min-width:140px;" />
            <button type="button" class="btn xs" id="adminSortBtn">Sort: Recent</button>
            <button type="button" class="btn xs emerald" id="adminRefreshBtn">↻ Refresh</button>
            <button type="button" class="btn xs" id="adminCsvBtn">⬇ CSV</button>
          </div>
          <div class="lib-list" id="adminAccList" style="max-height:42dvh;"></div>
        </div>
      </div>`;
    document.body.appendChild(modalEl);

    modalEl.addEventListener('click', (e) => { if (e.target === modalEl) closeModal(); });
    modalEl.querySelector('#closeAdminModalBtn').addEventListener('click', closeModal);
    modalEl.querySelector('#adminUnlockBtn').addEventListener('click', fetchAndRender);
    modalEl.querySelector('#adminPinInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') fetchAndRender(); });
    modalEl.querySelector('#adminRefreshBtn').addEventListener('click', fetchAndRender);
    modalEl.querySelector('#adminLocalFallbackBtn').addEventListener('click', () => showLocalPreview('Offline / Cloud Maintenance — showing this device only.'));
    modalEl.querySelector('#adminSearchInp').addEventListener('input', renderAccountRows);
    modalEl.querySelector('#adminSortBtn').addEventListener('click', () => {
      sortMode = sortMode === 'recent' ? 'xp' : 'recent';
      modalEl.querySelector('#adminSortBtn').textContent = sortMode === 'xp' ? 'Sort: Top XP' : 'Sort: Recent';
      renderAccountRows();
    });
    modalEl.querySelector('#adminCsvBtn').addEventListener('click', exportCSV);
    return modalEl;
  }

  function renderAccountRows() {
    const listEl = modalEl.querySelector('#adminAccList');
    const q = (modalEl.querySelector('#adminSearchInp').value || '').trim().toLowerCase();
    const rows = cachedAccounts
      .filter((a) => !q || String(a.username || '').toLowerCase().includes(q))
      .slice()
      .sort((a, b) => sortMode === 'xp'
        ? (Number(b.xp) || 0) - (Number(a.xp) || 0)
        : new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());

    if (!rows.length) {
      listEl.innerHTML = `<div class="hint-text" style="text-align:center;padding:12px;">No registered accounts found.</div>`;
      return;
    }
    listEl.innerHTML = rows.map((a) => {
      const seen = a.updated_at ? new Date(a.updated_at).toLocaleDateString() : 'Local';
      const unlim = (a.solves && a.solves.unlimited) || 0;
      const manh = (a.solves && a.solves.manualh) || 0;
      return `<div class="lib-item">
        <div class="lib-meta">
          <span class="lib-title">👤 ${escapeHtml(a.username)} <span style="color:#10b981;font-family:var(--font-mono);font-size:11.5px;">• ${Number(a.xp) || 0} XP</span></span>
          <span class="lib-sub">Disc: ${Number(a.discoveries) || 0} • Demos: ${Number(a.demos) || 0} • Unlim: ${unlim} • ManH: ${manh} • Quiz: ${Number(a.mastered) || 0}</span>
        </div>
        <span class="hint-text" style="font-size:10px;white-space:nowrap;">${escapeHtml(seen)}</span>
      </div>`;
    }).join('');
  }

  function renderDashboard(stats, isLocalPreview, localNote) {
    modalEl.querySelector('#adminLockBox').style.display = 'none';
    modalEl.querySelector('#adminDashBody').style.display = 'flex';
    const accs = Array.isArray(stats.accounts) ? stats.accounts : [];
    cachedAccounts = accs;

    modalEl.querySelector('#adminSummaryGrid').innerHTML = `
      <div class="acc-stat-pill"><b>${stats.total_visits ?? 0}</b><span>Total Visits</span></div>
      <div class="acc-stat-pill"><b>${stats.unique_devices ?? 0}</b><span>Unique Devices</span></div>
      <div class="acc-stat-pill"><b>${stats.visits_today ?? 0}</b><span>Visits Today</span></div>
      <div class="acc-stat-pill"><b>${accs.length}</b><span>Accounts</span></div>
      <div class="acc-stat-pill"><b>${accs.reduce((s, a) => s + (Number(a.xp) || 0), 0)}</b><span>Total Class XP</span></div>
      <div class="acc-stat-pill"><b>${isLocalPreview ? 'Local' : 'Cloud'}</b><span>Data Source</span></div>`;

    const d = stats.devices || {};
    modalEl.querySelector('#adminDeviceBreakdown').textContent = isLocalPreview
      ? `⚠️ ${localNote || 'Showing this device only.'}`
      : `Devices: 📱 Phone (${d.phone || 0}) • 📲 Tablet (${d.tablet || 0}) • 💻 Desktop (${d.desktop || 0})`;

    renderAccountRows();
  }

  function showLocalPreview(note) {
    const localAccs = (global.ChemStorage && global.ChemStorage.listLocalAccounts)
      ? global.ChemStorage.listLocalAccounts().map((a) => ({ username: a.username, xp: a.xp, discoveries: a.discoveries }))
      : [];
    let lv = 1;
    try { lv = Number(localStorage.getItem(LOCAL_VISITS_KEY) || '1'); } catch (_) {}
    renderDashboard({ total_visits: lv, unique_devices: 1, visits_today: lv, devices: {}, accounts: localAccs }, true, note);
  }

  async function fetchAndRender() {
    const errEl = modalEl.querySelector('#adminErrMsg');
    const fbBtn = modalEl.querySelector('#adminLocalFallbackBtn');
    errEl.textContent = '';
    if (fbBtn) fbBtn.style.display = 'none';
    const cfg = getCloud();

    if (!cfg) {
      showLocalPreview('Supabase not configured yet — showing this device only.');
      return;
    }

    if (!isOnline()) {
      errEl.style.color = '#f59e0b';
      errEl.textContent = 'Device is offline — live cloud analytics unavailable.';
      if (fbBtn) fbBtn.style.display = 'inline-flex';
      return;
    }

    const passcode = (modalEl.querySelector('#adminPinInput').value || '').trim();
    if (!passcode) {
      errEl.style.color = '#f87171';
      errEl.textContent = 'Enter your editor passcode.';
      return;
    }

    errEl.style.color = 'var(--accent)';
    errEl.textContent = 'Fetching live analytics…';
    try {
      const res = await fetchWithTimeout(`${cfg.supabaseUrl}/rest/v1/rpc/get_editor_analytics`, {
        method: 'POST',
        headers: buildHeaders(cfg, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ passcode })
      }, 4500);

      if (res.status >= 500) {
        errEl.style.color = '#f59e0b';
        errEl.textContent = 'Supabase is currently in maintenance — try again shortly.';
        if (fbBtn) fbBtn.style.display = 'inline-flex';
        return;
      }

      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        errEl.style.color = '#f87171';
        errEl.textContent = (json && json.msg) || `Access denied (HTTP ${res.status}).`;
        return;
      }
      errEl.textContent = '';
      renderDashboard(json, false);
    } catch (_) {
      errEl.style.color = '#f59e0b';
      errEl.textContent = 'Connection timed out or Supabase is busy.';
      if (fbBtn) fbBtn.style.display = 'inline-flex';
    }
  }

  function exportCSV() {
    if (!cachedAccounts.length) return;
    const header = 'Username,XP,Discoveries,Demos,Challenges,QuizMastered,SavedMolecules,LastActive\n';
    const body = cachedAccounts.map((a) =>
      `"${String(a.username || '').replace(/"/g, '""')}",${a.xp || 0},${a.discoveries || 0},${a.demos || 0},${a.challenges || 0},${a.mastered || 0},${a.saved || 0},"${a.updated_at || ''}"`
    ).join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `valence_analytics_${getLocalDateStamp()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openEditorAnalytics() {
    const m = ensureModal();
    const cfg = getCloud();
    m.querySelector('#adminErrMsg').textContent = '';
    const fbBtn = m.querySelector('#adminLocalFallbackBtn');
    if (fbBtn) fbBtn.style.display = isOnline() ? 'none' : 'inline-flex';
    m.querySelector('#adminLockBox').style.display = 'flex';
    m.querySelector('#adminDashBody').style.display = 'none';
    m.querySelector('#adminCloudHint').textContent = cfg
      ? (isOnline() ? 'Enter your secret Editor Passcode to load live Supabase analytics.' : 'You are currently offline — view local device stats below or reconnect.')
      : 'Supabase not connected yet — showing this device’s local stats.';
    m.classList.add('show');
    if (!cfg) showLocalPreview('Supabase not configured yet — showing this device only.');
    else if (isOnline()) setTimeout(() => m.querySelector('#adminPinInput').focus(), 40);
  }

  function bindFiveTapUnlock() {
    const icon = document.querySelector('.brand-icon');
    if (!icon || icon.dataset.adminBound) return;
    icon.dataset.adminBound = '1';
    let taps = 0, timer = null;
    icon.style.cursor = 'pointer';
    icon.addEventListener('click', () => {
      taps++;
      clearTimeout(timer);
      if (taps >= 5) {
        taps = 0;
        openEditorAnalytics();
        return;
      }
      timer = setTimeout(() => { taps = 0; }, 2500);
    });
  }

  function boot() {
    logVisitOncePerSession();
    bindFiveTapUnlock();
    window.addEventListener('online', flushPendingVisit);
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();

  global.openEditorAnalytics = openEditorAnalytics;
  global.ChemAdmin = { open: openEditorAnalytics, version: '1.2.0' };
})(typeof window !== 'undefined' ? window : globalThis);