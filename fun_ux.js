/**
 * fun_ux.js v1.0 — Tactile Polish, Daily Challenge, Cheat Sheet & Shareable Links
 * Drop-in UX enhancement module for Valence: Organic Chemistry Lab.
 */
(function (global) {
  'use strict';

  const SOUND_KEY = 'voc_sound_on_v1';
  const STREAK_KEY = 'voc_daily_streak_v1';
  let soundOn = false;
  let audioCtx = null;

  try { soundOn = localStorage.getItem(SOUND_KEY) === '1'; } catch (_) {}

  function haptic(ms = 14) {
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {}
  }

  function playTone(freq = 520, dur = 0.09, type = 'sine', vol = 0.07) {
    if (!soundOn) return;
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  function playSuccessChime() {
    haptic([16, 30, 22]);
    playTone(523.25, 0.11, 'triangle', 0.08);
    setTimeout(() => playTone(659.25, 0.12, 'triangle', 0.08), 85);
    setTimeout(() => playTone(783.99, 0.18, 'triangle', 0.09), 170);
  }

  /* --- LIGHTWEIGHT CONFETTI BURST --- */
  function burstConfetti() {
    const cvs = document.createElement('canvas');
    cvs.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9998;';
    cvs.width = window.innerWidth; cvs.height = window.innerHeight;
    document.body.appendChild(cvs);
    const ctx = cvs.getContext('2d');
    const cols = ['#10b981', '#38bdf8', '#fbbf24', '#a855f7', '#f43f5e'];
    const parts = Array.from({ length: 42 }, () => ({
      x: cvs.width * (0.25 + Math.random() * 0.5),
      y: cvs.height * 0.45,
      vx: (Math.random() - 0.5) * 9,
      vy: -Math.random() * 9 - 3,
      sz: 4 + Math.random() * 5,
      col: cols[Math.floor(Math.random() * cols.length)],
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.25
    }));
    let frames = 0;
    function tick() {
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.col; ctx.fillRect(-p.sz / 2, -p.sz / 2, p.sz, p.sz * 0.65);
        ctx.restore();
      }
      if (++frames < 58) requestAnimationFrame(tick);
      else cvs.remove();
    }
    requestAnimationFrame(tick);
  }

  /* --- DAILY MOLECULE CHALLENGE & STREAK --- */
  function getTodayKey() { return new Date().toISOString().slice(0, 10); }
  function getDailyCompound() {
    const list = Array.isArray(global.CUSTOM_COMPOUNDS) ? global.CUSTOM_COMPOUNDS : [];
    if (!list.length) return null;
    const dayNum = Math.floor(Date.now() / 86400000);
    return list[dayNum % list.length];
  }
  function getStreakInfo() {
    try {
      const s = JSON.parse(localStorage.getItem(STREAK_KEY) || '{"count":0,"last":""}');
      return { count: Number(s.count) || 0, last: String(s.last || '') };
    } catch (_) { return { count: 0, last: '' }; }
  }
  function recordDailyCheckIn() {
    const today = getTodayKey(), st = getStreakInfo();
    if (st.last === today) return st;
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const next = { count: st.last === yesterday ? st.count + 1 : 1, last: today };
    try { localStorage.setItem(STREAK_KEY, JSON.stringify(next)); } catch (_) {}
    if (global.ChemStorage) global.ChemStorage.recordDiscovery(getDailyCompound()?.iupac || '');
    return next;
  }

  /* --- 1-TAP IUPAC & ION CHEAT SHEET MODAL --- */
  let refModal = null;
  function openCheatSheet() {
    if (!refModal) {
      refModal = document.createElement('div');
      refModal.className = 'modal-backdrop';
      refModal.innerHTML = `
        <div class="modal-card" style="width:min(580px,100%);">
          <div class="card-header">
            <span class="card-title" style="color:var(--accent);">📖 Quick Chemistry Cheat Sheet (IUPAC 2013)</span>
            <button type="button" class="btn xs" id="closeRefModalBtn">✕</button>
          </div>
          <div class="qs-tut-list">
            <div class="qs-tut-item">
              <h4>1. IUPAC 2013 Priority Ladder (Highest → Lowest)</h4>
              <p><b>Carboxylic Acid</b> (<code>-oic acid</code>) &gt; <b>Sulfonic Acid</b> (<code>-sulfonic acid</code>) &gt; <b>Ester</b> (<code>-oate</code>) &gt; <b>Acyl Halide</b> (<code>-oyl chloride</code>) &gt; <b>Amide</b> (<code>-amide</code>) &gt; <b>Nitrile</b> (<code>-nitrile</code>) &gt; <b>Aldehyde</b> (<code>-al</code>) &gt; <b>Ketone</b> (<code>-one</code>) &gt; <b>Alcohol</b> (<code>-ol</code>) &gt; <b>Thiol</b> (<code>-thiol</code>) &gt; <b>Amine</b> (<code>-amine</code>) &gt; <b>Alkene/Alkyne</b>.</p>
            </div>
            <div class="qs-tut-item">
              <h4>2. Mandatory Locant Exceptions (P-14.3.4.4 + 2025 Errata)</h4>
              <p>Always keep locants in: <code>propan-2-one</code>, <code>butan-2-one</code>, <code>prop-2-enoic acid</code>, <code>prop-2-ynoic acid</code>, <code>propa-1,2-diene</code>, and <code>2-chloroethan-1-ol</code>.</p>
            </div>
            <div class="qs-tut-item">
              <h4>3. Common Polyatomic Ions</h4>
              <p><code>NH₄⁺</code> Ammonium • <code>H₃O⁺</code> Hydronium • <code>OH⁻</code> Hydroxide • <code>NO₃⁻</code> Nitrate • <code>CO₃²⁻</code> Carbonate • <code>HCO₃⁻</code> Bicarbonate • <code>SO₄²⁻</code> Sulfate • <code>PO₄³⁻</code> Phosphate • <code>CH₃COO⁻</code> Acetate.</p>
            </div>
            <div class="qs-tut-item">
              <h4>4. Essential Lab Tests</h4>
              <p><b>Br₂ Water:</b> Alkene/Alkyne turns orange → colorless.<br/>
              <b>KMnO₄ (Baeyer):</b> Alkene turns purple → brown MnO₂.<br/>
              <b>NaHCO₃:</b> Only Carboxylic Acids (–COOH) fizz CO₂.<br/>
              <b>Tollens’:</b> Aldehydes (and Formic acid) form a Silver Mirror.</p>
            </div>
          </div>
        </div>`;
      document.body.appendChild(refModal);
      refModal.addEventListener('click', (e) => { if (e.target === refModal) refModal.classList.remove('show'); });
      refModal.querySelector('#closeRefModalBtn').addEventListener('click', () => refModal.classList.remove('show'));
    }
    refModal.classList.add('show');
  }

  /* --- SHAREABLE LINK (?mol=...) --- */
  function shareCurrentMolecule() {
    const nmEl = document.getElementById('commonNameVal');
    const condEl = document.getElementById('condFormulaVal');
    const raw = (nmEl && nmEl.textContent && nmEl.textContent !== '—')
      ? nmEl.textContent.replace(/\s*\([^)]*\)$/, '').trim()
      : (condEl ? condEl.textContent.trim() : '');
    if (!raw || raw === '—') return;
    const url = `${location.origin}${location.pathname}?mol=${encodeURIComponent(raw)}`;
    if (navigator.share) {
      navigator.share({ title: `Valence Chem: ${raw}`, text: `Inspect ${raw} in 3D & Lewis view!`, url }).catch(() => {});
    } else {
      try { navigator.clipboard.writeText(url); } catch (_) {}
      const toast = document.getElementById('boardToast');
      if (toast) { toast.textContent = `🔗 Copied link for ${raw}!`; toast.className = 'show success'; setTimeout(() => { toast.className = ''; }, 2400); }
    }
  }

  function checkUrlMoleculeParam() {
    const params = new URLSearchParams(location.search);
    const mol = params.get('mol');
    if (!mol) return;
    setTimeout(() => {
      const builderBtn = document.querySelector('.mode-tabs [data-mode="builder"]');
      if (builderBtn) builderBtn.click();
      const inp = document.getElementById('commonNameInput');
      const goBtn = document.getElementById('buildFromNameBtn');
      if (inp && goBtn) { inp.value = mol; goBtn.click(); }
    }, 350);
  }

  /* --- MOUNT TOOLBAR BUTTONS & SOLVE OBSERVER --- */
  function mountFunUX() {
    const topActions = document.querySelector('.top-actions');
    if (topActions) {
      const daily = getDailyCompound();
      const st = getStreakInfo();

      const refBtn = document.createElement('button');
      refBtn.type = 'button'; refBtn.className = 'btn sm';
      refBtn.innerHTML = '📖 Ref';
      refBtn.title = 'Quick IUPAC & Lab Cheat Sheet';
      refBtn.addEventListener('click', openCheatSheet);

      const shareBtn = document.createElement('button');
      shareBtn.type = 'button'; shareBtn.className = 'btn sm';
      shareBtn.innerHTML = '🔗 Share';
      shareBtn.title = 'Share direct link to current molecule';
      shareBtn.addEventListener('click', shareCurrentMolecule);

      const sndBtn = document.createElement('button');
      sndBtn.type = 'button'; sndBtn.className = 'btn sm' + (soundOn ? ' active' : '');
      sndBtn.innerHTML = soundOn ? '🔊' : '🔇';
      sndBtn.title = 'Toggle Sound Effects';
      sndBtn.addEventListener('click', () => {
        soundOn = !soundOn;
        try { localStorage.setItem(SOUND_KEY, soundOn ? '1' : '0'); } catch (_) {}
        sndBtn.innerHTML = soundOn ? '🔊' : '🔇';
        sndBtn.classList.toggle('active', soundOn);
        if (soundOn) playTone(660, 0.08);
      });

      topActions.appendChild(refBtn);
      topActions.appendChild(shareBtn);
      topActions.appendChild(sndBtn);

      if (daily) {
        const dailyBtn = document.createElement('button');
        dailyBtn.type = 'button'; dailyBtn.className = 'btn sm amber';
        dailyBtn.innerHTML = `🔥 Daily (${st.count})`;
        dailyBtn.title = `Molecule of the Day: ${daily.iupac}`;
        dailyBtn.addEventListener('click', () => {
          const next = recordDailyCheckIn();
          dailyBtn.innerHTML = `🔥 Daily (${next.count})`;
          const builderBtn = document.querySelector('.mode-tabs [data-mode="builder"]');
          if (builderBtn) builderBtn.click();
          const inp = document.getElementById('commonNameInput');
          const goBtn = document.getElementById('buildFromNameBtn');
          if (inp && goBtn) { inp.value = daily.iupac; goBtn.click(); }
          playSuccessChime();
          burstConfetti();
        });
        topActions.prepend(dailyBtn);
      }
    }

    // Celebrate automatically whenever #completeBanner becomes visible
    const banner = document.getElementById('completeBanner');
    if (banner && typeof MutationObserver !== 'undefined') {
      let wasShown = false;
      new MutationObserver(() => {
        const isShown = banner.classList.contains('show');
        if (isShown && !wasShown) { playSuccessChime(); burstConfetti(); }
        wasShown = isShown;
      }).observe(banner, { attributes: true, attributeFilter: ['class'] });
    }

    checkUrlMoleculeParam();
  }

  window.addEventListener('DOMContentLoaded', mountFunUX);
  global.ChemFunUX = { burstConfetti, playSuccessChime, haptic, openCheatSheet, shareCurrentMolecule, version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);