/**
 * quiz_mode.js v2.7 — Adaptive Split-Screen Quiz Controller (Pre-Organic + IUPAC 2013/2025)
 * Upgrades in v2.7:
 *  - Integrates PRE_ORGANIC_TRIVIA (VSEPR, Formal Charge, σ/π, Polarity/IMFs, ARIO pKₐ, Lewis)
 *    as both a dedicated "Pre-Organic Foundations" category and part of All Topics
 *  - Fixes loose substring false-positives in Naming and Skeletal/Lewis drawing grading
 *  - Adds anti-repeat question guard, shuffled choices, ChemI18nTH grading & 1–4/A–D shortcuts
 *  - Syncs both Hex and Lewis pads on Paper/Dark theme toggles + null-safe DOM guards
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const PRE_ORG_CAT = 'Pre-Organic';
  const qd = () => global.ChemQuizData || {
    FEEDBACK: { firstTry:['Nice!'], streak:['🔥'], retryOk:['Got it!'], close:['Close!'], wrong:['Incorrect!'] },
    CORE_POOL: [], BRACKET_POOL: [], ORGANIC_TRIVIA: [], HYDROCARBON_TRIVIA: [], CIS_TRANS_TRIVIA: [], PRE_ORGANIC_TRIVIA: []
  };
  const pickRand = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const qState = {
    bridge: null,
    enabledTypes: new Set(['skeletal_draw', 'naming', 'condensed_type', 'lewis_grid', 'choices']),
    category: 'ALL',
    gameMode: 'practice',
    timeLeft: 60, timerId: null, hearts: 3, gameOver: false,
    current: null, origVisualHTML: '', lastQuestionKey: '',
    score: 0, total: 0, streak: 0,
    attempts: 0, hintStep: 0,
    wrongHistory: [],
    canAdvance: false, pendingConfirm: null, selectedChoice: null
  };

  /* --- STRING, THAI & CLOSENESS HELPERS --- */
  function normThaiDigits(s) {
    const td = '๐๑๒๓๔๕๖๗๘๙';
    let out = String(s || '');
    for (let i = 0; i < 10; i++) out = out.split(td[i]).join(String(i));
    return out;
  }
  function normText(s) {
    return normThaiDigits(s)
      .toLowerCase()
      .replace(/[–—−]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function stripSubs(s) {
    return normThaiDigits(s).replace(/[₀-₉]/g, (c) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c)));
  }
  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function expandValidNameTokens(rawList) {
    const out = new Set();
    for (const raw of rawList) {
      if (!raw) continue;
      const full = normText(raw);
      if (full) out.add(full);
      const noParen = normText(String(raw).replace(/\([^)]*\)/g, ''));
      if (noParen) out.add(noParen);
      // Split display strings like "Vinyl chloride — PVC (#3)" or "MEK / Ethyl methyl ketone"
      String(raw).replace(/\([^)]*\)/g, '').split(/[\/—–,;]/).forEach((seg) => {
        const clean = normText(seg).replace(/\bpin\b/g, '').trim();
        if (clean.length >= 2) out.add(clean);
      });
    }
    return [...out];
  }

  function thaiAliases(thStr) {
    if (!thStr) return [];
    if (global.ChemI18nTH && global.ChemI18nTH.thaiAliases) return global.ChemI18nTH.thaiAliases(thStr);
    const out = new Set([String(thStr).trim()]);
    String(thStr).split(/[\/,;]|หรือ/).forEach((part) => {
      const c = part.trim();
      if (c) out.add(c);
      const noP = c.replace(/\([^)]*\)/g, '').trim();
      if (noP) out.add(noP);
      const inP = c.match(/\(([^)]+)\)/);
      if (inP && inP[1]) out.add(inP[1].trim());
    });
    return [...out].filter(Boolean);
  }

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = Array.from({ length: m + 1 }, (_, i) => { const r = new Int32Array(n + 1); r[0] = i; return r; });
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[m][n];
  }

  function findClosestSuggestion(guessRaw, candidates, maxDist = 3) {
    const g = normText(stripSubs(guessRaw)).replace(/\s+/g, '');
    if (g.length < 2) return null;
    let best = null, bestD = maxDist + 1;
    for (const cand of candidates) {
      if (!cand) continue;
      const clean = String(cand).replace(/\s*\([^)]*\)\s*$/, '').trim();
      const cn = normText(stripSubs(clean)).replace(/\s+/g, '');
      if (!cn || cn === g) continue;
      const d = levenshtein(g, cn);
      if (d <= maxDist && d < bestD) { bestD = d; best = clean; }
    }
    return best ? { suggestion: best, dist: bestD } : null;
  }

  function isFormulaClose(guessRaw, targetMol) {
    const g = stripSubs(guessRaw).replace(/\s+/g, '').toLowerCase();
    const t = stripSubs(targetMol).replace(/\s+/g, '').toLowerCase();
    if (!g || !t) return false;
    if (levenshtein(g, t) <= 3) return true;
    const cG = g.match(/c(\d*)/), cT = t.match(/c(\d*)/);
    return !!(cG && cT && (cG[1] ? Number(cG[1]) : 1) === (cT[1] ? Number(cT[1]) : 1));
  }

  function renderSVG(layout, w, h, mode, preserveCoords = false) {
    const isPaper = document.body.classList.contains('paper-theme');
    return global.ChemRender.renderLayoutSVG(layout, {
      width: w, height: h, style: mode === 'lewis' ? 'lewis' : 'ring',
      preserveCoords,
      bgPill: isPaper ? '#ffffff' : '#0f172a', maxScale: mode === 'lewis' ? 34 : 30
    });
  }

  function buildQuestionVisualHTML(cur) {
    if (!cur || !cur.visualSpec) return '';
    const v = cur.visualSpec;
    if (v.kind === 'svg') return renderSVG(v.layout, v.w, v.h, v.mode, !!v.preserveCoords);
    return v.html || '';
  }

  function refreshTheme() {
    const cur = qState.current;
    if (!cur) return;
    if (cur.visualSpec && cur.visualSpec.kind === 'svg') {
      const fresh = buildQuestionVisualHTML(cur);
      qState.origVisualHTML = fresh;
      const box = $('qsQuestionVisual');
      if (box && !cur.revealedVisual) box.innerHTML = fresh;
      else if (box && cur.revealedVisual) {
        box.innerHTML = renderSVG(cur.targetLayout, cur.type === 'lewis_grid' ? 260 : 240, cur.type === 'lewis_grid' ? 130 : 120, cur.type === 'lewis_grid' ? 'lewis' : 'skeletal');
      }
    }
    if (cur.type === 'choices' && cur.sub === 'pick_picture' && cur.cards) {
      document.querySelectorAll('#qChoicesGrid .qs-choice').forEach((btn, i) => {
        if (cur.cards[i] && cur.cards[i].lay) {
          btn.innerHTML = `${renderSVG(cur.cards[i].lay, 170, 88, 'skeletal')}<span class="hint-text" style="font-size:10px;">${String.fromCharCode(65 + i)}</span>`;
        }
      });
    }
    if (global.ChemQuizPads) {
      if (global.ChemQuizPads.renderLewisGrid) global.ChemQuizPads.renderLewisGrid();
      if (global.ChemQuizPads.renderHexPad) global.ChemQuizPads.renderHexPad();
    }
  }

  function matchesTargetStructure(res, cur) {
    if (!res || !cur) return false;
    const resTokens = expandValidNameTokens([res.name]);
    const validTokens = new Set(expandValidNameTokens([
      cur.targetIUPAC,
      cur.item && cur.item.iupac,
      cur.item && cur.item.display,
      ...(cur.item && cur.item.aliases ? cur.item.aliases : [])
    ]));

    if (resTokens.some((tok) => validTokens.has(tok))) return true;

    // Fallback: compare condensed formula + ring count + edge count if identical molecular formula
    if (res.formula && cur.targetMol && res.formula === cur.targetMol && res.info && cur.targetInfo) {
      if (res.info.rings === cur.targetInfo.rings && res.info.activeEdges.length === cur.targetInfo.activeEdges.length) {
        const resCond = qState.bridge && qState.bridge.computeCondensedForLayout
          ? normText(stripSubs(qState.bridge.computeCondensedForLayout({ nodes: res.info.nodes, edges: res.info.activeEdges })))
          : '';
        const tgtCond = normText(stripSubs(cur.targetCond || ''));
        if (resCond && tgtCond && resCond === tgtCond) return true;
      }
    }
    return false;
  }

  /* --- 3-STACK WRONG ANSWER BANNER --- */
  function pushWrongHistory(typedText, suggestion, targetInputId) {
    qState.wrongHistory.push({ text: typedText, suggestion: suggestion || null, targetInputId });
    if (qState.wrongHistory.length > 3) qState.wrongHistory.shift();
    renderWrongStack(targetInputId === 'qCondInput' ? 'qsCondWrongStack' : 'qsWrongStack');
  }
  function clearWrongHistory() {
    qState.wrongHistory = [];
    ['qsWrongStack', 'qsCondWrongStack'].forEach((id) => { const el = $(id); if (el) el.innerHTML = ''; });
  }
  function renderWrongStack(stackId) {
    const box = $(stackId);
    if (!box) return;
    box.innerHTML = qState.wrongHistory.map((item, idx) => {
      const sugHtml = item.suggestion
        ? `<div class="qs-dym"><span>Did you mean <b>${escHtml(item.suggestion)}</b>? <span class="th-lbl">หมายถึงคำนี้ไหม?</span></span><button type="button" class="btn xs emerald" data-dymidx="${idx}">Yes</button></div>`
        : `<span class="hint-text" style="font-size:10.5px;">Incorrect</span>`;
      return `<div class="qs-wrong-row"><span class="qs-wrong-txt">✕ ${escHtml(item.text)}</span>${sugHtml}</div>`;
    }).join('');
  }

  function setNextEnabled(enabled) {
    qState.canAdvance = !!enabled;
    const nextBtn = $('qsNextBtn');
    if (nextBtn) { nextBtn.disabled = !enabled; nextBtn.classList.toggle('qs-next-locked', !enabled); }
    const retryBtn = $('qsRetryBtn');
    if (retryBtn) retryBtn.style.display = (enabled && !qState.gameOver) ? 'inline-flex' : 'none';
  }

  /* --- RETRY / BACK TO SAME QUESTION --- */
  function retryCurrentQuestion() {
    const cur = qState.current;
    if (!cur || qState.gameOver) return;
    closeConfirmBanner(); clearWrongHistory();
    qState.attempts = 0; qState.hintStep = 0; qState.selectedChoice = null; cur.isReplay = true; cur.revealedVisual = false;
    setNextEnabled(false);
    const freshHTML = buildQuestionVisualHTML(cur) || qState.origVisualHTML;
    if (freshHTML && $('qsQuestionVisual')) $('qsQuestionVisual').innerHTML = freshHTML;
    const hb = $('qsHintBanner');
    if (hb) { hb.classList.remove('show'); hb.innerHTML = ''; }
    $('qsFeedback').textContent = '↺ Question reset — ready to try again!';
    $('qsFeedback').style.color = '#7dd3fc';

    if (cur.type === 'naming') { $('qNameInput').value = ''; $('qCommonInput').value = ''; $('qNameInput').focus(); }
    else if (cur.type === 'condensed_type') { $('qCondInput').value = ''; $('qCondInput').focus(); }
    else if (cur.type === 'skeletal_draw' && global.ChemQuizPads) global.ChemQuizPads.hexClear();
    else if (cur.type === 'lewis_grid' && global.ChemQuizPads) global.ChemQuizPads.lewClear();
    else if (cur.type === 'choices') document.querySelectorAll('#qChoicesGrid .qs-choice').forEach((b) => b.classList.remove('selected', 'correct', 'wrong'));
  }

  /* --- PROGRESSIVE HINT --- */
  function showHint() {
    const cur = qState.current, hb = $('qsHintBanner');
    if (!cur || !hb) return;
    qState.hintStep++;
    let msg = '';
    if (cur.type === 'naming') {
      if (cur.askFormula) {
        const plain = stripSubs(cur.targetMol);
        msg = qState.hintStep === 1
          ? `💡 Hint 1: This molecule has <b>${cur.targetC} Carbon</b> atom${cur.targetC === 1 ? '' : 's'} (${cur.tag}).`
          : `💡 Hint 2: Starts with <code>${plain.slice(0, Math.min(3, plain.length))}…</code> (${plain.length} characters).`;
      } else {
        const fgs = (global.ChemNomenclature && global.ChemNomenclature.detectFunctionalGroups)
          ? global.ChemNomenclature.detectFunctionalGroups(cur.targetInfo, (id) => cur.targetInfo.nodes.find((n) => n.id === id)).map((x) => x.label).join(', ')
          : cur.tag;
        msg = qState.hintStep === 1
          ? `💡 Hint 1: Has <b>${cur.targetC} Carbons</b>. Groups: <b>${fgs}</b>.`
          : `💡 Hint 2: IUPAC PIN starts with <code>${cur.item.iupac.slice(0, Math.min(4, cur.item.iupac.length))}…</code> (${cur.item.iupac.length} letters)${cur.item.th ? ` • 🇹🇭 ${cur.item.th}` : ''}.`;
      }
    } else if (cur.type === 'condensed_type') {
      msg = qState.hintStep === 1
        ? `💡 Hint 1: ${cur.item.hint || `Formula is ${cur.targetMol} with ${cur.targetC} Carbons.`}`
        : `💡 Hint 2: Starts with <code>${cur.item.bracket.slice(0, Math.min(6, cur.item.bracket.length))}…</code> (${cur.targetMol}).`;
    } else if (cur.type === 'skeletal_draw') {
      const hets = [...new Set(cur.targetInfo.nodes.filter((n) => n.el !== 'C' && n.el !== 'H').map((n) => n.el))];
      const hasDbl = cur.targetInfo.activeEdges.some((e) => e.order === 2);
      const hasTrp = cur.targetInfo.activeEdges.some((e) => e.order === 3);
      msg = qState.hintStep === 1
        ? `💡 Hint 1: Draw <b>${cur.targetC} Carbon</b> vertices${cur.targetInfo.rings ? ` + ${cur.targetInfo.rings} ring` : ''}${hets.length ? ` + heteroatom(s): <b>${hets.join(', ')}</b>` : ' (hydrocarbon only)'}.`
        : `💡 Hint 2: ${hasTrp ? 'Has a C≡C triple bond! ' : hasDbl ? 'Has a double bond (=)! ' : 'All single bonds! '}Condensed: <code>${cur.targetCond}</code>.`;
    } else if (cur.type === 'lewis_grid') {
      msg = qState.hintStep === 1
        ? `💡 Hint 1: Build <code>${cur.targetCond}</code> — tap any dot to pick/type a group, drag to the next dot to bond, and tap a bond line for <code>=</code> or <code>≡</code>.`
        : `💡 Hint 2: Formula must equal <b>${cur.targetMol}</b> (${cur.targetC} Carbon${cur.targetC === 1 ? '' : 's'}). Green dots on boxes mean full valence!`;
    } else if (cur.type === 'choices') {
      if (cur.sub === 'pre_organic') {
        msg = `💡 Hint (${cur.topic || 'Pre-Organic'}): Review lone pairs, symmetry, or the ARIO rule — you can also explore this in the top Pre-Organic tabs!`;
      } else if (cur.sub === 'cis_trans') {
        msg = `💡 Hint: Check BOTH C=C carbons — two identical groups on either carbon means NO cis/trans! Otherwise: same side = cis (Z), opposite = trans (E).`;
      } else if (cur.sub === 'is_organic') {
        msg = `💡 Hint: Carbon backbones are organic EXCEPT CO, CO₂, carbonates (CO₃²⁻), and cyanides (CN⁻), which are inorganic!`;
      } else if (cur.sub === 'is_hydrocarbon') {
        msg = `💡 Hint: Hydrocarbons contain ONLY Carbon (C) and Hydrogen (H) — zero O, N, Cl, Br!`;
      } else {
        msg = `💡 Hint: Count the carbons and spot the functional group in <b>${cur.tag}</b>!`;
      }
    }
    hb.innerHTML = msg;
    hb.classList.add('show');
  }

  /* --- CONFIRMATION BANNER --- */
  function openConfirmBanner(action) {
    if (qState.canAdvance && action === 'reveal') return;
    qState.pendingConfirm = action;
    const ov = $('qsConfirmOverlay'), title = $('qsConfirmTitle'), desc = $('qsConfirmDesc'), okBtn = $('qsConfirmOkBtn');
    if (!ov) return;
    if (action === 'skip') {
      title.innerHTML = '⏭️ Skip This Question? <span class="th-lbl">ข้ามข้อนี้ไหม?</span>';
      desc.textContent = 'Skipping moves to a new question and resets your current streak. Continue?';
      okBtn.innerHTML = 'Confirm Skip <span class="th-lbl">ข้าม</span>';
      okBtn.className = 'btn primary';
    } else {
      title.innerHTML = '👁️ Reveal the Answer? <span class="th-lbl">ดูเฉลยไหม?</span>';
      desc.textContent = 'Revealing shows the solution, resets your streak, and unlocks Next Question.';
      okBtn.innerHTML = 'Confirm Reveal <span class="th-lbl">เฉลย</span>';
      okBtn.className = 'btn amber';
    }
    ov.classList.add('show');
  }
  function closeConfirmBanner() {
    qState.pendingConfirm = null;
    const ov = $('qsConfirmOverlay');
    if (ov) ov.classList.remove('show');
  }

  /* --- MASTERY & POOL --- */
  function getMastery() { return global.ChemStorage ? global.ChemStorage.getMastery() : {}; }
  function recordMastery(key, tag, ok) {
    if (!key) return;
    const m = { ...getMastery() }, cur = m[key] ? { ...m[key] } : { box: 1, ok: 0, miss: 0, tag: tag || 'General' };
    if (ok) { cur.ok++; cur.box = Math.min(4, cur.box + 1); } else { cur.miss++; cur.box = 1; }
    m[key] = cur;
    if (global.ChemStorage) {
      global.ChemStorage.setMastery(m);
      if (ok && tag !== PRE_ORG_CAT) global.ChemStorage.recordDiscovery(key);
    }
    renderMasteryBar();
  }
  function getPool() {
    const seen = new Set(), out = [];
    const add = (it) => {
      if (!it || !it.build || !it.iupac || it.build === 'alkane:16' || it.build === 'alkane:12' || /[+-]$/.test(it.build)) return;
      const k = it.iupac.toLowerCase();
      if (!seen.has(k)) { seen.add(k); out.push(it); }
    };
    (global.CUSTOM_COMPOUNDS || []).forEach(add);
    qd().CORE_POOL.forEach(add);
    if (qState.category === 'ALL' || qState.category === PRE_ORG_CAT) return out;
    const filtered = out.filter((x) => x.tag === qState.category);
    return filtered.length ? filtered : out;
  }
  function getLewisFriendlyPool(pool) {
    const out = pool.filter((x) => {
      if (x.build.startsWith('benzene:') || x.build.startsWith('direct:')) return false;
      if (x._lewOk === undefined && global.ChemBuilder) {
        const lay = global.ChemBuilder.buildFromSpec(x.build);
        const heavyCnt = lay && lay.nodes ? lay.nodes.filter((n) => n.el !== 'H').length : 99;
        const info = lay ? global.ChemRender.analyzeLayout(lay) : null;
        x._lewOk = !!(info && info.rings === 0 && heavyCnt >= 2 && heavyCnt <= 6);
      }
      return x._lewOk !== false;
    });
    return out.length ? out : pool;
  }
  function pickWeighted(pool) {
    if (!pool.length) return qd().CORE_POOL[0];
    const noRep = pool.length > 1 ? pool.filter((it) => (it.iupac || '').toLowerCase() !== qState.lastQuestionKey) : pool;
    const src = noRep.length ? noRep : pool;
    const m = getMastery();
    const ws = src.map((it) => Math.pow(2, 4 - ((m[(it.iupac || '').toLowerCase()] || { box: 1 }).box)));
    let r = Math.random() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < src.length; i++) { r -= ws[i]; if (r <= 0) return src[i]; }
    return src[src.length - 1];
  }
  function pickTriviaNonRepeating(arr, keyFn) {
    if (!arr || !arr.length) return null;
    const filt = arr.length > 1 ? arr.filter((x) => keyFn(x) !== qState.lastQuestionKey) : arr;
    return pickRand(filt.length ? filt : arr);
  }
  function renderMasteryBar() {
    const bar = $('qsMasteryBar');
    if (!bar) return;
    const byTag = new Map(), mast = getMastery();
    for (const it of getPool()) {
      const t = it.tag || 'General', m = mast[it.iupac.toLowerCase()];
      if (!byTag.has(t)) byTag.set(t, { tot: 0, pts: 0 });
      const row = byTag.get(t);
      row.tot++;
      row.pts += m ? (m.box - 1) / 3 : 0;
    }
    bar.innerHTML = [...byTag.entries()].slice(0, 5).map(([tag, d]) => {
      const pct = Math.round((d.pts / Math.max(1, d.tot)) * 100);
      return `<span class="mastery-pill ${pct >= 65 ? 'high' : ''}">${tag}: ${pct}%</span>`;
    }).join('');
  }
  function updateScoreUI() {
    const b = $('qsScoreBadge');
    if (b) b.textContent = `Score ${qState.score}/${qState.total} • 🔥 ${qState.streak}`;
  }

  /* --- SPRINT / HEARTS --- */
  function stopTimer() { if (qState.timerId) { clearInterval(qState.timerId); qState.timerId = null; } }
  function setGameMode(m) {
    stopTimer();
    qState.gameMode = m; qState.gameOver = false; qState.score = 0; qState.total = 0; qState.streak = 0; qState.timeLeft = 60; qState.hearts = 3;
    const tb = $('qsTimerBadge'), hb = $('qsHeartsBadge');
    if (tb) tb.style.display = m === 'sprint' ? 'inline-flex' : 'none';
    if (hb) hb.style.display = m === 'hearts' ? 'inline-flex' : 'none';
    if (m === 'sprint' && tb) {
      tb.textContent = '⏱️ 60s';
      qState.timerId = setInterval(() => {
        qState.timeLeft--;
        tb.textContent = `⏱️ ${Math.max(0, qState.timeLeft)}s`;
        if (qState.timeLeft <= 0) {
          stopTimer();
          qState.gameOver = true;
          setNextEnabled(true);
          $('qsFeedback').textContent = `🏁 Time’s up! Sprint Score: ${qState.score}/${qState.total} — Tap Next Question to restart!`;
          $('qsFeedback').style.color = '#fde68a';
        }
      }, 1000);
    } else if (m === 'hearts' && hb) {
      hb.textContent = '❤️❤️❤️';
    }
    nextQuestion();
  }

  function showAnswerBox(mode) {
    if ($('qBoxNaming')) $('qBoxNaming').classList.toggle('show', mode === 'naming');
    if ($('qBoxCondensed')) $('qBoxCondensed').classList.toggle('show', mode === 'condensed_type');
    if ($('qBoxHex')) $('qBoxHex').classList.toggle('show', mode === 'skeletal_draw');
    if ($('qBoxLewis')) $('qBoxLewis').classList.toggle('show', mode === 'lewis_grid');
    if ($('qBoxChoices')) $('qBoxChoices').classList.toggle('show', mode === 'choices');
  }

  /* --- QUESTION GENERATOR --- */
  function nextQuestion() {
    if (!global.ChemBuilder || !global.ChemRender) return;
    closeConfirmBanner(); clearWrongHistory();
    if (qState.gameOver) { setGameMode(qState.gameMode); return; }
    qState.attempts = 0; qState.hintStep = 0; qState.selectedChoice = null; setNextEnabled(false);
    $('qsFeedback').textContent = '';
    if ($('qNameInput')) $('qNameInput').value = '';
    if ($('qCommonInput')) $('qCommonInput').value = '';
    if ($('qCondInput')) $('qCondInput').value = '';
    if ($('qChoicesGrid')) $('qChoicesGrid').innerHTML = '';
    const hb = $('qsHintBanner');
    if (hb) { hb.classList.remove('show'); hb.innerHTML = ''; }

    const activeTypes = [...qState.enabledTypes];
    if (!activeTypes.length) { qState.enabledTypes.add('choices'); activeTypes.push('choices'); syncTypeToggles(); }

    const D = qd();
    const forcePreOrg = qState.category === PRE_ORG_CAT && Array.isArray(D.PRE_ORGANIC_TRIVIA) && D.PRE_ORGANIC_TRIVIA.length > 0;
    const qType = forcePreOrg ? 'choices' : activeTypes[Math.floor(Math.random() * activeTypes.length)];
    const pool = getPool();

    if (qType === 'choices') {
      showAnswerBox('choices');
      const hasPreOrg = Array.isArray(D.PRE_ORGANIC_TRIVIA) && D.PRE_ORGANIC_TRIVIA.length > 0;
      const subPool = forcePreOrg
        ? ['pre_organic']
        : (hasPreOrg ? ['pre_organic', 'cis_trans', 'is_organic', 'is_hydrocarbon', 'pick_picture', 'pick_name'] : ['cis_trans', 'is_organic', 'is_hydrocarbon', 'pick_picture', 'pick_name']);
      const sub = pickRand(subPool);

      if (sub === 'pre_organic' && hasPreOrg) {
        const t = pickTriviaNonRepeating(D.PRE_ORGANIC_TRIVIA, (x) => `pre_${x.q.slice(0, 28)}`);
        const opts = shuffle(t.choices);
        const lay = t.build ? global.ChemBuilder.buildFromSpec(t.build) : null;
        const visualSpec = lay
          ? { kind:'svg', layout:lay, w:250, h:125, mode:'lewis', preserveCoords:false }
          : { kind:'html', html:`<div class="qs-big-formula">⚛️ ${escHtml(t.topic)}</div>` };
        const qKey = `pre_${t.q.slice(0, 28)}`;
        qState.lastQuestionKey = qKey;
        qState.current = { type:'choices', sub, topic:t.topic, ans:t.ans, exp:t.exp, key:qKey, tag:PRE_ORG_CAT, opts, visualSpec };
        $('qsTypePill').innerHTML = `⚛️ Pre-Organic • ${escHtml(t.topic)} <span class="th-lbl">พื้นฐานเคมี</span>`;
        $('qsQuestionText').innerHTML = escHtml(t.q);
        $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
        $('qChoicesGrid').innerHTML = opts.map((o, i) => `<button class="qs-choice" data-qc="${i}"><b>${String.fromCharCode(65 + i)}.</b> ${escHtml(o)}</button>`).join('');
      } else if (sub === 'cis_trans') {
        const t = pickTriviaNonRepeating(D.CIS_TRANS_TRIVIA, (x) => x.name.toLowerCase());
        const lay = global.ChemBuilder.buildFromSpec(t.spec);
        const visualSpec = { kind:'svg', layout:lay, w:280, h:135, mode:'lewis', preserveCoords:true };
        qState.lastQuestionKey = t.name.toLowerCase();
        qState.current = { type:'choices', sub, ans:t.ans, exp:t.exp, key:t.name.toLowerCase(), tag:'Cis / Trans', opts:['cis (Z) Isomer', 'trans (E) Isomer', 'Cannot have cis/trans'], visualSpec };
        $('qsTypePill').innerHTML = '☑️ Choice • Cis / Trans <span class="th-lbl">ไอโซเมอร์ซิส-ทรานส์</span>';
        $('qsQuestionText').innerHTML = `Classify this alkene: is it <b>cis (Z)</b>, <b>trans (E)</b>, or <b>cannot have cis/trans</b>? <span class="th-lbl">(เป็นซิส ทรานส์ หรือไม่มีไอโซเมอร์เรขาคณิต?)</span>`;
        $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
        $('qChoicesGrid').innerHTML = qState.current.opts.map((o, i) => `<button class="qs-choice" data-qc="${i}"><b>${o}</b></button>`).join('');
      } else if (sub === 'is_organic') {
        const t = pickTriviaNonRepeating(D.ORGANIC_TRIVIA, (x) => x.name.toLowerCase());
        const ans = t.isOrg ? 'Yes — Organic Compound' : 'No — Inorganic Compound';
        const lay = t.build ? global.ChemBuilder.buildFromSpec(t.build) : null;
        const visualSpec = lay ? { kind:'svg', layout:lay, w:240, h:120, mode:'lewis', preserveCoords:false } : { kind:'html', html:`<div class="qs-big-formula">${t.formula}</div>` };
        qState.lastQuestionKey = t.name.toLowerCase();
        qState.current = { type:'choices', sub, ans, exp:t.exp, key:t.name.toLowerCase(), tag:'Organic Trivia', opts:['Yes — Organic Compound', 'No — Inorganic Compound'], visualSpec };
        $('qsTypePill').innerHTML = '☑️ Choice • Organic vs Inorganic <span class="th-lbl">สารอินทรีย์หรือไม่?</span>';
        $('qsQuestionText').innerHTML = `Is <b>${t.name}</b> (<code style="color:var(--accent);">${t.formula}</code>) an <b>Organic Compound</b>? <span class="th-lbl">(${t.th} เป็นสารประกอบอินทรีย์หรือไม่?)</span>`;
        $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
        $('qChoicesGrid').innerHTML = qState.current.opts.map((o, i) => `<button class="qs-choice" data-qc="${i}"><b>${o}</b></button>`).join('');
      } else if (sub === 'is_hydrocarbon') {
        const t = pickTriviaNonRepeating(D.HYDROCARBON_TRIVIA, (x) => x.name.toLowerCase());
        const ans = t.isHC ? 'Yes — Hydrocarbon (C & H only)' : 'No — Not a Hydrocarbon';
        const lay = global.ChemBuilder.buildFromSpec(t.build);
        const visualSpec = { kind:'svg', layout:lay, w:240, h:120, mode:'skeletal', preserveCoords:false };
        qState.lastQuestionKey = t.name.toLowerCase();
        qState.current = { type:'choices', sub, ans, exp:t.exp, key:t.name.toLowerCase(), tag:'Hydrocarbons', opts:['Yes — Hydrocarbon (C & H only)', 'No — Not a Hydrocarbon'], visualSpec };
        $('qsTypePill').innerHTML = '☑️ Choice • Hydrocarbon Check <span class="th-lbl">สารไฮโดรคาร์บอนหรือไม่?</span>';
        $('qsQuestionText').innerHTML = `Is <b>${t.name}</b> (<code style="color:var(--accent);">${t.formula}</code>) a <b>Hydrocarbon</b>? <span class="th-lbl">(${t.th} เป็นสารประกอบไฮโดรคาร์บอนหรือไม่?)</span>`;
        $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
        $('qChoicesGrid').innerHTML = qState.current.opts.map((o, i) => `<button class="qs-choice" data-qc="${i}"><b>${o}</b></button>`).join('');
      } else if (sub === 'pick_picture') {
        const item = pickWeighted(pool), lay = global.ChemBuilder.buildFromSpec(item.build);
        const dists = shuffle(pool.filter((x) => x.iupac !== item.iupac)).slice(0, 3);
        const cards = shuffle([{ item, lay, ok:true }, ...dists.map((d) => ({ item:d, lay:global.ChemBuilder.buildFromSpec(d.build), ok:false }))].filter((c) => c.lay));
        const visualSpec = { kind:'html', html:`<div class="qs-big-formula">${item.icon ? item.icon + ' ' : ''}${item.iupac}${item.th ? `<div class="th-lbl" style="display:block;font-size:13px;margin-top:4px;">${item.th}</div>` : ''}</div>` };
        qState.lastQuestionKey = item.iupac.toLowerCase();
        qState.current = { type:'choices', sub, item, cards, key:item.iupac.toLowerCase(), tag:item.tag, ans:item.iupac, exp:`Matched ${item.iupac}${item.display ? ` (${item.display})` : ''}`, visualSpec };
        $('qsTypePill').innerHTML = '☑️ Choice • Match Picture <span class="th-lbl">จับคู่สูตรแบบเส้นและมุม</span>';
        $('qsQuestionText').innerHTML = `Select the skeletal picture for <b>${item.iupac}</b>${item.display ? ` <span style="color:var(--amber);">(${item.display})</span>` : ''}:`;
        $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
        $('qChoicesGrid').innerHTML = cards.map((c, i) => `<button class="qs-choice" data-qc="${i}">${renderSVG(c.lay, 170, 88, 'skeletal')}<span class="hint-text" style="font-size:10px;">${String.fromCharCode(65 + i)}</span></button>`).join('');
      } else {
        const item = pickWeighted(pool), lay = global.ChemBuilder.buildFromSpec(item.build);
        const dists = shuffle(pool.filter((x) => x.iupac !== item.iupac)).slice(0, 3);
        const cards = shuffle([{ item, ok:true }, ...dists.map((d) => ({ item:d, ok:false }))]);
        const visualSpec = { kind:'svg', layout:lay, w:250, h:130, mode:Math.random() < 0.5 ? 'skeletal' : 'lewis', preserveCoords:false };
        qState.lastQuestionKey = item.iupac.toLowerCase();
        qState.current = { type:'choices', sub, item, cards, key:item.iupac.toLowerCase(), tag:item.tag, ans:item.iupac, exp:`This structure is ${item.iupac}${item.display ? ` (${item.display})` : ''}`, visualSpec };
        $('qsTypePill').innerHTML = '☑️ Choice • Identify Compound <span class="th-lbl">เลือกชื่อสารให้ถูกต้อง</span>';
        $('qsQuestionText').innerHTML = `Which compound matches this structure? <span class="th-lbl">(สารโครงสร้างนี้คือสารใด?)</span>`;
        $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
        $('qChoicesGrid').innerHTML = cards.map((c, i) => `<button class="qs-choice" data-qc="${i}"><b>${c.item.iupac}</b>${c.item.display ? `<small style="color:var(--muted);">${c.item.display}</small>` : ''}</button>`).join('');
      }
      qState.origVisualHTML = $('qsQuestionVisual').innerHTML; updateScoreUI(); renderMasteryBar(); return;
    }

    if (qType === 'condensed_type') {
      showAnswerBox('condensed_type');
      const bPool = qState.category === 'ALL' ? D.BRACKET_POOL : D.BRACKET_POOL.filter((x) => x.tag === qState.category);
      const item = pickWeighted(bPool.length ? bPool : D.BRACKET_POOL);
      const targetLayout = global.ChemBuilder.buildFromSpec(item.build);
      if (!targetLayout) return;
      const targetInfo = global.ChemRender.analyzeLayout(targetLayout), getN = (id) => targetInfo.nodes.find((n) => n.id === id);
      const targetIUPAC = global.ChemNomenclature ? global.ChemNomenclature.commonName(targetInfo, getN) : item.iupac;
      const targetMol = global.ChemNomenclature ? global.ChemNomenclature.molecularFormula(targetInfo.nodes) : '';
      const visualSpec = { kind:'svg', layout:targetLayout, w:280, h:135, mode:Math.random() < 0.65 ? 'skeletal' : 'lewis', preserveCoords:false };
      qState.lastQuestionKey = item.iupac.toLowerCase();
      qState.current = { type:'condensed_type', item, targetLayout, targetInfo, targetIUPAC, targetMol, targetCond:item.bracket, targetC:targetInfo.nodes.filter((n) => n.el === 'C').length, key:item.iupac.toLowerCase(), tag:item.tag, visualSpec };
      $('qsTypePill').innerHTML = '( ) Bracket / Condensed Form <span class="th-lbl">สูตรโครงสร้างแบบย่อ</span>';
      $('qsQuestionText').innerHTML = `Write the <b>Bracket / Condensed Formula</b> for <b>${item.iupac}</b> <span class="th-lbl">(${item.th || 'เขียนสูตรโครงสร้างแบบย่อ'})</span>:`;
      $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
      qState.origVisualHTML = $('qsQuestionVisual').innerHTML; updateScoreUI(); renderMasteryBar(); return;
    }

    const fPool = qType === 'lewis_grid' ? getLewisFriendlyPool(pool) : pool;
    const item = pickWeighted(fPool), targetLayout = global.ChemBuilder.buildFromSpec(item.build);
    if (!targetLayout) return;
    const targetInfo = global.ChemRender.analyzeLayout(targetLayout), getN = (id) => targetInfo.nodes.find((n) => n.id === id);
    const targetIUPAC = global.ChemNomenclature ? global.ChemNomenclature.commonName(targetInfo, getN) : item.iupac;
    const targetMol = global.ChemNomenclature ? global.ChemNomenclature.molecularFormula(targetInfo.nodes) : '';
    const targetCond = qState.bridge ? qState.bridge.computeCondensedForLayout(targetLayout) : '';
    qState.lastQuestionKey = item.iupac.toLowerCase();
    qState.current = { type:qType, item, targetLayout, targetInfo, targetIUPAC, targetMol, targetCond, targetC:targetInfo.nodes.filter((n) => n.el === 'C').length, key:item.iupac.toLowerCase(), tag:item.tag };

    if (qType === 'naming') {
      showAnswerBox('naming');
      const askFormula = Math.random() < 0.25;
      qState.current.askFormula = askFormula;
      qState.current.visualSpec = { kind:'svg', layout:targetLayout, w:260, h:130, mode:Math.random() < 0.55 ? 'skeletal' : 'lewis', preserveCoords:false };
      $('qsTypePill').innerHTML = askFormula ? '🏷️ Molecular Formula <span class="th-lbl">สูตรโมเลกุล</span>' : '🏷️ Compound Naming <span class="th-lbl">การเรียกชื่อสาร</span>';
      $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
      if (askFormula) {
        $('qsQuestionText').innerHTML = `Type the <b>Molecular Formula</b> (e.g. <code>C2H6O</code>): <span class="th-lbl">(พิมพ์สูตรโมเลกุล)</span>`;
        $('qNameInput').placeholder = 'Molecular formula…';
        $('qCommonInput').style.display = 'none';
      } else {
        $('qsQuestionText').innerHTML = `Type the <b>IUPAC Name</b>${item.display ? ' (or Common / Thai / Plastic / Oil Name)' : ' (EN or ไทย)'}: <span class="th-lbl">(พิมพ์ชื่อ IUPAC ชื่อสามัญ หรือชื่อภาษาไทย)</span>`;
        $('qNameInput').placeholder = 'IUPAC name / ชื่อไทย…';
        $('qCommonInput').style.display = item.display ? 'block' : 'none';
      }
    } else if (qType === 'skeletal_draw') {
      showAnswerBox('skeletal_draw');
      if (global.ChemQuizPads) global.ChemQuizPads.hexClear();
      qState.current.visualSpec = { kind:'html', html:`<div class="qs-big-formula">${targetCond} &nbsp;•&nbsp; ${targetMol}</div>` };
      $('qsTypePill').innerHTML = '✏️ Draw Skeletal <span class="th-lbl">วาดสูตรแบบเส้นและมุม</span>';
      $('qsQuestionText').innerHTML = `Sketch the <b>Skeletal Structure</b> for: <b>${item.icon ? item.icon + ' ' : ''}${item.iupac}</b>${item.display ? ` <span style="color:var(--amber);">(${item.display})</span>` : ''}${item.th ? ` <span class="th-lbl">(${item.th})</span>` : ''}`;
      $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
    } else if (qType === 'lewis_grid') {
      showAnswerBox('lewis_grid');
      if (global.ChemQuizPads) global.ChemQuizPads.lewClear();
      qState.current.visualSpec = { kind:'svg', layout:targetLayout, w:240, h:115, mode:'skeletal', preserveCoords:false };
      $('qsTypePill').innerHTML = '🧪 Draw Lewis / Group Chain <span class="th-lbl">สูตรแบบเส้นพันธะ</span>';
      $('qsQuestionText').innerHTML = `Build <b>${item.icon ? item.icon + ' ' : ''}${item.iupac}</b>${item.display ? ` <span style="color:var(--amber);">(${item.display})</span>` : ''} — tap dot to pick/type, drag box→dot to chain, tap bond for <b>= / ≡</b>!`;
      $('qsQuestionVisual').innerHTML = buildQuestionVisualHTML(qState.current);
    }
    qState.origVisualHTML = $('qsQuestionVisual').innerHTML; updateScoreUI(); renderMasteryBar();
  }

  /* --- GRADING --- */
  function matchesNamedAnswer(rawInput, validSet) {
    const g = normText(rawInput);
    if (g.length < 2) return false;
    if (validSet.has(g)) return true;
    const gNoSpace = g.replace(/\s+/g, '');
    for (const v of validSet) {
      if (v.replace(/\s+/g, '') === gNoSpace) return true;
    }
    if (global.ChemI18nTH && global.ChemI18nTH.hasThai(rawInput)) {
      const res = global.ChemI18nTH.resolveThaiCompoundName(rawInput);
      if (res) {
        const thResolved = expandValidNameTokens([res.iupac, res.display]);
        if (thResolved.some((t) => validSet.has(t))) return true;
      }
    }
    return false;
  }

  function checkAnswer() {
    const cur = qState.current;
    if (!cur || qState.canAdvance) return;
    let ok = false, isClose = false, detail = '';

    if (cur.type === 'choices') {
      if (qState.selectedChoice === null) {
        $('qsFeedback').textContent = 'Tap one of the choices first!';
        $('qsFeedback').style.color = '#fbbf24';
        return;
      }
      const idx = qState.selectedChoice, btns = document.querySelectorAll('#qChoicesGrid .qs-choice');
      if (cur.cards) {
        ok = !!cur.cards[idx].ok;
        if (ok) { btns[idx].classList.add('correct'); detail = cur.exp; }
        else {
          btns[idx].classList.add('wrong'); btns[idx].classList.remove('selected'); qState.selectedChoice = null;
          isClose = !!(cur.item && cur.cards[idx].item && cur.cards[idx].item.tag === cur.item.tag);
          detail = isClose ? 'Same compound family — look closer!' : '';
        }
      } else {
        const picked = cur.opts[idx];
        ok = picked === cur.ans;
        if (ok) { btns[idx].classList.add('correct'); detail = cur.exp; }
        else {
          btns[idx].classList.add('wrong'); btns[idx].classList.remove('selected'); qState.selectedChoice = null;
          if (cur.sub === 'cis_trans' && cur.ans !== 'Cannot have cis/trans' && picked !== 'Cannot have cis/trans') {
            isClose = true;
            detail = 'Right that it has cis/trans — check same-side vs opposite!';
          }
        }
      }
    } else if (cur.type === 'naming') {
      const raw1 = $('qNameInput').value.trim(), raw2 = $('qCommonInput').value.trim();
      if (!raw1 && !raw2) {
        $('qsFeedback').textContent = 'Type your answer first!';
        $('qsFeedback').style.color = '#fbbf24';
        return;
      }
      if (cur.askFormula) {
        ok = stripSubs(normText(raw1)).replace(/\s+/g, '') === stripSubs(cur.targetMol).toLowerCase();
        if (ok) detail = `(${cur.targetMol} — ${cur.targetIUPAC})`;
        else {
          const dym = findClosestSuggestion(raw1, [stripSubs(cur.targetMol)], 3);
          isClose = !!dym || isFormulaClose(raw1, cur.targetMol);
          pushWrongHistory(raw1, dym ? dym.suggestion : null, 'qNameInput');
          detail = isClose ? 'Check your H or heteroatom count!' : '';
        }
      } else {
        const validRaw = [cur.item.iupac, cur.item.display, ...(cur.item.aliases || []), ...thaiAliases(cur.item.th), cur.targetIUPAC].filter(Boolean);
        const validSet = new Set(expandValidNameTokens(validRaw));
        const m1 = raw1 ? matchesNamedAnswer(raw1, validSet) : false;
        const m2 = !raw2 || matchesNamedAnswer(raw2, validSet);
        ok = raw1 ? (m1 && m2) : (raw2 && m2);
        if (ok) detail = `(${cur.targetIUPAC}${cur.item.th ? ` • 🇹🇭 ${cur.item.th}` : ''})`;
        else {
          const dym = findClosestSuggestion(raw1 || raw2, validRaw, 3);
          isClose = !!dym || (m1 && !m2);
          pushWrongHistory(raw1 || raw2, dym ? dym.suggestion : null, 'qNameInput');
          detail = (m1 && !m2) ? 'IUPAC name looks right — check common name!' : isClose ? 'Just a few letters off!' : '';
        }
      }
    } else if (cur.type === 'condensed_type') {
      const raw = $('qCondInput').value.trim();
      if (!raw) {
        $('qsFeedback').textContent = 'Type the bracket / condensed formula first!';
        $('qsFeedback').style.color = '#fbbf24';
        return;
      }
      const nIn = stripSubs(raw).replace(/\s+/g, '').replace(/===/g, '≡').replace(/#/g, '≡').toLowerCase();
      const nTgt = stripSubs(cur.item.bracket).replace(/\s+/g, '').replace(/#/g, '≡').toLowerCase();
      if (nIn === nTgt) ok = true;
      else {
        const built = global.ChemBuilder.buildFromCondensed(raw);
        if (built) {
          const bInfo = global.ChemRender.analyzeLayout(built), gN = (id) => bInfo.nodes.find((n) => n.id === id);
          const bName = global.ChemNomenclature.commonName(bInfo, gN);
          const bMol = global.ChemNomenclature.molecularFormula(bInfo.nodes);
          const validSet = new Set(expandValidNameTokens([cur.targetIUPAC, cur.item.iupac, cur.item.display, ...(cur.item.aliases || [])]));
          ok = expandValidNameTokens([bName]).some((t) => validSet.has(t));
          if (!ok && bMol === cur.targetMol) { isClose = true; detail = `Same formula (${bMol}), but your structure is an isomer (${bName})!`; }
        }
      }
      if (ok) detail = `(${cur.item.bracket} — ${cur.item.iupac})`;
      else {
        const dym = findClosestSuggestion(raw, [cur.item.bracket], 3);
        if (dym) isClose = true;
        pushWrongHistory(raw, dym ? dym.suggestion : null, 'qCondInput');
        if (!detail && isClose) detail = 'Almost identical to the target bracket formula!';
      }
    } else if (cur.type === 'skeletal_draw') {
      const res = global.ChemQuizPads ? global.ChemQuizPads.evaluateHex() : null;
      if (!res) { $('qsFeedback').textContent = 'Drag between dots on the hex pad first!'; $('qsFeedback').style.color = '#fbbf24'; return; }
      if (res.error) { isClose = !!res.close; detail = res.error; }
      else if (!res.info.connected) { isClose = true; detail = 'Connect all fragments into one molecule!'; }
      else {
        ok = matchesTargetStructure(res, cur);
        if (ok) detail = `Detected ${res.name}!`;
        else {
          const dC = res.info.nodes.filter((n) => n.el === 'C').length;
          isClose = (res.formula === cur.targetMol) || Math.abs(dC - cur.targetC) <= 1;
          detail = res.formula === cur.targetMol
            ? `Right formula (${res.formula}), but you drew an isomer (${res.name})!`
            : isClose ? `You drew ${res.name} (${res.formula}) — check bond order or branch!` : `You drew ${res.name} (${res.formula}).`;
        }
      }
    } else if (cur.type === 'lewis_grid') {
      const res = global.ChemQuizPads ? global.ChemQuizPads.evaluateLewis() : null;
      if (!res) { $('qsFeedback').textContent = 'Tap dots to add groups (CH3, CH2, OH) & drag to bond!'; $('qsFeedback').style.color = '#fbbf24'; return; }
      if (res.error) { isClose = !!res.close; detail = res.error; }
      else {
        ok = matchesTargetStructure(res, cur);
        if (ok) detail = `Detected ${res.name}!`;
        else {
          const dC = res.info.nodes.filter((n) => n.el === 'C').length;
          isClose = (res.formula === cur.targetMol) || Math.abs(dC - cur.targetC) <= 1;
          detail = res.formula === cur.targetMol
            ? `Same formula (${res.formula}) — that’s an isomer (${res.name})!`
            : isClose ? `You built ${res.name} (${res.formula}) — almost matching!` : `Your grid forms ${res.name} (${res.formula}).`;
        }
      }
    }

    const FB = qd().FEEDBACK;
    qState.attempts++;
    if (ok) {
      if (!cur.isReplay) {
        qState.total++; qState.score++;
        qState.streak = qState.attempts === 1 ? qState.streak + 1 : 1;
        recordMastery(cur.key, cur.tag, qState.attempts === 1);
      }
      updateScoreUI(); setNextEnabled(true);
      const praise = qState.attempts === 1 ? (qState.streak >= 3 ? pickRand(FB.streak) : pickRand(FB.firstTry)) : pickRand(FB.retryOk);
      const dailyTag = (cur.item && cur.item.icon && cur.item.daily) ? ` • ${cur.item.icon} ${cur.item.daily}` : '';
      $('qsFeedback').textContent = `✅ ${praise}${detail ? ' ' + detail : ''}${dailyTag}`;
      $('qsFeedback').style.color = '#34d399';
    } else {
      if (!cur.isReplay) {
        qState.streak = 0;
        if (qState.attempts === 1) recordMastery(cur.key, cur.tag, false);
        if (qState.gameMode === 'hearts') {
          qState.hearts = Math.max(0, qState.hearts - 1);
          if ($('qsHeartsBadge')) $('qsHeartsBadge').textContent = '❤️'.repeat(qState.hearts) + '🖤'.repeat(3 - qState.hearts);
          if (qState.hearts <= 0) {
            qState.total++; qState.gameOver = true; setNextEnabled(true); updateScoreUI();
            $('qsFeedback').textContent = `💔 Out of hearts! Final Score: ${qState.score}/${qState.total} — Tap Next Question to retry!`;
            $('qsFeedback').style.color = '#fca5a5';
            return;
          }
        }
      }
      updateScoreUI();
      const lead = isClose ? `🤏 ${pickRand(FB.close)}` : `❌ ${pickRand(FB.wrong)}`;
      $('qsFeedback').textContent = `${lead}${detail ? ' ' + detail : ''}`;
      $('qsFeedback').style.color = isClose ? '#fbbf24' : '#fca5a5';
    }
  }

  function executeRevealAnswer() {
    const cur = qState.current;
    if (!cur) return;
    if (!qState.canAdvance && !cur.isReplay) qState.total++;
    if (!cur.isReplay) { qState.streak = 0; recordMastery(cur.key, cur.tag, false); }
    updateScoreUI(); setNextEnabled(true);
    if (cur.type === 'choices') {
      if (cur.cards) document.querySelectorAll('#qChoicesGrid .qs-choice').forEach((b, i) => { if (cur.cards[i].ok) b.classList.add('correct'); });
      else document.querySelectorAll('#qChoicesGrid .qs-choice').forEach((b, i) => { if (cur.opts[i] === cur.ans) b.classList.add('correct'); });
      $('qsFeedback').textContent = `👁️ Answer: ${cur.ans} — ${cur.exp}`;
    } else if (cur.type === 'condensed_type') {
      $('qCondInput').value = cur.item.bracket;
      $('qsFeedback').textContent = `👁️ Answer: ${cur.item.bracket} (${cur.item.iupac} • ${cur.targetMol})`;
    } else if (cur.type === 'skeletal_draw') {
      cur.revealedVisual = true;
      $('qsQuestionVisual').innerHTML = renderSVG(cur.targetLayout, 240, 120, 'skeletal');
      $('qsFeedback').textContent = `👁️ Reference skeletal structure shown above (${cur.targetIUPAC}).`;
    } else if (cur.type === 'lewis_grid') {
      cur.revealedVisual = true;
      $('qsQuestionVisual').innerHTML = renderSVG(cur.targetLayout, 260, 130, 'lewis');
      $('qsFeedback').textContent = `👁️ Reference Lewis structure shown above (${cur.targetCond}).`;
    } else {
      $('qsFeedback').textContent = `👁️ Answer: ${cur.targetIUPAC} • ${cur.targetMol} • ${cur.targetCond}`;
    }
    $('qsFeedback').style.color = '#fde68a';
  }

  function executeSkipQuestion() { qState.streak = 0; updateScoreUI(); nextQuestion(); }
  function syncTypeToggles() { document.querySelectorAll('#qsTypeFilters [data-qtype]').forEach((btn) => btn.classList.toggle('active', qState.enabledTypes.has(btn.dataset.qtype))); }

  function renderSubbarHTML() {
    const baseTags = [...new Set([...(global.CUSTOM_COMPOUNDS || []), ...qd().CORE_POOL].map((x) => x.tag).filter(Boolean))];
    const hasPreOrg = Array.isArray(qd().PRE_ORGANIC_TRIVIA) && qd().PRE_ORGANIC_TRIVIA.length > 0;
    const tags = ['ALL', ...(hasPreOrg ? [PRE_ORG_CAT] : []), ...baseTags];
    const cOpts = tags.map((t) => {
      const lbl = t === 'ALL' ? 'All Topics' : t === PRE_ORG_CAT ? '⚛️ Pre-Organic Foundations' : t;
      return `<option value="${t}" ${t === qState.category ? 'selected' : ''}>${lbl}</option>`;
    }).join('');
    return `<div class="subbar-group"><select id="quizCatSel" class="ctrl-select" style="max-width:175px;">${cOpts}</select><button class="btn xs ${qState.gameMode === 'practice' ? 'active' : ''}" data-qmode="practice">📚 Practice <span class="th-lbl">ฝึกซ้อม</span></button><button class="btn xs amber ${qState.gameMode === 'sprint' ? 'active' : ''}" data-qmode="sprint">⏱️ 60s Sprint</button><button class="btn xs danger ${qState.gameMode === 'hearts' ? 'active' : ''}" data-qmode="hearts">❤️ 3-Hearts</button></div><div class="subbar-group"><button class="btn xs danger" data-qact="resetMastery">↺ Reset Mastery</button></div>`;
  }

  function init(bridge) {
    qState.bridge = bridge;
    if (global.ChemQuizPads) global.ChemQuizPads.init();

    if ($('qsTypeFilters')) {
      $('qsTypeFilters').addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-qtype]');
        if (!btn) return;
        const t = btn.dataset.qtype;
        if (qState.enabledTypes.has(t)) {
          if (qState.enabledTypes.size > 1) qState.enabledTypes.delete(t);
          else { $('qsFeedback').textContent = '⚠️ Keep at least 1 question type selected!'; $('qsFeedback').style.color = '#fbbf24'; return; }
        } else qState.enabledTypes.add(t);
        syncTypeToggles();
        nextQuestion();
      });
    }

    ['qsWrongStack', 'qsCondWrongStack'].forEach((stackId) => {
      const el = $(stackId);
      if (!el) return;
      el.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-dymidx]');
        if (!btn) return;
        const item = qState.wrongHistory[Number(btn.dataset.dymidx)];
        if (!item || !item.suggestion) return;
        const inp = $(item.targetInputId);
        if (inp) { inp.value = item.suggestion; inp.focus(); }
      });
    });

    const qCondInp = $('qCondInput');
    if (qCondInp) {
      qCondInp.addEventListener('input', () => {
        const pos = qCondInp.selectionStart ?? qCondInp.value.length, b = qCondInp.value, a = b.replace(/===/g, '≡').replace(/#/g, '≡');
        if (a !== b) { qCondInp.value = a; qCondInp.setSelectionRange(Math.max(0, pos - (b.length - a.length)), Math.max(0, pos - (b.length - a.length))); }
      });
      qCondInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (qState.canAdvance) nextQuestion(); else checkAnswer(); } });
    }

    if ($('qsRevealBtn')) $('qsRevealBtn').addEventListener('click', () => openConfirmBanner('reveal'));
    if ($('qsSkipBtn')) $('qsSkipBtn').addEventListener('click', () => openConfirmBanner('skip'));
    if ($('qsHintBtn')) $('qsHintBtn').addEventListener('click', showHint);
    if ($('qsRetryBtn')) $('qsRetryBtn').addEventListener('click', retryCurrentQuestion);
    if ($('qsConfirmCancelBtn')) $('qsConfirmCancelBtn').addEventListener('click', closeConfirmBanner);
    if ($('qsConfirmOverlay')) $('qsConfirmOverlay').addEventListener('click', (e) => { if (e.target === $('qsConfirmOverlay')) closeConfirmBanner(); });
    if ($('qsConfirmOkBtn')) $('qsConfirmOkBtn').addEventListener('click', () => { const act = qState.pendingConfirm; closeConfirmBanner(); if (act === 'reveal') executeRevealAnswer(); else if (act === 'skip') executeSkipQuestion(); });

    const tutModal = $('qsTutorialModal') || $('qsTutModal');
    if (tutModal) {
      if ($('qsTutorialBtn')) $('qsTutorialBtn').addEventListener('click', () => tutModal.classList.add('show'));
      if ($('qsTutCloseBtn')) $('qsTutCloseBtn').addEventListener('click', () => tutModal.classList.remove('show'));
      if ($('qsTutGotItBtn')) $('qsTutGotItBtn').addEventListener('click', () => tutModal.classList.remove('show'));
      tutModal.addEventListener('click', (e) => { if (e.target === tutModal) tutModal.classList.remove('show'); });
    }

    if ($('qsCheckBtn')) $('qsCheckBtn').addEventListener('click', checkAnswer);
    if ($('qsNextBtn')) $('qsNextBtn').addEventListener('click', () => { if (qState.canAdvance) nextQuestion(); });
    [$('qNameInput'), $('qCommonInput')].forEach((inp) => {
      if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (qState.canAdvance) nextQuestion(); else checkAnswer(); } });
    });

    if ($('qChoicesGrid')) {
      $('qChoicesGrid').addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-qc]');
        if (!btn || qState.canAdvance || btn.classList.contains('wrong')) return;
        qState.selectedChoice = Number(btn.dataset.qc);
        document.querySelectorAll('#qChoicesGrid .qs-choice').forEach((b, i) => b.classList.toggle('selected', i === qState.selectedChoice));
      });
    }

    // Keyboard shortcuts (1–4 / A–D + Enter) for fast choice-mode study
    window.addEventListener('keydown', (ev) => {
      const qs = $('quizScreen');
      if (!qs || !qs.classList.contains('show') || !qState.current || qState.current.type !== 'choices') return;
      if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
      if (ev.key === 'Enter') {
        if (qState.canAdvance) { ev.preventDefault(); nextQuestion(); }
        else if (qState.selectedChoice !== null) { ev.preventDefault(); checkAnswer(); }
        return;
      }
      const k = ev.key.toLowerCase();
      const map = { '1':0, '2':1, '3':2, '4':3, 'a':0, 'b':1, 'c':2, 'd':3 };
      if (map[k] !== undefined && !qState.canAdvance) {
        const btns = document.querySelectorAll('#qChoicesGrid .qs-choice');
        const idx = map[k];
        if (btns[idx] && !btns[idx].classList.contains('wrong')) {
          qState.selectedChoice = idx;
          btns.forEach((b, i) => b.classList.toggle('selected', i === idx));
        }
      }
    });

    if (typeof MutationObserver !== 'undefined' && document.body) {
      let lastPaper = document.body.classList.contains('paper-theme');
      new MutationObserver(() => {
        const nowPaper = document.body.classList.contains('paper-theme');
        if (nowPaper !== lastPaper) { lastPaper = nowPaper; refreshTheme(); }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    syncTypeToggles();
    setNextEnabled(false);
  }

  global.ChemQuiz = {
    init,
    start: nextQuestion,
    retry: retryCurrentQuestion,
    stop: stopTimer,
    setGameMode,
    renderSubbarHTML,
    refreshTheme,
    setCategory(c) { qState.category = c; nextQuestion(); },
    resetMastery() { if (global.ChemStorage) global.ChemStorage.setMastery({}); renderMasteryBar(); },
    version: '2.7.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);