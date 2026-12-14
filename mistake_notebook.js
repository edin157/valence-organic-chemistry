/**
 * mistake_notebook.js v1.0 — Automatic Quiz Mistake Notebook & Review Drawer
 * Passively watches #qsFeedback for wrong attempts — zero edits needed to quiz_mode.js.
 */
(function (global) {
  'use strict';

  const KEY = 'voc_mistakes_v1';
  let modalEl = null, btnEl = null;

  function loadMistakes() {
    try {
      const arr = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }
  function saveMistakes(arr) {
    try { localStorage.setItem(KEY, JSON.stringify(arr.slice(0, 50))); } catch (_) {}
    updateBadge();
  }

  function updateBadge() {
    if (!btnEl) return;
    const n = loadMistakes().length;
    btnEl.innerHTML = `📓 Mistakes (${n})`;
    btnEl.classList.toggle('amber', n > 0);
  }

  function recordCurrentMistake(fbText) {
    const qEl = document.getElementById('qsQuestionText');
    const qText = qEl ? qEl.textContent.trim() : '';
    if (!qText) return;

    const list = loadMistakes();
    const existing = list.find((m) => m.qText === qText);
    if (existing) {
      existing.count = (existing.count || 1) + 1;
      existing.lastFeedback = fbText;
      existing.updatedAt = Date.now();
    } else {
      list.unshift({
        id: 'm_' + Date.now(),
        qText,
        lastFeedback: fbText,
        count: 1,
        updatedAt: Date.now()
      });
    }
    saveMistakes(list);
  }

  function renderModal() {
    if (!modalEl) return;
    const list = loadMistakes();
    const body = modalEl.querySelector('#mnList');
    if (!list.length) {
      body.innerHTML = `<div class="hint-text" style="text-align:center;padding:16px;">🎉 No mistakes saved! Missed Quiz questions will appear here automatically for review.</div>`;
      return;
    }
    body.innerHTML = list.map((m, i) => `
      <div class="lib-item">
        <div class="lib-meta" style="white-space:normal;">
          <span class="lib-title" style="white-space:normal;">${m.qText}</span>
          <span class="lib-sub">Missed ${m.count}× • ${m.lastFeedback || 'Review functional group / IUPAC rules'}</span>
        </div>
        <button type="button" class="btn xs emerald" data-mndone="${i}">✓ Mastered</button>
      </div>`).join('');
  }

  function openNotebook() {
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.className = 'modal-backdrop';
      modalEl.innerHTML = `
        <div class="modal-card" style="width:min(560px,100%);">
          <div class="card-header">
            <span class="card-title" style="color:var(--amber);">📓 Mistake Notebook (Exam Review)</span>
            <div style="display:flex;gap:5px;">
              <button type="button" class="btn xs danger" id="mnClearBtn">Clear All</button>
              <button type="button" class="btn xs" id="mnCloseBtn">✕</button>
            </div>
          </div>
          <div class="lib-list" id="mnList" style="max-height:55dvh;"></div>
        </div>`;
      document.body.appendChild(modalEl);
      modalEl.addEventListener('click', (e) => { if (e.target === modalEl) modalEl.classList.remove('show'); });
      modalEl.querySelector('#mnCloseBtn').addEventListener('click', () => modalEl.classList.remove('show'));
      modalEl.querySelector('#mnClearBtn').addEventListener('click', () => { saveMistakes([]); renderModal(); });
      modalEl.querySelector('#mnList').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-mndone]');
        if (!b) return;
        const list = loadMistakes();
        list.splice(Number(b.dataset.mndone), 1);
        saveMistakes(list);
        renderModal();
      });
    }
    renderModal();
    modalEl.classList.add('show');
  }

  function mountMistakeNotebook() {
    const target = document.querySelector('#quizScreen .qs-center-meta') || document.querySelector('.top-actions');
    if (target) {
      btnEl = document.createElement('button');
      btnEl.type = 'button';
      btnEl.className = 'btn sm';
      btnEl.addEventListener('click', openNotebook);
      target.appendChild(btnEl);
      updateBadge();
    }

    const fb = document.getElementById('qsFeedback');
    if (fb && typeof MutationObserver !== 'undefined') {
      let lastSeen = '';
      new MutationObserver(() => {
        const txt = (fb.textContent || '').trim();
        if (!txt || txt === lastSeen) return;
        lastSeen = txt;
        if (/incorrect|not quite|nope|almost|wrong|ไม่ถูกต้อง/i.test(txt)) {
          recordCurrentMistake(txt);
        }
      }).observe(fb, { childList: true, characterData: true, subtree: true });
    }
  }

  window.addEventListener('DOMContentLoaded', () => setTimeout(mountMistakeNotebook, 60));
  global.ChemMistakes = { open: openNotebook, version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);