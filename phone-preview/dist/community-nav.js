(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeHttps = url => typeof url === 'string' && /^https:\/\//i.test(url.trim()) ? url.trim() : '';
  const formatBytes = bytes => bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  const formatTime = value => {
    try { return new Date(value).toLocaleDateString(undefined, {month:'short', day:'numeric'}); }
    catch { return ''; }
  };

  const STYLES = `
.md-community{padding:0 0 112px!important;max-width:550px;margin:0 auto;color:#261e19}
.md-community-head{padding:8px 0 14px;margin:0 0 10px}
.md-community-head h1{font-size:28px!important;font-weight:800!important;letter-spacing:-.8px!important;margin:0!important}
.md-community-head p{font-size:13px;color:#7f746c;margin:5px 0 0}
.md-community-head:after{content:"";display:block;width:42px;height:3px;background:#fa5c20;border-radius:4px;margin-top:11px}
.md-community-tabs{display:flex;gap:7px;overflow:auto;white-space:nowrap;margin:0 0 13px;padding:3px 1px 8px;scrollbar-width:none}
.md-community-tabs::-webkit-scrollbar{display:none}
.md-community-tabs .button{display:inline-flex;align-items:center;gap:5px;border-radius:999px!important;background:#fff!important;border:1px solid #eee5dd!important;color:#655e56!important;font-size:11px!important;font-weight:650!important;padding:7px 12px!important;flex:0 0 auto}
.md-community-tabs .button.is-active{background:#261e19!important;border-color:#261e19!important;color:#fff!important}
.md-tab-badge{display:inline-flex;align-items:center;justify-content:center;min-width:17px;height:17px;padding:0 5px;border-radius:999px;background:#fa5c20;color:#fff;font-size:10px;font-weight:800;line-height:1}
.md-community-tabs .button.is-active .md-tab-badge{background:#fff;color:#c7420c}
.md-community-tools{display:flex;justify-content:flex-end;margin:-2px 0 9px}
.md-community-feed{display:grid;gap:13px}
.md-community-post{background:#fff;border:1px solid #eee5dd!important;border-radius:16px!important;padding:13px;margin:0!important;overflow:hidden;box-shadow:0 2px 9px #261e1908}
.md-post-author{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.md-post-avatar{position:relative;display:inline-flex;align-items:center;justify-content:center;width:39px;height:39px;padding:0;border:0;border-radius:50%;overflow:hidden;background:#fff1e7;color:#c7420c;font-weight:800;font-size:15px;flex:0 0 auto}
.md-post-avatar img{width:100%;height:100%;object-fit:cover;display:block}
.md-post-avatar.sm{width:28px;height:28px;font-size:12px}
.md-post-avatar.lg{width:74px;height:74px;font-size:26px;margin-bottom:12px}
.md-post-byline{display:grid;gap:3px;flex:1;min-width:0}
.md-post-byline button{border:0;background:none;padding:0;text-align:left;font-weight:750;font-size:13px;color:#261e19;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md-post-byline span{font-size:10px;color:#938a82}
.md-post-edited{font-style:italic;color:#938a82}
.md-post-menu{border:0;background:transparent;color:#7f746c;font-size:22px;line-height:1;width:34px;height:34px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center}
.md-post-menu:hover{background:#faf6f2}
.md-post-caption{font-size:14px;line-height:1.5;margin:2px 1px 12px;overflow-wrap:anywhere;white-space:pre-line}
.md-post-media{margin:0 -13px;background:#f3eee8;overflow:hidden}
.md-post-media img,.md-post-media video{display:block;width:100%;max-height:460px!important;aspect-ratio:4/4.25;object-fit:cover;border-radius:0!important}
.md-post-stats{display:flex;justify-content:space-between;padding:10px 2px;border-bottom:1px solid #f0ebe6;color:#8b8179;font-size:11px}
.md-post-stats span:first-child{color:#dc5748}
.md-post-actions{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;padding-top:6px}
.md-post-actions button{border:0;background:transparent;color:#615a53;padding:9px 3px;font-size:12px;font-weight:600;border-radius:10px}
.md-post-actions button:hover{background:#faf6f2}
.md-post-comments{padding:10px 3px 3px;border-top:1px solid #f2eee9;margin-top:3px;display:grid;gap:8px}
.md-comment-row{display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px solid #f4efe9}
.md-comment-body{flex:1;min-width:0;font-size:12.5px;line-height:1.45;overflow-wrap:anywhere}
.md-comment-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:3px;font-size:10px;color:#938a82}
.md-comment-del{border:0;background:transparent;color:#b43a24;font-size:11px;font-weight:650;padding:2px 6px;border-radius:6px}
.md-comment-form{display:flex;gap:6px;margin-top:2px}
.md-comment-form input{flex:1;min-width:0;border:1px solid #eee5dd;border-radius:999px;padding:8px 12px;font:inherit;font-size:13px}
.md-community-composer{background:#fff;border:1px solid #eee5dd;border-radius:18px;padding:15px;margin:0 0 14px;box-shadow:0 12px 30px #261e1910}
.md-composer-title{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
.md-composer-title h2{margin:0;font-size:17px}
.md-composer-close{border:0;background:#faf6f2;border-radius:50%;width:32px;height:32px;font-size:20px;color:#5b5149}
.md-community-composer textarea{width:100%;min-height:96px;border:1px solid #eee5dd;border-radius:12px;padding:12px;font:inherit;font-size:14px;background:#fffdfa;box-sizing:border-box}
.md-upload-label{display:block;margin:12px 0 5px;padding:12px;border:1px dashed #e5b49b;border-radius:12px;background:#fffaf6;color:#c7420c;font-size:13px;font-weight:700;text-align:center;cursor:pointer}
.md-community-composer input[type=file]{width:100%;font-size:12px}
.md-media-preview{position:relative;margin:10px 0 4px;border:1px solid #eee5dd;border-radius:12px;overflow:hidden;background:#faf6f2}
.md-media-preview img,.md-media-preview video{display:block;width:100%;max-height:240px;object-fit:cover;background:#181818}
.md-media-preview-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;font-size:11px;color:#6f645c;background:#fff}
.md-media-preview-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md-media-remove{border:1px solid #e5d8ce;background:#fff;color:#b43a24;border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;flex:0 0 auto}
.md-upload-progress{margin:10px 0 4px}
.md-upload-progress-track{height:7px;border-radius:999px;background:#f0e7df;overflow:hidden}
.md-upload-progress-fill{height:100%;width:0;background:linear-gradient(90deg,#fa5c20,#c7420c);transition:width .15s linear}
.md-upload-progress-text{font-size:11px;color:#7f746c;margin:4px 0 0;text-align:right;font-variant-numeric:tabular-nums}
.md-community-composer p.md-composer-hint{font-size:11px;color:#938a82;margin:8px 0 12px}
.md-community-composer .button[type=submit]{width:100%;background:#c7420c!important;color:#fff!important;border-radius:999px!important;min-height:44px;border:0}
.md-community-fab{position:fixed;right:17px;bottom:calc(78px + env(safe-area-inset-bottom));z-index:5;display:flex;align-items:center;gap:9px;border:0;border-radius:28px;background:#c7420c;color:white;padding:13px 18px;box-shadow:0 6px 20px #8d351e40;font-size:13px;font-weight:750}
.md-community-more{display:block;width:100%;margin:14px auto;border-radius:999px!important}
.md-community-loading{padding:25px 10px;text-align:center;color:#7f746c;font-size:13px}
.md-notif-list{background:#fff;border:1px solid #eee5dd;border-radius:16px;overflow:hidden}
.md-notif-item{width:100%;display:flex;align-items:flex-start;gap:10px;border:0;border-bottom:1px solid #f0ebe6;background:#fff;padding:12px 13px;text-align:left;color:#261e19;cursor:pointer}
.md-notif-item:last-child{border-bottom:0}
.md-notif-item.is-unread{background:#fff7f1;box-shadow:inset 3px 0 0 #fa5c20}
.md-notif-body{flex:1;min-width:0;font-size:13px;line-height:1.45}
.md-notif-body small{display:block;color:#8a817a;font-size:11px;margin-top:3px}
.md-notif-dot{width:8px;height:8px;border-radius:50%;background:#fa5c20;margin-top:6px;flex:0 0 auto}
.md-empty-card{background:#fff5ec;border-radius:15px;padding:20px}
.md-empty-card p{color:#7f746c;margin:7px 0 0;line-height:1.5;font-size:13px}
.md-sheet-backdrop{position:fixed;inset:0;z-index:1000;background:#1d161270;display:flex;align-items:flex-end;justify-content:center;padding:0;backdrop-filter:blur(2px)}
.md-sheet{width:100%;max-width:520px;background:#fff;border-radius:20px 20px 0 0;padding:12px 18px calc(20px + env(safe-area-inset-bottom));box-shadow:0 -10px 35px #1d161230;color:#261e19;max-height:88vh;overflow:auto;box-sizing:border-box}
.md-sheet-handle{width:38px;height:4px;border-radius:999px;background:#e0d6cd;margin:0 auto 12px}
.md-sheet h3{margin:0 0 8px;font-size:18px;font-weight:800}
.md-sheet p{margin:0 0 14px;font-size:13.5px;line-height:1.5;color:#6f645c}
.md-sheet textarea{width:100%;min-height:92px;border:1px solid #e5d8ce;border-radius:12px;padding:11px;font:inherit;font-size:14px;box-sizing:border-box;background:#fffdfa}
.md-sheet-counter{font-size:11px;color:#938a82;text-align:right;margin:4px 0 10px}
.md-sheet-reasons{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px}
.md-sheet-reason{border:1px solid #e5d8ce;background:#fff;color:#524840;border-radius:999px;padding:7px 12px;font-size:12px;font-weight:650}
.md-sheet-reason.is-selected{background:#261e19;border-color:#261e19;color:#fff}
.md-sheet-menu{display:grid;gap:8px;margin-bottom:8px}
.md-sheet-menu .button{width:100%;justify-content:center;min-height:44px;border-radius:12px!important}
.md-sheet-actions{display:flex;gap:8px;margin-top:12px}
.md-sheet-actions .button{flex:1;min-height:44px;border-radius:999px!important;justify-content:center}
.md-btn-danger{background:#b43a24!important;color:#fff!important;border-color:#b43a24!important}
.md-mod-card{background:#fff;border:1px solid #eee5dd;border-radius:14px;padding:13px;display:grid;gap:9px}
.md-mod-preview{background:#faf6f2;border:1px solid #eee5dd;border-radius:12px;padding:10px;display:grid;gap:8px}
.md-mod-preview-head{display:flex;align-items:center;gap:8px;font-size:12px}
.md-mod-preview-head small{color:#8a817a;display:block;font-size:10px}
.md-mod-preview img,.md-mod-preview video{width:100%;max-height:220px;object-fit:cover;border-radius:8px;background:#181818}
.md-mod-preview p{margin:0;font-size:13px;line-height:1.45;overflow-wrap:anywhere}
.md-mod-missing{font-size:12px;color:#8a817a;font-style:italic;margin:0}
@media(min-width:761px){.md-community{max-width:620px}.md-post-media img,.md-post-media video{aspect-ratio:16/10}.md-sheet-backdrop{align-items:center;padding:16px}.md-sheet{border-radius:20px}}
`;

  const start = () => {
    if (!document.querySelector('#md-community-styles')) {
      document.head.insertAdjacentHTML('beforeend', `<style id="md-community-styles">${STYLES}</style>`);
    }
    const nav = document.querySelector('.nav');
    const screen = document.querySelector('#screen');
    const main = document.querySelector('#main');
    const button = nav?.querySelector('[data-view="community"]');
    if (!nav || !screen || !button) return;

    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m3-3h-6"/></svg><span>Community</span>';

    let csrf = '', busy = false, feedLoading = false, posts = [], nextCursor = null;
    let currentUser = null, isAdmin = false, unreadCount = 0;
    let currentView = {name: 'home', id: null};
    let previewObjectUrl = null;
    const postCache = new Map();

    const revokePreview = () => {
      if (previewObjectUrl) {
        try { URL.revokeObjectURL(previewObjectUrl); } catch {}
        previewObjectUrl = null;
      }
    };

    const api = async (path, options = {}) => {
      const headers = {'Content-Type': 'application/json', ...(options.headers || {})};
      if (options.method && options.method !== 'GET' && csrf) headers['x-csrf-token'] = csrf;
      const response = await fetch(path, {...options, headers, credentials: 'same-origin'});
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error || 'Something went wrong.');
      return data;
    };

    const toast = message => {
      const node = document.querySelector('#toast');
      if (node) {
        node.textContent = message;
        clearTimeout(node._mdTimer);
        node._mdTimer = setTimeout(() => { node.textContent = ''; }, 3200);
      }
    };

    // --- Reusable mobile bottom sheet / modal (replaces alert/confirm/prompt) ---
    let activeSheet = null;
    const closeSheet = () => {
      if (!activeSheet) return;
      document.removeEventListener('keydown', activeSheet.onKey);
      activeSheet.el.remove();
      activeSheet = null;
    };
    const openSheet = ({title, bodyHtml, onMount}) => {
      closeSheet();
      const backdrop = document.createElement('div');
      backdrop.className = 'md-sheet-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.innerHTML = `<div class="md-sheet"><div class="md-sheet-handle"></div><h3>${esc(title)}</h3>${bodyHtml}</div>`;
      const onKey = e => { if (e.key === 'Escape') closeSheet(); };
      backdrop.addEventListener('click', e => { if (e.target === backdrop) closeSheet(); });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(backdrop);
      activeSheet = {el: backdrop, onKey};
      if (onMount) onMount(backdrop.querySelector('.md-sheet'), closeSheet);
      const focusTarget = backdrop.querySelector('textarea, input, button:not(.md-sheet-close)');
      focusTarget?.focus?.();
    };
    const openConfirm = ({title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, onConfirm}) => {
      openSheet({
        title,
        bodyHtml: `<p>${esc(message)}</p><div class="md-sheet-actions"><button type="button" class="button ghost" data-sheet-cancel>${esc(cancelLabel)}</button><button type="button" class="button ${danger ? 'md-btn-danger' : 'primary'}" data-sheet-ok>${esc(confirmLabel)}</button></div>`,
        onMount: (sheet, close) => {
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          sheet.querySelector('[data-sheet-ok]').onclick = async () => {
            const btn = sheet.querySelector('[data-sheet-ok]');
            btn.disabled = true;
            try { await onConfirm(); close(); }
            catch (err) { btn.disabled = false; toast(err.message); }
          };
        }
      });
    };
    const openReportSheet = postId => {
      const reasons = [
        ['spam', 'Spam'],
        ['harassment', 'Harassment'],
        ['misleading', 'Misleading'],
        ['inappropriate', 'Inappropriate'],
        ['other', 'Other']
      ];
      let chosen = 'inappropriate';
      openSheet({
        title: 'Report post',
        bodyHtml: `<p>Tell our moderators what looks wrong with this post.</p>
          <div class="md-sheet-reasons">${reasons.map(([id, label]) => `<button type="button" class="md-sheet-reason${id === chosen ? ' is-selected' : ''}" data-reason="${id}">${label}</button>`).join('')}</div>
          <textarea id="md-report-details" maxlength="500" placeholder="Optional details for moderators…"></textarea>
          <div class="md-sheet-counter"><span id="md-report-count">0</span> / 500</div>
          <div class="md-sheet-actions"><button type="button" class="button ghost" data-sheet-cancel>Cancel</button><button type="button" class="button md-btn-danger" data-sheet-ok>Send report</button></div>`,
        onMount: (sheet, close) => {
          const details = sheet.querySelector('#md-report-details');
          const counter = sheet.querySelector('#md-report-count');
          details.addEventListener('input', () => { counter.textContent = String(details.value.length); });
          sheet.querySelectorAll('[data-reason]').forEach(btn => {
            btn.onclick = () => {
              chosen = btn.dataset.reason;
              sheet.querySelectorAll('[data-reason]').forEach(b => b.classList.toggle('is-selected', b === btn));
            };
          });
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          sheet.querySelector('[data-sheet-ok]').onclick = async () => {
            const btn = sheet.querySelector('[data-sheet-ok]');
            btn.disabled = true;
            try {
              await api('/api/community/posts/' + encodeURIComponent(postId) + '/report', {
                method: 'POST',
                body: JSON.stringify({reason: chosen, details: details.value.trim()})
              });
              close();
              toast('Report sent to moderators.');
            } catch (err) {
              btn.disabled = false;
              toast(err.message);
            }
          };
        }
      });
    };
    const openEditPostSheet = postId => {
      const existing = postCache.get(postId) || posts.find(p => p._id === postId);
      const currentCaption = existing?.caption || '';
      openSheet({
        title: 'Edit post',
        bodyHtml: `<p>Update your caption below.</p>
          <textarea id="md-edit-caption" maxlength="1200" placeholder="Write a caption…">${esc(currentCaption)}</textarea>
          <div class="md-sheet-counter"><span id="md-edit-count">${currentCaption.length}</span> / 1200</div>
          <div class="md-sheet-actions"><button type="button" class="button ghost" data-sheet-cancel>Cancel</button><button type="button" class="button primary" data-sheet-ok>Save changes</button></div>`,
        onMount: (sheet, close) => {
          const area = sheet.querySelector('#md-edit-caption');
          const counter = sheet.querySelector('#md-edit-count');
          area.addEventListener('input', () => { counter.textContent = String(area.value.length); });
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          sheet.querySelector('[data-sheet-ok]').onclick = async () => {
            const nextCaption = area.value.trim();
            if (!nextCaption && !existing?.mediaUrl) return toast('Add a caption or keep your media.');
            const btn = sheet.querySelector('[data-sheet-ok]');
            btn.disabled = true;
            try {
              const data = await api('/api/community/posts/' + encodeURIComponent(postId), {
                method: 'PATCH',
                body: JSON.stringify({caption: nextCaption})
              });
              const updated = data.post;
              if (updated) {
                postCache.set(postId, updated);
                const idx = posts.findIndex(p => p._id === postId);
                if (idx >= 0) posts[idx] = updated;
              }
              close();
              toast('Post updated.');
              refreshCurrentView();
            } catch (err) {
              btn.disabled = false;
              toast(err.message);
            }
          };
        }
      });
    };
    const openPostMenuSheet = postId => {
      const post = postCache.get(postId) || posts.find(p => p._id === postId);
      const isOwner = post?.userId === currentUser;
      const buttons = [];
      if (isOwner) buttons.push('<button type="button" class="button ghost" data-menu-edit>Edit caption</button>');
      if (!isOwner) buttons.push('<button type="button" class="button ghost" data-menu-report>Report post</button>');
      if (isOwner || isAdmin) buttons.push('<button type="button" class="button md-btn-danger" data-menu-delete>Delete post</button>');
      buttons.push('<button type="button" class="button ghost" data-sheet-cancel>Cancel</button>');
      openSheet({
        title: 'Post options',
        bodyHtml: `<div class="md-sheet-menu">${buttons.join('')}</div>`,
        onMount: (sheet, close) => {
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          const editBtn = sheet.querySelector('[data-menu-edit]');
          if (editBtn) editBtn.onclick = () => { close(); openEditPostSheet(postId); };
          const repBtn = sheet.querySelector('[data-menu-report]');
          if (repBtn) repBtn.onclick = () => { close(); openReportSheet(postId); };
          const delBtn = sheet.querySelector('[data-menu-delete]');
          if (delBtn) delBtn.onclick = () => {
            close();
            openConfirm({
              title: 'Delete post?',
              message: 'This post will be permanently removed and cannot be undone.',
              confirmLabel: 'Delete',
              danger: true,
              onConfirm: async () => {
                await api('/api/community/posts/' + encodeURIComponent(postId), {method: 'DELETE'});
                postCache.delete(postId);
                posts = posts.filter(p => p._id !== postId);
                toast('Post deleted.');
                await refreshCurrentView(true);
              }
            });
          };
        }
      });
    };

    // --- Avatar rendering with CSP-safe image fallback ---
    const avatarContent = (name, avatarUrl) => {
      const initial = esc((name || 'M').slice(0, 1).toUpperCase());
      const src = safeHttps(avatarUrl);
      if (!src) return initial;
      return `<img src="${esc(src)}" alt="${esc(name || 'Cook')}" loading="lazy" data-md-avatar><span class="md-avatar-fallback" hidden>${initial}</span>`;
    };
    screen.addEventListener('error', event => {
      const img = event.target;
      if (img && img.tagName === 'IMG' && img.hasAttribute('data-md-avatar')) {
        img.hidden = true;
        const fallback = img.nextElementSibling;
        if (fallback) fallback.hidden = false;
      }
    }, true);

    // --- Consistent top navigation tabs ---
    const updateBadgeInDom = () => {
      const tab = screen.querySelector('[data-community-page="notifications"]');
      if (!tab) return;
      const old = tab.querySelector('.md-tab-badge');
      if (unreadCount > 0) {
        const text = unreadCount > 99 ? '99+' : String(unreadCount);
        if (old) old.textContent = text;
        else tab.insertAdjacentHTML('beforeend', `<span class="md-tab-badge" aria-label="${unreadCount} unread">${text}</span>`);
      } else if (old) old.remove();
    };
    const controls = (activeTab = currentView.name) => {
      const badge = unreadCount > 0 ? `<span class="md-tab-badge" aria-label="${unreadCount} unread">${unreadCount > 99 ? '99+' : unreadCount}</span>` : '';
      const tab = (key, label, extra = '') => {
        const active = activeTab === key || (key === 'profile' && activeTab === 'user-profile');
        return `<button class="button ghost small${active ? ' is-active' : ''}" data-community-page="${key}"${active ? ' aria-current="page"' : ''}>${label}${extra}</button>`;
      };
      return '<div class="md-community-tabs" role="tablist">'
        + tab('home', 'Feed')
        + tab('profile', '◉ My profile')
        + tab('saved', '♡ Saved')
        + tab('notifications', '♧ Activity', badge)
        + (isAdmin ? tab('moderation', 'Moderation') + tab('hidden', 'Hidden') : '')
        + '</div>';
    };
    const shell = (heading, sub, body, activeTab = currentView.name) =>
      `<section class="md-community"><header class="md-community-head"><h1>${heading}</h1>${sub ? `<p>${sub}</p>` : ''}</header>${controls(activeTab)}${body}</section>`;

    const postCard = p => {
      postCache.set(p._id, p);
      const id = esc(p._id);
      const author = esc(p.author?.name || 'Mealday cook');
      const authorRaw = p.author?.name || 'Mealday cook';
      const caption = esc(p.caption || '');
      const url = esc(p.mediaUrl || '');
      const owner = esc(p.userId || '');
      const editedTag = p.editedAt ? ' · <em class="md-post-edited">edited</em>' : '';
      const media = !url ? '' : p.mediaType === 'video'
        ? `<video controls playsinline preload="metadata"><source src="${url}"></video>`
        : `<img src="${url}" alt="Dish shared by ${author}" loading="lazy">`;
      const menuLabel = p.userId === currentUser ? 'Post options' : 'Report post';
      return `<article class="md-community-post" data-post-card="${id}">`
        + `<header class="md-post-author">`
        + `<button class="md-post-avatar" data-open-profile="${owner}" type="button" aria-label="View ${author} profile">${avatarContent(authorRaw, p.author?.avatar)}</button>`
        + `<div class="md-post-byline"><button data-open-profile="${owner}" type="button">${author}</button><span>${esc(formatTime(p.createdAt))}${editedTag}</span></div>`
        + `<button class="md-post-menu" data-post-menu="${id}" type="button" aria-label="${menuLabel}">⋮</button>`
        + `</header>`
        + (caption ? `<p class="md-post-caption">${caption}</p>` : '')
        + (url ? `<div class="md-post-media">${media}</div>` : '')
        + `<div class="md-post-stats"><span>♥ ${p.likeCount || 0}</span><span>${p.commentCount || 0} comments</span></div>`
        + `<div class="md-post-actions">`
        + `<button data-like="${id}" type="button">${p.liked ? '♥ Liked' : '♡ Like'}</button>`
        + `<button data-comment="${id}" type="button">◯ Comment</button>`
        + `<button data-save="${id}" type="button">${p.saved ? '▣ Saved' : '＋ Save'}</button>`
        + `</div>`
        + `<div id="comments-${id}" class="md-post-comments" hidden></div>`
        + `</article>`;
    };

    const renderCommentsInto = (box, postId, rows) => {
      const list = (rows || []).map(c => {
        const cid = esc(c._id || '');
        const cname = c.user?.name || 'Cook';
        const cuser = esc(c.user?.id || '');
        const canDel = cid && (isAdmin || String(c.user?.id || '') === String(currentUser));
        return `<div class="md-comment-row" data-comment-row="${cid}">`
          + `<button type="button" class="md-post-avatar sm" ${cuser ? `data-open-profile="${cuser}"` : ''} aria-label="${esc(cname)}">${avatarContent(cname, c.user?.avatar)}</button>`
          + `<div class="md-comment-body"><b>${esc(cname)}</b> ${esc(c.text)}`
          + `<div class="md-comment-meta"><span>${esc(c.createdAt ? formatTime(c.createdAt) : '')}</span>`
          + (canDel ? `<button type="button" class="md-comment-del" data-delete-comment="${cid}" data-post-id="${esc(postId)}">Delete</button>` : '')
          + `</div></div></div>`;
      }).join('');
      box.innerHTML = (list || '<p style="font-size:12px;color:#8b8179;margin:0">No comments yet. Be the first!</p>')
        + `<form class="md-comment-form" data-comment-form="${esc(postId)}"><input maxlength="500" required placeholder="Write a comment…"><button class="button small" type="submit">Send</button></form>`;
    };

    const setCommentCountOnCard = (postId, count) => {
      const trigger = screen.querySelector('[data-comment="' + CSS.escape(postId) + '"]');
      const stat = trigger?.closest('.md-community-post')?.querySelector('.md-post-stats span:last-child');
      if (stat) stat.textContent = count + ' comments';
      const cached = postCache.get(postId);
      if (cached) cached.commentCount = count;
    };

    const refreshCurrentView = async (afterDelete = false) => {
      if (currentView.name === 'profile' || currentView.name === 'user-profile') {
        await showProfile(currentView.id || 'me');
      } else if (currentView.name === 'saved') {
        await showSaved();
      } else if (currentView.name === 'post') {
        if (afterDelete) render();
        else await showPost(currentView.id);
      } else if (currentView.name === 'notifications') {
        await showNotifications();
      } else if (currentView.name === 'moderation') {
        await showModeration();
      } else if (currentView.name === 'hidden') {
        await showHidden();
      } else {
        await loadFeed(false);
      }
    };

    const clearComposerMedia = () => {
      revokePreview();
      const input = document.querySelector('#community-media');
      const preview = document.querySelector('#community-media-preview');
      if (input) input.value = '';
      if (preview) { preview.hidden = true; preview.innerHTML = ''; }
    };
    const closeComposer = () => {
      const form = document.querySelector('#community-create');
      const fab = document.querySelector('#community-compose-open');
      const progress = document.querySelector('#community-upload-progress');
      clearComposerMedia();
      if (progress) progress.hidden = true;
      if (form) form.hidden = true;
      if (fab) fab.hidden = false;
    };
    const updateMediaPreview = file => {
      revokePreview();
      const preview = document.querySelector('#community-media-preview');
      if (!preview) return;
      if (!file) { preview.hidden = true; preview.innerHTML = ''; return; }
      previewObjectUrl = URL.createObjectURL(file);
      const isVideo = file.type.startsWith('video/');
      const media = isVideo
        ? `<video controls playsinline preload="metadata" src="${esc(previewObjectUrl)}"></video>`
        : `<img src="${esc(previewObjectUrl)}" alt="Selected dish preview">`;
      preview.innerHTML = `${media}<div class="md-media-preview-bar"><span>${esc(file.name)} · ${esc(formatBytes(file.size))}</span><button type="button" class="md-media-remove" id="community-media-remove">Remove</button></div>`;
      preview.hidden = false;
      preview.querySelector('#community-media-remove')?.addEventListener('click', clearComposerMedia);
    };

    const uploadToCloudinary = (signed, file, onProgress) => new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('file', file);
      form.append('api_key', signed.apiKey);
      form.append('timestamp', String(signed.timestamp));
      form.append('folder', signed.folder);
      form.append('signature', signed.signature);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', 'https://api.cloudinary.com/v1_1/' + encodeURIComponent(signed.cloudName) + '/' + signed.resourceType + '/upload');
      xhr.upload.addEventListener('progress', e => {
        if (e.lengthComputable && onProgress) onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
      });
      xhr.addEventListener('load', () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
          if (onProgress) onProgress(100);
          resolve(data);
        } else {
          reject(Error(data.error?.message || 'Media upload failed.'));
        }
      });
      xhr.addEventListener('error', () => reject(Error('Network error while uploading media.')));
      xhr.addEventListener('abort', () => reject(Error('Upload cancelled.')));
      xhr.send(form);
    });

    const render = () => {
      revokePreview();
      currentView = {name: 'home', id: null};
      screen.innerHTML = shell('Community', 'Cook something good. Share the joy.', `
        <div class="md-community-tools"><button id="community-refresh" class="button ghost small" type="button">↻ Refresh</button></div>
        <form id="community-create" class="md-community-composer" hidden>
          <div class="md-composer-title"><h2>Create a post</h2><button type="button" class="md-composer-close" aria-label="Close composer">×</button></div>
          <textarea id="community-caption" maxlength="1200" placeholder="What did you cook today?"></textarea>
          <label class="md-upload-label" for="community-media">＋ Add a dish photo or video</label>
          <input id="community-media" type="file" accept="image/*,video/mp4,video/webm">
          <div id="community-media-preview" class="md-media-preview" hidden></div>
          <div id="community-upload-progress" class="md-upload-progress" hidden>
            <div class="md-upload-progress-track"><div class="md-upload-progress-fill" id="community-upload-fill"></div></div>
            <p class="md-upload-progress-text" id="community-upload-text">Uploading… 0%</p>
          </div>
          <p class="md-composer-hint">Images up to 10 MB · Videos up to 50 MB</p>
          <button type="submit" class="button primary">Share with community</button>
        </form>
        <div id="community-feed" class="md-community-feed"><p class="md-community-loading">Loading posts…</p></div>
        <button id="community-more" class="button ghost md-community-more" type="button" hidden>Load more posts</button>
        <button id="community-compose-open" class="md-community-fab" type="button"><span>↗</span> Write a post</button>`, 'home');

      document.querySelector('#community-create')?.addEventListener('submit', submitPost);
      document.querySelector('#community-media')?.addEventListener('change', e => updateMediaPreview(e.target.files?.[0] || null));
      document.querySelector('#community-compose-open')?.addEventListener('click', () => {
        const form = document.querySelector('#community-create');
        form.hidden = false;
        document.querySelector('#community-compose-open').hidden = true;
        form.querySelector('textarea').focus();
      });
      document.querySelector('.md-composer-close')?.addEventListener('click', closeComposer);
      document.querySelector('#community-refresh')?.addEventListener('click', () => loadFeed(false));
      document.querySelector('#community-more')?.addEventListener('click', () => loadFeed(true));
      loadFeed(false);
    };

    async function loadFeed(append = false) {
      const target = document.querySelector('#community-feed');
      const more = document.querySelector('#community-more');
      if (!target || feedLoading) return;
      if (append && !nextCursor) return;
      feedLoading = true;
      if (more) { more.disabled = true; more.textContent = 'Loading…'; }
      try {
        const data = await api('/api/community/posts' + (append && nextCursor ? '?cursor=' + encodeURIComponent(nextCursor) : ''));
        posts = append ? posts.concat(data.posts || []) : (data.posts || []);
        nextCursor = data.next || null;
        target.innerHTML = posts.length
          ? posts.map(postCard).join('')
          : '<div class="md-empty-card"><strong>Be the first to share!</strong><p>Post a photo of your cooked dish and inspire the Mealday community.</p></div>';
        if (more) more.hidden = !nextCursor;
      } catch (error) {
        if (!append) target.innerHTML = '<p style="color:#7f746c;line-height:1.5">' + esc(error.message) + '</p>';
        else toast(error.message);
        if (more) more.hidden = !nextCursor;
      } finally {
        feedLoading = false;
        if (more) { more.disabled = false; more.textContent = 'Load more posts'; }
      }
    }

    async function submitPost(event) {
      event.preventDefault();
      if (busy) return;
      const file = document.querySelector('#community-media').files[0];
      const caption = document.querySelector('#community-caption').value.trim();
      if (!file && !caption) return toast('Add a photo/video or write a caption.');
      if (file && file.size > (file.type.startsWith('video/') ? 50000000 : 10000000)) return toast('This file is too large.');

      busy = true;
      const submit = document.querySelector('#community-create button[type=submit]');
      const progressBox = document.querySelector('#community-upload-progress');
      const progressFill = document.querySelector('#community-upload-fill');
      const progressText = document.querySelector('#community-upload-text');
      const setProgress = (pct, label) => {
        if (!progressBox) return;
        progressBox.hidden = false;
        if (progressFill) progressFill.style.width = pct + '%';
        if (progressText) progressText.textContent = label || ('Uploading… ' + pct + '%');
      };
      submit.disabled = true;
      submit.textContent = file ? 'Uploading…' : 'Sharing…';

      try {
        let mediaUrl = '', mediaType = 'image';
        if (file) {
          mediaType = file.type.startsWith('video/') ? 'video' : 'image';
          setProgress(5, 'Preparing upload…');
          const signed = await api('/api/community/upload-signature', {method: 'POST', body: JSON.stringify({mediaType})});
          const result = await uploadToCloudinary(signed, file, pct => setProgress(pct, `Uploading… ${pct}%`));
          mediaUrl = result.secure_url;
          setProgress(100, 'Publishing post…');
        }
        await api('/api/community/posts', {method: 'POST', body: JSON.stringify({caption, mediaUrl, mediaType})});
        document.querySelector('#community-create')?.reset();
        closeComposer();
        toast('Your post is live!');
        await loadFeed(false);
      } catch (error) {
        if (progressBox) progressBox.hidden = true;
        toast(error.message);
      } finally {
        busy = false;
        const b = document.querySelector('#community-create button[type=submit]');
        if (b) { b.disabled = false; b.textContent = 'Share with community'; }
      }
    }

    async function showPost(postId) {
      currentView = {name: 'post', id: postId};
      try {
        const data = await api('/api/community/posts/' + encodeURIComponent(postId));
        screen.innerHTML = shell('Post', 'Shared in the Mealday community.',
          `<div class="md-community-feed">${postCard(data.post)}</div><button class="button ghost md-community-more" data-community-page="home">Back to feed</button>`, 'home');
        const box = document.querySelector('#comments-' + CSS.escape(postId));
        if (box) {
          box.hidden = false;
          try {
            const cdata = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
            renderCommentsInto(box, postId, cdata.comments || []);
          } catch (err) { box.textContent = err.message; }
        }
      } catch (error) {
        screen.innerHTML = shell('Post unavailable', '', `<div class="md-empty-card"><strong>Could not open this post</strong><p>${esc(error.message)}</p></div><button class="button ghost md-community-more" data-community-page="home">Back to feed</button>`, 'home');
      }
    }

    async function showProfile(id = 'me') {
      const own = id === 'me' || id === currentUser;
      currentView = {name: own ? 'profile' : 'user-profile', id};
      try {
        const data = await api(id === 'me' ? '/api/community/profile/me' : '/api/community/users/' + encodeURIComponent(id));
        const p = data.profile;
        const isMe = id === 'me' || p._id === currentUser;
        const avatarEl = `<div class="md-post-avatar lg">${avatarContent(p.displayName || 'Cook', p.avatarUrl)}</div>`;
        screen.innerHTML = shell(
          esc(p.displayName || 'Mealday cook'),
          '@' + esc(p.username || 'cook') + ' · ' + p.posts + ' posts · ' + p.followers + ' followers · ' + p.following + ' following',
          avatarEl
          + `<div style="background:white;border:1px solid #eee5dd;border-radius:16px;padding:17px"><p style="line-height:1.6;margin:0">${esc(p.bio || 'Add a short introduction about your cooking.')}</p>`
          + (isMe
            ? `<form id="profile-edit" style="display:grid;gap:9px;margin-top:16px"><input class="control" name="displayName" maxlength="60" placeholder="Display name" value="${esc(p.displayName)}" required><input class="control" name="username" maxlength="24" placeholder="Username" value="${esc(p.username)}" required><textarea class="control" name="bio" maxlength="180" placeholder="Your cooking bio">${esc(p.bio)}</textarea><input class="control" name="avatarUrl" placeholder="Avatar image URL (optional)" value="${esc(p.avatarUrl)}"><button class="button" type="submit">Save profile</button></form>`
            : `<div style="display:flex;gap:8px;margin-top:15px"><button class="button" id="profile-follow" type="button">${p.isFollowing ? 'Following · Unfollow' : 'Follow'}</button><button class="button ghost" id="profile-block" type="button">${p.blocked ? 'Unblock' : 'Block'}</button></div>`)
          + `</div><h2 style="font-size:19px;margin:18px 0 10px">Posts</h2><div class="md-community-feed">`
          + (data.posts?.length ? data.posts.map(postCard).join('') : '<p style="color:#7f746c">No posts shared yet.</p>')
          + `</div><button class="button ghost md-community-more" data-community-page="home">Back to feed</button>`,
          isMe ? 'profile' : 'user-profile'
        );
        if (isMe) {
          document.querySelector('#profile-edit').onsubmit = async e => {
            e.preventDefault();
            const f = new FormData(e.target);
            try {
              await api('/api/community/profile', {method: 'PATCH', body: JSON.stringify(Object.fromEntries(f))});
              toast('Profile saved.');
              showProfile('me');
            } catch (err) { toast(err.message); }
          };
        } else {
          document.querySelector('#profile-follow').onclick = async () => {
            try {
              const result = await api('/api/community/users/' + encodeURIComponent(id) + '/follow', {method: 'POST', body: '{}'});
              toast(result.following ? 'Following' : 'Unfollowed');
              showProfile(id);
            } catch (err) { toast(err.message); }
          };
          document.querySelector('#profile-block').onclick = () => {
            openConfirm({
              title: p.blocked ? 'Unblock this cook?' : 'Block this cook?',
              message: p.blocked
                ? 'You will be able to see their posts and follow each other again.'
                : 'You will no longer see each other’s posts and follows between you will be removed.',
              confirmLabel: p.blocked ? 'Unblock' : 'Block',
              danger: !p.blocked,
              onConfirm: async () => {
                const result = await api('/api/community/users/' + encodeURIComponent(id) + '/block', {method: 'POST', body: '{}'});
                toast(result.blocked ? 'User blocked' : 'User unblocked');
                showProfile(id);
              }
            });
          };
        }
      } catch (error) { toast(error.message); }
    }

    async function showSaved() {
      currentView = {name: 'saved', id: null};
      try {
        const data = await api('/api/community/saved');
        screen.innerHTML = shell('Saved posts', 'Your personal collection of cooking inspiration.',
          `<div id="saved-feed" class="md-community-feed">${data.posts?.length ? data.posts.map(postCard).join('') : '<div class="md-empty-card"><strong>No saved posts yet</strong><p>Tap Save on a post to keep it here.</p></div>'}</div><button class="button ghost md-community-more" data-community-page="home">Back to feed</button>`, 'saved');
      } catch (error) { toast(error.message); }
    }

    async function showNotifications() {
      currentView = {name: 'notifications', id: null};
      try {
        const data = await api('/api/community/notifications');
        const rows = data.notifications || [];
        unreadCount = typeof data.unreadCount === 'number' ? data.unreadCount : rows.filter(n => !n.readAt).length;
        const listHtml = rows.length
          ? `<div class="md-notif-list">${rows.map(n => {
              const unread = !n.readAt;
              const actorName = n.actor?.name || 'A cook';
              const actionText = n.type === 'follow' ? 'started following you.' : n.type === 'like' ? 'liked your post.' : 'commented on your post.';
              const targetAttr = n.type === 'follow'
                ? `data-notif-profile="${esc(n.actor?.id || '')}"`
                : `data-notif-post="${esc(n.postId || '')}" data-notif-profile="${esc(n.actor?.id || '')}"`;
              return `<button type="button" class="md-notif-item${unread ? ' is-unread' : ''}" ${targetAttr}>`
                + `<span class="md-post-avatar sm">${avatarContent(actorName, n.actor?.avatar)}</span>`
                + `<span class="md-notif-body"><b>${esc(actorName)}</b> ${actionText}<small>${esc(n.createdAt ? new Date(n.createdAt).toLocaleString() : '')}</small></span>`
                + (unread ? '<span class="md-notif-dot" aria-label="Unread"></span>' : '')
                + `</button>`;
            }).join('')}</div>`
          : '<div class="md-empty-card"><strong>No notifications yet</strong><p>Follows, likes and comments will appear here.</p></div>';
        screen.innerHTML = shell('Notifications', 'Updates from cooks in your community.',
          listHtml + '<div style="display:flex;gap:8px;margin-top:12px"><button class="button ghost" id="notifications-read" type="button"' + (unreadCount === 0 ? ' disabled' : '') + '>' + (unreadCount === 0 ? 'All caught up' : 'Mark all as read') + '</button><button class="button ghost" data-community-page="home" type="button">Back to feed</button></div>', 'notifications');
        document.querySelector('#notifications-read')?.addEventListener('click', async event => {
          const btn = event.currentTarget;
          btn.disabled = true;
          try {
            await api('/api/community/notifications/read', {method: 'POST', body: '{}'});
            unreadCount = 0;
            updateBadgeInDom();
            screen.querySelectorAll('.md-notif-item.is-unread').forEach(el => {
              el.classList.remove('is-unread');
              el.querySelector('.md-notif-dot')?.remove();
            });
            btn.textContent = 'All caught up';
            toast('Activity marked as read.');
          } catch (err) {
            btn.disabled = false;
            toast(err.message);
          }
        });
      } catch (error) { toast(error.message); }
    }

    async function showModeration() {
      currentView = {name: 'moderation', id: null};
      try {
        const data = await api('/api/community/admin/reports');
        const cards = (data.reports || []).map(r => {
          const p = r.post;
          let preview = '<p class="md-mod-missing">Reported post is no longer available.</p>';
          if (p) {
            const pAuthor = p.author?.name || 'Mealday cook';
            const mediaUrl = esc(p.mediaUrl || '');
            const media = !mediaUrl ? '' : p.mediaType === 'video'
              ? `<video controls playsinline preload="metadata"><source src="${mediaUrl}"></video>`
              : `<img src="${mediaUrl}" alt="Reported post media" loading="lazy">`;
            preview = `<div class="md-mod-preview">`
              + `<div class="md-mod-preview-head"><span class="md-post-avatar sm">${avatarContent(pAuthor, p.author?.avatar)}</span><div><b>${esc(pAuthor)}</b><small>${esc(formatTime(p.createdAt))}${p.status && p.status !== 'published' ? ' · ' + esc(p.status) : ''}</small></div></div>`
              + (p.caption ? `<p>${esc(p.caption)}</p>` : '')
              + media
              + `</div>`;
          }
          return `<article class="md-mod-card">`
            + `<div><b>Reason: ${esc(r.reason)}</b><p style="font-size:12px;color:#7f746c;margin:5px 0 0">${esc(r.details || 'No additional details')}</p></div>`
            + preview
            + `<div style="display:flex;gap:7px;flex-wrap:wrap"><button class="button small" data-moderate="${esc(r._id)}" data-action="hide">Hide post</button><button class="button ghost small" data-moderate="${esc(r._id)}" data-action="dismiss">Dismiss</button></div>`
            + `</article>`;
        }).join('');
        screen.innerHTML = shell('Moderation', 'Review reported posts and keep the cooking community safe.',
          '<div style="display:grid;gap:10px">' + (cards || '<p style="color:#7f746c">No open reports. Good work!</p>') + '</div><button class="button ghost md-community-more" data-community-page="home">Back to feed</button>', 'moderation');
      } catch (error) { toast(error.message); }
    }

    async function showHidden() {
      currentView = {name: 'hidden', id: null};
      try {
        const data = await api('/api/community/admin/hidden');
        screen.innerHTML = shell('Hidden posts', 'Review and restore posts that moderators have hidden.',
          '<div style="display:grid;gap:10px">' + (data.posts?.length ? data.posts.map(p => `<article style="background:white;border:1px solid #eee5dd;border-radius:14px;padding:13px"><b>${esc(p.author?.name || 'Cook')}</b><p style="font-size:13px;margin:8px 0">${esc(p.caption || 'Media post')}</p><button class="button small" data-restore="${esc(p._id)}">Restore post</button></article>`).join('') : '<p style="color:#7f746c">No hidden posts.</p>') + '</div><button class="button ghost md-community-more" data-community-page="home">Back to feed</button>', 'hidden');
      } catch (error) { toast(error.message); }
    }

    screen.addEventListener('click', async event => {
      const page = event.target.closest('[data-community-page]');
      if (page) {
        const v = page.dataset.communityPage;
        if (v === 'profile') showProfile('me');
        else if (v === 'saved') showSaved();
        else if (v === 'notifications') showNotifications();
        else if (v === 'moderation') showModeration();
        else if (v === 'hidden') showHidden();
        else render();
        return;
      }
      const notifPost = event.target.closest('[data-notif-post]');
      if (notifPost) {
        const pid = notifPost.dataset.notifPost;
        const uid = notifPost.dataset.notifProfile;
        if (pid) showPost(pid);
        else if (uid) showProfile(uid);
        return;
      }
      const notifProfile = event.target.closest('[data-notif-profile]');
      if (notifProfile && notifProfile.dataset.notifProfile) {
        showProfile(notifProfile.dataset.notifProfile);
        return;
      }
      const profile = event.target.closest('[data-open-profile]');
      if (profile && profile.dataset.openProfile) {
        showProfile(profile.dataset.openProfile);
        return;
      }
      const postMenu = event.target.closest('[data-post-menu]');
      if (postMenu) { openPostMenuSheet(postMenu.dataset.postMenu); return; }

      const delComment = event.target.closest('[data-delete-comment]');
      if (delComment) {
        const commentId = delComment.dataset.deleteComment;
        const postId = delComment.dataset.postId;
        openConfirm({
          title: 'Delete comment?',
          message: 'This comment will be removed from the post.',
          confirmLabel: 'Delete',
          danger: true,
          onConfirm: async () => {
            const result = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments/' + encodeURIComponent(commentId), {method: 'DELETE'});
            const box = document.querySelector('#comments-' + CSS.escape(postId));
            if (box) {
              const rows = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
              renderCommentsInto(box, postId, rows.comments || []);
            }
            if (typeof result.commentCount === 'number') setCommentCountOnCard(postId, result.commentCount);
            toast('Comment deleted.');
          }
        });
        return;
      }

      const like = event.target.closest('[data-like]');
      const save = event.target.closest('[data-save]');
      const comment = event.target.closest('[data-comment]');
      const moderate = event.target.closest('[data-moderate]');
      const restore = event.target.closest('[data-restore]');

      if (like) {
        like.disabled = true;
        const card = like.closest('.md-community-post');
        const stat = card?.querySelector('.md-post-stats span:first-child');
        const wasLiked = like.textContent.includes('Liked');
        const oldCount = Number.parseInt(stat?.textContent.replace(/[^0-9]/g, '') || '0', 10) || 0;
        like.textContent = wasLiked ? '♡ Like' : '♥ Liked';
        if (stat) stat.textContent = '♥ ' + Math.max(0, oldCount + (wasLiked ? -1 : 1));
        try {
          const data = await api('/api/community/posts/' + encodeURIComponent(like.dataset.like) + '/like', {method: 'POST', body: '{}'});
          like.textContent = data.liked ? '♥ Liked' : '♡ Like';
          if (stat) stat.textContent = '♥ ' + data.likeCount;
        } catch (error) {
          like.textContent = wasLiked ? '♥ Liked' : '♡ Like';
          if (stat) stat.textContent = '♥ ' + oldCount;
          toast(error.message);
        } finally { like.disabled = false; }
      }
      if (save) {
        save.disabled = true;
        try {
          const data = await api('/api/community/posts/' + encodeURIComponent(save.dataset.save) + '/save', {method: 'POST', body: '{}'});
          save.textContent = data.saved ? '▣ Saved' : '＋ Save';
          if (!data.saved && currentView.name === 'saved') showSaved();
        } catch (error) { toast(error.message); }
        finally { save.disabled = false; }
      }
      if (restore) {
        try {
          await api('/api/community/admin/posts/' + encodeURIComponent(restore.dataset.restore) + '/restore', {method: 'POST', body: '{}'});
          toast('Post restored.');
          showHidden();
        } catch (error) { toast(error.message); }
      }
      if (moderate) {
        try {
          await api('/api/community/admin/reports/' + encodeURIComponent(moderate.dataset.moderate), {method: 'PATCH', body: JSON.stringify({action: moderate.dataset.action})});
          toast('Report reviewed.');
          showModeration();
        } catch (error) { toast(error.message); }
      }
      if (comment) {
        const id = comment.dataset.comment;
        const box = document.querySelector('#comments-' + CSS.escape(id));
        box.hidden = !box.hidden;
        if (!box.hidden) {
          try {
            const data = await api('/api/community/posts/' + encodeURIComponent(id) + '/comments');
            renderCommentsInto(box, id, data.comments || []);
          } catch (error) { box.textContent = error.message; }
        }
      }
    });

    screen.addEventListener('submit', async event => {
      const form = event.target.closest('[data-comment-form]');
      if (!form) return;
      event.preventDefault();
      const postId = form.dataset.commentForm;
      const input = form.querySelector('input');
      const text = input.value.trim();
      if (!text) return;
      const submitBtn = form.querySelector('button[type=submit]');
      if (submitBtn) submitBtn.disabled = true;
      try {
        const added = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments', {method: 'POST', body: JSON.stringify({text})});
        toast('Comment added.');
        const box = form.closest('.md-post-comments');
        const rows = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
        renderCommentsInto(box, postId, rows.comments || []);
        if (typeof added.commentCount === 'number') setCommentCountOnCard(postId, added.commentCount);
        else {
          const trigger = screen.querySelector('[data-comment="' + CSS.escape(postId) + '"]');
          const count = trigger?.closest('.md-community-post')?.querySelector('.md-post-stats span:last-child');
          if (count) count.textContent = ((Number.parseInt(count.textContent, 10) || 0) + 1) + ' comments';
        }
      } catch (error) {
        if (submitBtn) submitBtn.disabled = false;
        toast(error.message);
      }
    });

    button.addEventListener('click', async () => {
      document.body.dataset.view = 'community';
      nav.querySelectorAll('button').forEach(b => {
        const active = b === button;
        b.classList.toggle('active', active);
        if (active) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      try {
        const account = await fetch('/api/account', {credentials: 'same-origin'}).then(r => r.json());
        csrf = account.csrf || '';
        currentUser = account.user?.id || null;
        if (!account.user) {
          screen.innerHTML = '<section style="padding:35px 12px"><h1>Join the Mealday Community</h1><p style="color:#7f746c;line-height:1.6;margin:12px 0 20px">Sign in to share your dishes and join the conversation.</p><button class="button" id="community-login">Go to sign in</button></section>';
          document.querySelector('#community-login').onclick = () => location.hash = '#login';
          return;
        }
        const status = await api('/api/community/session');
        isAdmin = !!status.admin;
        unreadCount = typeof status.unreadCount === 'number' ? status.unreadCount : 0;
        render();
      } catch (error) {
        screen.textContent = error.message;
      }
      main?.focus({preventScroll: true});
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0), {once: true});
  else setTimeout(start, 0);
})();
