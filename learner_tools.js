/**
 * learner_tools.js v2.0 — Unified Tactile UX, Daily Streak, Chemistry Reference, Share Links & Mistake Notebook
 * Consolidates fun_ux.js + mistake_notebook.js into one 100% offline module.
 * Exports both window.ChemFunUX and window.ChemMistakes for full backwards compatibility.
 */
(function (global) {
  'use strict';

  const SOUND_KEY = 'voc_sound_on_v1';
  const STREAK_KEY = 'voc_daily_streak_v1';
  const MISTAKES_KEY = 'voc_mistakes_v1';

  let soundOn = false;
  let audioCtx = null;
  let refModal = null;
  let refTab = 'iupac';
  let mistakeModal = null;
  let mistakeBtn = null;

  try { soundOn = localStorage.getItem(SOUND_KEY) === '1'; } catch (_) {}

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function notifyToast(msg, kind = 'success') {
    if (global.ChemApp && global.ChemApp.showToast) {
      global.ChemApp.showToast(msg, kind);
      return;
    }
    const toast = document.getElementById('boardToast');
    if (toast) {
      toast.textContent = msg;
      toast.className = 'show' + (kind ? ' ' + kind : '');
      setTimeout(() => { toast.className = ''; }, 2400);
    }
  }

  function openCompoundInBuilder(query) {
    if (!query) return;
    if (global.ChemSubjects && global.ChemSubjects.openInOrganicBuilder) {
      global.ChemSubjects.openInOrganicBuilder(query);
      return;
    }
    const builderBtn = document.querySelector('.mode-tabs [data-mode="builder"]');
    if (builderBtn) builderBtn.click();
    const inp = document.getElementById('commonNameInput');
    const goBtn = document.getElementById('buildFromNameBtn');
    if (inp && goBtn) { inp.value = query; goBtn.click(); }
  }

  /* =========================================================================
   * 1. TACTILE HAPTICS, WEB AUDIO CHIMES & ACCESSIBLE CONFETTI
   * ========================================================================= */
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
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  function playSuccessChime() {
    haptic([16, 30, 22]);
    playTone(523.25, 0.11, 'triangle', 0.08);
    setTimeout(() => playTone(659.25, 0.12, 'triangle', 0.08), 85);
    setTimeout(() => playTone(783.99, 0.18, 'triangle', 0.09), 170);
  }

  function burstConfetti() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cvs = document.createElement('canvas');
    cvs.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9998;';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = Math.floor(window.innerWidth * dpr);
    cvs.height = Math.floor(window.innerHeight * dpr);
    document.body.appendChild(cvs);
    const ctx = cvs.getContext('2d');
    if (!ctx) { cvs.remove(); return; }
    ctx.scale(dpr, dpr);

    const w = window.innerWidth, h = window.innerHeight;
    const cols = ['#10b981', '#38bdf8', '#fbbf24', '#a855f7', '#f43f5e'];
    const parts = Array.from({ length: 40 }, () => ({
      x: w * (0.25 + Math.random() * 0.5),
      y: h * 0.44,
      vx: (Math.random() - 0.5) * 9,
      vy: -Math.random() * 9 - 3,
      sz: 4 + Math.random() * 5,
      col: cols[Math.floor(Math.random() * cols.length)],
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.25
    }));

    let frames = 0;
    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.col;
        ctx.fillRect(-p.sz / 2, -p.sz / 2, p.sz, p.sz * 0.65);
        ctx.restore();
      }
      if (++frames < 56) requestAnimationFrame(tick);
      else cvs.remove();
    }
    requestAnimationFrame(tick);
  }

  /* =========================================================================
   * 2. DAILY MOLECULE CHALLENGE & LOCAL-TIMEZONE STREAK
   * ========================================================================= */
  function getLocalDateKey(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getLocalDayIndex() {
    const d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }

  function getDailyCompound() {
    const list = Array.isArray(global.CUSTOM_COMPOUNDS) ? global.CUSTOM_COMPOUNDS : [];
    if (!list.length) return null;
    return list[Math.abs(getLocalDayIndex()) % list.length];
  }

  function getStreakInfo() {
    try {
      const s = JSON.parse(localStorage.getItem(STREAK_KEY) || '{"count":0,"last":""}');
      const today = getLocalDateKey(0);
      const yest = getLocalDateKey(-1);
      const alive = s.last === today || s.last === yest;
      return { count: alive ? (Number(s.count) || 0) : 0, last: String(s.last || ''), doneToday: s.last === today };
    } catch (_) {
      return { count: 0, last: '', doneToday: false };
    }
  }

  function recordDailyCheckIn() {
    const today = getLocalDateKey(0);
    const yest = getLocalDateKey(-1);
    let prev = { count: 0, last: '' };
    try { prev = JSON.parse(localStorage.getItem(STREAK_KEY) || '{"count":0,"last":""}'); } catch (_) {}

    if (prev.last === today) return { count: Number(prev.count) || 1, last: today, doneToday: true };
    const next = { count: prev.last === yest ? (Number(prev.count) || 0) + 1 : 1, last: today };
    try { localStorage.setItem(STREAK_KEY, JSON.stringify(next)); } catch (_) {}
    const daily = getDailyCompound();
    if (daily && global.ChemStorage) global.ChemStorage.recordDiscovery(daily.iupac || '');
    return { ...next, doneToday: true };
  }

  /* =========================================================================
   * 3. 1-TAP CHEMISTRY CHEAT SHEET (PRE-ORGANIC + IUPAC 2013 + LAB TESTS)
   * ========================================================================= */
  const REF_SECTIONS = {
    iupac: `
      <div class="qs-tut-item">
        <h4>1. IUPAC 2013 Functional Group Priority (Highest → Lowest)</h4>
        <p><b>Carboxylic Acid</b> (<code>-oic acid</code>) &gt; <b>Sulfonic Acid</b> (<code>-sulfonic acid</code>) &gt; <b>Ester</b> (<code>-oate</code>) &gt; <b>Acyl Halide</b> (<code>-oyl chloride</code>) &gt; <b>Amide</b> (<code>-amide</code>) &gt; <b>Nitrile</b> (<code>-nitrile</code>) &gt; <b>Aldehyde</b> (<code>-al</code>) &gt; <b>Ketone</b> (<code>-one</code>) &gt; <b>Alcohol</b> (<code>-ol</code>) &gt; <b>Thiol</b> (<code>-thiol</code>) &gt; <b>Amine</b> (<code>-amine</code>) &gt; <b>Alkene / Alkyne</b>.</p>
      </div>
      <div class="qs-tut-item">
        <h4>2. Mandatory Locant Exceptions (P-14.3.4.4 + 2025 Errata)</h4>
        <p>Always keep locants in: <code>propan-2-one</code>, <code>butan-2-one</code>, <code>prop-2-enoic acid</code>, <code>prop-2-ynoic acid</code>, <code>propa-1,2-diene</code>, and <code>2-chloroethan-1-ol</code>.</p>
      </div>
      <div class="qs-tut-item">
        <h4>3. Degree of Unsaturation (IHD / DBE)</h4>
        <p><code>IHD = (2C + 2 + N − H − X) / 2</code> — each ring or π bond adds +1 (benzene = 4).</p>
      </div>`,
    foundations: `
      <div class="qs-tut-item">
        <h4>1. Formal Charge &amp; Hybridization</h4>
        <p><code>FC = V − 2(LP) − Bonds</code> • Neutral octet targets: <b>C = 4</b>, <b>N = 3 + 1 LP</b>, <b>O = 2 + 2 LP</b>, <b>Halogens = 1 + 3 LP</b>.<br/>
        <b>VSEPR Angles:</b> <code>sp</code> Linear 180° • <code>sp²</code> Trigonal Planar 120° • <code>sp³</code> Tetrahedral 109.5° (NH₃ 107°, H₂O 104.5°).</p>
      </div>
      <div class="qs-tut-item">
        <h4>2. ARIO Acidity &amp; Key pKₐ Benchmarks (Lower pKₐ = Stronger Acid)</h4>
        <p><b>A</b>tom (EN / Size) &gt; <b>R</b>esonance &gt; <b>I</b>nduction &gt; <b>O</b>rbital (% s-char).<br/>
        <code>HCl −7</code> • <code>RCOOH ~4.8</code> • <code>Phenol 10</code> • <code>H₂O / ROH ~16</code> • <code>Alkyne 25</code> • <code>NH₃ 38</code> • <code>Alkane 50</code>.</p>
      </div>
      <div class="qs-tut-item">
        <h4>3. Stoichiometry, Dilution &amp; Buffers</h4>
        <p><code>n = g / MW</code> • <code>N = n × 6.022×10²³</code> • <code>M₁V₁ = M₂V₂</code> • <code>pH = pKₐ + log([A⁻]/[HA])</code>.</p>
      </div>`,
    labs: `
      <div class="qs-tut-item">
        <h4>1. Essential Organic Identification Tests</h4>
        <p><b>Br₂ / CCl₄ (Dark):</b> Alkene or Alkyne rapidly turns orange-brown → colorless.<br/>
        <b>Cold KMnO₄ (Baeyer):</b> Alkene/Alkyne turns purple → brown MnO₂ precipitate.<br/>
        <b>NaHCO₃ (Bicarbonate):</b> Only Carboxylic Acids (–COOH, pKₐ &lt; 6.4) fizz CO₂ gas (Phenols do NOT).<br/>
        <b>Tollens’ Reagent ([Ag(NH₃)₂]⁺):</b> Aldehydes (and Formic acid) form a shiny Silver Mirror.<br/>
        <b>Neutral FeCl₃:</b> Phenols (Ar–OH) form a vivid violet/purple complex.</p>
      </div>
      <div class="qs-tut-item">
        <h4>2. Common Polyatomic Ions</h4>
        <p><code>NH₄⁺</code> Ammonium • <code>H₃O⁺</code> Hydronium • <code>OH⁻</code> Hydroxide • <code>NO₃⁻</code> Nitrate • <code>CO₃²⁻</code> Carbonate • <code>HCO₃⁻</code> Bicarbonate • <code>SO₄²⁻</code> Sulfate • <code>PO₄³⁻</code> Phosphate • <code>CH₃COO⁻</code> Acetate • <code>CN⁻</code> Cyanide.</p>
      </div>`
  };

  function renderCheatSheetBody() {
    if (!refModal) return;
    refModal.querySelectorAll('[data-reftab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.reftab === refTab);
    });
    const body = refModal.querySelector('#refModalBody');
    if (body) body.innerHTML = REF_SECTIONS[refTab] || REF_SECTIONS.iupac;
  }

  function openCheatSheet(initialTab) {
    if (initialTab && REF_SECTIONS[initialTab]) refTab = initialTab;
    if (!refModal) {
      refModal = document.createElement('div');
      refModal.className = 'modal-backdrop';
      refModal.innerHTML = `
        <div class="modal-card" style="width:min(600px,100%);">
          <div class="card-header">
            <span class="card-title" style="color:var(--accent);">📖 Chemistry Quick Reference</span>
            <button type="button" class="btn xs" id="closeRefModalBtn">✕</button>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="btn xs active" data-reftab="iupac">🏷️ IUPAC 2013</button>
            <button type="button" class="btn xs" data-reftab="foundations">⚛️ Pre-Organic &amp; pKₐ</button>
            <button type="button" class="btn xs" data-reftab="labs">🧪 Lab Tests &amp; Ions</button>
          </div>
          <div id="refModalBody" class="qs-tut-list"></div>
        </div>`;
      document.body.appendChild(refModal);
      refModal.addEventListener('click', (e) => {
        if (e.target === refModal) refModal.classList.remove('show');
        const tb = e.target.closest('[data-reftab]');
        if (tb) { refTab = tb.dataset.reftab; renderCheatSheetBody(); }
      });
      refModal.querySelector('#closeRefModalBtn').addEventListener('click', () => refModal.classList.remove('show'));
    }
    renderCheatSheetBody();
    refModal.classList.add('show');
  }

  /* =========================================================================
   * 4. SHAREABLE LINKS (?mol=... & ?subj=...)
   * ========================================================================= */
  function copyTextSafe(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    fallbackCopy(text);
    return Promise.resolve();
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch (_) {}
  }

  function shareCurrentMolecule() {
    const activeSubj = global.ChemSubjects && global.ChemSubjects.getActive ? global.ChemSubjects.getActive() : 'organic';
    let url = `${location.origin}${location.pathname}`;
    let title = 'Valence Chemistry Lab';
    let toastLbl = 'App Link';

    if (activeSubj !== 'organic') {
      url += `?subj=${encodeURIComponent(activeSubj)}`;
      toastLbl = `${activeSubj} module`;
      title = `Valence Chemistry — ${activeSubj}`;
    } else {
      const nmEl = document.getElementById('commonNameVal');
      const condEl = document.getElementById('condFormulaVal');
      const raw = (nmEl && nmEl.textContent && nmEl.textContent !== '—')
        ? nmEl.textContent.replace(/\s*\([^)]*\)$/, '').trim()
        : (condEl ? condEl.textContent.trim() : '');
      if (raw && raw !== '—') {
        url += `?mol=${encodeURIComponent(raw)}`;
        toastLbl = raw;
        title = `Valence Chem: ${raw}`;
      }
    }

    if (navigator.share) {
      navigator.share({ title, text: `Explore ${toastLbl} interactively in Valence Chemistry!`, url }).catch(() => {});
    } else {
      copyTextSafe(url);
      notifyToast(`🔗 Copied link for ${toastLbl}!`, 'success');
    }
  }

  function checkUrlParams() {
    const params = new URLSearchParams(location.search);
    const subj = params.get('subj');
    const mol = params.get('mol');
    if (subj && global.ChemSubjects) {
      setTimeout(() => { global.ChemSubjects.switchTo(subj); }, 250);
      return;
    }
    if (mol) {
      setTimeout(() => { openCompoundInBuilder(mol); }, 350);
    }
  }

  /* =========================================================================
   * 5. AUTOMATIC QUIZ MISTAKE NOTEBOOK (WITH 1-TAP 3D REVIEW)
   * ========================================================================= */
  function loadMistakes() {
    try {
      const arr = JSON.parse(localStorage.getItem(MISTAKES_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }

  function saveMistakes(arr) {
    try { localStorage.setItem(MISTAKES_KEY, JSON.stringify(arr.slice(0, 60))); } catch (_) {}
    updateMistakeBadge();
  }

  function updateMistakeBadge() {
    if (!mistakeBtn) return;
    const n = loadMistakes().length;
    mistakeBtn.innerHTML = `📓 Mistakes (${n})`;
    mistakeBtn.classList.toggle('amber', n > 0);
  }

  function detectCompoundForMistake(qText, fbText) {
    const hay = `${qText || ''} ${fbText || ''}`.toLowerCase();
    const list = Array.isArray(global.CUSTOM_COMPOUNDS) ? global.CUSTOM_COMPOUNDS : [];
    let best = '';
    for (const item of list) {
      const cands = [item.iupac, item.display].filter(Boolean);
      for (const name of cands) {
        const low = name.toLowerCase();
        if (low.length >= 4 && hay.includes(low) && name.length > best.length) best = item.iupac;
      }
    }
    return best;
  }

  function recordCurrentMistake(fbText) {
    const qEl = document.getElementById('qsQuestionText');
    const qText = qEl ? qEl.textContent.trim() : '';
    if (!qText) return;

    const compound = detectCompoundForMistake(qText, fbText);
    const list = loadMistakes();
    const existing = list.find((m) => m.qText === qText);
    if (existing) {
      existing.count = (existing.count || 1) + 1;
      existing.lastFeedback = fbText;
      if (compound) existing.compound = compound;
      existing.updatedAt = Date.now();
    } else {
      list.unshift({
        id: 'm_' + Date.now(),
        qText,
        lastFeedback: fbText,
        compound,
        count: 1,
        updatedAt: Date.now()
      });
    }
    saveMistakes(list);
  }

  function renderMistakeModal() {
    if (!mistakeModal) return;
    const list = loadMistakes();
    const body = mistakeModal.querySelector('#mnList');
    if (!body) return;

    if (!list.length) {
      body.innerHTML = `<div class="hint-text" style="text-align:center;padding:18px;">🎉 No mistakes saved! Missed Quiz questions will appear here automatically for exam review.</div>`;
      return;
    }
    body.innerHTML = list.map((m, i) => `
      <div class="lib-item">
        <div class="lib-meta" style="white-space:normal;">
          <span class="lib-title" style="white-space:normal;">${escapeHtml(m.qText)}</span>
          <span class="lib-sub">Missed ${m.count || 1}× • ${escapeHtml(m.lastFeedback || 'Review functional group / IUPAC rules')}</span>
        </div>
        <div style="display:flex;gap:4px;flex-shrink:0;align-items:center;">
          ${m.compound ? `<button type="button" class="btn xs purple" data-mn3d="${escapeHtml(m.compound)}" title="Inspect in Builder & 3D">🧊 3D</button>` : ''}
          <button type="button" class="btn xs emerald" data-mndone="${i}">✓ Mastered</button>
        </div>
      </div>`).join('');
  }

  function openNotebook() {
    if (!mistakeModal) {
      mistakeModal = document.createElement('div');
      mistakeModal.className = 'modal-backdrop';
      mistakeModal.innerHTML = `
        <div class="modal-card" style="width:min(580px,100%);">
          <div class="card-header">
            <span class="card-title" style="color:var(--amber);">📓 Mistake Notebook (Exam Review)</span>
            <div style="display:flex;gap:5px;">
              <button type="button" class="btn xs danger" id="mnClearBtn">Clear All</button>
              <button type="button" class="btn xs" id="mnCloseBtn">✕</button>
            </div>
          </div>
          <div class="lib-list" id="mnList" style="max-height:56dvh;"></div>
        </div>`;
      document.body.appendChild(mistakeModal);
      mistakeModal.addEventListener('click', (e) => { if (e.target === mistakeModal) mistakeModal.classList.remove('show'); });
      mistakeModal.querySelector('#mnCloseBtn').addEventListener('click', () => mistakeModal.classList.remove('show'));
      mistakeModal.querySelector('#mnClearBtn').addEventListener('click', () => { saveMistakes([]); renderMistakeModal(); });
      mistakeModal.querySelector('#mnList').addEventListener('click', (ev) => {
        const inspectBtn = ev.target.closest('[data-mn3d]');
        if (inspectBtn) {
          mistakeModal.classList.remove('show');
          openCompoundInBuilder(inspectBtn.dataset.mn3d);
          return;
        }
        const doneBtn = ev.target.closest('[data-mndone]');
        if (!doneBtn) return;
        const list = loadMistakes();
        list.splice(Number(doneBtn.dataset.mndone), 1);
        saveMistakes(list);
        renderMistakeModal();
      });
    }
    renderMistakeModal();
    mistakeModal.classList.add('show');
  }

  /* =========================================================================
   * 6. MOUNT TOOLBAR CONTROLS & PASSIVE OBSERVERS
   * ========================================================================= */
  function mountLearnerTools() {
    // 1. Top Toolbar Buttons (Daily, Ref, Share, Sound)
    const topActions = document.querySelector('.top-actions');
    if (topActions && !topActions.dataset.ltMounted) {
      topActions.dataset.ltMounted = '1';
      const daily = getDailyCompound();
      const st = getStreakInfo();

      const refBtn = document.createElement('button');
      refBtn.type = 'button'; refBtn.className = 'btn sm';
      refBtn.innerHTML = '📖 Ref';
      refBtn.title = 'Quick Chemistry Cheat Sheet';
      refBtn.addEventListener('click', () => openCheatSheet());

      const shareBtn = document.createElement('button');
      shareBtn.type = 'button'; shareBtn.className = 'btn sm';
      shareBtn.innerHTML = '🔗 Share';
      shareBtn.title = 'Share direct link to current molecule or subject';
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
        dailyBtn.type = 'button';
        dailyBtn.className = 'btn sm ' + (st.doneToday ? 'emerald' : 'amber');
        dailyBtn.innerHTML = `🔥 Daily (${st.count})`;
        dailyBtn.title = `Molecule of the Day: ${daily.iupac}`;
        dailyBtn.addEventListener('click', () => {
          const next = recordDailyCheckIn();
          dailyBtn.innerHTML = `🔥 Daily (${next.count})`;
          dailyBtn.classList.remove('amber');
          dailyBtn.classList.add('emerald');
          openCompoundInBuilder(daily.iupac);
          playSuccessChime();
          burstConfetti();
        });
        topActions.prepend(dailyBtn);
      }
    }

    // 2. Quiz Mistake Notebook Button & Feedback Observer
    const quizMeta = document.querySelector('#quizScreen .qs-center-meta') || topActions;
    if (quizMeta && !mistakeBtn) {
      mistakeBtn = document.createElement('button');
      mistakeBtn.type = 'button';
      mistakeBtn.className = 'btn sm';
      mistakeBtn.addEventListener('click', openNotebook);
      quizMeta.appendChild(mistakeBtn);
      updateMistakeBadge();
    }

    const fb = document.getElementById('qsFeedback');
    if (fb && typeof MutationObserver !== 'undefined') {
      let lastSig = '';
      new MutationObserver(() => {
        const txt = (fb.textContent || '').trim();
        const qTxt = (document.getElementById('qsQuestionText')?.textContent || '').trim();
        const sig = `${qTxt}|${txt}`;
        if (!txt || sig === lastSig) return;
        lastSig = sig;
        if (/incorrect|not quite|nope|almost|wrong|ไม่ถูกต้อง/i.test(txt)) {
          haptic(24);
          recordCurrentMistake(txt);
        } else if (/correct|great|perfect|awesome|spot on|ถูกต้อง/i.test(txt)) {
          playTone(698.46, 0.10, 'triangle', 0.06);
          haptic(12);
        }
      }).observe(fb, { childList: true, characterData: true, subtree: true });
    }

    // 3. Celebrate automatically whenever #completeBanner becomes visible
    const banner = document.getElementById('completeBanner');
    if (banner && typeof MutationObserver !== 'undefined') {
      let wasShown = false;
      new MutationObserver(() => {
        const isShown = banner.classList.contains('show');
        if (isShown && !wasShown) { playSuccessChime(); burstConfetti(); }
        wasShown = isShown;
      }).observe(banner, { attributes: true, attributeFilter: ['class'] });
    }

    checkUrlParams();
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', mountLearnerTools);
  else mountLearnerTools();

  global.ChemFunUX = {
    burstConfetti,
    playSuccessChime,
    playTone,
    haptic,
    openCheatSheet,
    shareCurrentMolecule,
    version: '2.0.0'
  };

  global.ChemMistakes = {
    open: openNotebook,
    getAll: loadMistakes,
    version: '2.0.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);