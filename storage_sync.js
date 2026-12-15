/**
 * storage_sync.js v1.4.0 — Local-First Storage, Multi-Account Manager, XP & Maintenance-Safe Cloud Sync
 * Resilient to Offline Mode & Supabase Maintenance:
 *  - Supports Supabase sb_publishable_... keys (sends apikey without invalid Bearer JWT header)
 *  - 4.5s AbortController timeout so maintenance/outages never freeze sign-in or gameplay
 *  - Automatic 2-minute circuit breaker on HTTP 5xx / network errors
 *  - Pending-sync queue retries automatically when connection or Supabase recovers
 */
(function (global) {
  'use strict';

  const CLOUD_CONFIG = {
    supabaseUrl: 'https://lkpjrpidglfnrfytdczq.supabase.co',
    supabaseAnonKey: 'sb_publishable_bH5Uf5XR5kulCfkvhmtzBA_mYRBg-9h'
  };

  const SESSION_KEY = 'vh_session_v4';
  const ACCOUNTS_KEY = 'vh_local_accounts_v4';
  const GUEST_DATA_KEY = 'vh_guest_data_v4';
  const PENDING_KEY = 'vh_pending_cloud_sync_v1';
  const memStore = new Map();

  function safeGet(key) {
    try { return localStorage.getItem(key); } catch (_) { return memStore.get(key) || null; }
  }
  function safeSet(key, val) {
    try { localStorage.setItem(key, val); } catch (_) { memStore.set(key, val); }
  }
  function safeDel(key) {
    try { localStorage.removeItem(key); } catch (_) { memStore.delete(key); }
  }

  const DEFAULT_DATA = () => ({
    savedMolecules: [],
    mastery: {},
    discoveries: [],
    completedChallenges: [],
    completedDemos: [],
    solves: { demo: 0, unlimited: 0, manualh: 0, builder: 0, react: 0, quiz: 0 },
    xp: 0,
    prefs: { paperTheme: false, bilingualTH: false },
    updatedAt: Date.now()
  });

  const RANKS = [
    { lv: 1, min: 0,    title: 'Lab Apprentice' },
    { lv: 2, min: 80,   title: 'Bond Builder' },
    { lv: 3, min: 200,  title: 'Isomer Explorer' },
    { lv: 4, min: 400,  title: 'IUPAC Specialist' },
    { lv: 5, min: 700,  title: 'Synthesis Alchemist' },
    { lv: 6, min: 1100, title: 'Organic Master' }
  ];

  const listeners = new Set();
  let session = { mode: 'guest', username: 'Guest', email: '', pinHash: '' };
  let data = DEFAULT_DATA();
  let cloudStatus = 'Local Device';
  let cloudPushTimer = null;
  let cloudCooldownUntil = 0;

  function simpleHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  function hasCloud() { return !!(CLOUD_CONFIG.supabaseUrl && CLOUD_CONFIG.supabaseAnonKey); }
  function isOnline() { return typeof navigator === 'undefined' ? true : navigator.onLine !== false; }
  function readJSON(key, fb) { try { return JSON.parse(safeGet(key) || 'null') || fb; } catch (_) { return fb; } }
  function writeJSON(key, val) { try { safeSet(key, JSON.stringify(val)); } catch (_) {} }

  // Works with both new sb_publishable_... keys and legacy eyJ... JWT anon keys
  function buildApiHeaders(extra = {}) {
    const h = { apikey: CLOUD_CONFIG.supabaseAnonKey, ...extra };
    if (String(CLOUD_CONFIG.supabaseAnonKey || '').startsWith('eyJ')) {
      h.Authorization = `Bearer ${CLOUD_CONFIG.supabaseAnonKey}`;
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

  function computeDerivedXp(d) {
    const src = d || DEFAULT_DATA();
    const solves = src.solves || {};
    return Math.max(
      Number(src.xp) || 0,
      ((src.discoveries || []).length * 10) +
      ((src.completedChallenges || []).length * 25) +
      ((src.completedDemos || []).length * 15) +
      ((Number(solves.unlimited) || 0) * 15) +
      ((Number(solves.manualh) || 0) * 15) +
      (Object.keys(src.mastery || {}).length * 20)
    );
  }

  function normalizeData(raw) {
    const base = DEFAULT_DATA();
    if (!raw || typeof raw !== 'object') return base;
    const norm = {
      savedMolecules: Array.isArray(raw.savedMolecules) ? raw.savedMolecules : [],
      mastery: raw.mastery && typeof raw.mastery === 'object' ? raw.mastery : {},
      discoveries: Array.isArray(raw.discoveries) ? raw.discoveries : [],
      completedChallenges: Array.isArray(raw.completedChallenges) ? raw.completedChallenges : [],
      completedDemos: Array.isArray(raw.completedDemos) ? raw.completedDemos : [],
      solves: Object.assign(base.solves, raw.solves || {}),
      xp: Number(raw.xp) || 0,
      prefs: Object.assign(base.prefs, raw.prefs || {}),
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
    norm.xp = computeDerivedXp(norm);
    return norm;
  }

  function mergeProgress(a, b) {
    const out = normalizeData(a), inc = normalizeData(b);
    out.discoveries = [...new Set([...out.discoveries, ...inc.discoveries])];
    out.completedChallenges = [...new Set([...out.completedChallenges, ...inc.completedChallenges])];
    out.completedDemos = [...new Set([...out.completedDemos, ...inc.completedDemos])];
    for (const k of Object.keys(out.solves)) {
      out.solves[k] = Math.max(Number(out.solves[k]) || 0, Number(inc.solves[k]) || 0);
    }
    for (const [k, v] of Object.entries(inc.mastery)) {
      if (!out.mastery[k] || (Number(v.box) || 1) > (Number(out.mastery[k].box) || 1)) out.mastery[k] = v;
    }
    const seenIds = new Set(out.savedMolecules.map((m) => m.id));
    for (const m of inc.savedMolecules) {
      if (!seenIds.has(m.id)) { out.savedMolecules.push(m); seenIds.add(m.id); }
    }
    out.savedMolecules = out.savedMolecules.slice(0, 100);
    out.xp = computeDerivedXp(out);
    out.updatedAt = Math.max(out.updatedAt, inc.updatedAt, Date.now());
    return out;
  }

  function emit() {
    for (const fn of listeners) {
      try { fn(getStatus()); } catch (_) {}
    }
  }

  function persistLocal() {
    data.xp = computeDerivedXp(data);
    data.updatedAt = Date.now();
    if (session.mode === 'account' && session.username) {
      const accs = readJSON(ACCOUNTS_KEY, {});
      accs[session.username.toLowerCase()] = {
        username: session.username,
        email: session.email || '',
        pinHash: session.pinHash,
        data
      };
      writeJSON(ACCOUNTS_KEY, accs);
      writeJSON(SESSION_KEY, session);
    } else {
      writeJSON(GUEST_DATA_KEY, data);
      writeJSON(SESSION_KEY, { mode: 'guest', username: 'Guest' });
    }
  }

  async function pushToCloud(force = false) {
    if (!hasCloud() || session.mode !== 'account') return false;
    if (!isOnline()) {
      safeSet(PENDING_KEY, '1');
      cloudStatus = 'Offline (Saved Locally)';
      emit();
      return false;
    }
    if (!force && Date.now() < cloudCooldownUntil) {
      safeSet(PENDING_KEY, '1');
      cloudStatus = 'Saved Locally (Cloud Maintenance)';
      emit();
      return false;
    }

    cloudStatus = 'Syncing…';
    emit();
    try {
      const res = await fetchWithTimeout(`${CLOUD_CONFIG.supabaseUrl}/rest/v1/user_profiles?on_conflict=username`, {
        method: 'POST',
        headers: buildApiHeaders({
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        }),
        body: JSON.stringify({
          username: session.username.toLowerCase(),
          pin_hash: session.pinHash,
          payload: data,
          updated_at: new Date().toISOString()
        })
      }, 4500);

      if (res.ok) {
        safeDel(PENDING_KEY);
        cloudCooldownUntil = 0;
        cloudStatus = 'Cloud Synced ✓';
        emit();
        return true;
      }

      safeSet(PENDING_KEY, '1');
      if (res.status >= 500) {
        cloudCooldownUntil = Date.now() + 120000;
        cloudStatus = 'Saved Locally (Cloud Maintenance)';
      } else {
        cloudStatus = 'Saved Locally (Sync Pending)';
      }
      emit();
      return false;
    } catch (_) {
      safeSet(PENDING_KEY, '1');
      cloudCooldownUntil = Date.now() + 120000;
      cloudStatus = isOnline() ? 'Saved Locally (Cloud Busy)' : 'Offline (Saved Locally)';
      emit();
      return false;
    }
  }

  function scheduleCloudPush() {
    if (!hasCloud() || session.mode !== 'account') return;
    safeSet(PENDING_KEY, '1');
    clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(() => { pushToCloud(false); }, 1400);
  }

  async function pullFromCloud(username, pinHash) {
    if (!hasCloud() || !isOnline() || Date.now() < cloudCooldownUntil) return { unavailable: true };
    try {
      const url = `${CLOUD_CONFIG.supabaseUrl}/rest/v1/user_profiles?username=eq.${encodeURIComponent(username.toLowerCase())}&select=*`;
      const res = await fetchWithTimeout(url, { headers: buildApiHeaders() }, 4500);
      if (res.status >= 500) { cloudCooldownUntil = Date.now() + 120000; return { unavailable: true }; }
      if (!res.ok) return null;
      const rows = await res.json().catch(() => null);
      if (!Array.isArray(rows) || !rows.length) return null;
      if (rows[0].pin_hash !== pinHash) return { authError: true };
      return { payload: normalizeData(rows[0].payload) };
    } catch (_) {
      cloudCooldownUntil = Date.now() + 120000;
      return { unavailable: true };
    }
  }

  async function registerAccount(usernameRaw, pinRaw, emailRaw = '') {
    const username = String(usernameRaw || '').trim(), pin = String(pinRaw || '').trim(), email = String(emailRaw || '').trim();
    if (username.length < 2) return { ok: false, msg: 'Username must be at least 2 characters.' };
    if (!/^[a-zA-Z0-9ก-๛._\-\s]{2,24}$/.test(username)) return { ok: false, msg: 'Use 2–24 letters, numbers, dots, or underscores.' };
    if (pin.length < 4) return { ok: false, msg: 'Password / PIN must be at least 4 characters.' };
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, msg: 'Please enter a valid email address (or leave it blank).' };

    const key = username.toLowerCase(), pinHash = simpleHash(`${key}:${pin}`);
    const accs = readJSON(ACCOUNTS_KEY, {});
    if (accs[key]) return { ok: false, msg: 'Username already exists on this device — tap Sign In instead.' };

    const currentSnapshot = normalizeData(data);
    session = { mode: 'account', username, email, pinHash };
    data = currentSnapshot;
    persistLocal();

    if (hasCloud()) {
      const synced = await pushToCloud(true);
      emit();
      return {
        ok: true,
        msg: synced
          ? `Welcome, ${username}! Account saved & cloud synced.`
          : `Welcome, ${username}! Saved locally — will sync automatically when cloud is ready.`
      };
    }
    cloudStatus = 'Account Active (Device + Sync Code)';
    emit();
    return { ok: true, msg: `Welcome, ${username}! Progress saved to your new account.` };
  }

  async function signInAccount(usernameRaw, pinRaw) {
    const username = String(usernameRaw || '').trim(), pin = String(pinRaw || '').trim();
    if (!username || !pin) return { ok: false, msg: 'Enter both username and password/PIN.' };

    const key = username.toLowerCase(), pinHash = simpleHash(`${key}:${pin}`);
    const accs = readJSON(ACCOUNTS_KEY, {});
    let cloudDown = false;

    if (hasCloud()) {
      const cloudRes = await pullFromCloud(username, pinHash);
      if (cloudRes && cloudRes.authError) return { ok: false, msg: 'Incorrect password / PIN.' };
      if (cloudRes && cloudRes.unavailable) cloudDown = true;
      if (cloudRes && cloudRes.payload) {
        session = { mode: 'account', username, email: accs[key]?.email || '', pinHash };
        data = mergeProgress(cloudRes.payload, accs[key] ? accs[key].data : {});
        cloudStatus = 'Cloud Synced ✓';
        persistLocal();
        emit();
        return { ok: true, msg: `Signed in as ${username} (Cloud synced)!` };
      }
    }

    if (!accs[key]) {
      return {
        ok: false,
        msg: cloudDown
          ? 'Cloud is currently offline/in maintenance and this account is not cached on this device yet.'
          : 'Account not found on this device. Create Account or paste a Sync Code!'
      };
    }
    if (accs[key].pinHash !== pinHash) return { ok: false, msg: 'Incorrect password / PIN.' };

    session = { mode: 'account', username: accs[key].username, email: accs[key].email || '', pinHash };
    data = normalizeData(accs[key].data);
    cloudStatus = cloudDown ? 'Saved Locally (Cloud Maintenance)' : (hasCloud() ? 'Cloud Sync Ready' : 'Device Account (Sync Code Ready)');
    persistLocal();
    if (!cloudDown && hasCloud()) scheduleCloudPush();
    emit();
    return {
      ok: true,
      msg: cloudDown
        ? `Welcome back, ${session.username}! (Loaded locally while cloud is offline/maintenance)`
        : `Welcome back, ${session.username}!`
    };
  }

  function listLocalAccounts() {
    const accs = readJSON(ACCOUNTS_KEY, {});
    return Object.values(accs).map((a) => ({
      username: a.username,
      xp: computeDerivedXp(a.data),
      discoveries: Array.isArray(a.data?.discoveries) ? a.data.discoveries.length : 0
    }));
  }

  function switchToGuest() {
    session = { mode: 'guest', username: 'Guest', email: '', pinHash: '' };
    data = normalizeData(readJSON(GUEST_DATA_KEY, DEFAULT_DATA()));
    cloudStatus = 'Guest (This Device Only)';
    writeJSON(SESSION_KEY, { mode: 'guest', username: 'Guest' });
    emit();
    return { ok: true, msg: 'Switched to Guest Mode (saves on this device only).' };
  }

  function exportSyncCode() {
    data.xp = computeDerivedXp(data);
    const payload = { v: 5, user: session.username, email: session.email || '', pinHash: session.pinHash || '', data };
    try {
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      let bin = '';
      bytes.forEach((b) => { bin += String.fromCharCode(b); });
      return 'VOC-' + btoa(bin);
    } catch (_) {
      return JSON.stringify(payload);
    }
  }

  function importSyncCode(codeRaw) {
    const raw = String(codeRaw || '').trim().replace(/\s+/g, '');
    if (!raw) return { ok: false, msg: 'Paste a VOC-... or VH4-... Sync Code first.' };
    try {
      let jsonStr = raw;
      if (raw.startsWith('VOC-') || raw.startsWith('VH4-')) {
        const bin = atob(raw.slice(4));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        jsonStr = new TextDecoder().decode(bytes);
      }
      const parsed = JSON.parse(jsonStr);
      if (!parsed || !parsed.data) return { ok: false, msg: 'Invalid Sync Code.' };
      if (parsed.user && parsed.user !== 'Guest') {
        session = { mode: 'account', username: parsed.user, email: parsed.email || '', pinHash: parsed.pinHash || simpleHash(parsed.user) };
      }
      data = mergeProgress(data, parsed.data);
      cloudStatus = 'Synced via Code ✓';
      persistLocal();
      scheduleCloudPush();
      emit();
      return { ok: true, msg: `Imported & merged progress for ${session.username}!` };
    } catch (_) {
      return { ok: false, msg: 'Could not decode Sync Code — check that you copied the full code.' };
    }
  }

  function savePatch(mutatorFn) {
    mutatorFn(data);
    data.xp = computeDerivedXp(data);
    persistLocal();
    scheduleCloudPush();
    emit();
  }

  function getProgressSummary() {
    const computedXp = computeDerivedXp(data);
    data.xp = computedXp;
    let rank = RANKS[0], next = RANKS[1] || null;
    for (let i = 0; i < RANKS.length; i++) {
      if (computedXp >= RANKS[i].min) { rank = RANKS[i]; next = RANKS[i + 1] || null; }
    }
    const pct = next ? Math.min(100, Math.round(((computedXp - rank.min) / (next.min - rank.min)) * 100)) : 100;
    return {
      xp: computedXp, level: rank.lv, rankTitle: rank.title,
      nextXp: next ? next.min : computedXp, pct,
      solves: { ...data.solves },
      demosDone: data.completedDemos.length,
      challengesDone: data.completedChallenges.length
    };
  }

  function getStatus() {
    return {
      mode: session.mode,
      username: session.username,
      email: session.email || '',
      cloudEnabled: hasCloud(),
      cloudStatus,
      progress: getProgressSummary(),
      stats: {
        savedCount: data.savedMolecules.length,
        discoveredCount: data.discoveries.length,
        masteryCount: Object.keys(data.mastery).length
      }
    };
  }

  function retryPendingSyncIfNeeded() {
    if (hasCloud() && session.mode === 'account' && isOnline()) {
      if (safeGet(PENDING_KEY) === '1') pushToCloud(true);
      else if (cloudStatus === 'Offline (Saved Locally)') { cloudStatus = 'Cloud Sync Ready'; emit(); }
    }
  }

  function boot() {
    const savedSess = readJSON(SESSION_KEY, null);
    if (savedSess && savedSess.mode === 'account' && savedSess.username) {
      const accs = readJSON(ACCOUNTS_KEY, {});
      const rec = accs[savedSess.username.toLowerCase()];
      if (rec) {
        session = { mode: 'account', username: rec.username, email: rec.email || '', pinHash: rec.pinHash };
        data = normalizeData(rec.data);
        cloudStatus = hasCloud() ? (isOnline() ? 'Cloud Sync Ready' : 'Offline (Saved Locally)') : 'Account (Device + Sync Code)';
        return;
      }
    }
    session = { mode: 'guest', username: 'Guest', email: '', pinHash: '' };
    const guest = readJSON(GUEST_DATA_KEY, null);
    if (guest) data = normalizeData(guest);
    else {
      const oldLib = readJSON('valence_hashi_library_v1', []);
      const oldMast = readJSON('valence_hashi_mastery_v2', null) || readJSON('valence_hashi_mastery_v1', {});
      data = normalizeData({ savedMolecules: oldLib, mastery: oldMast });
      writeJSON(GUEST_DATA_KEY, data);
    }
    cloudStatus = 'Guest (This Device Only)';
  }
  boot();

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => { cloudCooldownUntil = 0; retryPendingSyncIfNeeded(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) retryPendingSyncIfNeeded(); });
  }

  global.ChemStorage = {
    getData: () => data,
    getStatus,
    getCloudConfig: () => ({ ...CLOUD_CONFIG }),
    buildApiHeaders,
    getProgressSummary,
    listLocalAccounts,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    registerAccount,
    signInAccount,
    switchToGuest,
    exportSyncCode,
    importSyncCode,
    pushToCloud,
    getSavedMolecules: () => data.savedMolecules,
    setSavedMolecules: (list) => savePatch((d) => { d.savedMolecules = list.slice(0, 100); }),
    getMastery: () => data.mastery,
    setMastery: (m) => savePatch((d) => { d.mastery = m; }),
    recordDiscovery: (key) => {
      const k = String(key || '').trim().toLowerCase();
      if (k && !data.discoveries.includes(k)) {
        savePatch((d) => { d.discoveries.push(k); d.xp = (Number(d.xp) || 0) + 10; });
      }
    },
    getDiscoveries: () => data.discoveries,
    recordChallengeDone: (id) => {
      if (!id || data.completedChallenges.includes(id)) return;
      savePatch((d) => { d.completedChallenges.push(id); d.xp = (Number(d.xp) || 0) + 25; });
    },
    getCompletedChallenges: () => data.completedChallenges,
    recordSolve: (mode, demoIdx = null) => savePatch((d) => {
      if (d.solves[mode] !== undefined) d.solves[mode] = (Number(d.solves[mode]) || 0) + 1;
      if (mode === 'demo' && demoIdx !== null && !d.completedDemos.includes(demoIdx)) d.completedDemos.push(demoIdx);
      d.xp = (Number(d.xp) || 0) + 15;
    }),
    getPrefs: () => data.prefs,
    setPref: (k, v) => savePatch((d) => { d.prefs[k] = v; }),
    version: '1.4.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);