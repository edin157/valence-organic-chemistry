/**
 * admin_analytics.js v1.0 — Anonymous Visit Logger & Hidden 5-Tap Editor Analytics Dashboard
 * Unlock: Tap the VOC brand icon 5 times within 2.5 seconds (or run openEditorAnalytics()).
 * Uses Supabase RPC get_editor_analytics(passcode) — zero admin keys stored in client JS.
 */
(function (global) {
  'use strict';

  const DEVICE_ID_KEY = 'voc_anon_device_id_v1';
  const SESSION_LOG_KEY = 'voc_visit_logged_v1';
  const LOCAL_VISITS_KEY = 'voc_local_visits_v1';

  function getCloud() {
    const cfg = global.ChemStorage && global.ChemStorage.getCloudConfig
      ? global.ChemStorage.getCloudConfig()
      : { supabaseUrl: '', supabaseAnonKey: '' };
    return (cfg.supabaseUrl && cfg.supabaseAnonKey) ? cfg : null;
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
    if (/iPad|Tablet/i.test(ua) || (w >= 640 && w <= 1024 && 'ontouchstart' in window)) return 'tablet';
    if (w < 640 || /Mobi|Android|iPhone/i.test(ua)) return 'phone';
    return 'desktop';
  }

  function isInAppBrowser() {
    return /FBAN|FBAV|Line\/|Instagram/i.test(navigator.userAgent || '');
  }

  async function logVisitOncePerSession() {
    try {
      if (sessionStorage.getItem(SESSION_LOG_KEY) === '1') return;
      sessionStorage.setItem(SESSION_LOG_KEY, '1');
      const localCount = Number(localStorage.getItem(LOCAL_VISITS_KEY) || '0') + 1;
      localStorage.setItem(LOCAL_VISITS_KEY, String(localCount));
    } catch (_) {}

    const cfg = getCloud();
    if (!cfg) return;
    try {
      await fetch(`${cfg.supabaseUrl}/rest/v1/app_visits`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': cfg.supabaseAnonKey,
          'Authorization': `Bearer ${cfg.supabaseAnonKey}`,
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify({
          device_id: getDeviceId(),
          device_type: detectDeviceType(),
          is_inapp: isInAppBrowser()
        })
      });
    } catch (_) {}
  }

  /* --- HIDDEN EDITOR ANALYTICS MODAL --- */
  let modalEl = null;
  let cachedAccounts = [];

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
          <div style="display:flex;gap:6px;">
            <input type="password" id="adminPinInput" class="formula-input" placeholder="Editor Passcode…" autocomplete="off" />
            <button type="button" class="btn primary sm" id="adminUnlockBtn">Unlock</button>
          </div>
          <div id="adminErrMsg" class="hint-text" style="color:#f87171;"></div>
        </div>

        <div id="adminDashBody" style="display:none;flex-direction:column;gap:9px;">
          <div class="acc-stat-grid" id="adminSummaryGrid"></div>
          <div class="hint-text" id="adminDeviceBreakdown"></div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <input type="text" id="adminSearchInp" class="formula-input" placeholder="Filter accounts by username…" style="flex:1;" />
            <button type="button" class="btn xs emerald" id="adminRefreshBtn">↻ Refresh</button>
            <button type="button" class="btn xs" id="adminCsvBtn">⬇ Export CSV</button>
          </div>
          <div class="lib-list" id="adminAccList" style="max-height:42dvh;"></div>
        </div>
      </div>`;
    document.body.appendChild(modalEl);

    modalEl.addEventListener('click', (e) => { if (e.target === modalEl) modalEl.classList.remove('show'); });
    modalEl.querySelector('#closeAdminModalBtn').addEventListener('click', () => modalEl.classList.remove('show'));
    modalEl.querySelector('#adminUnlockBtn').addEventListener('click', fetchAndRender);
    modalEl.querySelector('#adminPinInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') fetchAndRender(); });
    modalEl.querySelector('#adminRefreshBtn').addEventListener('click', fetchAndRender);
    modalEl.querySelector('#adminSearchInp').addEventListener('input', renderAccountRows);
    modalEl.querySelector('#adminCsvBtn').addEventListener('click', exportCSV);
    return modalEl;
  }

  function renderAccountRows() {
    const listEl = modalEl.querySelector('#adminAccList');
    const q = (modalEl.querySelector('#adminSearchInp').value || '').trim().toLowerCase();
    const rows = cachedAccounts.filter((a) => !q || String(a.username || '').toLowerCase().includes(q));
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
          <span class="lib-title">👤 ${a.username} <span style="color:#10b981;font-family:var(--font-mono);font-size:11.5px;">• ${a.xp || 0} XP</span></span>
          <span class="lib-sub">Disc: ${a.discoveries || 0} • Demos: ${a.demos || 0} • Unlim: ${unlim} • ManH: ${manh} • Quiz: ${a.mastered || 0}</span>
        </div>
        <span class="hint-text" style="font-size:10px;white-space:nowrap;">${seen}</span>
      </div>`;
    }).join('');
  }

  function renderDashboard(stats, isLocalPreview) {
    modalEl.querySelector('#adminLockBox').style.display = isLocalPreview ? 'none' : 'none';
    const body = modalEl.querySelector('#adminDashBody');
    body.style.display = 'flex';
    const accs = Array.isArray(stats.accounts) ? stats.accounts : [];
    cachedAccounts = accs;

    modalEl.querySelector('#adminSummaryGrid').innerHTML = `
      <div class="acc-stat-pill"><b>${stats.total_visits ?? 0}</b><span>Total Visits</span></div>
      <div class="acc-stat-pill"><b>${stats.unique_devices ?? 0}</b><span>Unique Devices</span></div>
      <div class="acc-stat-pill"><b>${stats.visits_today ?? 0}</b><span>Visits Today</span></div>
      <div class="acc-stat-pill"><b>${accs.length}</b><span>Accounts</span></div>
      <div class="acc-stat-pill"><b>${accs.reduce((s, a) => s + (a.xp || 0), 0)}</b><span>Total Class XP</span></div>
      <div class="acc-stat-pill"><b>${isLocalPreview ? 'Local' : 'Cloud'}</b><span>Data Source</span></div>`;

    const d = stats.devices || {};
    modalEl.querySelector('#adminDeviceBreakdown').textContent = isLocalPreview
      ? '⚠️ Supabase not configured yet — showing this device only. Paste Supabase URL & Anon Key in storage_sync.js for live class analytics.'
      : `Devices: 📱 Phone (${d.phone || 0}) • 📲 Tablet (${d.tablet || 0}) • 💻 Desktop (${d.desktop || 0})`;

    renderAccountRows();
  }

  async function fetchAndRender() {
    const errEl = modalEl.querySelector('#adminErrMsg');
    errEl.textContent = '';
    const cfg = getCloud();

    if (!cfg) {
      // Local device preview when Supabase isn't connected yet
      const localAccs = (global.ChemStorage && global.ChemStorage.listLocalAccounts)
        ? global.ChemStorage.listLocalAccounts().map((a) => ({ username: a.username, xp: a.xp, discoveries: a.discoveries }))
        : [];
      let lv = 1;
      try { lv = Number(localStorage.getItem(LOCAL_VISITS_KEY) || '1'); } catch (_) {}
      renderDashboard({ total_visits: lv, unique_devices: 1, visits_today: lv, devices: {}, accounts: localAccs }, true);
      return;
    }

    const passcode = (modalEl.querySelector('#adminPinInput').value || '').trim();
    if (!passcode) { errEl.textContent = 'Enter your editor passcode.'; return; }

    errEl.style.color = 'var(--accent)';
    errEl.textContent = 'Fetching live analytics…';
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/get_editor_analytics`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': cfg.supabaseAnonKey,
          'Authorization': `Bearer ${cfg.supabaseAnonKey}`
        },
        body: JSON.stringify({ passcode })
      });
      const json = await res.json();
      if (!res.ok || !json || !json.ok) {
        errEl.style.color = '#f87171';
        errEl.textContent = (json && json.msg) || 'Access denied or RPC not found.';
        return;
      }
      errEl.textContent = '';
      renderDashboard(json, false);
    } catch (_) {
      errEl.style.color = '#f87171';
      errEl.textContent = 'Network error — check internet or Supabase URL.';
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
    a.href = url; a.download = `valence_analytics_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openEditorAnalytics() {
    const m = ensureModal();
    const cfg = getCloud();
    m.querySelector('#adminErrMsg').textContent = '';
    m.querySelector('#adminLockBox').style.display = 'flex';
    m.querySelector('#adminDashBody').style.display = 'none';
    m.querySelector('#adminCloudHint').textContent = cfg
      ? 'Enter your secret Editor Passcode to load live Supabase analytics.'
      : 'Supabase not connected yet — click Unlock to preview this device’s local stats.';
    m.classList.add('show');
    if (!cfg) fetchAndRender();
    else setTimeout(() => m.querySelector('#adminPinInput').focus(), 40);
  }

  function bindFiveTapUnlock() {
    const icon = document.querySelector('.brand-icon');
    if (!icon) return;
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

  window.addEventListener('DOMContentLoaded', () => {
    logVisitOncePerSession();
    bindFiveTapUnlock();
  });

  global.openEditorAnalytics = openEditorAnalytics;
  global.ChemAdmin = { open: openEditorAnalytics, version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);