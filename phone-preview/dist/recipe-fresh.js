/* Mealday Recipe Fresh interactive features (matching Mise-style UX in Mealday theme) */
(() => {
  const CHECK_KEY = 'md_ing_check_v1';
  const ICONS = {
    share: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    comment: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>'
  };

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const recipeIdFromHash = () => (/^#(?:recipe|ingredients)\/([\w-]+)$/.exec(location.hash) || [])[1] || '';

  const readChecks = () => {
    try { return JSON.parse(localStorage.getItem(CHECK_KEY) || '{}') || {}; } catch { return {}; }
  };
  const writeChecks = map => {
    try { localStorage.setItem(CHECK_KEY, JSON.stringify(map)); } catch {}
  };

  const showToast = msg => {
    const el = document.querySelector('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._mdTimer);
    el._mdTimer = setTimeout(() => el.classList.remove('show'), 2200);
  };

  const closeFreshSheet = () => {
    const old = document.querySelector('.md-rf-sheet-backdrop');
    if (old) {
      if (old._onKey) document.removeEventListener('keydown', old._onKey);
      old.remove();
    }
  };

  const openFreshSheet = (title, bodyHtml, onMount) => {
    closeFreshSheet();
    const wrap = document.createElement('div');
    wrap.className = 'md-rf-sheet-backdrop';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML = `<div class="md-rf-sheet">
      <div class="md-rf-handle"></div>
      <div class="md-rf-sheet-head"><h3>${esc(title)}</h3><button type="button" class="md-rf-x" aria-label="Close">${ICONS.close}</button></div>
      <div class="md-rf-sheet-body">${bodyHtml}</div>
    </div>`;
    const onKey = e => { if (e.key === 'Escape') closeFreshSheet(); };
    wrap._onKey = onKey;
    wrap.addEventListener('click', e => { if (e.target === wrap) closeFreshSheet(); });
    wrap.querySelector('.md-rf-x').onclick = closeFreshSheet;
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    if (onMount) onMount(wrap.querySelector('.md-rf-sheet'));
  };

  const openShareSheet = (rid, title) => {
    const url = `${location.origin}/#recipe/${encodeURIComponent(rid)}`;
    const shareText = `${title} — on Mealday`;
    openFreshSheet('Share recipe', `
      <div class="md-rf-share-list">
        <button type="button" class="md-rf-share-opt" data-rf-act="native">${ICONS.share}<span>Share via device…</span></button>
        <button type="button" class="md-rf-share-opt" data-rf-act="copy"><span>Copy recipe link</span></button>
        <button type="button" class="md-rf-share-opt is-accent" data-rf-act="community">${ICONS.comment}<span>Post to Mealday Community</span></button>
      </div>
    `, sheet => {
      sheet.querySelector('[data-rf-act="native"]').onclick = async () => {
        closeFreshSheet();
        if (navigator.share) {
          try { await navigator.share({title, text: shareText, url}); return; } catch (e) { if (e?.name === 'AbortError') return; }
        }
        try { await navigator.clipboard.writeText(`${shareText}\n${url}`); showToast('Recipe link copied!'); }
        catch { showToast('Could not copy link.'); }
      };
      sheet.querySelector('[data-rf-act="copy"]').onclick = async () => {
        closeFreshSheet();
        try { await navigator.clipboard.writeText(url); showToast('Recipe link copied!'); }
        catch { showToast('Could not copy link.'); }
      };
      sheet.querySelector('[data-rf-act="community"]').onclick = () => {
        closeFreshSheet();
        if (typeof window.mealdayShareRecipe === 'function') window.mealdayShareRecipe(rid, title);
        else location.hash = '#community';
      };
    });
  };

  const openDiscussSheet = async (rid, title) => {
    openFreshSheet('Discuss recipe', `
      <button type="button" class="md-rf-primary-btn" id="md-rf-post-dish">${ICONS.comment}<span>Share your dish or ask a question</span></button>
      <div id="md-rf-discuss-list" class="md-rf-discuss-list"><p class="md-rf-muted">Loading community posts…</p></div>
    `, async sheet => {
      sheet.querySelector('#md-rf-post-dish').onclick = () => {
        closeFreshSheet();
        if (typeof window.mealdayShareRecipe === 'function') window.mealdayShareRecipe(rid, title);
        else location.hash = '#community';
      };
      const box = sheet.querySelector('#md-rf-discuss-list');
      try {
        const res = await fetch('/api/community/posts?q=' + encodeURIComponent(title.slice(0, 60)), {credentials: 'same-origin'});
        if (res.status === 401) {
          box.innerHTML = `<div class="md-rf-empty"><strong>Sign in to see discussions</strong><p>Join the Mealday Community to read notes and photos from other cooks.</p><button type="button" class="md-rf-outline-btn" id="md-rf-signin">Sign in</button></div>`;
          box.querySelector('#md-rf-signin').onclick = () => { closeFreshSheet(); location.hash = '#login'; };
          return;
        }
        const data = await res.json();
        const rows = (data.posts || []).filter(p => p.recipeId === rid || p.recipe?.id === rid || (p.caption || '').toLowerCase().includes(title.toLowerCase().slice(0, 14))).slice(0, 10);
        if (!rows.length) {
          box.innerHTML = `<div class="md-rf-empty"><strong>No posts about this dish yet</strong><p>Be the first to share a tip, swap or photo!</p></div>`;
          return;
        }
        box.innerHTML = rows.map(p => {
          const author = p.author?.name || 'Cook';
          const text = String(p.caption || 'Shared a photo').slice(0, 140);
          return `<button type="button" class="md-rf-post-row" data-rf-post="${esc(p._id)}">
            <b>${esc(author)}</b>
            <span>${esc(text)}</span>
            <small>${Number(p.likeCount) || 0} likes · ${Number(p.commentCount) || 0} comments</small>
          </button>`;
        }).join('');
        box.querySelectorAll('[data-rf-post]').forEach(btn => {
          btn.onclick = () => { closeFreshSheet(); location.hash = '#community/post/' + encodeURIComponent(btn.dataset.rfPost); };
        });
      } catch {
        box.innerHTML = `<p class="md-rf-muted">Could not load discussions right now.</p>`;
      }
    });
  };

  const start = () => {
    const screen = document.querySelector('#screen');
    if (!screen) return;

    const enhance = () => {
      if (document.body.dataset.view !== 'recipe') return;
      const rid = recipeIdFromHash();
      if (!rid) return;
      const title = screen.querySelector('.recipe-page > h1')?.textContent?.trim() || 'Mealday recipe';

      // 1. Sticky pill tabs + circular Share button beside it
      const tabs = screen.querySelector('.recipe-tabs');
      if (tabs && !tabs.parentElement.classList.contains('md-rf-tabs-row')) {
        const row = document.createElement('div');
        row.className = 'md-rf-tabs-row';
        tabs.parentNode.insertBefore(row, tabs);
        row.appendChild(tabs);
        const shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'md-rf-share-circle';
        shareBtn.setAttribute('aria-label', 'Share recipe');
        shareBtn.innerHTML = ICONS.share;
        shareBtn.onclick = () => openShareSheet(rid, title);
        row.appendChild(shareBtn);
      }

      // 2. Discuss › row inside RECIPE NOTES card (opens live discussion sheet)
      const actionsBox = screen.querySelector('.recipe-actions');
      if (actionsBox) {
        let discussRow = actionsBox.querySelector('.md-recipe-discuss-row');
        if (!discussRow) {
          discussRow = document.createElement('button');
          discussRow.type = 'button';
          discussRow.className = 'md-recipe-discuss-row';
          discussRow.innerHTML = `<span>${ICONS.comment} Discuss</span><i aria-hidden="true">›</i>`;
          actionsBox.appendChild(discussRow);
        }
        if (!discussRow.dataset.rfBound) {
          discussRow.dataset.rfBound = '1';
          delete discussRow.dataset.shareCookedId;
          delete discussRow.dataset.shareCookedName;
          discussRow.onclick = e => {
            e.preventDefault();
            e.stopPropagation();
            openDiscussSheet(rid, title);
          };
        }
      }

      // 3. Serving stepper (− / input / +) inside RECIPE NOTES stats
      const servingsInput = screen.querySelector('#recipe-servings');
      if (servingsInput && !servingsInput.closest('.md-rf-stepper')) {
        const stepWrap = document.createElement('span');
        stepWrap.className = 'md-rf-stepper';
        const minus = document.createElement('button');
        minus.type = 'button'; minus.className = 'md-rf-step-btn'; minus.textContent = '−'; minus.setAttribute('aria-label', 'Decrease servings');
        const plus = document.createElement('button');
        plus.type = 'button'; plus.className = 'md-rf-step-btn'; plus.textContent = '+'; plus.setAttribute('aria-label', 'Increase servings');
        const apply = delta => {
          const cur = Number.parseInt(servingsInput.value, 10) || 1;
          const next = Math.min(24, Math.max(1, cur + delta));
          if (next === cur) return;
          servingsInput.value = String(next);
          servingsInput.dispatchEvent(new Event('change', {bubbles: true}));
        };
        minus.onclick = e => { e.preventDefault(); apply(-1); };
        plus.onclick = e => { e.preventDefault(); apply(1); };
        servingsInput.parentNode.insertBefore(stepWrap, servingsInput);
        stepWrap.appendChild(minus);
        stepWrap.appendChild(servingsInput);
        stepWrap.appendChild(plus);
      }

      // 4. Interactive ingredient checklist with circular + / ✓ button (persisted per recipe)
      const ingList = screen.querySelector('.recipe-page .recipe-ingredients');
      if (ingList && !ingList.dataset.rfBound) {
        ingList.dataset.rfBound = '1';
        const allChecks = readChecks();
        const savedSet = new Set(Array.isArray(allChecks[rid]) ? allChecks[rid] : []);
        const persistSet = () => {
          const fresh = readChecks();
          if (savedSet.size) fresh[rid] = [...savedSet];
          else delete fresh[rid];
          writeChecks(fresh);
        };
        Array.from(ingList.querySelectorAll('li')).forEach((li, idx) => {
          const nameKey = (li.querySelector('strong')?.textContent?.trim() || String(idx)).toLowerCase();
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'md-rf-ing-toggle';
          const paint = checked => {
            li.classList.toggle('is-checked', checked);
            btn.classList.toggle('is-checked', checked);
            btn.setAttribute('aria-pressed', String(checked));
            btn.setAttribute('aria-label', checked ? 'Unmark ingredient' : 'Mark ingredient');
            btn.innerHTML = checked ? ICONS.check : ICONS.plus;
          };
          paint(savedSet.has(nameKey));
          const toggle = () => {
            if (savedSet.has(nameKey)) savedSet.delete(nameKey);
            else savedSet.add(nameKey);
            persistSet();
            paint(savedSet.has(nameKey));
          };
          btn.onclick = e => { e.stopPropagation(); toggle(); };
          li.addEventListener('click', toggle);
          li.appendChild(btn);
        });
      }

      // 5. Auto-save status indicator on Your notes textarea
      const note = screen.querySelector('#recipe-note');
      const noteLabel = note?.closest('.personal-notes')?.querySelector('span');
      if (note && noteLabel && !note.dataset.rfBound) {
        note.dataset.rfBound = '1';
        const status = document.createElement('small');
        status.className = 'md-rf-note-status';
        noteLabel.appendChild(status);
        let t;
        note.addEventListener('input', () => {
          status.textContent = 'Saving…';
          clearTimeout(t);
          t = setTimeout(() => { status.textContent = 'Saved ✓'; }, 450);
        });
      }

      // 6. Bottom outlined pill button when recipe is not yet in weekly plan
      const page = screen.querySelector('.recipe-page');
      if (page && !page.querySelector('.recipe-swap') && !page.querySelector('.md-rf-bottom-cta')) {
        const placeBtn = page.querySelector('[data-action="place-recipe"]');
        if (placeBtn) {
          const bottomCta = document.createElement('button');
          bottomCta.type = 'button';
          bottomCta.className = 'md-rf-bottom-cta';
          bottomCta.textContent = '+ Add to my week';
          bottomCta.onclick = () => placeBtn.click();
          const noteWrap = page.querySelector('.personal-notes');
          if (noteWrap) noteWrap.insertAdjacentElement('afterend', bottomCta);
          else page.appendChild(bottomCta);
        }
      }
    };

    new MutationObserver(enhance).observe(screen, {childList: true, subtree: true});
    enhance();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0), {once: true});
  else setTimeout(start, 0);
})();
