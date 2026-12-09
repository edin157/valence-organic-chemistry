/**
 * storage_sync.js v1.1 — Unified Guest Mode, Easy Accounts & Multi-Device Sync
 * Upgraded in v1.1:
 *  - Debounced cloud push (1.2s) to prevent network spam during Quiz Sprints
 *  - Added completedDemos to sync payload & raised savedMolecules cap to 100
 *  - Accepts both VOC- and legacy VH4- Sync Codes
 */
(function (global) {
  'use strict';

  // OPTIONAL: Paste your free Supabase project URL & public anon key to enable live cloud sync.
  // Table SQL: create table user_profiles (username text primary key, pin_hash text, payload jsonb, updated_at timestamptz default now());
  const CLOUD_CONFIG = {
    supabaseUrl: '',     // e.g. 'https://your-project.supabase.co'
    supabaseAnonKey: ''  // e.g. 'eyJhbGciOi...'
  };

  const SESSION_KEY = 'vh_session_v4';
  const ACCOUNTS_KEY = 'vh_local_accounts_v4';
  const GUEST_DATA_KEY = 'vh_guest_data_v4';

  const DEFAULT_DATA = () => ({
    savedMolecules: [],
    mastery: {},
    discoveries: [],
    completedChallenges: [],
    completedDemos: [],
    prefs: { paperTheme: false, bilingualTH: false },
    updatedAt: Date.now()
  });

  const listeners = new Set();
  let session = { mode: 'guest', username: 'Guest', email: '', pinHash: '' };
  let data = DEFAULT_DATA();
  let cloudStatus = 'Local Device';
  let cloudPushTimer = null;

  function simpleHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16);
  }

  function hasCloud() { return !!(CLOUD_CONFIG.supabaseUrl && CLOUD_CONFIG.supabaseAnonKey); }
  function readJSON(key, fb) { try { return JSON.parse(localStorage.getItem(key) || 'null') || fb; } catch (_) { return fb; } }
  function writeJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {} }

  function normalizeData(raw) {
    const base = DEFAULT_DATA();
    if (!raw || typeof raw !== 'object') return base;
    return {
      savedMolecules: Array.isArray(raw.savedMolecules) ? raw.savedMolecules : [],
      mastery: raw.mastery && typeof raw.mastery === 'object' ? raw.mastery : {},
      discoveries: Array.isArray(raw.discoveries) ? raw.discoveries : [],
      completedChallenges: Array.isArray(raw.completedChallenges) ? raw.completedChallenges : [],
      completedDemos: Array.isArray(raw.completedDemos) ? raw.completedDemos : [],
      prefs: Object.assign(base.prefs, raw.prefs || {}),
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
  }

  function mergeProgress(a, b) {
    const out = normalizeData(a), inc = normalizeData(b);
    out.discoveries = [...new Set([...out.discoveries, ...inc.discoveries])];
    out.completedChallenges = [...new Set([...out.completedChallenges, ...inc.completedChallenges])];
    out.completedDemos = [...new Set([...out.completedDemos, ...inc.completedDemos])];
    for (const [k, v] of Object.entries(inc.mastery)) {
      if (!out.mastery[k] || (v.box || 1) > (out.mastery[k].box || 1)) out.mastery[k] = v;
    }
    const seenIds = new Set(out.savedMolecules.map(m => m.id));
    for (const m of inc.savedMolecules) if (!seenIds.has(m.id)) out.savedMolecules.push(m);
    out.savedMolecules = out.savedMolecules.slice(0, 100);
    out.updatedAt = Math.max(out.updatedAt, inc.updatedAt, Date.now());
    return out;
  }

  function emit() { for (const fn of listeners) { try { fn(getStatus()); } catch (_) {} } }

  function persistLocal() {
    data.updatedAt = Date.now();
    if (session.mode === 'account' && session.username) {
      const accs = readJSON(ACCOUNTS_KEY, {});
      accs[session.username.toLowerCase()] = { username: session.username, email: session.email || '', pinHash: session.pinHash, data };
      writeJSON(ACCOUNTS_KEY, accs);
      writeJSON(SESSION_KEY, session);
    } else {
      writeJSON(GUEST_DATA_KEY, data);
      writeJSON(SESSION_KEY, { mode: 'guest', username: 'Guest' });
    }
  }

  async function pushToCloud() {
    if (!hasCloud() || session.mode !== 'account') return false;
    cloudStatus = 'Syncing…'; emit();
    try {
      const res = await fetch(`${CLOUD_CONFIG.supabaseUrl}/rest/v1/user_profiles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': CLOUD_CONFIG.supabaseAnonKey,
          'Authorization': `Bearer ${CLOUD_CONFIG.supabaseAnonKey}`,
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          username: session.username.toLowerCase(),
          pin_hash: session.pinHash,
          payload: data,
          updated_at: new Date().toISOString()
        })
      });
      cloudStatus = res.ok ? 'Cloud Synced ✓' : 'Local Saved (Offline)';
      emit(); return res.ok;
    } catch (_) {
      cloudStatus = 'Offline (Will Sync)'; emit(); return false;
    }
  }

  function scheduleCloudPush() {
    if (!hasCloud() || session.mode !== 'account') return;
    clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(() => { pushToCloud(); }, 1200);
  }

  async function pullFromCloud(username, pinHash) {
    if (!hasCloud()) return null;
    try {
      const url = `${CLOUD_CONFIG.supabaseUrl}/rest/v1/user_profiles?username=eq.${encodeURIComponent(username.toLowerCase())}&select=*`;
      const res = await fetch(url, { headers: { 'apikey': CLOUD_CONFIG.supabaseAnonKey, 'Authorization': `Bearer ${CLOUD_CONFIG.supabaseAnonKey}` } });
      if (!res.ok) return null;
      const rows = await res.json();
      if (!rows || !rows.length) return null;
      if (rows[0].pin_hash !== pinHash) return { authError: true };
      return { payload: normalizeData(rows[0].payload) };
    } catch (_) { return null; }
  }

  async function registerAccount(usernameRaw, pinRaw, emailRaw = '') {
    const username = String(usernameRaw || '').trim(), pin = String(pinRaw || '').trim();
    if (username.length < 2) return { ok: false, msg: 'Username must be at least 2 characters.' };
    if (pin.length < 4) return { ok: false, msg: 'Password / PIN must be at least 4 characters.' };

    const key = username.toLowerCase(), pinHash = simpleHash(`${key}:${pin}`);
    const accs = readJSON(ACCOUNTS_KEY, {});
    if (accs[key]) return { ok: false, msg: 'Username already exists on this device — tap Sign In instead.' };

    const guestSnapshot = normalizeData(data);
    session = { mode: 'account', username, email: String(emailRaw || '').trim(), pinHash };
    data = guestSnapshot;
    persistLocal();
    if (hasCloud()) await pushToCloud();
    else cloudStatus = 'Account Ready (Use Sync Code for other devices)';
    emit();
    return { ok: true, msg: `Welcome, ${username}! Guest progress merged into your account.` };
  }

  async function signInAccount(usernameRaw, pinRaw) {
    const username = String(usernameRaw || '').trim(), pin = String(pinRaw || '').trim();
    if (!username || !pin) return { ok: false, msg: 'Enter both username and password/PIN.' };

    const key = username.toLowerCase(), pinHash = simpleHash(`${key}:${pin}`);
    const accs = readJSON(ACCOUNTS_KEY, {});

    if (hasCloud()) {
      const cloudRes = await pullFromCloud(username, pinHash);
      if (cloudRes && cloudRes.authError) return { ok: false, msg: 'Incorrect password / PIN.' };
      if (cloudRes && cloudRes.payload) {
        session = { mode: 'account', username, email: '', pinHash };
        data = mergeProgress(cloudRes.payload, accs[key] ? accs[key].data : {});
        cloudStatus = 'Cloud Synced ✓';
        persistLocal(); emit();
        return { ok: true, msg: `Signed in as ${username} (Cloud synced)!` };
      }
    }

    if (!accs[key]) return { ok: false, msg: 'Account not found on this device. Register or paste a Sync Code!' };
    if (accs[key].pinHash !== pinHash) return { ok: false, msg: 'Incorrect password / PIN.' };

    session = { mode: 'account', username: accs[key].username, email: accs[key].email || '', pinHash };
    data = normalizeData(accs[key].data);
    cloudStatus = hasCloud() ? 'Cloud Ready' : 'Device Account (Sync Code Ready)';
    persistLocal(); emit();
    return { ok: true, msg: `Welcome back, ${session.username}!` };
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
    const payload = { v: 5, user: session.username, email: session.email || '', pinHash: session.pinHash || '', data };
    try {
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
      return 'VOC-' + btoa(bin);
    } catch (_) { return JSON.stringify(payload); }
  }

  function importSyncCode(codeRaw) {
    const raw = String(codeRaw || '').trim();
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
      persistLocal(); emit();
      return { ok: true, msg: `Imported & merged progress for ${session.username}!` };
    } catch (_) { return { ok: false, msg: 'Could not decode Sync Code — check that you copied the full code.' }; }
  }

  function savePatch(mutatorFn) {
    mutatorFn(data);
    persistLocal();
    scheduleCloudPush();
    emit();
  }

  function getStatus() {
    return {
      mode: session.mode,
      username: session.username,
      email: session.email || '',
      cloudEnabled: hasCloud(),
      cloudStatus,
      stats: {
        savedCount: data.savedMolecules.length,
        discoveredCount: data.discoveries.length,
        masteryCount: Object.keys(data.mastery).length
      }
    };
  }

  function boot() {
    const savedSess = readJSON(SESSION_KEY, null);
    if (savedSess && savedSess.mode === 'account' && savedSess.username) {
      const accs = readJSON(ACCOUNTS_KEY, {});
      const rec = accs[savedSess.username.toLowerCase()];
      if (rec) {
        session = { mode: 'account', username: rec.username, email: rec.email || '', pinHash: rec.pinHash };
        data = normalizeData(rec.data);
        cloudStatus = hasCloud() ? 'Cloud Sync Ready' : 'Account (Device + Sync Code)';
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

  global.ChemStorage = {
    getData: () => data,
    getStatus,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    registerAccount,
    signInAccount,
    switchToGuest,
    exportSyncCode,
    importSyncCode,
    pushToCloud,
    getSavedMolecules: () => data.savedMolecules,
    setSavedMolecules: (list) => savePatch(d => { d.savedMolecules = list.slice(0, 100); }),
    getMastery: () => data.mastery,
    setMastery: (m) => savePatch(d => { d.mastery = m; }),
    recordDiscovery: (key) => { const k = String(key || '').trim().toLowerCase(); if (k && !data.discoveries.includes(k)) savePatch(d => { d.discoveries.push(k); }); },
    getDiscoveries: () => data.discoveries,
    recordChallengeDone: (id) => { if (!id || data.completedChallenges.includes(id)) return; savePatch(d => { d.completedChallenges.push(id); }); },
    getCompletedChallenges: () => data.completedChallenges,
    getPrefs: () => data.prefs,
    setPref: (k, v) => savePatch(d => { d.prefs[k] = v; }),
    version: '1.1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);