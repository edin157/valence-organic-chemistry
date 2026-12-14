/**
 * react_mode.js v2.6 — Guided Organic Alchemy UI Controller & Resonance Detector
 * Upgrades in v2.6:
 *  - Expands detectResonanceStates() to support Pyridine/Pyrazine Kekulé rings & Ozone (O₃)
 *  - Fixes Synthesis Challenge matching bug (full target name check instead of first-word split)
 *  - Displays real molecular formula when chaining dynamic products into Slot A
 *  - Adds r_nabh4 icon, HTML-escaped custom labels, haptic/chime polish & null-safe DOM guards
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const data = () => global.ChemReactData || { BLOCKS: [], RECIPES: [], CHALLENGES: [], explainNoReaction: () => ({ title: 'No Reaction', msg: '' }) };
  const eng = () => global.ChemReactEngine || null;
  const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const BLOCK_ICONS = {
    r_h2:'🎈', r_o2:'🌬️', r_o3:'🛡️', r_h2o2:'🫧', r_co2:'🌫️', r_co:'⚠️',
    r_br2:'🧪', r_h2o:'💧', r_hcl:'⚗️', r_hbr:'⚗️', r_nh3:'🧪', r_naoh:'🧼', r_nabh4:'⚡',
    r_pcc:'🟠', r_kmno4:'🟣', r_h2so4:'🔋', r_hno3:'⚗️', r_cl2:'🟢', r_nahco3:'🫧', r_tollens:'🪞', r_ac2o:'💊',
    m_methane:'🔥', m_ethene:'🛍️', m_propene:'🥡', m_ethyne:'🔥', m_butane:'🕯️', m_vcm:'🚰', m_cyclohexene:'⬡',
    m_methanol:'🪵', m_ethanol:'🧴', m_isoprop:'🩹', m_tbut:'🛡️', m_ethanal:'🍏', m_acetone:'💅', m_formic:'🐜', m_acetic:'🥗', m_bromoeth:'🧪',
    m_accl:'⚗️', m_oxirane:'🏥', m_pyridine:'⬡',
    m_benzene:'🏭', m_toluene:'🎨', m_phenol:'🧼', m_nitrob:'🎨', m_salicyl:'🧴', m_benzoic:'🥫', m_pchlorot:'🧪'
  };
  const iconOf = (blk) => (blk && (blk.icon || BLOCK_ICONS[blk.id])) || '⚛️';

  const aState = {
    bridge: null,
    slotA: null, slotB: null,
    conds: { heat: false, acid: false, cat: false },
    strictMode: false,
    catFilter: 'ALL',
    search: '',
    lastResult: null,
    lastView: null,
    challengeIdx: -1,
    dragBlockId: null
  };

  function getBlock(id) { return data().BLOCKS.find((b) => b.id === id) || null; }

  function getCompatibleSet(blk) {
    if (!blk) return new Set();
    if (eng() && eng().getCompatibleIdsForBlock) return eng().getCompatibleIdsForBlock(blk);
    const d = data();
    return d.getCompatibleIds ? d.getCompatibleIds(blk.id) : new Set();
  }

  function ensureGuideBar() {
    const grid = $('alchShelfGrid');
    if (!grid || !grid.parentNode) return null;
    let bar = $('alchCompatGuide');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'alchCompatGuide';
      bar.className = 'alch-guide-bar';
      grid.parentNode.insertBefore(bar, grid);
      bar.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-gact]');
        if (!btn) return;
        if (btn.dataset.gact === 'showAll') {
          aState.catFilter = 'ALL'; aState.search = '';
          const si = $('alchSearchInp'); if (si) si.value = '';
          const tabs = $('alchCatTabs');
          if (tabs) tabs.querySelectorAll('[data-acat]').forEach((x) => x.classList.toggle('active', x.dataset.acat === 'ALL'));
          renderShelf();
        } else if (btn.dataset.gact === 'clear') {
          aState.slotA = null; aState.slotB = null;
          renderSlots(); renderShelf();
        }
      });
    }
    return bar;
  }

  function renderVisualSVG(spec, layout, hlCol, fallbackBlk = null) {
    if (!global.ChemRender) return `<div class="hint-text">${escHtml(spec || '—')}</div>`;
    const isPaper = document.body.classList.contains('paper-theme');
    const opts = { width: 220, height: 112, style: 'ring', padX: 50, padY: 32, maxScale: 28, bgPill: isPaper ? '#ffffff' : '#111827', highlightReactiveColor: hlCol };
    if (layout && layout.nodes && layout.nodes.length) return global.ChemRender.renderLayoutSVG(layout, opts);
    if (spec) return global.ChemRender.renderSpecSVG(spec, opts);
    if (fallbackBlk) return `<div class="qs-big-formula">${iconOf(fallbackBlk)} ${escHtml(fallbackBlk.name)}</div>`;
    return `<div class="hint-text">—</div>`;
  }

  function refreshBeforeAfterTheme() {
    if (!aState.lastView) return;
    const v = aState.lastView;
    const beforeEl = $('alchBeforeSvg'), afterEl = $('alchAfterSvg');
    if (beforeEl && (v.beforeSpec || v.beforeLayout)) beforeEl.innerHTML = renderVisualSVG(v.beforeSpec, v.beforeLayout, v.beforeHl, v.beforeBlk);
    if (afterEl && (v.afterSpec || v.afterLayout)) afterEl.innerHTML = renderVisualSVG(v.afterSpec, v.afterLayout, v.afterHl, null);
  }

  function renderSlots() {
    const drawSlot = (elId, blk, placeholder) => {
      const el = $(elId); if (!el) return;
      el.classList.toggle('filled', !!blk);
      el.innerHTML = blk
        ? `<span class="alch-slot-icon">${iconOf(blk)}</span><span class="alch-block-name" style="font-size:13.5px;color:var(--accent);">${escHtml(blk.name)}</span><span class="alch-block-sub">${escHtml(blk.sub)}${blk.th ? ` <span class="th-lbl">• ${escHtml(blk.th)}</span>` : ''}</span><span class="hint-text" style="font-size:9.5px;">Tap to clear <span class="th-lbl">แตะเพื่อลบ</span></span>`
        : `<span class="hint-text">${placeholder}</span>`;
    };
    drawSlot('alchSlotA', aState.slotA, 'Step 1: Tap, Drop, or Type Compound A <span class="th-lbl">(เลือกสารตั้งต้น A)</span>');
    drawSlot('alchSlotB', aState.slotB, aState.slotA
      ? 'Step 2: Tap a Glowing Partner or Type B! <span class="th-lbl">(แตะสารที่เรืองแสงสีเขียว)</span>'
      : 'Step 2: Tap, Drop, or Type Reagent B <span class="th-lbl">(เลือกรีเอเจนต์ B)</span>');
  }

  function renderShelf() {
    const grid = $('alchShelfGrid'); if (!grid) return;
    const blocks = data().BLOCKS, q = aState.search.trim().toLowerCase();
    const anchor = (aState.slotA && !aState.slotB) ? aState.slotA : (!aState.slotA && aState.slotB ? aState.slotB : null);
    const compatSet = anchor ? getCompatibleSet(anchor) : new Set();

    let list = blocks.filter((b) =>
      (aState.catFilter === 'ALL' || b.cat === aState.catFilter) &&
      (!q || b.name.toLowerCase().includes(q) || b.sub.toLowerCase().includes(q) || (b.th && b.th.toLowerCase().includes(q)))
    );

    if (anchor) {
      list = list.slice().sort((x, y) => {
        const sc = (b) => {
          const isC = compatSet.has(b.id), isS = b.id === anchor.id;
          return (isC && !isS) ? 0 : (isC && isS) ? 1 : isS ? 2 : 3;
        };
        return sc(x) - sc(y);
      });
    }

    const compatInView = anchor ? list.filter((b) => compatSet.has(b.id)).length : 0;
    const totalCompat = compatSet.size;
    const guideBar = ensureGuideBar();
    if (guideBar) {
      if (anchor) {
        guideBar.classList.add('has-anchor');
        const btnHtml = (totalCompat > compatInView)
          ? `<button type="button" class="btn xs emerald" data-gact="showAll">Show All ${totalCompat} Partners <span class="th-lbl">แสดงทั้งหมด</span></button>`
          : `<button type="button" class="btn xs" data-gact="clear">↺ Reset</button>`;
        guideBar.innerHTML = `<span>✨ <b>${iconOf(anchor)} ${escHtml(anchor.name)}</b> — <b>${totalCompat}</b> glowing partner${totalCompat === 1 ? '' : 's'} ready! <span class="th-lbl">(แตะสารที่เรืองแสงสีเขียว)</span></span>${btnHtml}`;
      } else if (aState.slotA && aState.slotB) {
        guideBar.classList.remove('has-anchor');
        guideBar.innerHTML = `<span>🧪 Mixed <b>${escHtml(aState.slotA.name)}</b> + <b>${escHtml(aState.slotB.name)}</b> — tap or type another compound to try next!</span><button type="button" class="btn xs" data-gact="clear">↺ Clear</button>`;
      } else {
        guideBar.classList.remove('has-anchor');
        guideBar.innerHTML = `<span>🧭 <b>Step 1:</b> Tap any block below (or type ANY compound above) — compatible partners light up in green!</span>`;
      }
    }

    grid.innerHTML = list.map((b) => {
      const cls = b.kind === 'reagent' ? 'reagent' : b.kind === 'test' ? 'test' : b.cat === 'hetero' ? 'hetero' : '';
      const sel = (aState.slotA && aState.slotA.id === b.id) || (aState.slotB && aState.slotB.id === b.id);
      let stateCls = '', badgeHtml = '';
      if (anchor) {
        const isComp = compatSet.has(b.id);
        if (b.id === anchor.id && isComp) { stateCls = 'alch-compat'; badgeHtml = `<span class="alch-pair-badge self">⚡ 2× Self</span>`; }
        else if (b.id === anchor.id) badgeHtml = `<span class="alch-pair-badge picked">✓ Picked</span>`;
        else if (isComp) { stateCls = 'alch-compat'; badgeHtml = `<span class="alch-pair-badge">✨ Pair</span>`; }
        else stateCls = 'alch-dim';
      }
      return `<div class="alch-block ${cls} ${sel ? 'selected' : ''} ${stateCls}" draggable="true" data-bid="${escHtml(b.id)}">
        ${badgeHtml}
        <div class="alch-blk-head"><span class="alch-blk-icon">${iconOf(b)}</span><span class="alch-block-name">${escHtml(b.name)}</span></div>
        <span class="alch-block-sub">${escHtml(b.sub)}</span>
        ${b.th ? `<span class="alch-block-th">${escHtml(b.th)}</span>` : ''}
      </div>`;
    }).join('');

    const disc = global.ChemStorage ? global.ChemStorage.getDiscoveries().length : 0;
    const el = $('alchDiscCount');
    if (el) el.textContent = `${blocks.length} Blocks • ${disc} Discovered`;
  }

  function syncCondButtons() {
    if ($('alchCondHeat')) $('alchCondHeat').classList.toggle('active', aState.conds.heat);
    if ($('alchCondAcid')) $('alchCondAcid').classList.toggle('active', aState.conds.acid);
    if ($('alchCondCat')) $('alchCondCat').classList.toggle('active', aState.conds.cat);
    if ($('alchLabStrictBtn')) {
      $('alchLabStrictBtn').classList.toggle('active', aState.strictMode);
      $('alchLabStrictBtn').textContent = aState.strictMode ? '🔒 Lab Conditions' : '🔓 Free Mix';
    }
  }

  function bounceSlots() {
    ['alchSlotA', 'alchSlotB'].forEach((id) => {
      const el = $(id); if (!el) return;
      el.classList.remove('bounce'); void el.offsetWidth; el.classList.add('bounce');
    });
  }

  function pickDisplayReactant(a, b) {
    if (a.kind === 'mol' && (a.layout || a.spec)) return a;
    if (b.kind === 'mol' && (b.layout || b.spec)) return b;
    if (a.layout || a.spec) return a;
    if (b.layout || b.spec) return b;
    return a;
  }

  function loadCustomInput(slotChoice) {
    const inp = $('alchCustomInput');
    if (!inp) return;
    const raw = inp.value.trim();
    if (!raw) return;
    const blk = eng() ? eng().resolveInputToBlock(raw) : null;
    if (!blk) {
      if ($('alchRxnTitle')) {
        $('alchRxnTitle').textContent = `⚠️ Could not parse "${raw}" — try an IUPAC name, Thai name, or formula (e.g. propan-1-ol, CH3COCl, ไพริดีน)`;
        $('alchRxnTitle').style.color = '#fbbf24';
      }
      bounceSlots();
      return;
    }
    if (slotChoice === 'A') aState.slotA = blk;
    else if (slotChoice === 'B') aState.slotB = blk;
    else if (!aState.slotA) aState.slotA = blk;
    else if (!aState.slotB) aState.slotB = blk;
    else { aState.slotA = blk; aState.slotB = null; }

    inp.value = '';
    renderSlots(); renderShelf();
    if (aState.slotA && aState.slotB) runMix();
  }

  function matchesChallengeGoal(prodName, ch) {
    if (!prodName || !ch || !ch.target) return false;
    const cleanProd = prodName.toLowerCase().replace(/\s*\([^)]*\)/g, '').trim();
    const cleanTarget = ch.target.toLowerCase().replace(/\s*\([^)]*\)/g, '').trim();
    if (!cleanTarget) return false;
    return cleanProd === cleanTarget || cleanProd.includes(cleanTarget) || prodName.toLowerCase().includes(cleanTarget);
  }

  function runMix() {
    const a = aState.slotA, b = aState.slotB;
    if (!a || !b) {
      if ($('alchRxnTitle')) $('alchRxnTitle').textContent = 'Select or type TWO compounds into Slot A and Slot B first!';
      return;
    }
    const res = eng() ? eng().evaluateReaction(a, b) : { ok: false, no: data().explainNoReaction(a, b) };
    const disp = pickDisplayReactant(a, b);

    if (!res.ok) {
      const no = res.no || { title: '❌ No Standard Reaction', msg: '' };
      bounceSlots();
      if (global.ChemFunUX && global.ChemFunUX.haptic) global.ChemFunUX.haptic(22);
      aState.lastView = { beforeSpec: disp.spec || null, beforeLayout: disp.layout || null, beforeHl: null, beforeBlk: disp, afterSpec: null, afterLayout: null, afterHl: null };
      $('alchRxnTitle').textContent = no.title;
      $('alchRxnTitle').style.color = '#fca5a5';
      $('alchBeforeSvg').innerHTML = renderVisualSVG(disp.spec, disp.layout, null, disp);
      $('alchBeforeLbl').textContent = `${iconOf(a)} ${a.name} + ${iconOf(b)} ${b.name}`;
      $('alchCondTop').textContent = 'No Rxn'; $('alchCondBot').textContent = '';
      $('alchAfterSvg').innerHTML = `<div style="font-size:28px;">🚫</div>`;
      $('alchAfterLbl').textContent = 'Unchanged';
      $('alchEduGrid').style.display = 'grid';
      $('alchEduHow').textContent = no.msg;
      $('alchEduWho').textContent = 'Clear one slot and look for the glowing green ✨ Pair cards!';
      $('alchEduUse').textContent = 'Recognizing when a reaction does NOT happen is just as important on organic exams.';
      $('alchUseProdBtn').style.display = 'none'; $('alchOpen3dBtn').style.display = 'none';
      return;
    }

    const recipe = res.recipe;
    if (aState.strictMode && recipe.req && recipe.req.length) {
      const missing = recipe.req.filter((k) => !aState.conds[k]);
      if (missing.length) {
        const names = { heat: '🔥 Heat (Δ)', acid: '🧪 Acid (H⁺)', cat: '⚙️ Catalyst' };
        $('alchRxnTitle').textContent = `⚠️ Reaction needs: ${missing.map((m) => names[m]).join(' + ')}!`;
        $('alchRxnTitle').style.color = '#fbbf24';
        bounceSlots(); return;
      }
    }

    const prodMatch = (global.CUSTOM_COMPOUNDS || []).find((c) =>
      (recipe.prodSpec && c.build === recipe.prodSpec) ||
      (c.iupac && recipe.prodName.toLowerCase().includes(c.iupac.toLowerCase()))
    );
    const prodIcon = prodMatch && prodMatch.icon ? `${prodMatch.icon} ` : '';

    aState.lastResult = recipe;
    aState.lastView = {
      beforeSpec: disp.spec || null, beforeLayout: disp.layout || null, beforeHl: '#ef4444', beforeBlk: disp,
      afterSpec: recipe.prodSpec || null, afterLayout: recipe.prodLayout || null, afterHl: '#10b981'
    };
    $('alchRxnTitle').textContent = `${res.dynamic ? '⚡' : '✨'} ${recipe.title}`;
    $('alchRxnTitle').style.color = '#34d399';
    $('alchBeforeSvg').innerHTML = renderVisualSVG(disp.spec, disp.layout, '#ef4444', disp);
    $('alchBeforeLbl').textContent = `${iconOf(a)} ${a.name} + ${iconOf(b)} ${b.name}`;
    $('alchCondTop').textContent = recipe.condTop || '';
    $('alchCondBot').textContent = recipe.condBot || '';
    $('alchAfterSvg').innerHTML = renderVisualSVG(recipe.prodSpec, recipe.prodLayout, '#10b981');
    $('alchAfterLbl').textContent = `${prodIcon}${recipe.prodName}` + (recipe.byproduct ? `  ${recipe.byproduct}` : '');
    $('alchEduGrid').style.display = 'grid';
    $('alchEduHow').textContent = recipe.how;
    $('alchEduWho').textContent = recipe.who;
    $('alchEduUse').textContent = recipe.use;
    $('alchUseProdBtn').style.display = 'inline-flex';
    $('alchOpen3dBtn').style.display = 'inline-flex';

    if (global.ChemFunUX && global.ChemFunUX.haptic) global.ChemFunUX.haptic(12);
    if (global.ChemStorage) global.ChemStorage.recordDiscovery(recipe.prodName);

    if (aState.challengeIdx >= 0) {
      const ch = data().CHALLENGES[aState.challengeIdx];
      if (ch && matchesChallengeGoal(recipe.prodName, ch)) {
        $('alchChallengeText').textContent = `🏆 Challenge Complete! You synthesized ${recipe.prodName}!`;
        if (global.ChemFunUX && global.ChemFunUX.playSuccessChime) global.ChemFunUX.playSuccessChime();
        if (global.ChemStorage) global.ChemStorage.recordChallengeDone(ch.id);
      }
    }
    renderShelf();
  }

  function showChallenge(idx) {
    const chs = data().CHALLENGES; if (!chs.length) return;
    aState.challengeIdx = idx % chs.length;
    const ch = chs[aState.challengeIdx];
    $('alchChallengeText').innerHTML = `🎯 Synthesis Goal ${aState.challengeIdx + 1}/${chs.length}: <b>${escHtml(ch.title)}</b> <span style="opacity:0.85;font-weight:500;">(${escHtml(ch.hint)})</span>`;
    $('alchChallengeBar').classList.add('show');
  }

  function detectResonanceStates(info, getNode) {
    if (!info || !info.nodes || info.nodes.length < 3) return null;
    const eKey = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
    const snapCurrent = () => ({
      charges: new Map(info.nodes.map((n) => [n.id, { q: Number(n.charge || 0), v: n.valence }])),
      orders: new Map(info.activeEdges.map((e) => [eKey(e.a, e.b), e.order]))
    });

    // 1. 6-membered aromatic / heteroaromatic Kekulé rings (Benzene, Pyridine, Pyrazine, Pyrimidine)
    const ringAro = info.nodes.filter((n) => (n.el === 'C' || n.el === 'N') && info.cycleNodes.has(n.id));
    if (ringAro.length === 6) {
      const rSet = new Set(ringAro.map((n) => n.id)), rEdges = info.activeEdges.filter((e) => rSet.has(e.a) && rSet.has(e.b));
      if (rEdges.length === 6 && rEdges.filter((e) => e.order === 2).length === 3) {
        const s1 = snapCurrent(), s2 = snapCurrent(), hybridKeys = new Set();
        rEdges.forEach((e) => { const k = eKey(e.a, e.b); hybridKeys.add(k); s2.orders.set(k, e.order === 2 ? 1 : 2); });
        const hasN = ringAro.some((n) => n.el === 'N');
        return { label: hasN ? 'Heteroaromatic Kekulé Resonance' : 'Benzene Kekulé Resonance', states: [s1, s2], hybridKeys };
      }
    }

    // 2. Delocalized π-oxyanions & Ozone (Carboxylate, Carbonate, Nitrate, Sulfate, Nitro, Ozone)
    for (const center of info.nodes) {
      if (!['C', 'N', 'S', 'O'].includes(center.el)) continue;
      const nbs = (info.adj.get(center.id) || []).map((nb) => ({ id: nb.to, order: nb.order, node: getNode(nb.to) }));
      const termOs = nbs.filter((x) => x.node.el === 'O' && (info.adj.get(x.id) || []).length === 1);
      const dblOs = termOs.filter((x) => x.order === 2);
      const negOs = termOs.filter((x) => x.order === 1 && Number(x.node.charge || 0) === -1);
      if (dblOs.length === 1 && negOs.length >= 1) {
        const allOs = [dblOs[0], ...negOs], hybridKeys = new Set(allOs.map((o) => eKey(center.id, o.id)));
        const states = allOs.map((chosenDbl) => {
          const st = snapCurrent();
          allOs.forEach((o) => {
            const k = eKey(center.id, o.id);
            if (o.id === chosenDbl.id) { st.orders.set(k, 2); st.charges.set(o.id, { q: 0, v: 2 }); }
            else { st.orders.set(k, 1); st.charges.set(o.id, { q: -1, v: 1 }); }
          });
          return st;
        });
        return { label: center.el === 'O' ? 'Ozone (O₃) π Resonance' : `Delocalized ${center.el}–O π Resonance`, states, hybridKeys };
      }
    }
    return null;
  }

  function renderSubbarHTML() {
    return `<div class="subbar-group"><span class="hint-text">Tap a block or type ANY compound (EN / ไทย / Formula) — compatible partners glow green! <span class="th-lbl">(แตะหรือพิมพ์ชื่อสารใดก็ได้เพื่อผสมทำปฏิกิริยา)</span></span></div><div class="subbar-group"><button class="btn amber sm" data-ract="challenge">🏆 Synthesis Challenges <span class="th-lbl">ภารกิจสังเคราะห์</span></button></div>`;
  }

  function init(bridge) {
    aState.bridge = bridge;

    const shelf = $('alchShelfGrid');
    if (shelf) {
      shelf.addEventListener('click', (ev) => {
        const card = ev.target.closest('[data-bid]'); if (!card) return;
        const blk = getBlock(card.dataset.bid); if (!blk) return;
        if (!aState.slotA) aState.slotA = blk;
        else if (!aState.slotB) aState.slotB = blk;
        else { aState.slotA = blk; aState.slotB = null; }
        renderSlots(); renderShelf();
        if (aState.slotA && aState.slotB) runMix();
      });
      shelf.addEventListener('dragstart', (ev) => {
        const card = ev.target.closest('[data-bid]'); if (!card) return;
        aState.dragBlockId = card.dataset.bid;
        if (ev.dataTransfer) ev.dataTransfer.setData('text/plain', card.dataset.bid);
      });
    }

    ['alchSlotA', 'alchSlotB'].forEach((slotId) => {
      const slot = $(slotId);
      if (!slot) return;
      slot.addEventListener('click', () => { if (slotId === 'alchSlotA') aState.slotA = null; else aState.slotB = null; renderSlots(); renderShelf(); });
      slot.addEventListener('dragover', (ev) => { ev.preventDefault(); slot.classList.add('drag-over'); });
      slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
      slot.addEventListener('drop', (ev) => {
        ev.preventDefault(); slot.classList.remove('drag-over');
        const bid = (ev.dataTransfer && ev.dataTransfer.getData('text/plain')) || aState.dragBlockId;
        const blk = getBlock(bid); if (!blk) return;
        if (slotId === 'alchSlotA') aState.slotA = blk; else aState.slotB = blk;
        renderSlots(); renderShelf();
        if (aState.slotA && aState.slotB) runMix();
      });
    });

    if ($('alchSetABtn')) $('alchSetABtn').addEventListener('click', () => loadCustomInput('A'));
    if ($('alchSetBBtn')) $('alchSetBBtn').addEventListener('click', () => loadCustomInput('B'));
    if ($('alchCustomInput')) $('alchCustomInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); loadCustomInput('AUTO'); } });

    if ($('alchMixBtn')) $('alchMixBtn').addEventListener('click', runMix);
    if ($('alchClearBenchBtn')) $('alchClearBenchBtn').addEventListener('click', () => { aState.slotA = null; aState.slotB = null; renderSlots(); renderShelf(); });
    if ($('alchCondHeat')) $('alchCondHeat').addEventListener('click', () => { aState.conds.heat = !aState.conds.heat; syncCondButtons(); });
    if ($('alchCondAcid')) $('alchCondAcid').addEventListener('click', () => { aState.conds.acid = !aState.conds.acid; syncCondButtons(); });
    if ($('alchCondCat')) $('alchCondCat').addEventListener('click', () => { aState.conds.cat = !aState.conds.cat; syncCondButtons(); });
    if ($('alchLabStrictBtn')) $('alchLabStrictBtn').addEventListener('click', () => { aState.strictMode = !aState.strictMode; syncCondButtons(); });

    if ($('alchCatTabs')) {
      $('alchCatTabs').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-acat]'); if (!b) return;
        aState.catFilter = b.dataset.acat;
        $('alchCatTabs').querySelectorAll('[data-acat]').forEach((x) => x.classList.toggle('active', x.dataset.acat === aState.catFilter));
        renderShelf();
      });
    }
    if ($('alchSearchInp')) $('alchSearchInp').addEventListener('input', (ev) => { aState.search = ev.target.value; renderShelf(); });

    if ($('alchUseProdBtn')) {
      $('alchUseProdBtn').addEventListener('click', () => {
        if (!aState.lastResult) return;
        const r = aState.lastResult;
        const pName = (r.prodName || '').toLowerCase();
        const existing = data().BLOCKS.find((b) => (b.spec && r.prodSpec && b.spec === r.prodSpec) || pName.includes(b.name.toLowerCase().replace(/\s*\([^)]*\)/g, '')));
        const dynFormula = (r.prodLayout && r.prodLayout.nodes && global.ChemNomenclature)
          ? global.ChemNomenclature.molecularFormula(r.prodLayout.nodes)
          : (r.prodSpec || 'Product');
        aState.slotA = existing || {
          id: `custom_prod_${Date.now()}`,
          icon: '✨',
          name: r.prodName.replace(/\s*\([^)]*\)$/, ''),
          sub: dynFormula,
          cat: 'custom',
          kind: 'mol',
          spec: r.prodSpec,
          layout: r.prodLayout || null,
          tags: []
        };
        aState.slotB = null;
        renderSlots(); renderShelf();
      });
    }

    if ($('alchOpen3dBtn')) {
      $('alchOpen3dBtn').addEventListener('click', () => {
        if (!aState.lastResult || !aState.bridge) return;
        aState.bridge.openProductInBuilder(aState.lastResult.prodSpec, aState.lastResult.prodName, aState.lastResult.prodLayout || null);
      });
    }

    if ($('alchNextChallBtn')) $('alchNextChallBtn').addEventListener('click', () => showChallenge(aState.challengeIdx + 1));
    if ($('alchCloseChallBtn')) $('alchCloseChallBtn').addEventListener('click', () => { aState.challengeIdx = -1; if ($('alchChallengeBar')) $('alchChallengeBar').classList.remove('show'); });

    if (typeof MutationObserver !== 'undefined' && document.body) {
      let lastPaper = document.body.classList.contains('paper-theme');
      new MutationObserver(() => {
        const nowPaper = document.body.classList.contains('paper-theme');
        if (nowPaper !== lastPaper) { lastPaper = nowPaper; refreshBeforeAfterTheme(); }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    syncCondButtons(); renderSlots(); renderShelf();
  }

  global.ChemReact = {
    init,
    start() { renderSlots(); renderShelf(); refreshBeforeAfterTheme(); },
    renderSubbarHTML,
    toggleChallenge() { showChallenge(aState.challengeIdx < 0 ? 0 : aState.challengeIdx + 1); },
    detectResonanceStates,
    version: '2.6.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);