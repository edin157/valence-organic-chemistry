/**
 * subj_router.js v2.0 — Central Subject Switcher, Stars, Daily Streak, Weak-Spot Drill & Pro Lab-Bench
 * Coordinates Organic Lab + all General/Pre-Organic Chemistry modules cleanly.
 * Features:
 *  - Sets body[data-subject] so mobile CSS hides Organic mode bar on other lessons
 *  - Unlocked 1–3 ★ lesson stars (never gates topics)
 *  - Offline Daily Streak & 3 Daily Micro-Missions
 *  - "Fix My Weak Spots" adaptive smart drill launcher
 *  - Pro / Lab-Bench Work Mode (Buffer Prep, IR & 1H-NMR Cheat Sheet, SVG/PNG Export)
 */
(function (global) {
  'use strict';

  const STARS_KEY = 'vh_subject_stars_v1';
  const DAILY_KEY = 'vh_daily_missions_v1';

  const registry = new Map();
  let activeId = 'organic';
  let barEl = null;
  let pillsEl = null;
  let toolsEl = null;
  let mounted = false;

  const ORGANIC_IDS = ['subbar', 'stampBar', 'mainWorkspace', 'reactScreen', 'quizScreen'];

  function readJSON(k, fb) { try { return JSON.parse(localStorage.getItem(k) || 'null') || fb; } catch (_) { return fb; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  /* --- 1. LESSON STARS (100% UNLOCKED) --- */
  const starMap = readJSON(STARS_KEY, {});
  function getStars(id) { return Math.max(0, Math.min(3, Number(starMap[id]) || 0)); }
  function awardStar(id, count = 1) {
    if (!id) return;
    const next = Math.max(getStars(id), Math.min(3, Number(count) || 1));
    if (next > getStars(id)) {
      starMap[id] = next;
      writeJSON(STARS_KEY, starMap);
      renderPills();
    }
  }

  /* --- 2. DAILY STREAK & MICRO-MISSIONS --- */
  function loadDaily() {
    const today = todayStr();
    const raw = readJSON(DAILY_KEY, null);
    if (raw && raw.date === today) return raw;
    let streak = 1;
    if (raw && raw.date) {
      const prev = new Date(raw.date + 'T00:00:00');
      const cur = new Date(today + 'T00:00:00');
      const diffDays = Math.round((cur - prev) / 86400000);
      if (diffDays === 1) streak = (Number(raw.streak) || 1) + 1;
      else if (diffDays === 0) streak = Number(raw.streak) || 1;
    }
    const fresh = {
      date: today,
      streak,
      missions: [
        { id: 'explore', label: 'Explore 3 Pre-Organic tools or elements', cur: 0, goal: 3, claimed: false },
        { id: 'quiz',    label: 'Practice 2 Quiz questions', cur: 0, goal: 2, claimed: false },
        { id: 'lab',     label: 'Use Organic Builder, React, or Lab Pro', cur: 0, goal: 1, claimed: false }
      ]
    };
    writeJSON(DAILY_KEY, fresh);
    return fresh;
  }

  let dailyState = loadDaily();
  function bumpMission(missionId, amount = 1) {
    dailyState = loadDaily();
    const m = dailyState.missions.find((x) => x.id === missionId);
    if (!m || m.cur >= m.goal) return;
    m.cur = Math.min(m.goal, m.cur + amount);
    writeJSON(DAILY_KEY, dailyState);
    renderToolsBar();
  }

  function openDailyModal() {
    dailyState = loadDaily();
    let modal = document.getElementById('vhDailyModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'vhDailyModal';
      modal.className = 'modal-backdrop';
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('show'); });
    }
    const rows = dailyState.missions.map((m) => {
      const done = m.cur >= m.goal;
      const pct = Math.round((m.cur / m.goal) * 100);
      return `<div class="formula-box" style="gap:5px;border-color:${done ? 'rgba(16,185,129,0.6)' : 'var(--ui-border)'};">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <b style="font-size:12.5px;">${done ? '✅' : '🎯'} ${m.label}</b>
          ${done && !m.claimed
            ? `<button type="button" class="btn xs emerald" data-claimm="${m.id}">Claim +25 XP</button>`
            : `<span style="font-family:var(--font-mono);font-size:11.5px;color:${m.claimed ? '#10b981' : 'var(--muted)'};">${m.claimed ? 'Claimed ✓' : `${m.cur}/${m.goal}`}</span>`}
        </div>
        <div class="acc-xp-bar"><div class="acc-xp-fill" style="width:${pct}%;"></div></div>
      </div>`;
    }).join('');

    modal.innerHTML = `
      <div class="modal-card" style="width:min(460px,100%);">
        <div class="card-header">
          <span class="card-title" style="color:var(--amber);">🔥 Daily Streak: ${dailyState.streak} Day${dailyState.streak === 1 ? '' : 's'}</span>
          <button type="button" class="btn xs" id="vhDailyClose">✕</button>
        </div>
        <p class="hint-text" style="margin:0;">Complete bite-sized offline missions each day to build mastery &amp; earn XP.</p>
        <div style="display:flex;flex-direction:column;gap:8px;">${rows}</div>
      </div>`;

    modal.querySelector('#vhDailyClose')?.addEventListener('click', () => modal.classList.remove('show'));
    modal.querySelectorAll('[data-claimm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = dailyState.missions.find((x) => x.id === btn.dataset.claimm);
        if (m && m.cur >= m.goal && !m.claimed) {
          m.claimed = true;
          writeJSON(DAILY_KEY, dailyState);
          if (global.ChemStorage && global.ChemStorage.recordChallengeDone) {
            global.ChemStorage.recordChallengeDone(`daily_${dailyState.date}_${m.id}`);
          }
          openDailyModal();
          renderToolsBar();
        }
      });
    });
    modal.classList.add('show');
  }

  /* --- 3. FIX MY WEAK SPOTS (ADAPTIVE SMART DRILL) --- */
  function launchWeakSpotDrill() {
    const mast = (global.ChemStorage && global.ChemStorage.getMastery) ? global.ChemStorage.getMastery() : {};
    const entries = Object.values(mast);
    let weakestTag = 'Pre-Organic';
    if (entries.length) {
      const byTag = new Map();
      for (const e of entries) {
        const tag = e.tag || 'General';
        if (!byTag.has(tag)) byTag.set(tag, { sum: 0, cnt: 0, miss: 0 });
        const r = byTag.get(tag);
        r.sum += (e.box || 1);
        r.cnt += 1;
        r.miss += (e.miss || 0);
      }
      const sorted = [...byTag.entries()].sort((a, b) => (a[1].sum / a[1].cnt) - (b[1].sum / b[1].cnt) || b[1].miss - a[1].miss);
      if (sorted.length) weakestTag = sorted[0][0];
    }

    switchTo('organic');
    if (global.ChemApp && global.ChemApp.switchToMode) global.ChemApp.switchToMode('quiz');
    if (global.ChemQuiz && global.ChemQuiz.setCategory) {
      global.ChemQuiz.setCategory(weakestTag);
    }
    bumpMission('quiz', 1);
    if (global.ChemApp && global.ChemApp.showToast) {
      global.ChemApp.showToast(`🎯 Smart Drill: Targeting "${weakestTag}"!`, 'success');
    }
  }

  /* --- 4. PRO / LAB-BENCH WORK MODE MODAL --- */
  const BUFFERS = [
    { name: 'Acetate (CH₃COOH / CH₃COO⁻)', pKa: 4.76, mw: 60.05 },
    { name: 'Phosphate (H₂PO₄⁻ / HPO₄²⁻)', pKa: 7.20, mw: 136.09 },
    { name: 'Tris-HCl (Biological Buffer)', pKa: 8.06, mw: 121.14 },
    { name: 'Citrate (pKₐ₂)', pKa: 4.76, mw: 192.12 }
  ];
  const IR_NMR_DATA = [
    { grp: 'Alcohol (–O–H)', ir: '3200–3550 cm⁻¹ (broad, strong)', nmr: '1.0–5.0 ppm (broad s)' },
    { grp: 'Carboxylic Acid (–COOH)', ir: '2500–3300 cm⁻¹ (very broad) + 1710 cm⁻¹', nmr: '10.0–12.5 ppm (broad s)' },
    { grp: 'Amine / Amide (N–H)', ir: '3300–3500 cm⁻¹ (1°: 2 peaks, 2°: 1 peak)', nmr: '1.0–5.0 ppm (amine) / 5–9 (amide)' },
    { grp: 'Carbonyl (C=O)', ir: '1680–1750 cm⁻¹ (sharp, intense)', nmr: '9.5–10.0 ppm (aldehyde –CHO)' },
    { grp: 'Alkyne / Nitrile (C≡C / C≡N)', ir: '2100–2260 cm⁻¹ (sharp)', nmr: '2.0–3.0 ppm (terminal ≡C–H)' },
    { grp: 'Alkene (C=C)', ir: '1620–1680 cm⁻¹ (medium)', nmr: '4.5–6.5 ppm (vinylic =C–H)' },
    { grp: 'Aromatic Ring (Ar–H)', ir: '1450–1600 cm⁻¹ + 3030 cm⁻¹', nmr: '6.5–8.5 ppm (aromatic ring)' }
  ];

  let labTab = 'buffer';
  let labBufIdx = 0, labTargetPH = 5.0, labConc = 0.10, labVolML = 500;

  function exportStructure(format) {
    const svgEl = document.getElementById('skeletalSvg') || document.getElementById('boardSvg');
    if (!svgEl) return;
    const clone = svgEl.cloneNode(true);
    const vb = svgEl.getAttribute('viewBox') || '0 0 330 175';
    const [, , w, h] = vb.split(/\s+/).map(Number);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', w || 330);
    clone.setAttribute('height', h || 175);
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', '100%'); bg.setAttribute('height', '100%'); bg.setAttribute('fill', '#ffffff');
    clone.insertBefore(bg, clone.firstChild);

    const svgStr = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    if (format === 'svg') {
      const a = document.createElement('a');
      a.href = url; a.download = 'valence_structure.svg'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

    const img = new Image();
    img.onload = () => {
      const scale = 3;
      const canvas = document.createElement('canvas');
      canvas.width = (w || 330) * scale;
      canvas.height = (h || 175) * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'valence_structure.png';
      a.click();
    };
    img.src = url;
  }

  function openLabBenchModal() {
    bumpMission('lab', 1);
    let modal = document.getElementById('vhLabProModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'vhLabProModal';
      modal.className = 'modal-backdrop';
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('show'); });
    }

    let content = '';
    if (labTab === 'buffer') {
      const b = BUFFERS[labBufIdx] || BUFFERS[0];
      const ratio = Math.pow(10, labTargetPH - b.pKa);
      const totMol = labConc * (labVolML / 1000);
      const molA = totMol * (ratio / (1 + ratio));
      const molHA = totMol - molA;
      const massTotal = totMol * b.mw;
      const inRange = Math.abs(labTargetPH - b.pKa) <= 1.0;

      content = `
        <div class="formula-box">
          <span class="formula-label">Buffer System</span>
          <select id="labBufSel" class="ctrl-select" style="max-width:none;">
            ${BUFFERS.map((bf, i) => `<option value="${i}" ${i === labBufIdx ? 'selected' : ''}>${bf.name} (pKₐ ${bf.pKa})</option>`).join('')}
          </select>
        </div>
        <div class="math-grid">
          <div class="formula-box"><span class="formula-label">Target pH</span><input type="number" step="0.1" id="labPH" class="formula-input" value="${labTargetPH}"></div>
          <div class="formula-box"><span class="formula-label">Total Conc (M)</span><input type="number" step="0.05" id="labConc" class="formula-input" value="${labConc}"></div>
          <div class="formula-box"><span class="formula-label">Volume (mL)</span><input type="number" step="50" id="labVol" class="formula-input" value="${labVolML}"></div>
        </div>
        <div class="pt-config-box" style="color:${inRange ? '#10b981' : '#f59e0b'};">
          [A⁻]/[HA] Ratio = ${ratio.toFixed(2)} : 1 &nbsp;•&nbsp; ${inRange ? '✓ Ideal Buffer Zone (pKₐ ± 1)' : '⚠️ Outside Optimal Buffer Range (pKₐ ± 1)'}
        </div>
        <div class="math-grid">
          <div class="stat-tile"><span class="stat-k">Acid (HA)</span><span class="stat-v">${(molHA * 1000).toFixed(1)} mmol</span></div>
          <div class="stat-tile"><span class="stat-k">Base (A⁻)</span><span class="stat-v ok">${(molA * 1000).toFixed(1)} mmol</span></div>
          <div class="stat-tile"><span class="stat-k">Total Solute</span><span class="stat-v">${massTotal.toFixed(2)} g</span></div>
        </div>`;
    } else if (labTab === 'spec') {
      content = `
        <div style="display:flex;flex-direction:column;gap:6px;max-height:46dvh;overflow-y:auto;">
          ${IR_NMR_DATA.map((row) => `
            <div class="formula-box" style="gap:3px;">
              <b style="font-size:12.5px;color:var(--accent);">${row.grp}</b>
              <span style="font-size:11.5px;"><b>IR:</b> ${row.ir}</span>
              <span style="font-size:11.5px;color:var(--muted);"><b>¹H-NMR:</b> ${row.nmr}</span>
            </div>`).join('')}
        </div>`;
    } else {
      content = `
        <p style="margin:0;font-size:12.5px;line-height:1.45;">
          Export the active <b>2D Skeletal Structure</b> on a crisp white publication background—ready for lab reports, presentations, or worksheets.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn primary" id="labExpSvgBtn">⬇ Download Vector (.SVG)</button>
          <button type="button" class="btn emerald" id="labExpPngBtn">🖼️ Download Hi-Res (.PNG)</button>
        </div>`;
    }

    modal.innerHTML = `
      <div class="modal-card" style="width:min(540px,100%);">
        <div class="card-header">
          <span class="card-title" style="color:var(--accent);">🔬 Pro Lab-Bench Toolkit</span>
          <button type="button" class="btn xs" id="vhLabClose">✕</button>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          <button type="button" class="btn xs ${labTab === 'buffer' ? 'active primary' : ''}" data-labtab="buffer">🧪 Buffer Prep</button>
          <button type="button" class="btn xs ${labTab === 'spec' ? 'active primary' : ''}" data-labtab="spec">📊 IR &amp; ¹H-NMR</button>
          <button type="button" class="btn xs ${labTab === 'export' ? 'active primary' : ''}" data-labtab="export">📄 Export SVG/PNG</button>
        </div>
        ${content}
      </div>`;

    modal.querySelector('#vhLabClose')?.addEventListener('click', () => modal.classList.remove('show'));
    modal.querySelectorAll('[data-labtab]').forEach((b) => {
      b.addEventListener('click', () => { labTab = b.dataset.labtab; openLabBenchModal(); });
    });
    modal.querySelector('#labBufSel')?.addEventListener('change', (e) => { labBufIdx = Number(e.target.value); labTargetPH = BUFFERS[labBufIdx].pKa; openLabBenchModal(); });
    modal.querySelector('#labPH')?.addEventListener('change', (e) => { labTargetPH = Number(e.target.value) || 7; openLabBenchModal(); });
    modal.querySelector('#labConc')?.addEventListener('change', (e) => { labConc = Math.max(0.001, Number(e.target.value) || 0.1); openLabBenchModal(); });
    modal.querySelector('#labVol')?.addEventListener('change', (e) => { labVolML = Math.max(1, Number(e.target.value) || 100); openLabBenchModal(); });
    modal.querySelector('#labExpSvgBtn')?.addEventListener('click', () => exportStructure('svg'));
    modal.querySelector('#labExpPngBtn')?.addEventListener('click', () => exportStructure('png'));
    modal.classList.add('show');
  }

  /* --- 5. SUBJECT BAR & ROUTER --- */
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

  function renderToolsBar() {
    if (!toolsEl) return;
    const unclaimed = dailyState.missions.filter((m) => m.cur >= m.goal && !m.claimed).length;
    toolsEl.innerHTML = `
      <button type="button" class="btn xs amber" id="subjDailyBtn" title="Daily Streak & Missions">🔥 ${dailyState.streak}d${unclaimed ? ` (${unclaimed}!)` : ''}</button>
      <button type="button" class="btn xs emerald" id="subjWeakBtn" title="Adaptive Weak-Spot Drill">🎯 Weak Spots</button>
      <button type="button" class="btn xs purple" id="subjLabProBtn" title="Pro Lab-Bench Tools">🔬 Lab Pro</button>`;
  }

  function ensureBar() {
    if (mounted && barEl && pillsEl && toolsEl) return true;
    const shell = document.querySelector('.app-shell');
    const topbar = document.querySelector('.topbar');
    if (!shell || !topbar) return false;

    barEl = shell.querySelector('.subject-bar');
    if (!barEl) {
      barEl = document.createElement('nav');
      barEl.className = 'subject-bar';
      barEl.setAttribute('aria-label', 'Chemistry Curriculum Subjects');
      barEl.innerHTML = '<div class="subject-pills"></div><div class="subject-tools" style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;"></div>';
      shell.insertBefore(barEl, topbar);
    }
    pillsEl = barEl.querySelector('.subject-pills');
    toolsEl = barEl.querySelector('.subject-tools');
    if (!toolsEl) {
      toolsEl = document.createElement('div');
      toolsEl.className = 'subject-tools';
      toolsEl.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;align-items:center;';
      barEl.appendChild(toolsEl);
    }

    if (!barEl.dataset.routerBound) {
      barEl.dataset.routerBound = '1';
      barEl.addEventListener('click', (ev) => {
        if (ev.target.closest('#subjDailyBtn')) { openDailyModal(); return; }
        if (ev.target.closest('#subjWeakBtn')) { launchWeakSpotDrill(); return; }
        if (ev.target.closest('#subjLabProBtn')) { openLabBenchModal(); return; }
        const btn = ev.target.closest('[data-subj]');
        if (btn && btn.dataset.subj) switchTo(btn.dataset.subj);
      });
    }

    if (typeof MutationObserver !== 'undefined' && document.body && !document.body.dataset.subjThemeObs) {
      document.body.dataset.subjThemeObs = '1';
      let lastPaper = document.body.classList.contains('paper-theme');
      new MutationObserver(() => {
        const nowPaper = document.body.classList.contains('paper-theme');
        if (nowPaper !== lastPaper) {
          lastPaper = nowPaper;
          if (activeId !== 'organic') refreshActive();
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    mounted = true;
    renderToolsBar();
    return true;
  }

  function renderPills() {
    if (!ensureBar()) return;
    const items = [...registry.values()].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    pillsEl.innerHTML = items.map((s) => {
      const isAct = s.id === activeId;
      const st = getStars(s.id);
      const starBadge = st > 0 ? `<span style="color:#fbbf24;font-size:10.5px;margin-left:2px;">${'★'.repeat(st)}</span>` : '';
      return `<button type="button" class="subj-btn ${isAct ? 'active' : ''}" data-subj="${s.id}" aria-pressed="${isAct}" title="${s.title || s.label}">
        ${s.icon || '🧪'} ${s.label}${s.th ? ` <span class="th-lbl">${s.th}</span>` : ''}${starBadge}
      </button>`;
    }).join('');

    const activeBtn = pillsEl.querySelector('.subj-btn.active');
    if (activeBtn && activeBtn.scrollIntoView) {
      try { activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' }); } catch (_) {}
    }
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

    registry.set(cfg.id, {
      id: cfg.id,
      order: cfg.order ?? 50,
      icon: cfg.icon || '🧪',
      label: cfg.label || cfg.id,
      th: cfg.th || '',
      title: cfg.title || cfg.label || cfg.id,
      screenEl,
      render: typeof cfg.render === 'function' ? cfg.render : null,
      onHide: typeof cfg.onHide === 'function' ? cfg.onHide : null
    });
    if (mounted) renderPills();
    return screenEl;
  }

  function switchTo(id) {
    if (!registry.has(id)) return false;
    const prev = registry.get(activeId);
    if (prev && prev.onHide && activeId !== id) {
      try { prev.onHide(); } catch (_) {}
    }
    if (activeId === 'organic' && id !== 'organic' && global.ChemQuiz && global.ChemQuiz.stop) {
      global.ChemQuiz.stop();
    }

    activeId = id;
    document.body.dataset.subject = activeId;
    const isOrg = id === 'organic';

    if (!isOrg) {
      awardStar(id, 1);
      bumpMission('explore', 1);
    }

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
    bumpMission('lab', 1);
    if (global.ChemApp && global.ChemApp.switchToMode) {
      global.ChemApp.switchToMode('builder');
      if (nameOrSpec && global.ChemBuilder) {
        const lay = (global.ChemBuilder.resolveAnyToLayout && global.ChemBuilder.resolveAnyToLayout(nameOrSpec))
          || global.ChemBuilder.buildFromName(nameOrSpec)
          || global.ChemBuilder.buildFromSpec(nameOrSpec);
        if (lay) global.ChemApp.applyBuiltLayout(lay, nameOrSpec);
      }
    }
  }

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
    document.body.dataset.subject = activeId;
    ensureBar();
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
    renderToolsBar();
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();

  global.ChemSubjects = {
    register,
    switchTo,
    refreshActive,
    openInOrganicBuilder,
    awardStar,
    getStars,
    bumpMission,
    openDailyModal,
    openLabBenchModal,
    launchWeakSpotDrill,
    getActive: () => activeId,
    isOrganicActive: () => activeId === 'organic',
    list: () => [...registry.values()].sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    version: '2.0.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);