(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeHttps = url => typeof url === 'string' && /^https:\/\//i.test(url.trim()) ? url.trim() : '';
  const fastImageUrl = (url, width = 800) => {
    const clean = safeHttps(url);
    if (!clean) return '';
    if (clean.startsWith('https://res.cloudinary.com/') && clean.includes('/image/upload/') && !clean.includes('/image/upload/f_auto')) {
      return clean.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${width}/`);
    }
    return clean;
  };
  const formatBytes = bytes => bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  const formatCount = n => {
    const num = Number(n) || 0;
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(num);
  };
  const relativeTime = value => {
    if (!value) return '';
    const date = new Date(value);
    const diff = Math.max(0, Date.now() - date.getTime());
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return min + ' min ago';
    const hr = Math.floor(min / 60);
    if (hr < 24) return hr + ' hr ago';
    const day = Math.floor(hr / 24);
    if (day < 7) return day + (day === 1 ? ' day ago' : ' days ago');
    try { return date.toLocaleDateString(undefined, {day:'numeric', month:'short', year:'numeric'}); }
    catch { return ''; }
  };

  const DEFAULT_GROUPS = [
    {id:'general',name:'General',emoji:'💬',description:'Share dishes, ideas and everyday cooking chat.'},
    {id:'mealday-news',name:'mealday news',emoji:'📣',description:'Official updates and tips from the Mealday team.',adminOnly:true},
    {id:'desi-cooking',name:'desi cooking',emoji:'🍛',description:'South Asian curries, dals, rice and homestyle favourites.'},
    {id:'emirati-arab',name:'emirati & arab',emoji:'🌴',description:'Gulf, Levantine and Middle Eastern kitchens.'},
    {id:'quick-meals',name:'quick meals',emoji:'⚡',description:'30-minute dinners and busy weeknight saves.'},
    {id:'meal-prep',name:'meal prep & tips',emoji:'🥡',description:'Batch cooking, pantry hacks and grocery savings.'},
    {id:'healthy',name:'healthy & light',emoji:'🥗',description:'Balanced bowls, salads and lighter swaps.'},
    {id:'baking',name:'baking & desserts',emoji:'🧁',description:'Breads, snacks and sweet bakes from home.'}
  ];

  const ICONS = {
    search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="8" x2="9" y2="8"/><line x1="4" y1="12" x2="8" y2="12"/><line x1="4" y1="16" x2="9" y2="16"/><circle cx="15" cy="12" r="4"/><line x1="18" y1="15" x2="21" y2="18"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    heartFill: '<svg viewBox="0 0 24 24" width="15" height="15" fill="#df4c57" stroke="#df4c57" stroke-width="1.5"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    comment: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    save: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    saveFill: '<svg viewBox="0 0 24 24" width="17" height="17" fill="#659029" stroke="#659029" stroke-width="1.8" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    compose: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    photo: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
    poll: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="8" y1="17" x2="8" y2="11"/><line x1="12" y1="17" x2="12" y2="7"/><line x1="16" y1="17" x2="16" y2="13"/></svg>',
    recipe: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16"/><path d="M6 12a6 6 0 0 1 12 0"/><path d="M5 15h14l-1.5 4h-11z"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
    bubbles: '<svg viewBox="0 0 88 70" width="76" height="62" fill="#e5e7e3"><path d="M10 10h36a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H24l-11 9v-9h-3a8 8 0 0 1-8-8V18a8 8 0 0 1 8-8z"/><path d="M40 24h36a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-3v9l-11-9H40a8 8 0 0 1-8-8V32a8 8 0 0 1 8-8z" fill="#dcdfd9"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="7.5" r=".7" fill="currentColor"/></svg>'
  };

  const STYLES = `
html body[data-view="community"],
body[data-view="community"]{background:#fff8e9!important;margin:0!important;padding:0!important;overflow-x:hidden}
body[data-view="community"] main,
body[data-view="community"] #main,
body[data-view="community"] #screen{background:#fff8e9!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;padding-inline:0!important}
body .nav:not([hidden]){position:fixed!important;left:0!important;right:0!important;bottom:0!important;z-index:60!important}
body .nav button[data-view="community"]{display:flex!important;visibility:visible!important;opacity:1!important}
body .nav button[data-view="community"].active{color:#ed5117!important}
body[data-view="community"] .nav{display:grid!important;visibility:visible!important;opacity:1!important}
.md-community{width:100%!important;padding:0 0 128px!important;max-width:none!important;margin:0!important;color:#1c1f1b;background:#fff8e9;min-height:100vh;font-family:inherit;box-sizing:border-box}
.md-community-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px 8px;background:#fff8e9}
.md-community-head h1{font-size:26px!important;font-weight:800!important;letter-spacing:-.5px!important;margin:0!important;color:#1c1f1b!important}
.md-community-subbar{display:flex;align-items:center;gap:8px;padding:4px 16px 12px;background:#fff8e9;border-bottom:1px solid #efe4cc;overflow:auto;scrollbar-width:none}
.md-community-subbar::-webkit-scrollbar{display:none}
.md-pill-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #e2d6bc;background:#fff;color:#1c1f1b;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:650;cursor:pointer;white-space:nowrap;flex:0 0 auto;min-height:36px}
.md-pill-btn:hover{background:#fff4db}
.md-pill-btn.is-active{border-color:#659029;background:#eef4e3;color:#4f741c}
.md-pill-btn.is-clear{padding:8px 10px;color:#5c6358}
.md-community-feed{display:flex;flex-direction:column;background:#fff8e9}
.md-community-post{background:#fff8e9;margin:0!important;padding:14px 16px 12px;border:0!important;border-bottom:6px solid #f4ebd4!important;border-radius:0!important;box-shadow:none!important}
.md-post-author{display:flex;align-items:flex-start;gap:10px;margin-bottom:10px}
.md-post-avatar{position:relative;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border:0;border-radius:50%;overflow:hidden;background:var(--orange,#fa5c20);color:#fff;font-weight:750;font-size:15px;flex:0 0 auto;cursor:pointer}
.md-post-avatar img{width:100%;height:100%;object-fit:cover;display:block}
.md-post-avatar.sm{width:30px;height:30px;font-size:12px}
.md-post-avatar.lg{width:74px;height:74px;font-size:28px}
.md-post-byline{display:grid;gap:2px;flex:1;min-width:0}
.md-byline-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;line-height:1.25}
.md-author-btn{border:0;background:none;padding:0;text-align:left;font-weight:750;font-size:14px;color:#1c1f1b;cursor:pointer}
.md-admin-badge{display:inline-flex;align-items:center;border:1px solid #d5d9d2;background:#f7f8f6;color:#4a5047;border-radius:6px;padding:1px 6px;font-size:11px;font-weight:650}
.md-post-time{font-size:12px;color:#7b8078}
.md-post-group{border:0;background:none;padding:0;text-align:left;font-size:12px;font-weight:650;color:#659029;display:inline-flex;align-items:center;gap:4px;cursor:pointer;width:fit-content}
.md-post-menu{border:0;background:transparent;color:#5c6259;font-size:21px;line-height:1;width:32px;height:32px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}
.md-post-menu:hover{background:#f2f3ef}
.md-post-caption{font-size:15px;line-height:1.48;margin:0 0 12px;color:#1c1f1b;overflow-wrap:anywhere;white-space:pre-line}
.md-post-caption strong.md-cap-title{font-weight:750}
.md-more-btn{border:0;background:none;color:#6b7268;font-size:14px;font-weight:600;padding:0;cursor:pointer}
.md-post-media{margin:0 -16px 10px;background:#f2f3ef;overflow:hidden}
.md-post-media img,.md-post-media video{display:block;width:100%;max-height:480px!important;aspect-ratio:4/3.6;object-fit:cover;border-radius:0!important}
.md-poll-box{margin:4px 0 12px;display:grid;gap:8px}
.md-poll-q{font-size:15px;font-weight:700;color:#1c1f1b;margin:0 0 2px}
.md-poll-opt{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;border:1.5px solid #6b9430;background:#fff;color:#567b21;border-radius:10px;padding:11px 14px;font-size:14px;font-weight:600;text-align:left;cursor:pointer;overflow:hidden;min-height:44px}
.md-poll-opt.is-voted{border-color:#d8e0cd;color:#1c1f1b}
.md-poll-opt.is-picked{border-color:#659029;font-weight:750;color:#3d5b13}
.md-poll-fill{position:absolute;inset:0 auto 0 0;background:#eef4e3;z-index:0;transition:width .25s ease}
.md-poll-opt.is-picked .md-poll-fill{background:#ddebc4}
.md-poll-opt span{position:relative;z-index:1}
.md-poll-pct{font-size:12.5px;color:#566050;font-variant-numeric:tabular-nums;white-space:nowrap}
.md-poll-meta{font-size:12px;color:#7b8078;margin:2px 0 0}
.md-post-stats{display:flex;justify-content:space-between;align-items:center;padding:6px 0 9px;color:#7b8078;font-size:12.5px}
.md-post-stats-like{display:inline-flex;align-items:center;gap:5px;color:#5c6259;font-weight:500}
.md-post-actions{display:flex;align-items:center;border-top:1px solid #efe4cc;padding-top:4px;gap:4px}
.md-post-actions button{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;border:0;background:transparent;color:#3d423b;padding:10px 6px;font-size:13.5px;font-weight:550;border-radius:10px;cursor:pointer}
.md-post-actions button:hover{background:#fff2d6}
.md-post-actions button.is-liked{color:#df4c57;font-weight:650}
.md-post-actions button.is-saved{color:#659029;font-weight:650}
.md-post-actions button.md-save-icon{flex:0 0 42px;padding:10px 6px}
.md-top-comment{margin:8px -16px -12px;padding:12px 16px 12px;border-top:1px solid #efe4cc;background:#fff8e9}
.md-tc-head{display:flex;align-items:flex-start;gap:10px}
.md-tc-body{flex:1;min-width:0}
.md-tc-meta{display:flex;align-items:center;gap:6px;font-size:13px;line-height:1.25}
.md-tc-text{margin:4px 0 6px;font-size:14px;line-height:1.42;color:#1c1f1b;overflow-wrap:anywhere}
.md-tc-actions{display:flex;align-items:center;gap:18px}
.md-tc-actions button{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:3px 0;color:#62685f;font-size:12.5px;font-weight:550;cursor:pointer}
.md-tc-actions button.is-liked{color:#df4c57;font-weight:650}
.md-post-comments{padding:10px 0 4px;border-top:1px solid #eceee9;margin-top:6px;display:grid;gap:10px}
.md-comment-row{display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px solid #f2f3ef}
.md-comment-body{flex:1;min-width:0;font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}
.md-comment-meta{display:flex;align-items:center;gap:14px;margin-top:4px;font-size:11.5px;color:#7b8078}
.md-comment-meta button{display:inline-flex;align-items:center;gap:4px;border:0;background:none;padding:0;color:#62685f;font-size:11.5px;font-weight:600;cursor:pointer}
.md-comment-meta button.is-liked{color:#df4c57}
.md-comment-meta button.md-comment-del{color:#b43a24;margin-left:auto}
.md-comment-form{display:flex;gap:8px;margin-top:4px;align-items:center}
.md-comment-form input{flex:1;min-width:0;border:1px solid #d7dcd1;border-radius:999px;padding:9px 14px;font:inherit;font-size:13.5px;background:#fafbf9}
.md-comment-form button{border:0;border-radius:999px;background:#659029;color:#fff;padding:9px 16px;font-size:13px;font-weight:700;cursor:pointer}
.md-floating-row{position:fixed;left:0;right:0;bottom:calc(74px + env(safe-area-inset-bottom));z-index:20;display:flex;align-items:center;justify-content:space-between;padding:0 16px;pointer-events:none;width:100%;max-width:none;margin:0;box-sizing:border-box}
.md-float-avatar{pointer-events:auto;position:relative;width:46px;height:46px;border-radius:50%;border:2px solid #fff;background:var(--orange,#fa5c20);color:#fff;font-weight:750;font-size:17px;box-shadow:0 4px 14px #fa5c2040;padding:0;overflow:visible;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.md-float-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}
.md-float-dot{position:absolute;top:-1px;right:-1px;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:#c7420c;color:#fff;border:2px solid #fff;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center}
.md-community-fab{pointer-events:auto;display:inline-flex;align-items:center;gap:8px;border:0;border-radius:16px;background:var(--orange,#fa5c20);color:#fff;padding:13px 18px;box-shadow:0 6px 18px #fa5c2048;font-size:14px;font-weight:750;letter-spacing:-.1px;cursor:pointer;transition:background .15s ease,transform .12s ease}
.md-community-fab:hover{background:#c7420c}
.md-community-fab:active{background:#c7420c;transform:scale(.97)}
.md-community-more{display:block;width:calc(100% - 32px);margin:14px auto;border-radius:999px!important;border:1px solid #e2d6bc!important;background:#fff!important;color:#1c1f1b!important;padding:11px 16px;font-weight:650}
.md-community-loading{padding:34px 16px;text-align:center;color:#7b8078;font-size:14px;background:#fff8e9}

/* Full-screen New Post Composer */
.md-composer-screen{position:fixed;inset:0;z-index:950;background:#fff8e9;display:flex;flex-direction:column;color:#1c1f1b;width:100%;max-width:none;margin:0;box-shadow:none}
.md-composer-top{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid #efe4cc;background:#fff8e9}
.md-composer-x{border:0;background:none;font-size:26px;line-height:1;width:36px;height:36px;border-radius:50%;color:#1c1f1b;cursor:pointer}
.md-composer-top h2{flex:1;margin:0;font-size:18px;font-weight:750}
.md-composer-submit{border:0;border-radius:999px;padding:8px 18px;font-size:14px;font-weight:700;background:#f0f2ee;color:#a0a59d;cursor:not-allowed}
.md-composer-submit.is-ready{background:#659029;color:#fff;cursor:pointer}
.md-composer-body{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:14px}
.md-composer-meta{display:flex;align-items:center;gap:10px}
.md-group-picker{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:999px;background:#e8ebe6;color:#1c1f1b;padding:8px 14px;font-size:13.5px;font-weight:650;cursor:pointer}
.md-composer-textarea{width:100%;min-height:160px;flex:1;border:0;outline:0;resize:none;font:inherit;font-size:17px;line-height:1.5;color:#1c1f1b;background:transparent;padding:4px 0}
.md-composer-textarea::placeholder{color:#9ca199}
.md-poll-builder{border:1px solid #dce3d2;background:#f8faf5;border-radius:14px;padding:12px;display:grid;gap:8px}
.md-poll-builder-head{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;color:#4a6b1b}
.md-poll-builder input{width:100%;border:1px solid #d7dcd1;background:#fff;border-radius:10px;padding:10px 12px;font:inherit;font-size:14px;box-sizing:border-box}
.md-media-preview{position:relative;border:1px solid #e6e8e3;border-radius:12px;overflow:hidden;background:#f5f6f3}
.md-media-preview img,.md-media-preview video{display:block;width:100%;max-height:260px;object-fit:cover;background:#181818}
.md-media-preview-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;font-size:12px;color:#5c6259;background:#fff}
.md-media-preview-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md-media-remove{border:1px solid #d7dcd1;background:#fff;color:#b43a24;border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:700;cursor:pointer}
.md-upload-progress-track{height:7px;border-radius:999px;background:#e8ece1;overflow:hidden}
.md-upload-progress-fill{height:100%;width:0;background:#659029;transition:width .15s linear}
.md-upload-progress-text{font-size:12px;color:#567b21;margin:5px 0 0;text-align:right;font-variant-numeric:tabular-nums}
.md-composer-toolbar{display:flex;align-items:center;gap:10px;padding:12px 16px calc(14px + env(safe-area-inset-bottom));border-top:1px solid #efe4cc;background:#fff8e9}
.md-composer-toolbar .md-pill-btn{border-color:#e2d6bc;color:#1c1f1b}

/* Profile Page (Screenshot 4) */
.md-profile-top{display:flex;align-items:center;justify-content:space-between;padding:10px 10px 6px;background:#fff8e9}
.md-icon-btn{border:0;background:none;color:#1c1f1b;width:40px;height:40px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font-size:22px}
.md-icon-btn:hover{background:#f2f3ef}
.md-profile-hero{padding:6px 16px 14px}
.md-profile-row{display:flex;align-items:flex-start;gap:14px}
.md-avatar-wrap{position:relative;flex:0 0 auto}
.md-avatar-plus{position:absolute;right:0;bottom:0;width:26px;height:26px;border-radius:50%;border:2px solid #fff;background:#659029;color:#fff;font-size:18px;font-weight:700;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.md-profile-info{flex:1;min-width:0;padding-top:4px}
.md-profile-name-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.md-profile-name-row h1{margin:0;font-size:21px;font-weight:800;color:#1c1f1b}
.md-points-pill{display:inline-flex;align-items:center;gap:5px;border:0;border-radius:8px;background:#eef4e3;color:#557a1f;padding:5px 9px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap}
.md-points-bar{height:6px;border-radius:999px;background:#eef2e8;overflow:hidden;margin-top:12px}
.md-points-fill{height:100%;background:#659029;border-radius:999px;transition:width .3s ease}
.md-profile-stats{display:flex;gap:18px;margin:14px 0 12px;font-size:13px;color:#5c6259}
.md-profile-stats b{display:block;font-size:15px;color:#1c1f1b;font-weight:800}
.md-profile-bio{font-size:14px;color:#3d423b;line-height:1.45;margin:0 0 12px}
.md-profile-btns{display:flex;gap:8px;flex-wrap:wrap}
.md-profile-tabs{display:grid;grid-template-columns:1fr 1fr 1fr;border-bottom:1px solid #efe4cc;margin-top:4px;background:#fff8e9}
.md-profile-tab{border:0;background:none;padding:12px 6px;font-size:13.5px;font-weight:650;color:#4f554c;border-bottom:2.5px solid transparent;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px}
.md-profile-tab.is-active{color:#659029;border-bottom-color:#659029}
.md-tab-badge{display:inline-flex;align-items:center;justify-content:center;min-width:17px;height:17px;padding:0 5px;border-radius:999px;background:#659029;color:#fff;font-size:10px;font-weight:800}
.md-profile-empty{padding:48px 24px;text-align:center;display:grid;justify-items:center;gap:12px}
.md-profile-empty p{margin:0 0 6px;color:#62685f;font-size:15px;font-weight:500}
.md-profile-empty .md-pill-btn{min-width:150px;justify-content:center;padding:10px 18px}
.md-notif-list{background:#fff8e9}
.md-notif-item{width:100%;display:flex;align-items:flex-start;gap:12px;border:0;border-bottom:1px solid #efe4cc;background:#fff8e9;padding:13px 16px;text-align:left;color:#1c1f1b;cursor:pointer}
.md-notif-item.is-unread{background:#f3f8e9;box-shadow:inset 3px 0 0 #659029}
.md-notif-body{flex:1;min-width:0;font-size:13.5px;line-height:1.45}
.md-notif-body small{display:block;color:#7b8078;font-size:11.5px;margin-top:3px}
.md-notif-dot{width:8px;height:8px;border-radius:50%;background:#659029;margin-top:6px;flex:0 0 auto}
.md-comment-history-item{width:100%;display:block;border:0;border-bottom:1px solid #efe4cc;background:#fff8e9;padding:13px 16px;text-align:left;color:#1c1f1b;cursor:pointer}
.md-comment-history-item small{display:block;color:#659029;font-size:12px;font-weight:600;margin-bottom:4px}
.md-comment-history-item p{margin:0;font-size:14px;line-height:1.45}
.md-comment-history-item span{display:block;font-size:11.5px;color:#7b8078;margin-top:5px}

/* Bottom sheets */
#toast{z-index:1200!important}
.md-comp-error{background:#fdecea;border:1px solid #f2c0ba;color:#9f2718;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.45}
.md-sr-file{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none}
.md-recipe-tag{margin:6px 0 12px;background:#fff;border:1px solid #efe4cc;border-radius:14px;overflow:hidden;box-shadow:0 2px 8px #261e190a}
.md-recipe-tag-top{display:flex;align-items:center;gap:11px;padding:10px}
.md-recipe-thumb{width:58px;height:58px;border-radius:10px;object-fit:cover;background:#f4ebd4;flex:0 0 auto;display:block}
.md-recipe-tag-info{flex:1;min-width:0}
.md-recipe-tag-kicker{font-size:10px;font-weight:750;text-transform:uppercase;letter-spacing:.4px;color:var(--orange,#fa5c20);display:block;margin-bottom:2px}
.md-recipe-tag-info b{display:block;font-size:14px;line-height:1.25;color:#1c1f1b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md-recipe-tag-info small{display:block;font-size:12px;color:#7b8078;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md-recipe-tag-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 10px 10px}
.md-recipe-tag-actions button{min-height:36px;border-radius:10px;font-size:12.5px;font-weight:700;cursor:pointer;border:1px solid #e2d6bc;background:#fff8e9;color:#1c1f1b}
.md-recipe-tag-actions button.is-primary{background:var(--orange,#fa5c20);border-color:var(--orange,#fa5c20);color:#fff}
.md-recipe-picker-list{display:grid;gap:7px;max-height:52vh;overflow:auto;margin-top:10px}
.md-recipe-picker-row{display:flex;align-items:center;gap:10px;width:100%;border:1px solid #efe4cc;background:#fff;border-radius:12px;padding:8px;text-align:left;cursor:pointer;color:#1c1f1b}
.md-recipe-picker-row:hover{background:#fff8e9;border-color:var(--orange,#fa5c20)}
.md-recipe-picker-row img{width:46px;height:46px;border-radius:9px;object-fit:cover;background:#f4ebd4;flex:0 0 auto}
.md-recipe-picker-row b{display:block;font-size:13.5px;line-height:1.25}
.md-recipe-picker-row small{display:block;font-size:11.5px;color:#7b8078;margin-top:2px}
.md-share-cooked-btn{display:inline-flex;align-items:center;gap:5px;margin-left:6px;border:1px solid #fa5c2044;background:#fff1e7;color:#c7420c;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;min-height:32px}
.md-sheet-backdrop{position:fixed;inset:0;z-index:1000;background:#1c1f1b66;display:flex;align-items:flex-end;justify-content:center;backdrop-filter:blur(2px)}
.md-sheet{width:100%;max-width:520px;background:#fff;border-radius:20px 20px 0 0;padding:12px 18px calc(20px + env(safe-area-inset-bottom));box-shadow:0 -10px 35px #1c1f1b28;color:#1c1f1b;max-height:85vh;overflow:auto;box-sizing:border-box}
.md-sheet-handle{width:38px;height:4px;border-radius:999px;background:#dde0d9;margin:0 auto 12px}
.md-sheet h3{margin:0 0 8px;font-size:18px;font-weight:800}
.md-sheet p{margin:0 0 12px;font-size:13.5px;line-height:1.5;color:#62685f}
.md-sheet input,.md-sheet textarea{width:100%;border:1px solid #d7dcd1;border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;box-sizing:border-box;background:#fafbf9}
.md-sheet textarea{min-height:92px}
.md-sheet-counter{font-size:11px;color:#7b8078;text-align:right;margin:4px 0 10px}
.md-sheet-reasons{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px}
.md-sheet-reason{border:1px solid #d7dcd1;background:#fff;color:#3d423b;border-radius:999px;padding:7px 12px;font-size:12.5px;font-weight:650;cursor:pointer}
.md-sheet-reason.is-selected{background:#659029;border-color:#659029;color:#fff}
.md-sheet-menu{display:grid;gap:8px}
.md-sheet-menu .md-menu-opt{display:flex;align-items:center;justify-content:space-between;width:100%;border:1px solid #e6e8e3;background:#fff;color:#1c1f1b;border-radius:12px;padding:12px 14px;font-size:14px;font-weight:650;cursor:pointer;text-align:left}
.md-sheet-menu .md-menu-opt.is-active{border-color:#659029;background:#eef4e3;color:#4f741c}
.md-sheet-menu .md-menu-opt.is-danger{border-color:#e9c3bc;color:#b43a24}
.md-sheet-menu .md-menu-opt small{color:#7b8078;font-size:12px;font-weight:500;display:block;margin-top:2px}
.md-sheet-actions{display:flex;gap:8px;margin-top:14px}
.md-sheet-actions button{flex:1;min-height:44px;border-radius:999px;border:1px solid #d7dcd1;background:#fff;color:#1c1f1b;font-size:14px;font-weight:700;cursor:pointer}
.md-sheet-actions button.is-primary{background:#659029;border-color:#659029;color:#fff}
.md-sheet-actions button.is-danger{background:#b43a24;border-color:#b43a24;color:#fff}
.md-mod-card{background:#fff8e9;border-bottom:6px solid #f4ebd4;padding:14px 16px;display:grid;gap:10px}
.md-mod-preview{background:#f7f8f5;border:1px solid #e6e8e3;border-radius:12px;padding:10px;display:grid;gap:8px}
.md-mod-preview-head{display:flex;align-items:center;gap:8px;font-size:12.5px}
.md-mod-preview-head small{color:#7b8078;display:block;font-size:11px}
.md-mod-preview img,.md-mod-preview video{width:100%;max-height:220px;object-fit:cover;border-radius:8px;background:#181818}
.md-mod-preview p{margin:0;font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}
.md-mod-missing{font-size:12.5px;color:#7b8078;font-style:italic;margin:0}
.md-empty-card{margin:16px;background:#f5f9ed;border:1px solid #dde8c9;border-radius:16px;padding:22px;text-align:center}
.md-empty-card p{color:#5c6259;margin:6px 0 0;font-size:13.5px}
@media(min-width:761px){.md-community{max-width:none;border:0}.md-floating-row{max-width:none}.md-post-media img,.md-post-media video{max-height:540px!important;aspect-ratio:16/9}.md-sheet-backdrop{align-items:center;padding:16px}.md-sheet{border-radius:20px}}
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

    const COMMUNITY_BTN_HTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m3-3h-6"/></svg><span>Community</span>';
    const ensureCommunityButton = () => {
      if (!button.querySelector('svg') || button.textContent.trim() !== 'Community') {
        button.innerHTML = COMMUNITY_BTN_HTML;
      }
    };
    ensureCommunityButton();
    const btnObserver = new MutationObserver(() => ensureCommunityButton());
    btnObserver.observe(button, {childList: true, subtree: true, characterData: true});

    let csrf = '', busy = false, feedLoading = false, posts = [], nextCursor = null;
    let currentUser = null, isAdmin = false, unreadCount = 0, sessionReady = false;
    let meInfo = {displayName: 'Mealday cook', avatarUrl: '', points: 0, nextMilestone: 200};
    let groups = DEFAULT_GROUPS;
    let activeGroup = 'all';
    let currentView = {name: 'home', id: null, tab: 'posts'};
    let previewObjectUrl = null;
    const postCache = new Map();
    const feedCache = new Map();
    const profileCache = new Map();
    const expandedCaptions = new Set();
    const viewedPosts = new Set();

    const CACHE_KEY = 'md_community_cache_v1';
    const readSessionCache = () => {
      try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.posts) && Date.now() - (parsed.at || 0) < 300000) return parsed;
      } catch {}
      return null;
    };
    const writeSessionCache = () => {
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({at: Date.now(), isAdmin, unreadCount, meInfo, groups, posts: posts.slice(0, 20), nextCursor}));
      } catch {}
    };
    const hydrated = readSessionCache();
    if (hydrated) {
      isAdmin = !!hydrated.isAdmin;
      unreadCount = Number(hydrated.unreadCount) || 0;
      if (hydrated.meInfo) meInfo = {...meInfo, ...hydrated.meInfo};
      if (Array.isArray(hydrated.groups) && hydrated.groups.length) groups = hydrated.groups;
      posts = hydrated.posts;
      nextCursor = hydrated.nextCursor || null;
      feedCache.set('all', {posts, next: nextCursor, at: hydrated.at});
    }

    const setCommunityHash = (sub = '') => {
      const target = sub ? '#community/' + sub : '#community';
      if (location.hash !== target) {
        try { history.replaceState(null, '', target); } catch {}
      }
    };
    const markNavActive = () => {
      ensureCommunityButton();
      document.body.dataset.view = 'community';
      nav.querySelectorAll('button').forEach(b => {
        const active = b === button;
        b.classList.toggle('active', active);
        if (active) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
    };

    const groupById = id => groups.find(g => g.id === id) || groups[0] || DEFAULT_GROUPS[0];
    const revokePreview = () => { if (previewObjectUrl) { try { URL.revokeObjectURL(previewObjectUrl); } catch {} previewObjectUrl = null; } };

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

    const avatarContent = (name, avatarUrl) => {
      const initial = esc((name || 'M').slice(0, 1).toUpperCase());
      const src = fastImageUrl(avatarUrl, 160);
      if (!src) return initial;
      return `<img src="${esc(src)}" alt="${esc(name || 'Cook')}" loading="lazy" decoding="async" data-md-avatar><span class="md-avatar-fallback" hidden>${initial}</span>`;
    };
    screen.addEventListener('error', event => {
      const img = event.target;
      if (img && img.tagName === 'IMG' && img.hasAttribute('data-md-avatar')) {
        img.hidden = true;
        const fallback = img.nextElementSibling;
        if (fallback) fallback.hidden = false;
      }
    }, true);

    // --- Reusable Bottom Sheet / Modal ---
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
    };
    const openConfirm = ({title, message, confirmLabel = 'Confirm', danger = false, onConfirm}) => {
      openSheet({
        title,
        bodyHtml: `<p>${esc(message)}</p><div class="md-sheet-actions"><button type="button" data-sheet-cancel>Cancel</button><button type="button" class="${danger ? 'is-danger' : 'is-primary'}" data-sheet-ok>${esc(confirmLabel)}</button></div>`,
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

    const openGroupsSheet = ({mode = 'filter', selected = activeGroup, onSelect}) => {
      const list = mode === 'post' ? groups.filter(g => !g.adminOnly || isAdmin) : [{id:'all',name:'All groups',emoji:'✨',description:'See posts from every cooking group.'}, ...groups];
      openSheet({
        title: mode === 'post' ? 'Choose a group' : 'Explore Groups',
        bodyHtml: `<div class="md-sheet-menu">${list.map(g => `<button type="button" class="md-menu-opt${g.id === selected ? ' is-active' : ''}" data-pick-group="${esc(g.id)}"><div><span>${esc(g.emoji || '💬')} ${esc(g.name)}</span>${g.description ? `<small>${esc(g.description)}</small>` : ''}</div>${typeof g.count === 'number' ? `<small>${g.count}</small>` : ''}</button>`).join('')}</div>`,
        onMount: (sheet, close) => {
          sheet.querySelectorAll('[data-pick-group]').forEach(btn => {
            btn.onclick = () => { close(); onSelect(btn.dataset.pickGroup); };
          });
        }
      });
    };

    const openPointsSheet = p => {
      const b = p.pointsBreakdown || {posts:0,comments:0,likesReceived:0,votes:0,profile:0};
      openSheet({
        title: 'Community points',
        bodyHtml: `<p>Earn points by sharing dishes, voting in polls, commenting, and completing your profile.</p>
          <div class="md-sheet-menu">
            <div class="md-menu-opt"><span>Posts (+10 each)</span><b>${b.posts} pts</b></div>
            <div class="md-menu-opt"><span>Comments (+4 each)</span><b>${b.comments} pts</b></div>
            <div class="md-menu-opt"><span>Likes received (+2 each)</span><b>${b.likesReceived} pts</b></div>
            <div class="md-menu-opt"><span>Poll votes (+2 each)</span><b>${b.votes} pts</b></div>
            <div class="md-menu-opt"><span>Profile photo &amp; bio</span><b>${b.profile} pts</b></div>
          </div>
          <div class="md-sheet-actions"><button type="button" class="is-primary" data-sheet-cancel>Got it</button></div>`,
        onMount: (sheet, close) => { sheet.querySelector('[data-sheet-cancel]').onclick = close; }
      });
    };

    const openReportSheet = postId => {
      const reasons = [['spam','Spam'],['harassment','Harassment'],['misleading','Misleading'],['inappropriate','Inappropriate'],['other','Other']];
      let chosen = 'inappropriate';
      openSheet({
        title: 'Report post',
        bodyHtml: `<p>Tell our moderators what looks wrong with this post.</p>
          <div class="md-sheet-reasons">${reasons.map(([id, label]) => `<button type="button" class="md-sheet-reason${id === chosen ? ' is-selected' : ''}" data-reason="${id}">${label}</button>`).join('')}</div>
          <textarea id="md-report-details" maxlength="500" placeholder="Optional details for moderators…"></textarea>
          <div class="md-sheet-counter"><span id="md-report-count">0</span> / 500</div>
          <div class="md-sheet-actions"><button type="button" data-sheet-cancel>Cancel</button><button type="button" class="is-danger" data-sheet-ok>Send report</button></div>`,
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
              await api('/api/community/posts/' + encodeURIComponent(postId) + '/report', {method:'POST', body:JSON.stringify({reason:chosen, details:details.value.trim()})});
              close(); toast('Report sent to moderators.');
            } catch (err) { btn.disabled = false; toast(err.message); }
          };
        }
      });
    };

    const openEditPostSheet = postId => {
      const existing = postCache.get(postId) || posts.find(p => p._id === postId);
      const currentCaption = existing?.caption || '';
      openSheet({
        title: 'Edit post',
        bodyHtml: `<textarea id="md-edit-caption" maxlength="1200" placeholder="Write a caption…">${esc(currentCaption)}</textarea>
          <div class="md-sheet-counter"><span id="md-edit-count">${currentCaption.length}</span> / 1200</div>
          <div class="md-sheet-actions"><button type="button" data-sheet-cancel>Cancel</button><button type="button" class="is-primary" data-sheet-ok>Save changes</button></div>`,
        onMount: (sheet, close) => {
          const area = sheet.querySelector('#md-edit-caption');
          const counter = sheet.querySelector('#md-edit-count');
          area.addEventListener('input', () => { counter.textContent = String(area.value.length); });
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          sheet.querySelector('[data-sheet-ok]').onclick = async () => {
            const nextCaption = area.value.trim();
            if (!nextCaption && !existing?.mediaUrl && !existing?.poll) return toast('Add a caption or keep your media.');
            const btn = sheet.querySelector('[data-sheet-ok]');
            btn.disabled = true;
            try {
              const data = await api('/api/community/posts/' + encodeURIComponent(postId), {method:'PATCH', body:JSON.stringify({caption:nextCaption})});
              if (data.post) {
                postCache.set(postId, data.post);
                const idx = posts.findIndex(p => p._id === postId);
                if (idx >= 0) posts[idx] = data.post;
              }
              close(); toast('Post updated.'); refreshCurrentView();
            } catch (err) { btn.disabled = false; toast(err.message); }
          };
        }
      });
    };

    const openEditProfileSheet = profile => {
      openSheet({
        title: 'Edit profile',
        bodyHtml: `<form id="profile-edit" style="display:grid;gap:10px">
          <input name="displayName" maxlength="60" placeholder="Display name" value="${esc(profile.displayName)}" required>
          <input name="username" maxlength="24" placeholder="Username" value="${esc(profile.username)}" required>
          <textarea name="bio" maxlength="180" placeholder="Tell others what you like to cook">${esc(profile.bio)}</textarea>
          <input name="avatarUrl" placeholder="Profile photo HTTPS URL (optional)" value="${esc(profile.avatarUrl)}">
          <div class="md-sheet-actions"><button type="button" data-sheet-cancel>Cancel</button><button type="submit" class="is-primary">Save profile</button></div>
        </form>`,
        onMount: (sheet, close) => {
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          sheet.querySelector('#profile-edit').onsubmit = async e => {
            e.preventDefault();
            const f = new FormData(e.target);
            const btn = e.target.querySelector('button[type=submit]');
            btn.disabled = true;
            try {
              const res = await api('/api/community/profile', {method:'PATCH', body:JSON.stringify(Object.fromEntries(f))});
              if (res.profile) {
                meInfo = {...meInfo, displayName: res.profile.displayName, avatarUrl: res.profile.avatarUrl, points: res.profile.points, nextMilestone: res.profile.nextMilestone};
                const cachedMe = profileCache.get('me');
                if (cachedMe) { cachedMe.data = {...cachedMe.data, profile: res.profile}; cachedMe.at = Date.now(); }
                else profileCache.delete('me');
              } else profileCache.delete('me');
              close(); toast('Profile saved.'); showProfile('me', currentView.tab || 'posts', {useCache: !!res.profile});
            } catch (err) { btn.disabled = false; toast(err.message); }
          };
        }
      });
    };

    const openPostMenuSheet = postId => {
      const post = postCache.get(postId) || posts.find(p => p._id === postId);
      const isOwner = post?.userId === currentUser;
      const items = [];
      if (isOwner) items.push('<button type="button" class="md-menu-opt" data-menu-edit>Edit caption</button>');
      items.push(`<button type="button" class="md-menu-opt" data-menu-save>${post?.saved ? 'Remove from saved' : 'Save post'}</button>`);
      if (!isOwner) items.push('<button type="button" class="md-menu-opt" data-menu-report>Report post</button>');
      if (isOwner || isAdmin) items.push('<button type="button" class="md-menu-opt is-danger" data-menu-delete>Delete post</button>');
      openSheet({
        title: 'Post options',
        bodyHtml: `<div class="md-sheet-menu">${items.join('')}</div>`,
        onMount: (sheet, close) => {
          sheet.querySelector('[data-menu-edit]')?.addEventListener('click', () => { close(); openEditPostSheet(postId); });
          sheet.querySelector('[data-menu-report]')?.addEventListener('click', () => { close(); openReportSheet(postId); });
          sheet.querySelector('[data-menu-save]')?.addEventListener('click', async () => {
            close();
            try {
              const res = await api('/api/community/posts/' + encodeURIComponent(postId) + '/save', {method:'POST', body:'{}'});
              if (post) post.saved = res.saved;
              toast(res.saved ? 'Post saved.' : 'Removed from saved.');
              if (currentView.name === 'saved') showSaved();
              else refreshSaveBtn(postId, res.saved);
            } catch (err) { toast(err.message); }
          });
          sheet.querySelector('[data-menu-delete]')?.addEventListener('click', () => {
            close();
            openConfirm({
              title: 'Delete post?',
              message: 'This post will be permanently removed and cannot be undone.',
              confirmLabel: 'Delete',
              danger: true,
              onConfirm: async () => {
                await api('/api/community/posts/' + encodeURIComponent(postId), {method:'DELETE'});
                postCache.delete(postId);
                posts = posts.filter(p => p._id !== postId);
                for (const [k, v] of feedCache) feedCache.set(k, {...v, posts: v.posts.filter(p => p._id !== postId)});
                const cachedMe = profileCache.get('me');
                if (cachedMe) {
                  cachedMe.data = {...cachedMe.data, profile: {...cachedMe.data.profile, posts: Math.max(0, (cachedMe.data.profile.posts || 0) - 1)}, posts: (cachedMe.data.posts || []).filter(p => p._id !== postId)};
                  cachedMe.at = Date.now();
                }
                toast('Post deleted.');
                await refreshCurrentView(true);
              }
            });
          });
        }
      });
    };

    const openProfileMenuSheet = () => {
      const items = [
        '<button type="button" class="md-menu-opt" data-pmenu="saved">Saved posts</button>',
        '<button type="button" class="md-menu-opt" data-pmenu="notifications">Notifications' + (unreadCount > 0 ? ` <span class="md-tab-badge">${unreadCount}</span>` : '') + '</button>'
      ];
      if (isAdmin) {
        items.push('<button type="button" class="md-menu-opt" data-pmenu="moderation">Moderation queue</button>');
        items.push('<button type="button" class="md-menu-opt" data-pmenu="hidden">Hidden posts</button>');
      }
      openSheet({
        title: 'Community menu',
        bodyHtml: `<div class="md-sheet-menu">${items.join('')}</div>`,
        onMount: (sheet, close) => {
          sheet.querySelectorAll('[data-pmenu]').forEach(btn => {
            btn.onclick = () => {
              const target = btn.dataset.pmenu;
              close();
              if (target === 'saved') showSaved();
              else if (target === 'notifications') showProfile('me', 'notifications');
              else if (target === 'moderation') showModeration();
              else if (target === 'hidden') showHidden();
            };
          });
        }
      });
    };

    // --- Full-screen New Post Composer (Screenshot 3) ---
    let activeComposer = null;
    const closeComposer = () => {
      if (!activeComposer) return;
      revokePreview();
      document.removeEventListener('keydown', activeComposer.onKey);
      activeComposer.el.remove();
      activeComposer = null;
    };
    const compressImageIfNeeded = file => new Promise(resolve => {
      if (!file || !file.type || !file.type.startsWith('image/') || file.type === 'image/gif' || file.size <= 1500000) return resolve(file);
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const maxSide = 1600;
          let w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h) { URL.revokeObjectURL(url); return resolve(file); }
          if (Math.max(w, h) > maxSide) {
            const scale = maxSide / Math.max(w, h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) { URL.revokeObjectURL(url); return resolve(file); }
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob(blob => {
            URL.revokeObjectURL(url);
            if (!blob || blob.size >= file.size) return resolve(file);
            const name = (file.name || 'dish').replace(/\.[^.]+$/, '') + '.jpg';
            try { resolve(new File([blob], name, {type: 'image/jpeg'})); }
            catch { resolve(blob); }
          }, 'image/jpeg', 0.85);
        } catch {
          URL.revokeObjectURL(url);
          resolve(file);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });

    const uploadToCloudinary = (signed, file, onProgress) => new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('file', file);
      form.append('api_key', signed.apiKey);
      form.append('timestamp', String(signed.timestamp));
      form.append('folder', signed.folder);
      form.append('signature', signed.signature);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', 'https://api.cloudinary.com/v1_1/' + encodeURIComponent(signed.cloudName) + '/' + signed.resourceType + '/upload');
      xhr.timeout = 90000;
      xhr.upload.addEventListener('progress', e => {
        if (e.lengthComputable && onProgress) onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
      });
      xhr.addEventListener('load', () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) { if (onProgress) onProgress(100); resolve(data); }
        else reject(Error(data.error?.message || ('Media upload failed (HTTP ' + xhr.status + ').')));
      });
      xhr.addEventListener('timeout', () => reject(Error('Upload timed out. Check your connection and try again.')));
      xhr.addEventListener('error', () => reject(Error('Network error while uploading media.')));
      xhr.addEventListener('abort', () => reject(Error('Upload cancelled.')));
      xhr.send(form);
    });

    const openRecipePickerSheet = ({onSelect}) => {
      let timer = null, seq = 0;
      openSheet({
        title: 'Tag a Mealday recipe',
        bodyHtml: `<input id="md-recipe-search" type="search" placeholder="Search recipes (e.g. biryani, dal, pasta)…" autocomplete="off">
          <div id="md-recipe-results" class="md-recipe-picker-list"><p class="md-community-loading">Loading recipes…</p></div>`,
        onMount: (sheet, close) => {
          const input = sheet.querySelector('#md-recipe-search');
          const list = sheet.querySelector('#md-recipe-results');
          const load = async (q = '') => {
            const id = ++seq;
            try {
              const data = await fetch('/api/recipes?q=' + encodeURIComponent(q), {credentials:'same-origin'}).then(r => r.json());
              if (id !== seq) return;
              const rows = Array.isArray(data.recipes) ? data.recipes : [];
              if (!rows.length) { list.innerHTML = '<p style="font-size:13px;color:#7b8078;text-align:center;padding:16px 0">No matching recipes found.</p>'; return; }
              list.innerHTML = rows.map(r => {
                const thumb = safeHttps(r.imageUrl) || (String(r.imageUrl || '').startsWith('/recipes/') ? r.imageUrl : '');
                const meta = [r.cuisine, r.diet, r.minutes ? r.minutes + ' min' : ''].filter(Boolean).join(' · ');
                return `<button type="button" class="md-recipe-picker-row" data-pick-recipe="${esc(r.id)}">`
                  + (thumb ? `<img src="${esc(thumb)}" alt="" loading="lazy">` : '<span class="md-recipe-thumb" style="width:46px;height:46px"></span>')
                  + `<div style="min-width:0"><b>${esc(r.name)}</b><small>${esc(meta)}</small></div></button>`;
              }).join('');
              list.querySelectorAll('[data-pick-recipe]').forEach((btn, idx) => {
                btn.onclick = () => { close(); onSelect(rows[idx]); };
              });
            } catch {
              if (id === seq) list.innerHTML = '<p style="font-size:13px;color:#9f2718;text-align:center;padding:12px 0">Could not load recipes.</p>';
            }
          };
          input.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(() => load(input.value.trim()), 200);
          });
          load('');
          input.focus();
        }
      });
    };

    const guessGroupForCuisine = cuisine => {
      const c = String(cuisine || '').toLowerCase();
      if (c.includes('south asian') || c.includes('indian') || c.includes('desi') || c.includes('pakistani')) return 'desi-cooking';
      if (c.includes('emirati') || c.includes('arab') || c.includes('middle eastern')) return 'emirati-arab';
      return 'general';
    };

    const openComposer = ({withPoll = false, initialGroup = '', initialRecipe = null, initialCaption = ''} = {}) => {
      closeComposer();
      let selectedGroup = initialGroup || (initialRecipe ? guessGroupForCuisine(initialRecipe.cuisine) : (activeGroup !== 'all' && !(groupById(activeGroup).adminOnly && !isAdmin) ? activeGroup : 'general'));
      let selectedFile = null;
      let selectedRecipe = initialRecipe || null;
      let pollOpen = withPoll;
      let pollOptions = ['', ''];

      const overlay = document.createElement('div');
      overlay.className = 'md-composer-screen';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.innerHTML = `
        <div class="md-composer-top">
          <button type="button" class="md-composer-x" aria-label="Close composer">×</button>
          <h2>New Post</h2>
          <button type="button" class="md-composer-submit" id="md-comp-post" disabled>Post</button>
        </div>
        <div class="md-composer-body">
          <div class="md-composer-meta">
            <span class="md-post-avatar sm">${avatarContent(meInfo.displayName, meInfo.avatarUrl)}</span>
            <button type="button" class="md-group-picker" id="md-comp-group">Choose a group ▾</button>
          </div>
          <textarea class="md-composer-textarea" id="md-comp-text" maxlength="1200" placeholder="Say something: share a question, an idea, a poll, an opinion...">${esc(initialCaption)}</textarea>
          <div id="md-comp-error" class="md-comp-error" hidden></div>
          <div id="md-comp-recipe-wrap" hidden></div>
          <div id="md-comp-poll-wrap" hidden></div>
          <div id="md-comp-preview" class="md-media-preview" hidden></div>
          <div id="md-comp-progress" hidden>
            <div class="md-upload-progress-track"><div class="md-upload-progress-fill" id="md-comp-fill"></div></div>
            <p class="md-upload-progress-text" id="md-comp-ptext">Uploading… 0%</p>
          </div>
          <input id="md-comp-file" class="md-sr-file" type="file" accept="image/*,video/mp4,video/webm">
        </div>
        <div class="md-composer-toolbar">
          <label for="md-comp-file" class="md-pill-btn" id="md-comp-photo">${ICONS.photo} Photo</label>
          <button type="button" class="md-pill-btn" id="md-comp-recipe">${ICONS.recipe} Recipe</button>
          <button type="button" class="md-pill-btn" id="md-comp-poll">${ICONS.poll} Poll</button>
        </div>`;

      const onKey = e => { if (e.key === 'Escape' && !activeSheet) closeComposer(); };
      document.addEventListener('keydown', onKey);
      document.body.appendChild(overlay);
      activeComposer = {el: overlay, onKey};

      const textEl = overlay.querySelector('#md-comp-text');
      const groupBtn = overlay.querySelector('#md-comp-group');
      const postBtn = overlay.querySelector('#md-comp-post');
      const fileEl = overlay.querySelector('#md-comp-file');
      const previewEl = overlay.querySelector('#md-comp-preview');
      const pollWrap = overlay.querySelector('#md-comp-poll-wrap');
      const recipeWrap = overlay.querySelector('#md-comp-recipe-wrap');
      const progWrap = overlay.querySelector('#md-comp-progress');
      const progFill = overlay.querySelector('#md-comp-fill');
      const progText = overlay.querySelector('#md-comp-ptext');
      const errBox = overlay.querySelector('#md-comp-error');
      const showCompError = msg => {
        if (errBox) { errBox.textContent = msg || ''; errBox.hidden = !msg; }
        if (msg) toast(msg);
      };

      const renderSelectedRecipe = () => {
        if (!selectedRecipe) { recipeWrap.hidden = true; recipeWrap.innerHTML = ''; syncReady(); return; }
        const r = selectedRecipe;
        const thumb = safeHttps(r.imageUrl) || (String(r.imageUrl || '').startsWith('/recipes/') ? r.imageUrl : '');
        const meta = [r.cuisine, r.diet, r.minutes ? r.minutes + ' min' : ''].filter(Boolean).join(' · ');
        recipeWrap.hidden = false;
        recipeWrap.innerHTML = `<div class="md-recipe-tag" style="margin:0"><div class="md-recipe-tag-top">${thumb ? `<img class="md-recipe-thumb" src="${esc(thumb)}" alt="">` : ''}<div class="md-recipe-tag-info"><span class="md-recipe-tag-kicker">Tagged recipe</span><b>${esc(r.name)}</b><small>${esc(meta)}</small></div><button type="button" class="md-media-remove" id="md-comp-rm-recipe">Remove</button></div></div>`;
        recipeWrap.querySelector('#md-comp-rm-recipe').onclick = () => { selectedRecipe = null; renderSelectedRecipe(); };
        syncReady();
      };

      const updateGroupLabel = () => {
        const g = groupById(selectedGroup);
        groupBtn.textContent = `${g.emoji} ${g.name} ▾`;
      };
      const pollReady = () => {
        if (!pollOpen) return false;
        const q = pollWrap.querySelector('#md-poll-q')?.value.trim() || '';
        const filled = pollOptions.filter(x => x.trim()).length;
        return !!q && filled >= 2;
      };
      const syncReady = () => {
        const ok = !!(textEl.value.trim() || selectedFile || selectedRecipe || pollReady());
        postBtn.disabled = !ok || busy;
        postBtn.classList.toggle('is-ready', ok && !busy);
      };
      const renderPollBuilder = () => {
        if (!pollOpen) { pollWrap.hidden = true; pollWrap.innerHTML = ''; syncReady(); return; }
        pollWrap.hidden = false;
        const prevQ = pollWrap.querySelector('#md-poll-q')?.value || '';
        pollWrap.innerHTML = `<div class="md-poll-builder">
          <div class="md-poll-builder-head"><span>Poll options</span><button type="button" class="md-media-remove" id="md-poll-remove">Remove</button></div>
          <input id="md-poll-q" maxlength="200" placeholder="Ask a question…" value="${esc(prevQ)}">
          ${pollOptions.map((val, idx) => `<input data-poll-opt="${idx}" maxlength="80" placeholder="Option ${idx + 1}" value="${esc(val)}">`).join('')}
          ${pollOptions.length < 6 ? '<button type="button" class="md-pill-btn" id="md-poll-add" style="width:fit-content">+ Add option</button>' : ''}
        </div>`;
        pollWrap.querySelector('#md-poll-q').addEventListener('input', syncReady);
        pollWrap.querySelectorAll('[data-poll-opt]').forEach(inp => {
          inp.addEventListener('input', () => { pollOptions[Number(inp.dataset.pollOpt)] = inp.value; syncReady(); });
        });
        pollWrap.querySelector('#md-poll-remove').onclick = () => { pollOpen = false; pollOptions = ['', '']; renderPollBuilder(); };
        pollWrap.querySelector('#md-poll-add')?.addEventListener('click', () => { pollOptions.push(''); renderPollBuilder(); });
        syncReady();
      };
      const renderPreview = () => {
        revokePreview();
        if (!selectedFile) { previewEl.hidden = true; previewEl.innerHTML = ''; syncReady(); return; }
        previewObjectUrl = URL.createObjectURL(selectedFile);
        const media = selectedFile.type.startsWith('video/')
          ? `<video controls playsinline preload="metadata" src="${esc(previewObjectUrl)}"></video>`
          : `<img src="${esc(previewObjectUrl)}" alt="Selected dish preview">`;
        previewEl.innerHTML = `${media}<div class="md-media-preview-bar"><span>${esc(selectedFile.name)} · ${esc(formatBytes(selectedFile.size))}</span><button type="button" class="md-media-remove" id="md-comp-rm-media">Remove</button></div>`;
        previewEl.hidden = false;
        previewEl.querySelector('#md-comp-rm-media').onclick = () => { selectedFile = null; fileEl.value = ''; renderPreview(); };
        syncReady();
      };

      overlay.querySelector('.md-composer-x').onclick = closeComposer;
      groupBtn.onclick = () => openGroupsSheet({mode:'post', selected:selectedGroup, onSelect:id => { selectedGroup = id; updateGroupLabel(); }});
      overlay.querySelector('#md-comp-recipe').onclick = () => openRecipePickerSheet({onSelect:r => { selectedRecipe = r; showCompError(''); renderSelectedRecipe(); }});
      overlay.querySelector('#md-comp-poll').onclick = () => { pollOpen = !pollOpen; showCompError(''); renderPollBuilder(); };
      fileEl.addEventListener('change', async () => {
        showCompError('');
        const raw = fileEl.files?.[0] || null;
        if (!raw) { selectedFile = null; renderPreview(); return; }
        const isVideo = (raw.type || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(raw.name || '');
        if (isVideo && raw.size > 50000000) { fileEl.value = ''; return showCompError('Video is too large (max 50 MB).'); }
        const processed = isVideo ? raw : await compressImageIfNeeded(raw);
        if (!isVideo && processed.size > 10000000) { fileEl.value = ''; return showCompError('Image is too large (max 10 MB). Try a smaller photo.'); }
        selectedFile = processed;
        renderPreview();
      });
      textEl.addEventListener('input', () => { if (errBox && !errBox.hidden) showCompError(''); syncReady(); });

      postBtn.onclick = async () => {
        if (busy) return;
        showCompError('');
        const caption = textEl.value.trim();
        let poll = undefined;
        if (pollOpen) {
          const question = pollWrap.querySelector('#md-poll-q')?.value.trim() || '';
          const options = pollOptions.map(x => x.trim()).filter(Boolean);
          if (!question || options.length < 2) return showCompError('Add a poll question and at least 2 options.');
          poll = {question, options};
        }
        if (!caption && !selectedFile && !selectedRecipe && !poll) return showCompError('Add a photo, a caption, a poll, or tag a recipe.');
        busy = true; syncReady(); postBtn.textContent = selectedFile ? 'Uploading…' : 'Posting…';
        try {
          let mediaUrl = '', mediaType = 'image';
          if (selectedFile) {
            mediaType = ((selectedFile.type || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(selectedFile.name || '')) ? 'video' : 'image';
            const setProg = (pct, label) => { progWrap.hidden = false; progFill.style.width = pct + '%'; progText.textContent = label || `Uploading… ${pct}%`; };
            setProg(5, 'Preparing upload…');
            const signed = await api('/api/community/upload-signature', {method:'POST', body:JSON.stringify({mediaType})});
            const uploaded = await uploadToCloudinary(signed, selectedFile, pct => setProg(pct, `Uploading… ${pct}%`));
            mediaUrl = uploaded.secure_url;
            setProg(100, 'Publishing post…');
          }
          const created = await api('/api/community/posts', {method:'POST', body:JSON.stringify({caption, mediaUrl, mediaType, groupId:selectedGroup, ...(selectedRecipe ? {recipeId:selectedRecipe.id} : {}), ...(poll ? {poll} : {})})});
          if (created.post) {
            const newPost = created.post;
            postCache.set(newPost._id, newPost);
            if (activeGroup === 'all' || newPost.groupId === activeGroup) {
              posts = [newPost, ...posts.filter(p => p._id !== newPost._id)];
              feedCache.set(activeGroup, {posts, next: nextCursor, at: Date.now()});
            }
            feedCache.delete('all');
            if (newPost.groupId && newPost.groupId !== activeGroup) feedCache.delete(newPost.groupId);
            meInfo.points = (Number(meInfo.points) || 0) + 10;
            const cachedMe = profileCache.get('me');
            if (cachedMe) {
              cachedMe.data = {...cachedMe.data, profile: {...cachedMe.data.profile, posts: (cachedMe.data.profile.posts || 0) + 1, points: (cachedMe.data.profile.points || 0) + 10}, posts: [newPost, ...(cachedMe.data.posts || [])]};
              cachedMe.at = Date.now();
            }
          }
          closeComposer();
          toast('Your post is live!');
          if (currentView.name === 'profile') await showProfile('me', 'posts', {useCache: true});
          else await render({skipFetch: !!created.post});
        } catch (err) {
          progWrap.hidden = true;
          showCompError(err.message || 'Could not post right now. Please try again.');
        } finally {
          busy = false;
          if (activeComposer) { postBtn.textContent = 'Post'; syncReady(); }
        }
      };

      if (initialGroup || selectedRecipe) updateGroupLabel();
      renderSelectedRecipe();
      renderPollBuilder();
      textEl.focus();
    };

    // --- Poll & Post Card Rendering ---
    const renderPoll = (postId, poll) => {
      if (!poll || !Array.isArray(poll.options) || !poll.options.length) return '';
      const voted = !!poll.userVote;
      const total = Number(poll.totalVotes) || 0;
      const opts = poll.options.map(opt => {
        const votes = Number(opt.votes) || 0;
        const pct = voted && total > 0 ? Math.round((votes / total) * 100) : 0;
        const picked = poll.userVote === opt.id;
        return `<button type="button" class="md-poll-opt${voted ? ' is-voted' : ''}${picked ? ' is-picked' : ''}" data-vote-post="${esc(postId)}" data-vote-opt="${esc(opt.id)}">`
          + (voted ? `<span class="md-poll-fill" style="width:${pct}%"></span>` : '')
          + `<span>${esc(opt.text)}</span>`
          + (voted ? `<span class="md-poll-pct">${pct}% · ${votes}</span>` : '')
          + `</button>`;
      }).join('');
      const meta = voted
        ? `${total} ${total === 1 ? 'response' : 'responses'}`
        : `Vote to see the ${total} ${total === 1 ? 'response' : 'responses'}`;
      return `<div class="md-poll-box" data-poll-box="${esc(postId)}">${poll.question ? `<p class="md-poll-q">${esc(poll.question)}</p>` : ''}${opts}<p class="md-poll-meta">${meta}</p></div>`;
    };

    const renderCaption = (postId, rawCaption) => {
      if (!rawCaption) return '';
      const expanded = expandedCaptions.has(postId);
      const needsMore = rawCaption.length > 180 && !expanded;
      const display = needsMore ? rawCaption.slice(0, 175).trimEnd() + '… ' : rawCaption;
      const lines = display.split('\n');
      const body = lines.length > 1
        ? `<strong class="md-cap-title">${esc(lines[0])}</strong>\n${esc(lines.slice(1).join('\n'))}`
        : esc(display);
      return `<p class="md-post-caption">${body}${needsMore ? `<button type="button" class="md-more-btn" data-expand-caption="${esc(postId)}">more</button>` : ''}</p>`;
    };

    const renderTopComment = (postId, tc) => {
      if (!tc) return '';
      const cname = tc.user?.name || 'Mealday cook';
      const cid = esc(tc._id || '');
      const owner = esc(tc.user?.id || '');
      const liked = !!tc.liked;
      const lCount = Number(tc.likeCount) || 0;
      return `<div class="md-top-comment" data-top-comment="${cid}">
        <div class="md-tc-head">
          <button type="button" class="md-post-avatar sm" data-open-profile="${owner}" aria-label="${esc(cname)}">${avatarContent(cname, tc.user?.avatar)}</button>
          <div class="md-tc-body">
            <div class="md-tc-meta"><button type="button" class="md-author-btn" data-open-profile="${owner}">${esc(cname)}</button><span class="md-post-time">· ${esc(relativeTime(tc.createdAt))}</span></div>
            <p class="md-tc-text">${esc(tc.text)}</p>
            <div class="md-tc-actions">
              <button type="button" class="${liked ? 'is-liked' : ''}" data-like-comment="${cid}" data-post-id="${esc(postId)}">${liked ? ICONS.heartFill : ICONS.heart} <span>${lCount > 0 ? lCount : 'Like'}</span></button>
              <button type="button" data-comment="${esc(postId)}">${ICONS.comment} Reply</button>
            </div>
          </div>
        </div>
      </div>`;
    };

    const renderTaggedRecipe = recipe => {
      if (!recipe || !recipe.id || !recipe.name) return '';
      const thumb = safeHttps(recipe.imageUrl) || (String(recipe.imageUrl || '').startsWith('/recipes/') ? recipe.imageUrl : '');
      const meta = [recipe.cuisine, recipe.diet, recipe.minutes ? recipe.minutes + ' min' : ''].filter(Boolean).join(' · ');
      return `<div class="md-recipe-tag" data-recipe-tag="${esc(recipe.id)}">`
        + `<div class="md-recipe-tag-top">`
        + (thumb ? `<img class="md-recipe-thumb" src="${esc(thumb)}" alt="${esc(recipe.name)}" loading="lazy" decoding="async">` : `<span class="md-recipe-thumb"></span>`)
        + `<div class="md-recipe-tag-info"><span class="md-recipe-tag-kicker">Mealday recipe</span><b>${esc(recipe.name)}</b>${meta ? `<small>${esc(meta)}</small>` : ''}</div>`
        + `</div>`
        + `<div class="md-recipe-tag-actions">`
        + `<button type="button" data-view-recipe="${esc(recipe.id)}">View recipe</button>`
        + `<button type="button" class="is-primary" data-add-recipe-week="${esc(recipe.id)}">Add to my week</button>`
        + `</div></div>`;
    };

    const postCard = (p, {showTopComment = true} = {}) => {
      postCache.set(p._id, p);
      const id = esc(p._id);
      const authorRaw = p.author?.name || 'Mealday cook';
      const owner = esc(p.userId || '');
      const g = groupById(p.groupId || 'general');
      const url = esc(p.mediaUrl || '');
      const media = !url ? '' : p.mediaType === 'video'
        ? `<div class="md-post-media"><video controls playsinline preload="metadata"><source src="${url}"></video></div>`
        : `<div class="md-post-media"><img src="${esc(fastImageUrl(p.mediaUrl, 800))}" alt="Dish shared by ${esc(authorRaw)}" loading="lazy" decoding="async"></div>`;
      const views = Number(p.viewCount) || 0;
      const viewsText = views > 0 ? ` · ${formatCount(views)} views` : '';
      return `<article class="md-community-post" data-post-card="${id}">`
        + `<header class="md-post-author">`
        + `<button class="md-post-avatar" data-open-profile="${owner}" type="button" aria-label="View ${esc(authorRaw)} profile">${avatarContent(authorRaw, p.author?.avatar)}</button>`
        + `<div class="md-post-byline">`
        + `<div class="md-byline-top"><button class="md-author-btn" data-open-profile="${owner}" type="button">${esc(authorRaw)}</button>${p.author?.isAdmin ? '<span class="md-admin-badge">Admin</span>' : ''}<span class="md-post-time">· ${esc(relativeTime(p.createdAt))}${p.editedAt ? ' · edited' : ''}</span></div>`
        + `<button class="md-post-group" data-filter-group="${esc(g.id)}" type="button">${esc(g.emoji)} ${esc(g.name)}</button>`
        + `</div>`
        + `<button class="md-post-menu" data-post-menu="${id}" type="button" aria-label="Post options">⋮</button>`
        + `</header>`
        + renderCaption(p._id, p.caption || '')
        + media
        + renderTaggedRecipe(p.recipe)
        + renderPoll(p._id, p.poll)
        + `<div class="md-post-stats"><span class="md-post-stats-like" data-like-stat="${id}">${ICONS.heartFill} ${p.likeCount || 0}</span><span data-comment-stat="${id}">${p.commentCount || 0} comments${viewsText}</span></div>`
        + `<div class="md-post-actions">`
        + `<button data-like="${id}" type="button" class="${p.liked ? 'is-liked' : ''}">${p.liked ? ICONS.heartFill : ICONS.heart} <span>${p.liked ? 'Liked' : 'Like'}</span></button>`
        + `<button data-comment="${id}" type="button">${ICONS.comment} <span>Comment</span></button>`
        + `<button data-save="${id}" type="button" class="md-save-icon${p.saved ? ' is-saved' : ''}" aria-label="${p.saved ? 'Saved' : 'Save'}">${p.saved ? ICONS.saveFill : ICONS.save}</button>`
        + `</div>`
        + (showTopComment ? renderTopComment(p._id, p.topComment) : '')
        + `<div id="comments-${id}" class="md-post-comments" hidden></div>`
        + `</article>`;
    };

    const refreshSaveBtn = (postId, saved) => {
      const btn = screen.querySelector('[data-save="' + CSS.escape(postId) + '"]');
      if (!btn) return;
      btn.classList.toggle('is-saved', !!saved);
      btn.setAttribute('aria-label', saved ? 'Saved' : 'Save');
      btn.innerHTML = saved ? ICONS.saveFill : ICONS.save;
    };

    const setCommentCountOnCard = (postId, count) => {
      const stat = screen.querySelector('[data-comment-stat="' + CSS.escape(postId) + '"]');
      const p = postCache.get(postId);
      if (p) p.commentCount = count;
      if (stat) {
        const views = Number(p?.viewCount) || 0;
        stat.textContent = count + ' comments' + (views > 0 ? ' · ' + formatCount(views) + ' views' : '');
      }
    };

    const renderCommentsInto = (box, postId, rows) => {
      const list = (rows || []).map(c => {
        const cid = esc(c._id || '');
        const cname = c.user?.name || 'Cook';
        const cuser = esc(c.user?.id || '');
        const canDel = cid && (isAdmin || String(c.user?.id || '') === String(currentUser));
        const liked = !!c.liked;
        const lCount = Number(c.likeCount) || 0;
        return `<div class="md-comment-row" data-comment-row="${cid}">`
          + `<button type="button" class="md-post-avatar sm" ${cuser ? `data-open-profile="${cuser}"` : ''} aria-label="${esc(cname)}">${avatarContent(cname, c.user?.avatar)}</button>`
          + `<div class="md-comment-body"><b>${esc(cname)}</b> ${esc(c.text)}`
          + `<div class="md-comment-meta"><span>${esc(relativeTime(c.createdAt))}</span>`
          + (cid ? `<button type="button" class="${liked ? 'is-liked' : ''}" data-like-comment="${cid}" data-post-id="${esc(postId)}">${liked ? '♥' : '♡'} ${lCount > 0 ? lCount : 'Like'}</button>` : '')
          + (canDel ? `<button type="button" class="md-comment-del" data-delete-comment="${cid}" data-post-id="${esc(postId)}">Delete</button>` : '')
          + `</div></div></div>`;
      }).join('');
      box.innerHTML = (list || '<p style="font-size:13px;color:#7b8078;margin:0">No comments yet. Be the first!</p>')
        + `<form class="md-comment-form" data-comment-form="${esc(postId)}"><input maxlength="500" required placeholder="Write a comment…"><button type="submit">Send</button></form>`;
    };

    const refreshCurrentView = async (afterDelete = false) => {
      if (currentView.name === 'profile' || currentView.name === 'user-profile') {
        await showProfile(currentView.id || 'me', currentView.tab || 'posts', {useCache: afterDelete});
      } else if (currentView.name === 'saved') await showSaved();
      else if (currentView.name === 'post') { if (afterDelete) await render({skipFetch: true}); else await showPost(currentView.id); }
      else if (currentView.name === 'moderation') await showModeration();
      else if (currentView.name === 'hidden') await showHidden();
      else await render({skipFetch: afterDelete});
    };

    const renderFeedCards = (target, more) => {
      if (!target) return;
      target.innerHTML = posts.length
        ? posts.map(p => postCard(p, {showTopComment: true})).join('')
        : '<div class="md-empty-card"><strong>No posts here yet!</strong><p>Share a photo, question, or poll to start the conversation.</p></div>';
      if (more) more.hidden = !nextCursor;
    };

    // --- Feed Screen (Screenshots 1 & 2) ---
    const render = async ({skipFetch = false, silent = false} = {}) => {
      currentView = {name: 'home', id: null, tab: 'posts'};
      setCommunityHash('');
      const activeG = activeGroup !== 'all' ? groupById(activeGroup) : null;
      const dot = unreadCount > 0 ? `<span class="md-float-dot" aria-label="${unreadCount} unread">${unreadCount > 9 ? '9+' : unreadCount}</span>` : '';
      const cached = feedCache.get(activeGroup);
      if (!skipFetch && cached && !posts.length) { posts = cached.posts; nextCursor = cached.next; }
      screen.innerHTML = `<section class="md-community">
        <header class="md-community-head"><h1>Community</h1></header>
        <div class="md-community-subbar">
          <button type="button" class="md-pill-btn${activeG ? ' is-active' : ''}" id="community-explore-groups">${ICONS.search} <span>${activeG ? esc(activeG.emoji + ' ' + activeG.name) : 'Explore Groups'}</span></button>
          ${activeG ? '<button type="button" class="md-pill-btn is-clear" id="community-clear-group" aria-label="Show all groups">×</button>' : ''}
        </div>
        <div id="community-feed" class="md-community-feed">${posts.length && (skipFetch || cached) ? posts.map(p => postCard(p, {showTopComment: true})).join('') : '<p class="md-community-loading">Loading posts…</p>'}</div>
        <button id="community-more" class="md-community-more" type="button" hidden>Load more posts</button>
        <div class="md-floating-row">
          <button type="button" class="md-float-avatar" data-open-profile="me" aria-label="Open my profile">${avatarContent(meInfo.displayName, meInfo.avatarUrl)}${dot}</button>
          <button type="button" class="md-community-fab" id="community-compose-open">${ICONS.compose} <span>Write a post</span></button>
        </div>
      </section>`;
      screen.querySelector('#community-explore-groups')?.addEventListener('click', async () => {
        openGroupsSheet({mode:'filter', selected:activeGroup, onSelect:id => { activeGroup = id; const c = feedCache.get(id); posts = c ? c.posts : []; nextCursor = c ? c.next : null; render({silent: !!c}); }});
        try { const gData = await api('/api/community/groups'); if (gData.groups?.length) groups = gData.groups; } catch {}
      });
      screen.querySelector('#community-clear-group')?.addEventListener('click', () => { activeGroup = 'all'; const c = feedCache.get('all'); posts = c ? c.posts : []; nextCursor = c ? c.next : null; render({silent: !!c}); });
      screen.querySelector('#community-compose-open')?.addEventListener('click', () => openComposer());
      screen.querySelector('#community-more')?.addEventListener('click', () => loadFeed(true));
      if (skipFetch) {
        const more = document.querySelector('#community-more');
        if (more) more.hidden = !nextCursor;
        return;
      }
      await loadFeed(false, {silent: silent || !!cached});
    };

    async function loadFeed(append = false, {silent = false} = {}) {
      const target = document.querySelector('#community-feed');
      const more = document.querySelector('#community-more');
      if (!target || feedLoading) return;
      if (append && !nextCursor) return;
      feedLoading = true;
      if (more && append) { more.disabled = true; more.textContent = 'Loading…'; }
      try {
        const params = new URLSearchParams();
        if (append && nextCursor) params.set('cursor', nextCursor);
        if (activeGroup && activeGroup !== 'all') params.set('group', activeGroup);
        const data = await api('/api/community/posts' + (params.toString() ? '?' + params.toString() : ''));
        posts = append ? posts.concat(data.posts || []) : (data.posts || []);
        nextCursor = data.next || null;
        if (!append) feedCache.set(activeGroup, {posts, next: nextCursor, at: Date.now()});
        renderFeedCards(target, more);
      } catch (error) {
        if (!append && !silent) target.innerHTML = '<div class="md-empty-card"><p>' + esc(error.message) + '</p></div>';
        else if (!silent) toast(error.message);
        if (more) more.hidden = !nextCursor;
      } finally {
        feedLoading = false;
        if (more) { more.disabled = false; more.textContent = 'Load more posts'; }
      }
    }

    async function showPost(postId) {
      currentView = {name: 'post', id: postId, tab: 'posts'};
      setCommunityHash('post/' + encodeURIComponent(postId));
      try {
        const cached = postCache.get(postId);
        if (cached) {
          screen.innerHTML = `<section class="md-community"><header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b style="font-size:17px">Post</b><span style="width:40px"></span></header><div class="md-community-feed">${postCard(cached, {showTopComment: false})}</div></section>`;
        }
        const data = cached ? {post: cached} : await api('/api/community/posts/' + encodeURIComponent(postId));
        if (!cached) {
          screen.innerHTML = `<section class="md-community"><header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b style="font-size:17px">Post</b><span style="width:40px"></span></header><div class="md-community-feed">${postCard(data.post, {showTopComment: false})}</div></section>`;
        }
        if (!viewedPosts.has(postId)) {
          viewedPosts.add(postId);
          api('/api/community/posts/' + encodeURIComponent(postId) + '/view', {method:'POST', body:'{}'}).then(v => {
            if (v?.viewCount) { data.post.viewCount = v.viewCount; setCommentCountOnCard(postId, data.post.commentCount || 0); }
          }).catch(() => {});
        }
        const box = document.querySelector('#comments-' + CSS.escape(postId));
        if (box) {
          box.hidden = false;
          try {
            const cdata = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
            renderCommentsInto(box, postId, cdata.comments || []);
          } catch (err) { box.textContent = err.message; }
        }
      } catch (error) {
        screen.innerHTML = `<section class="md-community">
          <header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b>Post</b><span style="width:40px"></span></header>
          <div class="md-empty-card"><strong>Post unavailable</strong><p>${esc(error.message)}</p></div>
        </section>`;
      }
    }

    // --- Profile Page (Screenshot 4) ---
    async function showProfile(id = 'me', tab = 'posts', {useCache = false, existingData = null} = {}) {
      const own = id === 'me' || id === currentUser;
      const cacheKey = own ? 'me' : id;
      currentView = {name: own ? 'profile' : 'user-profile', id, tab};
      setCommunityHash(own ? (tab === 'posts' ? 'profile' : 'profile/' + tab) : 'user/' + encodeURIComponent(id));

      const paintProfile = (data, isTabSwitchOnly = false) => {
        const p = data.profile;
        const isMe = own || p._id === currentUser;
        if (isMe) meInfo = {displayName: p.displayName, avatarUrl: p.avatarUrl, points: p.points || 0, nextMilestone: p.nextMilestone || 200};
        const points = Number(p.points) || 0;
        const milestone = Number(p.nextMilestone) || 200;
        const pct = Math.min(100, Math.round((points / milestone) * 100));
        const badge = isMe && unreadCount > 0 ? `<span class="md-tab-badge">${unreadCount > 99 ? '99+' : unreadCount}</span>` : '';

        if (!isTabSwitchOnly || !screen.querySelector('#md-profile-body')) {
          screen.innerHTML = `<section class="md-community">
            <header class="md-profile-top">
              <button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button>
              <button type="button" class="md-icon-btn" id="md-profile-menu" aria-label="Menu">⋮</button>
            </header>
            <div class="md-profile-hero">
              <div class="md-profile-row">
                <div class="md-avatar-wrap">
                  <div class="md-post-avatar lg">${avatarContent(p.displayName, p.avatarUrl)}</div>
                  ${isMe ? '<button type="button" class="md-avatar-plus" id="md-avatar-edit" aria-label="Edit profile photo">+</button>' : ''}
                </div>
                <div class="md-profile-info">
                  <div class="md-profile-name-row">
                    <h1>${esc(p.displayName || 'Mealday cook')}</h1>
                    <button type="button" class="md-points-pill" id="md-points-info">${points} / ${milestone} points ${ICONS.info}</button>
                  </div>
                  <div class="md-points-bar"><div class="md-points-fill" style="width:${pct}%"></div></div>
                  <div class="md-profile-stats">
                    <span><b>${p.posts || 0}</b>Posts</span>
                    <span><b>${p.followers || 0}</b>Followers</span>
                    <span><b>${p.following || 0}</b>Following</span>
                  </div>
                </div>
              </div>
              ${p.bio ? `<p class="md-profile-bio">${esc(p.bio)}</p>` : ''}
              <div class="md-profile-btns">
                ${isMe
                  ? `${!p.bio ? '<button type="button" class="md-pill-btn" id="md-add-bio">+ Add a bio</button>' : ''}<button type="button" class="md-pill-btn" id="md-edit-profile">Edit profile</button>`
                  : `<button type="button" class="md-pill-btn${p.isFollowing ? ' is-active' : ''}" id="profile-follow">${p.isFollowing ? 'Following' : 'Follow'}</button><button type="button" class="md-pill-btn" id="profile-block">${p.blocked ? 'Unblock' : 'Block'}</button>`}
              </div>
            </div>
            <div class="md-profile-tabs" role="tablist">
              <button type="button" class="md-profile-tab${tab === 'posts' ? ' is-active' : ''}" data-ptab="posts">Posts</button>
              <button type="button" class="md-profile-tab${tab === 'comments' ? ' is-active' : ''}" data-ptab="comments">Comments</button>
              ${isMe ? `<button type="button" class="md-profile-tab${tab === 'notifications' ? ' is-active' : ''}" data-ptab="notifications">Notifications${badge}</button>` : ''}
            </div>
            <div id="md-profile-body"></div>
          </section>`;
          screen.querySelector('#md-profile-menu').onclick = openProfileMenuSheet;
          screen.querySelector('#md-points-info').onclick = () => openPointsSheet(p);
          screen.querySelector('#md-avatar-edit')?.addEventListener('click', () => openEditProfileSheet(p));
          screen.querySelector('#md-add-bio')?.addEventListener('click', () => openEditProfileSheet(p));
          screen.querySelector('#md-edit-profile')?.addEventListener('click', () => openEditProfileSheet(p));
          screen.querySelector('#profile-follow')?.addEventListener('click', async () => {
            try { const r = await api('/api/community/users/' + encodeURIComponent(id) + '/follow', {method:'POST', body:'{}'}); toast(r.following ? 'Following' : 'Unfollowed'); profileCache.delete(cacheKey); showProfile(id, tab); }
            catch (err) { toast(err.message); }
          });
          screen.querySelector('#profile-block')?.addEventListener('click', () => {
            openConfirm({
              title: p.blocked ? 'Unblock this cook?' : 'Block this cook?',
              message: p.blocked ? 'You will be able to see each other’s posts again.' : 'You will no longer see each other’s posts or interact.',
              confirmLabel: p.blocked ? 'Unblock' : 'Block',
              danger: !p.blocked,
              onConfirm: async () => { const r = await api('/api/community/users/' + encodeURIComponent(id) + '/block', {method:'POST', body:'{}'}); toast(r.blocked ? 'User blocked' : 'User unblocked'); profileCache.delete(cacheKey); showProfile(id, tab); }
            });
          });
          screen.querySelectorAll('[data-ptab]').forEach(btn => {
            btn.onclick = () => showProfile(id, btn.dataset.ptab, {useCache: true, existingData: data});
          });
        } else {
          screen.querySelectorAll('[data-ptab]').forEach(btn => btn.classList.toggle('is-active', btn.dataset.ptab === tab));
        }

        const body = screen.querySelector('#md-profile-body');
        if (tab === 'posts') {
          if (data.posts?.length) {
            body.innerHTML = `<div class="md-community-feed">${data.posts.map(post => postCard(post, {showTopComment: false})).join('')}</div>`;
          } else if (data.loading) {
            body.innerHTML = '<p class="md-community-loading">Loading posts…</p>';
          } else if (isMe) {
            body.innerHTML = `<div class="md-profile-empty">${ICONS.bubbles}<p>Share your first ideas with the community!</p><button type="button" class="md-pill-btn" id="empty-create-post">Create a post</button><button type="button" class="md-pill-btn" id="empty-create-poll">Create a poll</button></div>`;
            body.querySelector('#empty-create-post').onclick = () => openComposer({withPoll: false});
            body.querySelector('#empty-create-poll').onclick = () => openComposer({withPoll: true});
          } else {
            body.innerHTML = `<div class="md-profile-empty">${ICONS.bubbles}<p>No posts shared yet.</p></div>`;
          }
        } else if (tab === 'comments') {
          body.innerHTML = '<p class="md-community-loading">Loading comments…</p>';
          api('/api/community/users/' + encodeURIComponent(isMe ? 'me' : id) + '/comments').then(cData => {
            if (currentView.tab !== 'comments') return;
            const rows = cData.comments || [];
            body.innerHTML = rows.length
              ? rows.map(c => `<button type="button" class="md-comment-history-item" data-notif-post="${esc(c.postId)}"><small>On ${esc(c.postAuthor || 'a post')}${c.postCaption ? ' · "' + esc(c.postCaption) + '"' : ''}</small><p>${esc(c.text)}</p><span>${esc(relativeTime(c.createdAt))}</span></button>`).join('')
              : `<div class="md-profile-empty">${ICONS.bubbles}<p>No comments yet.</p></div>`;
          }).catch(err => { body.innerHTML = `<div class="md-empty-card"><p>${esc(err.message)}</p></div>`; });
        } else if (tab === 'notifications' && isMe) {
          body.innerHTML = '<p class="md-community-loading">Loading notifications…</p>';
          api('/api/community/notifications').then(nData => {
            if (currentView.tab !== 'notifications') return;
            const rows = nData.notifications || [];
            unreadCount = typeof nData.unreadCount === 'number' ? nData.unreadCount : rows.filter(n => !n.readAt).length;
            const listHtml = rows.length
              ? `<div class="md-notif-list">${rows.map(n => {
                  const unread = !n.readAt;
                  const actorName = n.actor?.name || 'A cook';
                  const actionText = n.type === 'follow' ? 'started following you.' : n.type === 'like' ? 'liked your post.' : 'commented on your post.';
                  const attr = n.type === 'follow' ? `data-notif-profile="${esc(n.actor?.id || '')}"` : `data-notif-post="${esc(n.postId || '')}" data-notif-profile="${esc(n.actor?.id || '')}"`;
                  return `<button type="button" class="md-notif-item${unread ? ' is-unread' : ''}" ${attr}><span class="md-post-avatar sm">${avatarContent(actorName, n.actor?.avatar)}</span><span class="md-notif-body"><b>${esc(actorName)}</b> ${actionText}<small>${esc(relativeTime(n.createdAt))}</small></span>${unread ? '<span class="md-notif-dot" aria-label="Unread"></span>' : ''}</button>`;
                }).join('')}</div><div style="padding:14px 16px"><button type="button" class="md-pill-btn" id="notifications-read"${unreadCount === 0 ? ' disabled' : ''}>${unreadCount === 0 ? 'All caught up' : 'Mark all as read'}</button></div>`
              : `<div class="md-profile-empty">${ICONS.bubbles}<p>No notifications yet.</p></div>`;
            body.innerHTML = listHtml;
            body.querySelector('#notifications-read')?.addEventListener('click', async ev => {
              const btn = ev.currentTarget; btn.disabled = true;
              try {
                await api('/api/community/notifications/read', {method:'POST', body:'{}'});
                unreadCount = 0;
                screen.querySelectorAll('.md-notif-item.is-unread').forEach(el => { el.classList.remove('is-unread'); el.querySelector('.md-notif-dot')?.remove(); });
                screen.querySelector('[data-ptab="notifications"] .md-tab-badge')?.remove();
                btn.textContent = 'All caught up';
                toast('Activity marked as read.');
              } catch (err) { btn.disabled = false; toast(err.message); }
            });
          }).catch(err => { body.innerHTML = `<div class="md-empty-card"><p>${esc(err.message)}</p></div>`; });
        }
      };

      if (existingData) { paintProfile(existingData, true); return; }
      const cached = profileCache.get(cacheKey);
      if (cached) {
        paintProfile(cached.data, false);
        if (useCache && Date.now() - cached.at < 30000) return;
      } else if (own) {
        paintProfile({loading: true, profile: {_id: currentUser, displayName: meInfo.displayName, avatarUrl: meInfo.avatarUrl, bio: '', posts: 0, followers: 0, following: 0, points: meInfo.points || 0, nextMilestone: meInfo.nextMilestone || 200}, posts: []}, false);
      } else {
        screen.innerHTML = `<section class="md-community"><header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><span></span></header><p class="md-community-loading">Loading profile…</p></section>`;
      }
      try {
        const data = await api(own ? '/api/community/profile/me' : '/api/community/users/' + encodeURIComponent(id));
        profileCache.set(cacheKey, {data, at: Date.now()});
        if (currentView.name === (own ? 'profile' : 'user-profile') && currentView.id === id) paintProfile(data, false);
      } catch (error) { if (!cached) toast(error.message); }
    }

    async function showSaved() {
      currentView = {name: 'saved', id: null, tab: 'posts'};
      setCommunityHash('saved');
      try {
        const data = await api('/api/community/saved');
        screen.innerHTML = `<section class="md-community">
          <header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b style="font-size:17px">Saved posts</b><span style="width:40px"></span></header>
          <div class="md-community-feed">${data.posts?.length ? data.posts.map(p => postCard(p, {showTopComment: false})).join('') : '<div class="md-empty-card"><strong>No saved posts yet</strong><p>Tap the bookmark icon on any post to save it here.</p></div>'}</div>
        </section>`;
      } catch (error) { toast(error.message); }
    }

    async function showModeration() {
      currentView = {name: 'moderation', id: null, tab: 'posts'};
      setCommunityHash('moderation');
      try {
        const data = await api('/api/community/admin/reports');
        const cards = (data.reports || []).map(r => {
          const p = r.post;
          let preview = '<p class="md-mod-missing">Reported post is no longer available.</p>';
          if (p) {
            const pAuthor = p.author?.name || 'Mealday cook';
            const mediaUrl = esc(p.mediaUrl || '');
            const media = !mediaUrl ? '' : p.mediaType === 'video' ? `<video controls playsinline preload="metadata"><source src="${mediaUrl}"></video>` : `<img src="${mediaUrl}" alt="Reported post media" loading="lazy">`;
            preview = `<div class="md-mod-preview"><div class="md-mod-preview-head"><span class="md-post-avatar sm">${avatarContent(pAuthor, p.author?.avatar)}</span><div><b>${esc(pAuthor)}</b><small>${esc(relativeTime(p.createdAt))}${p.status && p.status !== 'published' ? ' · ' + esc(p.status) : ''}</small></div></div>${p.caption ? `<p>${esc(p.caption)}</p>` : ''}${media}</div>`;
          }
          return `<article class="md-mod-card"><div><b>Reason: ${esc(r.reason)}</b><p style="font-size:12.5px;color:#62685f;margin:4px 0 0">${esc(r.details || 'No additional details')}</p></div>${preview}<div style="display:flex;gap:8px"><button class="md-pill-btn is-active" data-moderate="${esc(r._id)}" data-action="hide">Hide post</button><button class="md-pill-btn" data-moderate="${esc(r._id)}" data-action="dismiss">Dismiss</button></div></article>`;
        }).join('');
        screen.innerHTML = `<section class="md-community">
          <header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="profile" aria-label="Back">${ICONS.back}</button><b style="font-size:17px">Moderation</b><span style="width:40px"></span></header>
          <div>${cards || '<div class="md-empty-card"><strong>No open reports</strong><p>Everything looks clean right now.</p></div>'}</div>
        </section>`;
      } catch (error) { toast(error.message); }
    }

    async function showHidden() {
      currentView = {name: 'hidden', id: null, tab: 'posts'};
      setCommunityHash('hidden');
      try {
        const data = await api('/api/community/admin/hidden');
        screen.innerHTML = `<section class="md-community">
          <header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="profile" aria-label="Back">${ICONS.back}</button><b style="font-size:17px">Hidden posts</b><span style="width:40px"></span></header>
          <div>${data.posts?.length ? data.posts.map(p => `<article class="md-mod-card"><b>${esc(p.author?.name || 'Cook')}</b><p style="margin:0;font-size:13.5px">${esc(p.caption || 'Media post')}</p><button class="md-pill-btn is-active" style="width:fit-content" data-restore="${esc(p._id)}">Restore post</button></article>`).join('') : '<div class="md-empty-card"><strong>No hidden posts</strong></div>'}</div>
        </section>`;
      } catch (error) { toast(error.message); }
    }

    // --- Event Delegation ---
    screen.addEventListener('click', async event => {
      const page = event.target.closest('[data-community-page]');
      if (page) {
        const v = page.dataset.communityPage;
        if (v === 'profile') showProfile('me', 'posts');
        else if (v === 'saved') showSaved();
        else if (v === 'notifications') showProfile('me', 'notifications');
        else if (v === 'moderation') showModeration();
        else if (v === 'hidden') showHidden();
        else render();
        return;
      }
      const expand = event.target.closest('[data-expand-caption]');
      if (expand) {
        const id = expand.dataset.expandCaption;
        expandedCaptions.add(id);
        const p = postCache.get(id);
        const pEl = expand.closest('.md-post-caption');
        if (p && pEl) pEl.outerHTML = renderCaption(id, p.caption || '');
        return;
      }
      const groupFilter = event.target.closest('[data-filter-group]');
      if (groupFilter) { activeGroup = groupFilter.dataset.filterGroup; render(); return; }
      const viewRecipeBtn = event.target.closest('[data-view-recipe]');
      if (viewRecipeBtn) {
        const rid = viewRecipeBtn.dataset.viewRecipe;
        if (rid) location.hash = '#recipe/' + encodeURIComponent(rid);
        return;
      }
      const addWeekBtn = event.target.closest('[data-add-recipe-week]');
      if (addWeekBtn) {
        const rid = addWeekBtn.dataset.addRecipeWeek;
        if (!rid) return;
        location.hash = '#recipe/' + encodeURIComponent(rid);
        let tries = 0;
        const clickPlace = () => {
          const placeBtn = document.querySelector('#screen [data-action="place-recipe"]');
          if (placeBtn) { placeBtn.click(); return; }
          if (++tries < 40) setTimeout(clickPlace, 100);
        };
        setTimeout(clickPlace, 120);
        return;
      }
      const shareCooked = event.target.closest('[data-share-cooked-id]');
      if (shareCooked) {
        event.preventDefault();
        event.stopPropagation();
        window.mealdayShareRecipe?.(shareCooked.dataset.shareCookedId, shareCooked.dataset.shareCookedName || '');
        return;
      }
      const notifPost = event.target.closest('[data-notif-post]');
      if (notifPost) {
        const pid = notifPost.dataset.notifPost;
        const uid = notifPost.dataset.notifProfile;
        if (pid) showPost(pid);
        else if (uid) showProfile(uid, 'posts');
        return;
      }
      const notifProfile = event.target.closest('[data-notif-profile]');
      if (notifProfile?.dataset.notifProfile) { showProfile(notifProfile.dataset.notifProfile, 'posts'); return; }
      const openProfile = event.target.closest('[data-open-profile]');
      if (openProfile?.dataset.openProfile) { showProfile(openProfile.dataset.openProfile, 'posts'); return; }
      const menuBtn = event.target.closest('[data-post-menu]');
      if (menuBtn) { openPostMenuSheet(menuBtn.dataset.postMenu); return; }

      const voteBtn = event.target.closest('[data-vote-post]');
      if (voteBtn) {
        const postId = voteBtn.dataset.votePost;
        const optionId = voteBtn.dataset.voteOpt;
        const box = voteBtn.closest('[data-poll-box]');
        voteBtn.disabled = true;
        try {
          const res = await api('/api/community/posts/' + encodeURIComponent(postId) + '/vote', {method:'POST', body:JSON.stringify({optionId})});
          if (res.poll) {
            const p = postCache.get(postId); if (p) p.poll = res.poll;
            if (box) box.outerHTML = renderPoll(postId, res.poll);
          }
        } catch (err) { voteBtn.disabled = false; toast(err.message); }
        return;
      }

      const likeCommentBtn = event.target.closest('[data-like-comment]');
      if (likeCommentBtn) {
        const commentId = likeCommentBtn.dataset.likeComment;
        const postId = likeCommentBtn.dataset.postId;
        likeCommentBtn.disabled = true;
        try {
          const res = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments/' + encodeURIComponent(commentId) + '/like', {method:'POST', body:'{}'});
          likeCommentBtn.classList.toggle('is-liked', !!res.liked);
          if (likeCommentBtn.closest('.md-tc-actions')) {
            likeCommentBtn.innerHTML = `${res.liked ? ICONS.heartFill : ICONS.heart} <span>${res.likeCount > 0 ? res.likeCount : 'Like'}</span>`;
          } else {
            likeCommentBtn.textContent = `${res.liked ? '♥' : '♡'} ${res.likeCount > 0 ? res.likeCount : 'Like'}`;
          }
        } catch (err) { toast(err.message); }
        finally { likeCommentBtn.disabled = false; }
        return;
      }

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
            const result = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments/' + encodeURIComponent(commentId), {method:'DELETE'});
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
      if (like) {
        const postId = like.dataset.like;
        like.disabled = true;
        const stat = screen.querySelector('[data-like-stat="' + CSS.escape(postId) + '"]');
        const wasLiked = like.classList.contains('is-liked');
        const oldCount = Number.parseInt(stat?.textContent.replace(/[^0-9]/g, '') || '0', 10) || 0;
        like.classList.toggle('is-liked', !wasLiked);
        like.innerHTML = `${!wasLiked ? ICONS.heartFill : ICONS.heart} <span>${!wasLiked ? 'Liked' : 'Like'}</span>`;
        if (stat) stat.innerHTML = `${ICONS.heartFill} ${Math.max(0, oldCount + (wasLiked ? -1 : 1))}`;
        try {
          const data = await api('/api/community/posts/' + encodeURIComponent(postId) + '/like', {method:'POST', body:'{}'});
          like.classList.toggle('is-liked', !!data.liked);
          like.innerHTML = `${data.liked ? ICONS.heartFill : ICONS.heart} <span>${data.liked ? 'Liked' : 'Like'}</span>`;
          if (stat) stat.innerHTML = `${ICONS.heartFill} ${data.likeCount}`;
        } catch (err) {
          like.classList.toggle('is-liked', wasLiked);
          like.innerHTML = `${wasLiked ? ICONS.heartFill : ICONS.heart} <span>${wasLiked ? 'Liked' : 'Like'}</span>`;
          if (stat) stat.innerHTML = `${ICONS.heartFill} ${oldCount}`;
          toast(err.message);
        } finally { like.disabled = false; }
        return;
      }

      const save = event.target.closest('[data-save]');
      if (save) {
        const postId = save.dataset.save;
        save.disabled = true;
        try {
          const data = await api('/api/community/posts/' + encodeURIComponent(postId) + '/save', {method:'POST', body:'{}'});
          refreshSaveBtn(postId, data.saved);
          const p = postCache.get(postId); if (p) p.saved = data.saved;
          if (!data.saved && currentView.name === 'saved') showSaved();
        } catch (err) { toast(err.message); }
        finally { save.disabled = false; }
        return;
      }

      const comment = event.target.closest('[data-comment]');
      if (comment) {
        const id = comment.dataset.comment;
        const box = document.querySelector('#comments-' + CSS.escape(id));
        if (!box) return;
        box.hidden = !box.hidden;
        if (!box.hidden) {
          try {
            const data = await api('/api/community/posts/' + encodeURIComponent(id) + '/comments');
            renderCommentsInto(box, id, data.comments || []);
            box.querySelector('input')?.focus();
          } catch (err) { box.textContent = err.message; }
        }
        return;
      }

      const moderate = event.target.closest('[data-moderate]');
      if (moderate) {
        try {
          await api('/api/community/admin/reports/' + encodeURIComponent(moderate.dataset.moderate), {method:'PATCH', body:JSON.stringify({action:moderate.dataset.action})});
          toast('Report reviewed.'); showModeration();
        } catch (err) { toast(err.message); }
        return;
      }

      const restore = event.target.closest('[data-restore]');
      if (restore) {
        try {
          await api('/api/community/admin/posts/' + encodeURIComponent(restore.dataset.restore) + '/restore', {method:'POST', body:'{}'});
          toast('Post restored.'); showHidden();
        } catch (err) { toast(err.message); }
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
        const added = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments', {method:'POST', body:JSON.stringify({text})});
        toast('Comment added.');
        const box = form.closest('.md-post-comments');
        const rows = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
        renderCommentsInto(box, postId, rows.comments || []);
        if (typeof added.commentCount === 'number') setCommentCountOnCard(postId, added.commentCount);
      } catch (err) {
        if (submitBtn) submitBtn.disabled = false;
        toast(err.message);
      }
    });

    const loadCommunityBootstrap = async () => {
      try {
        const res = await fetch('/api/community/bootstrap', {credentials:'same-origin'});
        if (res.ok) {
          const data = await res.json();
          if (!data.signedIn || !data.user) return {signedIn: false};
          csrf = data.csrf || '';
          currentUser = data.user.id || null;
          isAdmin = !!data.admin;
          unreadCount = typeof data.unreadCount === 'number' ? data.unreadCount : 0;
          if (Array.isArray(data.groups) && data.groups.length) groups = data.groups;
          if (data.me) meInfo = {...meInfo, ...data.me};
          if (Array.isArray(data.posts)) {
            posts = data.posts;
            nextCursor = data.next || null;
            feedCache.set('all', {posts, next: nextCursor, at: Date.now()});
            writeSessionCache();
          }
          sessionReady = true;
          return {signedIn: true, hasFeed: Array.isArray(data.posts)};
        }
      } catch {}
      // Legacy fallback if /api/community/bootstrap is unavailable.
      const account = await fetch('/api/account', {credentials:'same-origin'}).then(r => r.json());
      csrf = account.csrf || '';
      currentUser = account.user?.id || null;
      if (!account.user) return {signedIn: false};
      const [status, feed] = await Promise.all([
        api('/api/community/session'),
        api('/api/community/posts').catch(() => null)
      ]);
      isAdmin = !!status.admin;
      unreadCount = typeof status.unreadCount === 'number' ? status.unreadCount : 0;
      if (Array.isArray(status.groups) && status.groups.length) groups = status.groups;
      if (status.me) meInfo = {...meInfo, ...status.me};
      if (feed && Array.isArray(feed.posts)) {
        posts = feed.posts;
        nextCursor = feed.next || null;
        feedCache.set('all', {posts, next: nextCursor, at: Date.now()});
      }
      sessionReady = true;
      return {signedIn: true, hasFeed: !!(feed && Array.isArray(feed.posts))};
    };

    const showSignInGate = () => {
      screen.innerHTML = '<section style="padding:35px 16px"><h1>Join the Mealday Community</h1><p style="color:#62685f;line-height:1.6;margin:12px 0 20px">Sign in to share your dishes, vote in polls, and join the conversation.</p><button class="button" id="community-login">Go to sign in</button></section>';
      document.querySelector('#community-login').onclick = () => location.hash = '#login';
    };

    const openCommunityRoute = async (hash = location.hash) => {
      markNavActive();
      const target = hash.replace(/^#community\/?/, '');
      if (!sessionReady) {
        const showCachedNow = posts.length > 0 && (!target || target === '');
        if (showCachedNow) render({skipFetch: true});
        else if (target === 'profile' || target.startsWith('profile/')) showProfile('me', target.split('/')[1] || 'posts', {useCache: true});
        else screen.innerHTML = `<section class="md-community"><header class="md-community-head"><h1>Community</h1></header><p class="md-community-loading">Loading posts…</p></section>`;
        try {
          const boot = await loadCommunityBootstrap();
          if (!boot.signedIn) return showSignInGate();
          if (target === 'profile') return showProfile('me', 'posts');
          if (target === 'profile/comments') return showProfile('me', 'comments');
          if (target === 'profile/notifications') return showProfile('me', 'notifications');
          if (target === 'saved') return showSaved();
          if (target === 'moderation') return showModeration();
          if (target === 'hidden') return showHidden();
          if (target.startsWith('post/')) return showPost(decodeURIComponent(target.slice(5)));
          if (target.startsWith('user/')) return showProfile(decodeURIComponent(target.slice(5)), 'posts');
          await render({skipFetch: boot.hasFeed});
        } catch (error) {
          if (!showCachedNow) screen.textContent = error.message;
        }
        main?.focus({preventScroll: true});
        return;
      }
      if (target === 'profile') await showProfile('me', 'posts');
      else if (target === 'profile/comments') await showProfile('me', 'comments');
      else if (target === 'profile/notifications') await showProfile('me', 'notifications');
      else if (target === 'saved') await showSaved();
      else if (target === 'moderation') await showModeration();
      else if (target === 'hidden') await showHidden();
      else if (target.startsWith('post/')) await showPost(decodeURIComponent(target.slice(5)));
      else if (target.startsWith('user/')) await showProfile(decodeURIComponent(target.slice(5)), 'posts');
      else {
        const cached = feedCache.get(activeGroup);
        if (cached) { posts = cached.posts; nextCursor = cached.next; render({skipFetch: true}); loadFeed(false, {silent: true}); }
        else await render();
      }
      main?.focus({preventScroll: true});
    };

    window.mealdayShareRecipe = async (recipeId, recipeName = '') => {
      if (!recipeId) return;
      let recipe = {id: recipeId, name: recipeName || 'Mealday recipe', cuisine: '', diet: '', minutes: 0, imageUrl: ''};
      try {
        const detail = await fetch('/api/recipe/' + encodeURIComponent(recipeId), {credentials:'same-origin'}).then(r => r.ok ? r.json() : null);
        if (detail?.id) recipe = {id: detail.id, name: detail.name || recipe.name, cuisine: detail.cuisine || '', diet: detail.diet || '', minutes: detail.minutes || 0, imageUrl: detail.imageUrl || ''};
      } catch {}
      setCommunityHash('');
      markNavActive();
      if (!sessionReady) {
        const boot = await loadCommunityBootstrap().catch(() => ({signedIn: false}));
        if (!boot.signedIn) return showSignInGate();
        await render({skipFetch: boot.hasFeed});
      }
      openComposer({initialRecipe: recipe, initialCaption: `Just cooked ${recipe.name}!`});
    };

    const enhanceCookingHistory = () => {
      if (document.body.dataset.view !== 'history') return;
      screen.querySelectorAll('.cooking-history-list li').forEach(li => {
        if (li.querySelector('[data-share-cooked-id]')) return;
        const viewBtn = li.querySelector('[data-action="recipe"][data-id]');
        const rid = viewBtn?.dataset.id;
        if (!rid) return;
        const name = li.querySelector('h2')?.textContent?.trim() || 'Mealday recipe';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'md-share-cooked-btn';
        btn.dataset.shareCookedId = rid;
        btn.dataset.shareCookedName = name;
        btn.textContent = 'Share to Community';
        viewBtn.insertAdjacentElement('afterend', btn);
      });
    };
    const historyObserver = new MutationObserver(() => enhanceCookingHistory());
    historyObserver.observe(screen, {childList: true, subtree: true});
    enhanceCookingHistory();

    button.addEventListener('click', event => {
      // Prevent app.js global click handler from calling setView('community') -> fallback 'week'.
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setCommunityHash('');
      openCommunityRoute('#community');
    }, true);

    // Restore Community route immediately after a page refresh when URL hash is #community...
    if (location.hash === '#community' || location.hash.startsWith('#community/')) {
      const savedHash = location.hash;
      const restoreWhenReady = (tries = 0) => {
        if (window.mealdayStarted || tries >= 60) {
          openCommunityRoute(savedHash);
        } else {
          setTimeout(() => restoreWhenReady(tries + 1), 25);
        }
      };
      restoreWhenReady();
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0), {once: true});
  else setTimeout(start, 0);
})();
