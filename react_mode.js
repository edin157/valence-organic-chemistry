/**
 * react_mode.js v2.3 — Slim Organic Alchemy UI Controller & Resonance Detector
 * New in v2.3:
 *  - Daily-life & reagent icons shown on all 30 blocks, bench slots, and Before/After cards
 *  - Uses reactions_data.js (ChemReactData) & svg_renderer.js (ChemRender)
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const data = () => global.ChemReactData || { BLOCKS:[], RECIPES:[], CHALLENGES:[], explainNoReaction:()=>({title:'No Reaction',msg:''}) };

  const BLOCK_ICONS = {
    r_h2:'🎈', r_br2:'🧪', r_h2o:'💧', r_pcc:'🟠', r_kmno4:'🟣', r_h2so4:'🔋',
    r_hno3:'⚗️', r_cl2:'🟢', r_nahco3:'🫧', r_tollens:'🪞', r_ac2o:'💊',
    m_ethene:'🛍️', m_propene:'🥡', m_ethyne:'🔥', m_butane:'🕯️', m_vcm:'🚰',
    m_ethanol:'🧴', m_isoprop:'🩹', m_tbut:'🛡️', m_ethanal:'🍏', m_acetone:'💅',
    m_acetic:'🥗', m_methanol:'🪵', m_benzene:'🏭', m_toluene:'🎨', m_phenol:'🧼',
    m_nitrob:'🎨', m_salicyl:'🧴', m_benzoic:'🥫', m_pchlorot:'🧪'
  };
  const iconOf = (blk) => (blk && (blk.icon || BLOCK_ICONS[blk.id])) || '⚛️';

  const aState = {
    bridge: null,
    slotA: null, slotB: null,
    conds: { heat:false, acid:false, cat:false },
    strictMode: false,
    catFilter: 'ALL',
    search: '',
    lastResult: null,
    challengeIdx: -1,
    dragBlockId: null
  };

  function getBlock(id) { return data().BLOCKS.find(b => b.id === id) || null; }

  function renderBeforeAfterSVG(spec, hlCol) {
    if (!global.ChemRender) return `<div class="hint-text">${spec || '—'}</div>`;
    const isPaper = document.body.classList.contains('paper-theme');
    return global.ChemRender.renderSpecSVG(spec, {
      width: 220, height: 112, style: 'ring', padX: 50, padY: 32, maxScale: 28,
      bgPill: isPaper ? '#ffffff' : '#111827',
      highlightReactiveColor: hlCol
    });
  }

  function renderSlots() {
    const drawSlot = (elId, blk, placeholder) => {
      const el = $(elId); if (!el) return;
      el.classList.toggle('filled', !!blk);
      el.innerHTML = blk
        ? `<span class="alch-slot-icon">${iconOf(blk)}</span><span class="alch-block-name" style="font-size:13.5px;color:var(--accent);">${blk.name}</span><span class="alch-block-sub">${blk.sub}</span><span class="hint-text" style="font-size:9.5px;">Tap to clear <span class="th-lbl">แตะเพื่อลบ</span></span>`
        : `<span class="hint-text">${placeholder}</span>`;
    };
    drawSlot('alchSlotA', aState.slotA, 'Drop or Tap Molecule A <span class="th-lbl">(สารตั้งต้น A)</span>');
    drawSlot('alchSlotB', aState.slotB, 'Drop or Tap Reagent / B <span class="th-lbl">(รีเอเจนต์ B)</span>');
  }

  function renderShelf() {
    const grid = $('alchShelfGrid'); if (!grid) return;
    const blocks = data().BLOCKS, q = aState.search.toLowerCase();
    const list = blocks.filter(b => (aState.catFilter === 'ALL' || b.cat === aState.catFilter) && (!q || b.name.toLowerCase().includes(q) || b.sub.toLowerCase().includes(q)));
    grid.innerHTML = list.map(b => {
      const cls = b.kind === 'reagent' ? 'reagent' : b.kind === 'test' ? 'test' : '';
      const sel = (aState.slotA && aState.slotA.id === b.id) || (aState.slotB && aState.slotB.id === b.id);
      return `<div class="alch-block ${cls} ${sel?'selected':''}" draggable="true" data-bid="${b.id}">
        <div class="alch-blk-head"><span class="alch-blk-icon">${iconOf(b)}</span><span class="alch-block-name">${b.name}</span></div>
        <span class="alch-block-sub">${b.sub}</span>
      </div>`;
    }).join('');
    const disc = global.ChemStorage ? global.ChemStorage.getDiscoveries().length : 0;
    const el = $('alchDiscCount');
    if (el) el.textContent = `${blocks.length} Blocks • ${disc} Discovered`;
  }

  function syncCondButtons() {
    $('alchCondHeat').classList.toggle('active', aState.conds.heat);
    $('alchCondAcid').classList.toggle('active', aState.conds.acid);
    $('alchCondCat').classList.toggle('active', aState.conds.cat);
    $('alchLabStrictBtn').classList.toggle('active', aState.strictMode);
    $('alchLabStrictBtn').textContent = aState.strictMode ? '🔒 Lab Conditions' : '🔓 Free Mix';
  }

  function bounceSlots() {
    ['alchSlotA', 'alchSlotB'].forEach(id => {
      const el = $(id); if (!el) return;
      el.classList.remove('bounce'); void el.offsetWidth; el.classList.add('bounce');
    });
  }

  function runMix() {
    const a = aState.slotA, b = aState.slotB;
    if (!a || !b) {
      $('alchRxnTitle').textContent = 'Select or drag TWO blocks into the slots above first!';
      return;
    }
    const d = data();
    const recipe = d.RECIPES.find(r => (r.pair[0] === a.id && r.pair[1] === b.id) || (r.pair[0] === b.id && r.pair[1] === a.id));
    if (!recipe) {
      const no = d.explainNoReaction(a, b);
      bounceSlots();
      $('alchRxnTitle').textContent = no.title;
      $('alchRxnTitle').style.color = '#fca5a5';
      $('alchBeforeSvg').innerHTML = a.spec ? renderBeforeAfterSVG(a.spec, null) : `<div class="qs-big-formula">${iconOf(a)} ${a.name}</div>`;
      $('alchBeforeLbl').textContent = `${iconOf(a)} ${a.name} + ${iconOf(b)} ${b.name}`;
      $('alchCondTop').textContent = 'No Rxn'; $('alchCondBot').textContent = '';
      $('alchAfterSvg').innerHTML = `<div style="font-size:28px;">🚫</div>`;
      $('alchAfterLbl').textContent = 'Unchanged';
      $('alchEduGrid').style.display = 'grid';
      $('alchEduHow').textContent = no.msg;
      $('alchEduWho').textContent = 'Check the functional group selectivity rules!';
      $('alchEduUse').textContent = 'Recognizing when a reaction does NOT happen is just as important on organic exams.';
      $('alchUseProdBtn').style.display = 'none'; $('alchOpen3dBtn').style.display = 'none';
      return;
    }

    if (aState.strictMode && recipe.req && recipe.req.length) {
      const missing = recipe.req.filter(k => !aState.conds[k]);
      if (missing.length) {
        const names = { heat:'🔥 Heat (Δ)', acid:'🧪 Acid (H⁺)', cat:'⚙️ Catalyst' };
        $('alchRxnTitle').textContent = `⚠️ Reaction needs: ${missing.map(m => names[m]).join(' + ')}!`;
        $('alchRxnTitle').style.color = '#fbbf24';
        bounceSlots(); return;
      }
    }

    const molBlock = a.kind === 'mol' ? a : b;
    const prodMatch = (global.CUSTOM_COMPOUNDS || []).find(c => c.build === recipe.prodSpec || recipe.prodName.toLowerCase().includes((c.iupac || '').toLowerCase()));
    const prodIcon = prodMatch && prodMatch.icon ? `${prodMatch.icon} ` : '';

    aState.lastResult = recipe;
    $('alchRxnTitle').textContent = `✨ ${recipe.title}`;
    $('alchRxnTitle').style.color = '#34d399';
    $('alchBeforeSvg').innerHTML = renderBeforeAfterSVG(molBlock.spec, '#ef4444');
    $('alchBeforeLbl').textContent = `${iconOf(a)} ${a.name} + ${iconOf(b)} ${b.name}`;
    $('alchCondTop').textContent = recipe.condTop || '';
    $('alchCondBot').textContent = recipe.condBot || '';
    $('alchAfterSvg').innerHTML = renderBeforeAfterSVG(recipe.prodSpec, '#10b981');
    $('alchAfterLbl').textContent = `${prodIcon}${recipe.prodName}` + (recipe.byproduct ? `  ${recipe.byproduct}` : '');
    $('alchEduGrid').style.display = 'grid';
    $('alchEduHow').textContent = recipe.how;
    $('alchEduWho').textContent = recipe.who;
    $('alchEduUse').textContent = recipe.use;
    $('alchUseProdBtn').style.display = 'inline-flex';
    $('alchOpen3dBtn').style.display = 'inline-flex';

    if (global.ChemStorage) global.ChemStorage.recordDiscovery(recipe.prodName);

    if (aState.challengeIdx >= 0) {
      const ch = d.CHALLENGES[aState.challengeIdx];
      if (ch && recipe.prodName.toLowerCase().includes(ch.target.toLowerCase().split(' ')[0])) {
        $('alchChallengeText').textContent = `🏆 Challenge Complete! You synthesized ${recipe.prodName}!`;
        if (global.ChemStorage) global.ChemStorage.recordChallengeDone(ch.id);
      }
    }
    renderShelf();
  }

  function showChallenge(idx) {
    const chs = data().CHALLENGES; if (!chs.length) return;
    aState.challengeIdx = idx % chs.length;
    const ch = chs[aState.challengeIdx];
    $('alchChallengeText').innerHTML = `🎯 Synthesis Goal ${aState.challengeIdx+1}/${chs.length}: <b>${ch.title}</b> <span style="opacity:0.85;font-weight:500;">(${ch.hint})</span>`;
    $('alchChallengeBar').classList.add('show');
  }

  function detectResonanceStates(info, getNode) {
    if (!info || !info.nodes || info.nodes.length < 3) return null;
    const eKey = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
    const snapCurrent = () => ({
      charges: new Map(info.nodes.map(n => [n.id, { q:Number(n.charge||0), v:n.valence }])),
      orders: new Map(info.activeEdges.map(e => [eKey(e.a, e.b), e.order]))
    });
    const ringCs = info.nodes.filter(n => n.el === 'C' && info.cycleNodes.has(n.id));
    if (ringCs.length === 6) {
      const rSet = new Set(ringCs.map(n => n.id)), rEdges = info.activeEdges.filter(e => rSet.has(e.a) && rSet.has(e.b));
      if (rEdges.length === 6 && rEdges.filter(e => e.order === 2).length === 3) {
        const s1 = snapCurrent(), s2 = snapCurrent(), hybridKeys = new Set();
        rEdges.forEach(e => { const k = eKey(e.a, e.b); hybridKeys.add(k); s2.orders.set(k, e.order === 2 ? 1 : 2); });
        return { label:'Benzene Kekulé Resonance', states:[s1, s2], hybridKeys };
      }
    }
    for (const center of info.nodes) {
      if (!['C','N','S'].includes(center.el)) continue;
      const nbs = (info.adj.get(center.id) || []).map(nb => ({ id:nb.to, order:nb.order, node:getNode(nb.to) }));
      const termOs = nbs.filter(x => x.node.el === 'O' && (info.adj.get(x.id) || []).length === 1);
      const dblOs = termOs.filter(x => x.order === 2), negOs = termOs.filter(x => x.order === 1 && Number(x.node.charge || 0) === -1);
      if (dblOs.length === 1 && negOs.length >= 1) {
        const allOs = [dblOs[0], ...negOs], hybridKeys = new Set(allOs.map(o => eKey(center.id, o.id)));
        const states = allOs.map(chosenDbl => {
          const st = snapCurrent();
          allOs.forEach(o => { const k = eKey(center.id, o.id); if (o.id === chosenDbl.id) { st.orders.set(k, 2); st.charges.set(o.id, { q:0, v:2 }); } else { st.orders.set(k, 1); st.charges.set(o.id, { q:-1, v:1 }); } });
          return st;
        });
        return { label:`Delocalized ${center.el}–O π Resonance`, states, hybridKeys };
      }
    }
    return null;
  }

  function renderSubbarHTML() {
    return `<div class="subbar-group"><span class="hint-text">Drag blocks into Slot A + Slot B (or tap any two blocks) to synthesize &amp; learn reactions! <span class="th-lbl">(ลากหรือแตะบล็อกสาร 2 ชนิดเพื่อทำปฏิกิริยา)</span></span></div><div class="subbar-group"><button class="btn amber sm" data-ract="challenge">🏆 Synthesis Challenges <span class="th-lbl">ภารกิจสังเคราะห์</span></button></div>`;
  }

  function init(bridge) {
    aState.bridge = bridge;

    const shelf = $('alchShelfGrid');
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

    ['alchSlotA', 'alchSlotB'].forEach(slotId => {
      const slot = $(slotId);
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

    $('alchMixBtn').addEventListener('click', runMix);
    $('alchClearBenchBtn').addEventListener('click', () => { aState.slotA = null; aState.slotB = null; renderSlots(); renderShelf(); });
    $('alchCondHeat').addEventListener('click', () => { aState.conds.heat = !aState.conds.heat; syncCondButtons(); });
    $('alchCondAcid').addEventListener('click', () => { aState.conds.acid = !aState.conds.acid; syncCondButtons(); });
    $('alchCondCat').addEventListener('click', () => { aState.conds.cat = !aState.conds.cat; syncCondButtons(); });
    $('alchLabStrictBtn').addEventListener('click', () => { aState.strictMode = !aState.strictMode; syncCondButtons(); });

    $('alchCatTabs').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-acat]'); if (!b) return;
      aState.catFilter = b.dataset.acat;
      $('alchCatTabs').querySelectorAll('[data-acat]').forEach(x => x.classList.toggle('active', x.dataset.acat === aState.catFilter));
      renderShelf();
    });
    $('alchSearchInp').addEventListener('input', (ev) => { aState.search = ev.target.value; renderShelf(); });

    $('alchUseProdBtn').addEventListener('click', () => {
      if (!aState.lastResult) return;
      const existing = data().BLOCKS.find(b => b.spec === aState.lastResult.prodSpec);
      aState.slotA = existing || { id:'dyn_prod', icon:'✨', name:aState.lastResult.prodName, sub:aState.lastResult.prodSpec, cat:'functional', kind:'mol', spec:aState.lastResult.prodSpec, tags:[] };
      aState.slotB = null; renderSlots(); renderShelf();
    });
    $('alchOpen3dBtn').addEventListener('click', () => {
      if (!aState.lastResult || !aState.bridge) return;
      aState.bridge.openProductInBuilder(aState.lastResult.prodSpec, aState.lastResult.prodName);
    });

    $('alchNextChallBtn').addEventListener('click', () => showChallenge(aState.challengeIdx + 1));
    $('alchCloseChallBtn').addEventListener('click', () => { aState.challengeIdx = -1; $('alchChallengeBar').classList.remove('show'); });

    syncCondButtons(); renderSlots(); renderShelf();
  }

  global.ChemReact = {
    init,
    start() { renderSlots(); renderShelf(); },
    renderSubbarHTML,
    toggleChallenge() { showChallenge(aState.challengeIdx < 0 ? 0 : aState.challengeIdx + 1); },
    detectResonanceStates,
    version: '2.3.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);