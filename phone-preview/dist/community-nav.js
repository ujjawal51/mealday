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
    search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6"/><line x1="20" y1="20" x2="15.5" y2="15.5"/></svg>',
    groups: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="8" x2="9" y2="8"/><line x1="4" y1="12" x2="8" y2="12"/><line x1="4" y1="16" x2="9" y2="16"/><circle cx="15" cy="12" r="4"/><line x1="18" y1="15" x2="21" y2="18"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    heartFill: '<svg viewBox="0 0 24 24" width="15" height="15" fill="#fa5c20" stroke="#fa5c20" stroke-width="1.5"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    comment: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg>',
    save: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    saveFill: '<svg viewBox="0 0 24 24" width="17" height="17" fill="#fa5c20" stroke="#fa5c20" stroke-width="1.8" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    compose: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    photo: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
    poll: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="8" y1="17" x2="8" y2="11"/><line x1="12" y1="17" x2="12" y2="7"/><line x1="16" y1="17" x2="16" y2="13"/></svg>',
    recipe: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16"/><path d="M6 12a6 6 0 0 1 12 0"/><path d="M5 15h14l-1.5 4h-11z"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
    bubbles: '<svg viewBox="0 0 88 70" width="76" height="62" fill="#f0e4cd"><path d="M10 10h36a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H24l-11 9v-9h-3a8 8 0 0 1-8-8V18a8 8 0 0 1 8-8z"/><path d="M40 24h36a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-3v9l-11-9H40a8 8 0 0 1-8-8V32a8 8 0 0 1 8-8z" fill="#e8d8ba"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="7.5" r=".7" fill="currentColor"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    flag: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4a1 1 0 0 1 1-1h10l1 2h4l-2 5 2 5h-7l-1-2H4"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    bell: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    ban: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    users: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    msg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>'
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
.md-community{width:100%!important;padding:0 0 132px!important;max-width:none!important;margin:0!important;color:#261e19;background:#fff8e9;min-height:100vh;font-family:inherit;box-sizing:border-box}
.md-community-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px 8px;background:#fff8e9}
.md-community-head h1{font-size:26px!important;font-weight:800!important;letter-spacing:-.5px!important;margin:0!important;color:#261e19!important}
.md-community-subbar{display:flex;align-items:center;gap:7px;padding:4px 16px 12px;background:#fff8e9;border-bottom:1px solid #efe4cc;overflow:auto;scrollbar-width:none}
.md-community-subbar::-webkit-scrollbar{display:none}
.md-pill-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #e2d6bc;background:#fff;color:#261e19;border-radius:999px;padding:7px 13px;font-size:12.5px;font-weight:650;cursor:pointer;white-space:nowrap;flex:0 0 auto;min-height:35px}
.md-pill-btn:hover{background:#fff1e7}
.md-pill-btn.is-active{border-color:#fa5c20;background:#fff1e7;color:#c7420c}
.md-pill-btn.is-clear{padding:7px 10px;color:#7f746c}
.md-community-feed{display:flex;flex-direction:column;background:#fff8e9}
.md-community-post{background:#fff8e9;margin:0!important;padding:14px 16px 12px;border:0!important;border-bottom:6px solid #f4ebd4!important;border-radius:0!important;box-shadow:none!important}
.md-post-author{display:flex;align-items:flex-start;gap:10px;margin-bottom:10px}
.md-post-avatar{position:relative;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border:0;border-radius:50%;overflow:hidden;background:#fa5c20;color:#fff;font-weight:750;font-size:15px;flex:0 0 auto;cursor:pointer}
.md-post-avatar img{width:100%;height:100%;object-fit:cover;display:block}
.md-post-avatar.sm{width:30px;height:30px;font-size:12px}
.md-post-avatar.lg{width:74px;height:74px;font-size:28px}
.md-post-byline{display:grid;gap:2px;flex:1;min-width:0}
.md-byline-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;line-height:1.25}
.md-author-btn{border:0;background:none;padding:0;text-align:left;font-weight:750;font-size:14px;color:#261e19;cursor:pointer}
.md-admin-badge{display:inline-flex;align-items:center;border:1px solid #f3c4b0;background:#fff1e7;color:#c7420c;border-radius:6px;padding:1px 6px;font-size:10.5px;font-weight:700}
.md-post-time{font-size:12px;color:#7f746c}
.md-post-group{border:0;background:none;padding:0;text-align:left;font-size:12px;font-weight:700;color:#c7420c;display:inline-flex;align-items:center;gap:4px;cursor:pointer;width:fit-content}
.md-post-menu{border:0;background:transparent;color:#7f746c;font-size:21px;line-height:1;width:32px;height:32px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}
.md-post-menu:hover{background:#fff1e7}
.md-post-caption{font-size:15px;line-height:1.48;margin:0 0 12px;color:#261e19;overflow-wrap:anywhere;white-space:pre-line}
.md-post-caption strong.md-cap-title{font-weight:750}
.md-more-btn{border:0;background:none;color:#c7420c;font-size:14px;font-weight:650;padding:0;cursor:pointer}
.md-post-media{margin:0 -16px 10px;background:#f4ebd4;overflow:hidden}
.md-post-media img,.md-post-media video{display:block;width:100%;max-height:480px!important;aspect-ratio:4/3.6;object-fit:cover;border-radius:0!important;cursor:pointer}
.md-media-grid{margin:0 -16px 10px;display:grid;gap:2px;background:#f4ebd4}
.md-media-grid.c2{grid-template-columns:1fr 1fr}
.md-media-grid.c3{grid-template-columns:1fr 1fr}
.md-media-grid.c3 img:first-child{grid-column:1/-1;aspect-ratio:16/9}
.md-media-grid.c4{grid-template-columns:1fr 1fr}
.md-media-grid img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;cursor:pointer}
.md-poll-box{margin:4px 0 12px;display:grid;gap:8px}
.md-poll-q{font-size:15px;font-weight:700;color:#261e19;margin:0 0 2px}
.md-poll-opt{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;border:1.5px solid #fa5c20;background:#fff;color:#c7420c;border-radius:12px;padding:11px 14px;font-size:14px;font-weight:600;text-align:left;cursor:pointer;overflow:hidden;min-height:44px}
.md-poll-opt.is-voted{border-color:#eddcc4;color:#261e19}
.md-poll-opt.is-picked{border-color:#fa5c20;font-weight:750;color:#8d2908}
.md-poll-fill{position:absolute;inset:0 auto 0 0;background:#fff1e7;z-index:0;transition:width .25s ease}
.md-poll-opt.is-picked .md-poll-fill{background:#ffdcc9}
.md-poll-opt span{position:relative;z-index:1}
.md-poll-pct{font-size:12.5px;color:#7f746c;font-variant-numeric:tabular-nums;white-space:nowrap}
.md-poll-meta{font-size:12px;color:#7f746c;margin:2px 0 0}
.md-post-stats{display:flex;justify-content:space-between;align-items:center;padding:6px 0 9px;color:#7f746c;font-size:12.5px}
.md-post-stats-like{display:inline-flex;align-items:center;gap:5px;color:#5c5048;font-weight:500}
.md-post-actions{display:flex;align-items:center;border-top:1px solid #efe4cc;padding-top:4px;gap:2px}
.md-post-actions button{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;background:transparent;color:#4a3f38;padding:10px 4px;font-size:13px;font-weight:600;border-radius:10px;cursor:pointer}
.md-post-actions button:hover{background:#fff1e7}
.md-post-actions button.is-liked,.md-post-actions button.is-saved{color:#fa5c20;font-weight:700}
.md-post-actions button.md-icon-action{flex:0 0 40px;padding:10px 4px}
.md-top-comment{margin:8px -16px -12px;padding:12px 16px;border-top:1px solid #efe4cc;background:#fff8e9}
.md-tc-head{display:flex;align-items:flex-start;gap:10px}
.md-tc-body{flex:1;min-width:0}
.md-tc-meta{display:flex;align-items:center;gap:6px;font-size:13px;line-height:1.25}
.md-tc-text{margin:4px 0 6px;font-size:14px;line-height:1.42;color:#261e19;overflow-wrap:anywhere}
.md-tc-actions{display:flex;align-items:center;gap:16px}
.md-tc-actions button{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:3px 0;color:#7f746c;font-size:12.5px;font-weight:600;cursor:pointer}
.md-tc-actions button.is-liked{color:#fa5c20;font-weight:700}
.md-post-comments{padding:10px 0 4px;border-top:1px solid #efe4cc;margin-top:6px;display:grid;gap:10px}
.md-comment-row{display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px solid #f4ebd4}
.md-comment-row.is-reply{margin-left:28px;padding-left:10px;border-left:2px solid #fa5c2055}
.md-comment-body{flex:1;min-width:0;font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}
.md-reply-tag{color:#c7420c;font-weight:700;margin-right:4px}
.md-comment-meta{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-top:4px;font-size:11.5px;color:#7f746c}
.md-comment-meta button{display:inline-flex;align-items:center;gap:3px;border:0;background:none;padding:0;color:#6f645c;font-size:11.5px;font-weight:650;cursor:pointer}
.md-comment-meta button.is-liked{color:#fa5c20}
.md-comment-meta button.md-comment-del{color:#b43a24}
.md-reply-banner{display:flex;align-items:center;justify-content:space-between;background:#fff1e7;color:#c7420c;border-radius:10px;padding:6px 10px;font-size:12px;font-weight:650}
.md-reply-banner button{border:0;background:none;color:#c7420c;font-size:16px;font-weight:700;cursor:pointer;padding:0 4px}
.md-comment-form{display:flex;gap:8px;margin-top:4px;align-items:center}
.md-comment-form input{flex:1;min-width:0;border:1px solid #e2d6bc;border-radius:999px;padding:9px 14px;font:inherit;font-size:13.5px;background:#fff}
.md-comment-form button{border:0;border-radius:999px;background:#fa5c20;color:#fff;padding:9px 16px;font-size:13px;font-weight:700;cursor:pointer}
.md-floating-row{position:fixed;left:0;right:0;bottom:calc(74px + env(safe-area-inset-bottom));z-index:20;display:flex;align-items:center;justify-content:space-between;padding:0 16px;pointer-events:none;width:100%;max-width:none;margin:0;box-sizing:border-box}
.md-float-avatar{pointer-events:auto;position:relative;width:46px;height:46px;border-radius:50%;border:2px solid #fff;background:#fa5c20;color:#fff;font-weight:750;font-size:17px;box-shadow:0 4px 14px #fa5c2040;padding:0;overflow:visible;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.md-float-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}
.md-float-dot{position:absolute;top:-1px;right:-1px;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:#c7420c;color:#fff;border:2px solid #fff;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center}
.md-community-fab{pointer-events:auto;display:inline-flex;align-items:center;gap:8px;border:0;border-radius:16px;background:#fa5c20;color:#fff;padding:13px 18px;box-shadow:0 6px 18px #fa5c2048;font-size:14px;font-weight:750;letter-spacing:-.1px;cursor:pointer;transition:background .15s ease,transform .12s ease}
.md-community-fab:hover,.md-community-fab:active{background:#c7420c}
.md-community-fab:active{transform:scale(.97)}
.md-community-more{display:block;width:calc(100% - 32px);margin:14px auto;border-radius:999px!important;border:1px solid #e2d6bc!important;background:#fff!important;color:#261e19!important;padding:10px 16px;font-weight:650;cursor:pointer}
.md-community-loading{display:flex;align-items:center;justify-content:center;gap:10px;padding:34px 16px;text-align:center;color:#6f645c;font-size:14px;font-weight:550;background:#fff8e9}
@keyframes md-spin{to{transform:rotate(360deg)}}
@keyframes md-shimmer{0%{background-position:-240px 0}100%{background-position:calc(240px + 100%) 0}}
@keyframes md-indeterminate{0%{transform:translateX(-110%)}100%{transform:translateX(360%)}}
.md-spinner{display:inline-block;width:16px;height:16px;border:2.2px solid #f3c4b0;border-top-color:#fa5c20;border-radius:50%;animation:md-spin .65s linear infinite;flex:0 0 auto;box-sizing:border-box}
.md-spinner.is-light{border-color:#ffffff55;border-top-color:#fff}
.md-spinner.is-sm{width:13px;height:13px;border-width:2px}
.md-spinner.is-lg{width:30px;height:30px;border-width:3px}
.md-btn-loading{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;opacity:.92}
.md-top-loader{position:sticky;top:0;left:0;right:0;height:3px;background:#f4ebd4;overflow:hidden;z-index:45}
.md-top-loader[hidden]{display:none}
.md-top-loader::after{content:'';position:absolute;inset:0 auto 0 0;width:34%;border-radius:999px;background:#fa5c20;animation:md-indeterminate 1.05s ease-in-out infinite}
.md-skeleton-card{background:#fff8e9;padding:14px 16px 16px;border-bottom:6px solid #f4ebd4;display:grid;gap:12px}
.md-skel-head{display:flex;align-items:center;gap:10px}
.md-skel-bg{background:linear-gradient(90deg,#f4ebd4 25%,#fff2da 50%,#f4ebd4 75%);background-size:240px 100%;animation:md-shimmer 1.25s linear infinite}
.md-skel-circle{width:40px;height:40px;border-radius:50%;flex:0 0 auto}
.md-skel-circle.lg{width:74px;height:74px}
.md-skel-lines{flex:1;display:grid;gap:7px}
.md-skel-line{height:12px;border-radius:999px}
.md-skel-line.w40{width:40%}
.md-skel-line.w65{width:65%}
.md-skel-line.w85{width:85%}
.md-skel-line.w100{width:100%}
.md-skel-media{height:190px;border-radius:12px;width:100%}
.md-skel-profile{padding:14px 16px 18px;border-bottom:1px solid #efe4cc;display:grid;gap:14px;background:#fff8e9}
@keyframes md-pulse{0%,100%{opacity:1}50%{opacity:.45}}
button.md-nav-loading{animation:md-pulse .9s ease-in-out infinite}
.md-composer-publishing{position:absolute;inset:59px 0 0 0;z-index:8;background:#fff8e9eb;backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box}
.md-composer-publishing[hidden]{display:none}
.md-publishing-card{width:100%;max-width:300px;background:#fff;border:1px solid #efe4cc;border-radius:18px;padding:24px 20px;box-shadow:0 12px 34px #261e191a;display:grid;justify-items:center;gap:10px;text-align:center}
.md-publishing-card strong{font-size:16px;color:#261e19}
.md-publishing-card small{font-size:12.5px;color:#7f746c;line-height:1.4}
.md-publishing-card .md-pub-progress{width:100%;margin-top:4px}
.md-upload-progress-track.is-indeterminate{position:relative}
.md-upload-progress-track.is-indeterminate .md-upload-progress-fill{width:38%!important;position:absolute;left:0;top:0;bottom:0;border-radius:999px;animation:md-indeterminate 1.05s ease-in-out infinite}
.md-avatar-busy-overlay{position:absolute;inset:0;border-radius:50%;background:#1c1f1b78;display:flex;align-items:center;justify-content:center}
.md-avatar-busy-overlay[hidden]{display:none}
.md-composer-submit.is-loading{background:#fa5c20;color:#fff;cursor:wait}
.md-composer-x:disabled,.md-group-picker:disabled,.md-composer-toolbar button:disabled,.md-composer-toolbar label.is-disabled{opacity:.5;pointer-events:none}

/* Full-screen New Post Composer */
.md-composer-screen{position:fixed;inset:0;z-index:950;background:#fff8e9;display:flex;flex-direction:column;color:#261e19;width:100%;max-width:none;margin:0;box-shadow:none}
.md-composer-top{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid #efe4cc;background:#fff8e9}
.md-composer-x{border:0;background:none;font-size:26px;line-height:1;width:36px;height:36px;border-radius:50%;color:#261e19;cursor:pointer}
.md-composer-top h2{flex:1;margin:0;font-size:18px;font-weight:750}
.md-composer-submit{border:0;border-radius:999px;padding:8px 18px;font-size:14px;font-weight:700;background:#efe4cc;color:#9e8f7e;cursor:not-allowed}
.md-composer-submit.is-ready{background:#fa5c20;color:#fff;cursor:pointer}
.md-composer-body{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:14px}
.md-composer-meta{display:flex;align-items:center;gap:10px}
.md-group-picker{display:inline-flex;align-items:center;gap:6px;border:1px solid #e2d6bc;border-radius:999px;background:#fff;color:#261e19;padding:8px 14px;font-size:13.5px;font-weight:650;cursor:pointer}
.md-composer-textarea{width:100%;min-height:150px;flex:1;border:0;outline:0;resize:none;font:inherit;font-size:17px;line-height:1.5;color:#261e19;background:transparent;padding:4px 0}
.md-composer-textarea::placeholder{color:#9e9286}
.md-poll-builder{border:1px solid #f0d7c4;background:#fff;border-radius:14px;padding:12px;display:grid;gap:8px}
.md-poll-builder-head{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;color:#c7420c}
.md-poll-builder input{width:100%;border:1px solid #e2d6bc;background:#fffdfa;border-radius:10px;padding:10px 12px;font:inherit;font-size:14px;box-sizing:border-box}
.md-media-preview-strip{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
.md-media-preview{position:relative;border:1px solid #efe4cc;border-radius:12px;overflow:hidden;background:#fff}
.md-media-preview img,.md-media-preview video{display:block;width:100%;height:140px;object-fit:cover;background:#181818}
.md-media-preview.single img,.md-media-preview.single video{height:auto;max-height:260px}
.md-media-preview-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;font-size:11px;color:#6f645c;background:#fff}
.md-media-preview-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md-media-remove{border:1px solid #e2d6bc;background:#fff;color:#b43a24;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:700;cursor:pointer}
.md-upload-progress-track{height:7px;border-radius:999px;background:#efe4cc;overflow:hidden}
.md-upload-progress-fill{height:100%;width:0;background:#fa5c20;transition:width .15s linear}
.md-upload-progress-text{font-size:12px;color:#c7420c;margin:5px 0 0;text-align:right;font-variant-numeric:tabular-nums}
.md-composer-toolbar{display:flex;align-items:center;gap:8px;padding:12px 16px calc(14px + env(safe-area-inset-bottom));border-top:1px solid #efe4cc;background:#fff8e9;overflow:auto}
.md-composer-toolbar .md-pill-btn{border-color:#e2d6bc;color:#261e19}

/* Profile Page */
.md-profile-top{display:flex;align-items:center;justify-content:space-between;padding:10px 10px 6px;background:#fff8e9}
.md-icon-btn{border:0;background:none;color:#261e19;width:40px;height:40px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font-size:22px}
.md-icon-btn:hover{background:#fff1e7}
.md-profile-hero{padding:6px 16px 14px}
.md-profile-row{display:flex;align-items:flex-start;gap:14px}
.md-avatar-wrap{position:relative;flex:0 0 auto}
.md-avatar-plus{position:absolute;right:0;bottom:0;width:26px;height:26px;border-radius:50%;border:2px solid #fff;background:#fa5c20;color:#fff;font-size:18px;font-weight:700;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.md-profile-info{flex:1;min-width:0;padding-top:4px}
.md-profile-name-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.md-profile-name-row h1{margin:0;font-size:21px;font-weight:800;color:#261e19}
.md-points-pill{display:inline-flex;align-items:center;gap:5px;border:0;border-radius:8px;background:#fff1e7;color:#c7420c;padding:5px 9px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap}
.md-points-bar{height:6px;border-radius:999px;background:#efe4cc;overflow:hidden;margin-top:12px}
.md-points-fill{height:100%;background:#fa5c20;border-radius:999px;transition:width .3s ease}
.md-profile-stats{display:flex;gap:18px;margin:14px 0 12px;font-size:13px;color:#7f746c}
.md-profile-stats button{border:0;background:none;padding:0;text-align:left;color:#7f746c;font-size:13px;cursor:pointer}
.md-profile-stats b{display:block;font-size:15px;color:#261e19;font-weight:800}
.md-profile-bio{font-size:14px;color:#4a3f38;line-height:1.45;margin:0 0 12px}
.md-profile-btns{display:flex;gap:8px;flex-wrap:wrap}
.md-profile-tabs{display:grid;grid-template-columns:1fr 1fr 1fr;border-bottom:1px solid #efe4cc;margin-top:4px;background:#fff8e9}
.md-profile-tab{border:0;background:none;padding:12px 6px;font-size:13.5px;font-weight:650;color:#7f746c;border-bottom:2.5px solid transparent;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px}
.md-profile-tab.is-active{color:#fa5c20;border-bottom-color:#fa5c20}
.md-tab-badge{display:inline-flex;align-items:center;justify-content:center;min-width:17px;height:17px;padding:0 5px;border-radius:999px;background:#fa5c20;color:#fff;font-size:10px;font-weight:800}
.md-profile-empty{padding:44px 24px;text-align:center;display:grid;justify-items:center;gap:12px}
.md-profile-empty p{margin:0 0 6px;color:#6f645c;font-size:15px;font-weight:500}
.md-profile-empty .md-pill-btn{min-width:150px;justify-content:center;padding:10px 18px}
.md-notif-list{background:#fff8e9}
.md-notif-item{width:100%;display:flex;align-items:flex-start;gap:12px;border:0;border-bottom:1px solid #efe4cc;background:#fff8e9;padding:13px 16px;text-align:left;color:#261e19;cursor:pointer}
.md-notif-item.is-unread{background:#fff1e7;box-shadow:inset 3px 0 0 #fa5c20}
.md-notif-body{flex:1;min-width:0;font-size:13.5px;line-height:1.45}
.md-notif-body small{display:block;color:#7f746c;font-size:11.5px;margin-top:3px}
.md-notif-dot{width:8px;height:8px;border-radius:50%;background:#fa5c20;margin-top:6px;flex:0 0 auto}
.md-comment-history-item{width:100%;display:block;border:0;border-bottom:1px solid #efe4cc;background:#fff8e9;padding:13px 16px;text-align:left;color:#261e19;cursor:pointer}
.md-comment-history-item small{display:block;color:#c7420c;font-size:12px;font-weight:650;margin-bottom:4px}
.md-comment-history-item p{margin:0;font-size:14px;line-height:1.45}
.md-comment-history-item span{display:block;font-size:11.5px;color:#7f746c;margin-top:5px}

/* Recipe tags & share button */
.md-recipe-tag{margin:6px 0 12px;background:#fff;border:1px solid #efe4cc;border-radius:14px;overflow:hidden;box-shadow:0 2px 8px #261e190a}
.md-recipe-tag-top{display:flex;align-items:center;gap:11px;padding:10px}
.md-recipe-thumb{width:58px;height:58px;border-radius:10px;object-fit:cover;background:#f4ebd4;flex:0 0 auto;display:block}
.md-recipe-tag-info{flex:1;min-width:0}
.md-recipe-tag-kicker{font-size:10px;font-weight:750;text-transform:uppercase;letter-spacing:.4px;color:#fa5c20;display:block;margin-bottom:2px}
.md-recipe-tag-info b{display:block;font-size:14px;line-height:1.25;color:#261e19;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md-recipe-tag-info small{display:block;font-size:12px;color:#7f746c;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md-recipe-tag-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 10px 10px}
.md-recipe-tag-actions button{min-height:36px;border-radius:10px;font-size:12.5px;font-weight:700;cursor:pointer;border:1px solid #e2d6bc;background:#fff8e9;color:#261e19}
.md-recipe-tag-actions button.is-primary{background:#fa5c20;border-color:#fa5c20;color:#fff}
.md-recipe-picker-list{display:grid;gap:7px;max-height:52vh;overflow:auto;margin-top:10px}
.md-recipe-picker-row{display:flex;align-items:center;gap:10px;width:100%;border:1px solid #efe4cc;background:#fff;border-radius:12px;padding:8px;text-align:left;cursor:pointer;color:#261e19}
.md-recipe-picker-row:hover{background:#fff8e9;border-color:#fa5c20}
.md-recipe-picker-row img{width:46px;height:46px;border-radius:9px;object-fit:cover;background:#f4ebd4;flex:0 0 auto}
.md-recipe-picker-row b{display:block;font-size:13.5px;line-height:1.25}
.md-recipe-picker-row small{display:block;font-size:11.5px;color:#7f746c;margin-top:2px}
.md-share-cooked-btn{display:inline-flex;align-items:center;gap:5px;margin-left:6px;border:1px solid #fa5c2044;background:#fff1e7;color:#c7420c;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;min-height:32px}
.md-recipe-share-bar{margin:12px 0;display:flex}
.md-recipe-share-bar button{width:100%;justify-content:center;min-height:42px;border-radius:14px;border:1px solid #fa5c2055;background:#fff1e7;color:#c7420c;font-weight:750;font-size:14px;display:inline-flex;align-items:center;gap:8px;cursor:pointer}

/* Avatar uploader inside Edit Profile */
.md-avatar-upload-row{display:flex;align-items:center;gap:12px;margin-bottom:4px}
.md-avatar-upload-row label{cursor:pointer}

/* Error, Sheets, Search, Lightbox */
#toast{z-index:1200!important}
.md-comp-error{background:#fdecea;border:1px solid #f2c0ba;color:#9f2718;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.45}
.md-sr-file{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none}
@keyframes md-fade-in{from{opacity:0}to{opacity:1}}
@keyframes md-sheet-in{from{transform:translateY(26px);opacity:.7}to{transform:translateY(0);opacity:1}}
.md-sheet-backdrop{position:fixed;inset:0;z-index:1000;background:#1c17135c;display:flex;align-items:flex-end;justify-content:center;animation:md-fade-in .18s ease-out}
.md-sheet{width:100%;max-width:500px;background:#fffaf1;border-radius:26px 26px 0 0;padding:10px 16px calc(20px + env(safe-area-inset-bottom));box-shadow:0 -12px 42px #1c171326;color:#261e19;max-height:86vh;overflow:auto;box-sizing:border-box;animation:md-sheet-in .24s cubic-bezier(.22,1,.36,1)}
.md-sheet-handle{width:38px;height:4px;border-radius:999px;background:#dfd3bf;margin:0 auto 12px}
.md-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px;padding:0 2px}
.md-sheet h3{margin:0;font-size:16.5px;font-weight:750;letter-spacing:-.2px;color:#261e19}
.md-sheet-close{width:30px;height:30px;border:0;border-radius:50%;background:#f2e9da;color:#5f534a;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto;transition:background .12s ease}
.md-sheet-close:active{background:#e7dac4;transform:scale(.94)}
.md-sheet p{margin:0 0 12px;font-size:13.5px;line-height:1.5;color:#6f645c;padding:0 2px}
.md-sheet input,.md-sheet textarea{width:100%;border:1px solid #e3d7c3;border-radius:14px;padding:11px 14px;font:inherit;font-size:14.5px;box-sizing:border-box;background:#fff;color:#261e19;outline:0;transition:border-color .15s ease,box-shadow .15s ease}
.md-sheet input:focus,.md-sheet textarea:focus{border-color:#fa5c20;box-shadow:0 0 0 3px #fa5c201a}
.md-sheet textarea{min-height:96px;resize:vertical}
.md-sheet-counter{font-size:11px;color:#86796e;text-align:right;margin:5px 2px 10px}
.md-sheet-reasons{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px}
.md-sheet-reason{border:1px solid #e3d7c3;background:#fff;color:#4a3f38;border-radius:999px;padding:7px 13px;font-size:12.5px;font-weight:650;cursor:pointer;transition:all .14s ease}
.md-sheet-reason.is-selected{background:#fa5c20;border-color:#fa5c20;color:#fff;box-shadow:0 3px 10px #fa5c2033}
.md-sheet-sec-label{font-size:11px;font-weight:750;letter-spacing:.6px;text-transform:uppercase;color:#938477;margin:14px 4px 7px}
.md-sheet-menu{display:grid;gap:10px}
.md-sheet-group{background:#fff;border:1px solid #efe6d6;border-radius:18px;overflow:hidden;box-shadow:0 1px 3px #261e1908}
.md-sheet-menu .md-menu-opt{display:flex;align-items:center;gap:12px;width:100%;border:0;border-bottom:1px solid #f4ece0;background:#fff;color:#261e19;border-radius:0;padding:13px 14px;font-size:14.5px;font-weight:600;cursor:pointer;text-align:left;text-decoration:none;box-sizing:border-box;transition:background .12s ease}
.md-sheet-group .md-menu-opt:last-child,.md-sheet-menu>.md-menu-opt:last-child{border-bottom:0}
.md-sheet-menu .md-menu-opt:active{background:#faf3e7}
.md-sheet-menu .md-menu-opt.is-active{background:#fff5ee;color:#c7420c}
.md-sheet-menu .md-menu-opt.is-danger{color:#c03925}
.md-sheet-menu .md-menu-opt.is-danger:active{background:#fdf1ef}
.md-menu-ico{width:36px;height:36px;border-radius:11px;background:#f7f0e4;color:#3d322b;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;font-size:17px}
.md-menu-opt.is-active .md-menu-ico{background:#ffe5d6;color:#c7420c}
.md-menu-opt.is-danger .md-menu-ico{background:#fdeee9;color:#c03925}
.md-menu-ico.is-wa{background:#e7f6ec;color:#1d8a4b}
.md-menu-main{flex:1;min-width:0;display:grid;gap:1px}
.md-menu-main b{font-size:14.5px;font-weight:620;line-height:1.25}
.md-menu-main small{color:#86796e;font-size:12px;font-weight:500;line-height:1.3;margin:0}
.md-menu-trail{color:#b7a898;display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;font-size:12.5px;font-weight:650}
.md-menu-opt.is-active .md-menu-trail{color:#fa5c20}
.md-menu-pts{background:#fff1e7;color:#c7420c;padding:4px 9px;border-radius:999px;font-size:12.5px;font-weight:750;font-variant-numeric:tabular-nums}
.md-sheet-actions{display:flex;gap:10px;margin-top:16px}
.md-sheet-actions button{flex:1;min-height:46px;border-radius:14px;border:0;background:#f2e9da;color:#3d322b;font-size:14.5px;font-weight:700;cursor:pointer;transition:transform .1s ease,background .12s ease}
.md-sheet-actions button:active{transform:scale(.98)}
.md-sheet-actions button.is-primary{background:#fa5c20;color:#fff;box-shadow:0 4px 14px #fa5c2038}
.md-sheet-actions button.is-danger{background:#c03925;color:#fff;box-shadow:0 4px 14px #c039252e}
.md-sheet-cancel-row{width:100%;min-height:44px;margin-top:10px;border:0;border-radius:14px;background:#f2e9da;color:#4a3f38;font-size:14.5px;font-weight:700;cursor:pointer;transition:background .12s ease}
.md-sheet-cancel-row:active{background:#e7dac4}
.md-sheet.is-minimal{padding:10px 20px calc(22px + env(safe-area-inset-bottom))}
.md-sheet.is-minimal .md-sheet-handle{margin-bottom:10px}
.md-action-list{display:flex;flex-direction:column}
.md-action-row{display:flex;align-items:center;gap:15px;width:100%;border:0;background:transparent;color:#261e19;padding:14px 2px;font:inherit;font-size:15.5px;font-weight:580;letter-spacing:-.1px;text-align:left;text-decoration:none;cursor:pointer;border-radius:10px;transition:background .12s ease}
.md-action-row svg{width:21px;height:21px;flex:0 0 auto;color:#2c241e}
.md-action-row:active{background:#f3ebdc}
.md-action-row.is-danger{color:#d12c49}
.md-action-row.is-danger svg{color:#d12c49}
.md-action-row.is-danger:active{background:#fceef1}
.md-action-row .md-action-trail{margin-left:auto;display:inline-flex;align-items:center}
.md-action-sep{height:1px;background:#efe6d6;margin:4px 2px}
.md-user-row{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #f4ebd4}
.md-user-row:last-child{border-bottom:0}
.md-user-row-info{flex:1;min-width:0;cursor:pointer}
.md-user-row-info b{display:block;font-size:14px;color:#261e19}
.md-user-row-info small{display:block;font-size:12px;color:#7f746c}
.md-mod-card{background:#fff8e9;border-bottom:6px solid #f4ebd4;padding:14px 16px;display:grid;gap:10px}
.md-mod-preview{background:#fff;border:1px solid #efe4cc;border-radius:12px;padding:10px;display:grid;gap:8px}
.md-mod-preview-head{display:flex;align-items:center;gap:8px;font-size:12.5px}
.md-mod-preview-head small{color:#7f746c;display:block;font-size:11px}
.md-mod-preview img,.md-mod-preview video{width:100%;max-height:220px;object-fit:cover;border-radius:8px;background:#181818}
.md-mod-preview p{margin:0;font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}
.md-mod-missing{font-size:12.5px;color:#7f746c;font-style:italic;margin:0}
.md-empty-card{margin:16px;background:#fff1e7;border:1px solid #f5d2be;border-radius:16px;padding:22px;text-align:center}
.md-empty-card p{color:#6f645c;margin:6px 0 0;font-size:13.5px}
.md-lightbox{position:fixed;inset:0;z-index:1100;background:#14100ef2;display:flex;align-items:center;justify-content:center;padding:16px;touch-action:pan-y}
.md-lightbox img{max-width:100%;max-height:88vh;border-radius:12px;object-fit:contain;user-select:none}
.md-lightbox button{position:absolute;width:42px;height:42px;border-radius:50%;border:0;background:#ffffff24;color:#fff;font-size:26px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.md-lightbox .md-lb-close{top:16px;right:16px}
.md-lightbox .md-lb-prev{left:12px;top:50%;transform:translateY(-50%);font-size:30px}
.md-lightbox .md-lb-next{right:12px;top:50%;transform:translateY(-50%);font-size:30px}
.md-lb-count{position:absolute;top:22px;left:50%;transform:translateX(-50%);background:#00000070;color:#fff;padding:5px 12px;border-radius:999px;font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums}
.md-draft-banner{display:inline-flex;align-items:center;gap:8px;margin-left:auto;background:#fff1e7;color:#c7420c;border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:700}
.md-draft-banner button{border:0;background:none;color:#9f2718;font:inherit;font-weight:800;cursor:pointer;padding:0;text-decoration:underline}
.md-pin-badge{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:750;color:#c7420c;background:#fff1e7;border-radius:999px;padding:2px 9px;margin:0 0 8px}
.md-post-media,.md-media-grid{position:relative}
@keyframes md-heart-pop{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}25%{transform:translate(-50%,-50%) scale(1.18);opacity:.96}60%{transform:translate(-50%,-50%) scale(1);opacity:.92}100%{transform:translate(-50%,-50%) scale(1.3);opacity:0}}
.md-heart-burst{position:absolute;left:50%;top:50%;width:84px;height:84px;pointer-events:none;z-index:4;color:#fff;filter:drop-shadow(0 6px 18px #00000055);animation:md-heart-pop .72s cubic-bezier(.18,.89,.32,1.28) forwards}
.md-ptr{display:flex;align-items:center;justify-content:center;gap:8px;height:0;overflow:hidden;color:#c7420c;font-size:12.5px;font-weight:700;background:#fff8e9;transition:height .18s ease}
.md-ptr.is-active{height:44px}
.md-poll-opt:disabled{opacity:.7;cursor:default}
.md-admin-tabs{display:flex;gap:6px;padding:6px 16px 12px;overflow:auto;scrollbar-width:none;border-bottom:1px solid #efe4cc;background:#fff8e9}
.md-admin-tabs::-webkit-scrollbar{display:none}
.md-admin-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:14px 16px}
.md-stat-card{background:#fff;border:1px solid #efe4cc;border-radius:16px;padding:14px;display:grid;gap:3px}
.md-stat-card b{font-size:24px;font-weight:800;color:#261e19;font-variant-numeric:tabular-nums;line-height:1.1}
.md-stat-card span{font-size:12px;font-weight:650;color:#7f746c}
.md-stat-card.is-alert{background:#fff1e7;border-color:#f3c4b0}
.md-stat-card.is-alert b{color:#c7420c}
.md-admin-box{margin:0 16px 14px;background:#fff;border:1px solid #efe4cc;border-radius:16px;padding:14px;display:grid;gap:10px}
.md-admin-box h4{margin:0;font-size:13.5px;font-weight:800;color:#261e19}
.md-admin-group-row{display:flex;align-items:center;gap:10px;font-size:13px}
.md-admin-group-row .md-gbar{flex:1;height:7px;border-radius:999px;background:#f4ebd4;overflow:hidden}
.md-admin-group-row .md-gbar i{display:block;height:100%;background:#fa5c20;border-radius:999px}
.md-audit-row{padding:12px 16px;border-bottom:1px solid #efe4cc;background:#fff8e9;display:grid;gap:2px;font-size:13.5px}
.md-audit-row b{color:#261e19;font-weight:700}
.md-audit-row small{color:#7f746c;font-size:11.5px}
.md-mute-badge{display:inline-flex;align-items:center;border-radius:999px;padding:2px 8px;font-size:10.5px;font-weight:750;background:#fdecea;color:#b43a24}
.md-locked-banner{background:#f4ebd4;color:#6f645c;border-radius:12px;padding:10px 12px;font-size:12.5px;font-weight:650;text-align:center}
.md-admin-user-card{padding:12px 16px;border-bottom:1px solid #efe4cc;background:#fff8e9;display:grid;gap:8px}
.md-admin-user-top{display:flex;align-items:center;gap:10px}
.md-admin-user-acts{display:flex;flex-wrap:wrap;gap:7px}
.md-admin-user-acts button{min-height:32px;padding:5px 12px;font-size:12px}
.md-admin-search{padding:12px 16px 6px}
.md-admin-search input{width:100%;border:1px solid #e2d6bc;border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;background:#fff;box-sizing:border-box}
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
      if (!button.querySelector('svg') || button.textContent.trim() !== 'Community') button.innerHTML = COMMUNITY_BTN_HTML;
    };
    ensureCommunityButton();
    new MutationObserver(() => ensureCommunityButton()).observe(button, {childList: true, subtree: true, characterData: true});

    let csrf = '', busy = false, feedLoading = false, posts = [], nextCursor = null;
    let currentUser = null, isAdmin = false, openReportsCount = 0, unreadCount = 0, sessionReady = false;
    let meInfo = {displayName: 'Mealday cook', avatarUrl: '', points: 0, nextMilestone: 200};
    let groups = DEFAULT_GROUPS;
    let activeGroup = 'all', activeQuery = '', feedSort = 'latest';
    let currentView = {name: 'home', id: null, tab: 'posts'};
    let previewObjectUrls = [];
    const postCache = new Map();
    const feedCache = new Map();
    const profileCache = new Map();
    const expandedCaptions = new Set();
    const viewedPosts = new Set();
    const replyTargets = new Map();
    const commentCursors = new Map();
    const commentCache = new Map();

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
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({at: Date.now(), isAdmin, unreadCount, meInfo, groups, posts: posts.slice(0, 20), nextCursor})); } catch {}
    };
    const hydrated = readSessionCache();
    if (hydrated) {
      isAdmin = !!hydrated.isAdmin;
      unreadCount = Number(hydrated.unreadCount) || 0;
      if (hydrated.meInfo) meInfo = {...meInfo, ...hydrated.meInfo};
      if (Array.isArray(hydrated.groups) && hydrated.groups.length) groups = hydrated.groups;
      posts = hydrated.posts;
      nextCursor = hydrated.nextCursor || null;
      feedCache.set('all::latest', {posts, next: nextCursor, at: hydrated.at});
    }

    const feedKey = () => `${activeGroup}:${activeQuery}:${feedSort}`;
    const setCommunityHash = (sub = '') => {
      const target = sub ? '#community/' + sub : '#community';
      if (location.hash !== target) { try { history.replaceState(null, '', target); } catch {} }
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
    const revokePreviews = () => {
      for (const u of previewObjectUrls) { try { URL.revokeObjectURL(u); } catch {} }
      previewObjectUrls = [];
    };

    const refreshCsrf = async () => {
      try {
        const res = await fetch('/api/account', {credentials: 'same-origin', cache: 'no-store'});
        if (!res.ok) return null;
        const acct = await res.json();
        csrf = acct.csrf || '';
        currentUser = acct.user?.id || null;
        return acct;
      } catch { return null; }
    };

    const api = async (path, options = {}, retried = false) => {
      const isWrite = options.method && options.method !== 'GET';
      if (isWrite && !csrf) await refreshCsrf();
      const headers = {'Content-Type': 'application/json', ...(options.headers || {})};
      if (isWrite && csrf) headers['x-csrf-token'] = csrf;
      const response = await fetch(path, {...options, headers, credentials: 'same-origin', cache: isWrite ? 'no-store' : options.cache});
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 403 && isWrite && !retried && /session verification failed/i.test(data.error || '')) {
          const acct = await refreshCsrf();
          if (acct?.user && acct.csrf) return api(path, options, true);
          if (acct && !acct.user) { showSignInGate(); throw Error('Your session expired. Please sign in again.'); }
        }
        throw Error(data.error || 'Something went wrong.');
      }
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

    const loadingHtml = (label = 'Loading…') =>
      `<div class="md-community-loading" role="status" aria-live="polite"><span class="md-spinner" aria-hidden="true"></span><span>${esc(label)}</span></div>`;

    const skeletonFeedHtml = (count = 2) => Array.from({length: count}, (_, i) =>
      `<div class="md-skeleton-card" aria-hidden="true">`
      + `<div class="md-skel-head"><div class="md-skel-circle md-skel-bg"></div><div class="md-skel-lines"><div class="md-skel-line w40 md-skel-bg"></div><div class="md-skel-line w65 md-skel-bg" style="height:9px"></div></div></div>`
      + `<div class="md-skel-line w100 md-skel-bg"></div><div class="md-skel-line w85 md-skel-bg"></div>`
      + (i === 0 ? `<div class="md-skel-media md-skel-bg"></div>` : '')
      + `</div>`
    ).join('');

    const skeletonProfileHtml = () =>
      `<div class="md-skel-profile" aria-hidden="true">`
      + `<div class="md-skel-head" style="gap:14px"><div class="md-skel-circle lg md-skel-bg"></div><div class="md-skel-lines"><div class="md-skel-line w65 md-skel-bg" style="height:18px"></div><div class="md-skel-line w100 md-skel-bg" style="height:8px"></div><div class="md-skel-line w85 md-skel-bg"></div></div></div>`
      + `<div class="md-skel-line w40 md-skel-bg" style="height:30px;border-radius:999px"></div>`
      + `</div>` + skeletonFeedHtml(1);

    const setBtnBusy = (btn, isBusy, label = '', light = true) => {
      if (!btn) return;
      if (isBusy) {
        if (btn._mdOrigHtml === undefined) btn._mdOrigHtml = btn.innerHTML;
        btn.disabled = true;
        btn.classList.add('md-btn-loading');
        const text = label || btn.textContent.trim() || 'Working…';
        btn.innerHTML = `<span class="md-spinner is-sm${light ? ' is-light' : ''}" aria-hidden="true"></span><span>${esc(text)}</span>`;
      } else {
        if (btn._mdOrigHtml !== undefined) { btn.innerHTML = btn._mdOrigHtml; delete btn._mdOrigHtml; }
        btn.disabled = false;
        btn.classList.remove('md-btn-loading');
      }
    };

    const setTopLoader = active => {
      const bar = screen.querySelector('#md-top-loader');
      if (bar) bar.hidden = !active;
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

    const openLightbox = (srcOrList, startIdx = 0) => {
      const list = (Array.isArray(srcOrList) ? srcOrList : [srcOrList]).filter(Boolean);
      if (!list.length) return;
      let idx = Math.max(0, Math.min(list.length - 1, startIdx));
      const el = document.createElement('div');
      el.className = 'md-lightbox';
      el.innerHTML = `<button type="button" class="md-lb-close" aria-label="Close image">×</button>`
        + (list.length > 1 ? `<span class="md-lb-count">${idx + 1} / ${list.length}</span><button type="button" class="md-lb-prev" aria-label="Previous image">‹</button><button type="button" class="md-lb-next" aria-label="Next image">›</button>` : '')
        + `<img src="${esc(list[idx])}" alt="Post image">`;
      const img = el.querySelector('img');
      const countEl = el.querySelector('.md-lb-count');
      const showAt = next => {
        idx = (next + list.length) % list.length;
        img.src = list[idx];
        if (countEl) countEl.textContent = `${idx + 1} / ${list.length}`;
      };
      const close = () => { document.removeEventListener('keydown', onKey); el.remove(); };
      const onKey = e => {
        if (e.key === 'Escape') close();
        else if (list.length > 1 && e.key === 'ArrowRight') showAt(idx + 1);
        else if (list.length > 1 && e.key === 'ArrowLeft') showAt(idx - 1);
      };
      let touchX = null;
      el.addEventListener('touchstart', e => { touchX = e.touches?.[0]?.clientX ?? null; }, {passive: true});
      el.addEventListener('touchend', e => {
        if (touchX === null || list.length < 2) return;
        const endX = e.changedTouches?.[0]?.clientX ?? touchX;
        const dx = endX - touchX; touchX = null;
        if (Math.abs(dx) > 45) showAt(idx + (dx < 0 ? 1 : -1));
      }, {passive: true});
      el.onclick = e => {
        if (e.target === el || e.target.classList.contains('md-lb-close')) close();
        else if (e.target.classList.contains('md-lb-prev')) showAt(idx - 1);
        else if (e.target.classList.contains('md-lb-next')) showAt(idx + 1);
      };
      document.addEventListener('keydown', onKey);
      document.body.appendChild(el);
    };

    // --- Reusable Bottom Sheet ---
    let activeSheet = null;
    const closeSheet = () => {
      if (!activeSheet) return;
      document.removeEventListener('keydown', activeSheet.onKey);
      activeSheet.el.remove();
      activeSheet = null;
    };
    const menuRowHtml = ({icon = '', iconClass = '', label, sub = '', trail = '', attrs = '', danger = false, active = false, tag = 'button', href = ''}) => {
      const cls = `md-menu-opt${danger ? ' is-danger' : ''}${active ? ' is-active' : ''}`;
      const inner = `${icon ? `<span class="md-menu-ico${iconClass ? ' ' + iconClass : ''}" aria-hidden="true">${icon}</span>` : ''}<span class="md-menu-main"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span>${trail ? `<span class="md-menu-trail">${trail}</span>` : ''}`;
      if (tag === 'a') return `<a class="${cls}" href="${href}" ${attrs}>${inner}</a>`;
      if (tag === 'div') return `<div class="${cls}" ${attrs}>${inner}</div>`;
      return `<button type="button" class="${cls}" ${attrs}>${inner}</button>`;
    };

    const actionRowHtml = ({icon = '', label, trail = '', attrs = '', danger = false, tag = 'button', href = ''}) => {
      const cls = `md-action-row${danger ? ' is-danger' : ''}`;
      const inner = `${icon}<span>${label}</span>${trail ? `<span class="md-action-trail">${trail}</span>` : ''}`;
      if (tag === 'a') return `<a class="${cls}" href="${href}" ${attrs}>${inner}</a>`;
      return `<button type="button" class="${cls}" ${attrs}>${inner}</button>`;
    };

    const openSheet = ({title = '', bodyHtml, minimal = false, onMount}) => {
      closeSheet();
      const backdrop = document.createElement('div');
      backdrop.className = 'md-sheet-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      const head = minimal || !title ? '' : `<div class="md-sheet-head"><h3>${esc(title)}</h3><button type="button" class="md-sheet-close" data-sheet-x aria-label="Close">${ICONS.close}</button></div>`;
      backdrop.innerHTML = `<div class="md-sheet${minimal ? ' is-minimal' : ''}"><div class="md-sheet-handle"></div>${head}${bodyHtml}</div>`;
      const onKey = e => { if (e.key === 'Escape') closeSheet(); };
      backdrop.addEventListener('click', e => { if (e.target === backdrop) closeSheet(); });
      backdrop.querySelector('[data-sheet-x]')?.addEventListener('click', closeSheet);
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
            setBtnBusy(btn, true, danger ? 'Deleting…' : 'Working…', true);
            try { await onConfirm(); close(); }
            catch (err) { setBtnBusy(btn, false); toast(err.message); }
          };
        }
      });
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
          if (Math.max(w, h) > maxSide) { const s = maxSide / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
          const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d'); if (!ctx) { URL.revokeObjectURL(url); return resolve(file); }
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob(blob => {
            URL.revokeObjectURL(url);
            if (!blob || blob.size >= file.size) return resolve(file);
            const name = (file.name || 'dish').replace(/\.[^.]+$/, '') + '.jpg';
            try { resolve(new File([blob], name, {type: 'image/jpeg'})); } catch { resolve(blob); }
          }, 'image/jpeg', 0.85);
        } catch { URL.revokeObjectURL(url); resolve(file); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });

    const uploadToCloudinary = (signed, file, onProgress) => new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('file', file); form.append('api_key', signed.apiKey); form.append('timestamp', String(signed.timestamp));
      form.append('folder', signed.folder); form.append('signature', signed.signature);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', 'https://api.cloudinary.com/v1_1/' + encodeURIComponent(signed.cloudName) + '/' + signed.resourceType + '/upload');
      xhr.timeout = 90000;
      xhr.upload.addEventListener('progress', e => { if (e.lengthComputable && onProgress) onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100))); });
      xhr.addEventListener('load', () => {
        let data = {}; try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) { if (onProgress) onProgress(100); resolve(data); }
        else reject(Error(data.error?.message || ('Media upload failed (HTTP ' + xhr.status + ').')));
      });
      xhr.addEventListener('timeout', () => reject(Error('Upload timed out. Check your connection and try again.')));
      xhr.addEventListener('error', () => reject(Error('Network error while uploading media.')));
      xhr.addEventListener('abort', () => reject(Error('Upload cancelled.')));
      xhr.send(form);
    });

    const openShareSheet = post => {
      const shareUrl = location.origin + '/#community/post/' + encodeURIComponent(post._id);
      if (navigator.share) {
        navigator.share({title: 'Mealday Community', text: post.caption?.slice(0, 120) || 'Check this dish on Mealday', url: shareUrl}).catch(() => {});
        return;
      }
      openSheet({
        minimal: true,
        bodyHtml: `<div class="md-action-list">
          ${actionRowHtml({icon: ICONS.link, label: 'Copy link', attrs: 'id="md-share-copy"'})}
        </div>`,
        onMount: (sheet, close) => {
          sheet.querySelector('#md-share-copy').onclick = async () => {
            try { await navigator.clipboard.writeText(shareUrl); toast('Link copied!'); }
            catch { toast(shareUrl); }
            close();
          };
        }
      });
    };

    const openSearchSheet = () => {
      let timer = null, seq = 0;
      openSheet({
        title: 'Search Community',
        bodyHtml: `<input id="md-global-search" type="search" placeholder="Search dishes, posts, or cooks…" value="${esc(activeQuery)}" autocomplete="off">
          <div class="md-sheet-actions" style="margin-top:10px"><button type="button" class="is-primary" id="md-search-posts-btn">Filter feed</button>${activeQuery ? '<button type="button" id="md-search-clear-btn">Clear</button>' : ''}</div>
          <h3 style="font-size:14px;margin:16px 0 6px;color:#7f746c">Cooks</h3>
          <div id="md-search-users"><p style="font-size:13px;color:#7f746c">Type a name to find cooks.</p></div>`,
        onMount: (sheet, close) => {
          const input = sheet.querySelector('#md-global-search');
          const usersEl = sheet.querySelector('#md-search-users');
          const searchUsers = async q => {
            const id = ++seq;
            if (!q) { usersEl.innerHTML = '<p style="font-size:13px;color:#7f746c">Type a name to find cooks.</p>'; return; }
            usersEl.innerHTML = loadingHtml('Searching…');
            try {
              const data = await api('/api/community/search/users?q=' + encodeURIComponent(q));
              if (id !== seq) return;
              const rows = data.users || [];
              usersEl.innerHTML = rows.length
                ? rows.map(u => `<div class="md-user-row"><span class="md-post-avatar sm">${avatarContent(u.displayName, u.avatarUrl)}</span><div class="md-user-row-info" data-jump-user="${esc(u._id)}"><b>${esc(u.displayName)}</b><small>@${esc(u.username)}</small></div></div>`).join('')
                : '<p style="font-size:13px;color:#7f746c">No cooks matched.</p>';
              usersEl.querySelectorAll('[data-jump-user]').forEach(el => {
                el.onclick = () => { close(); showProfile(el.dataset.jumpUser, 'posts'); };
              });
            } catch {}
          };
          input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => searchUsers(input.value.trim()), 220); });
          sheet.querySelector('#md-search-posts-btn').onclick = () => { activeQuery = input.value.trim(); close(); render(); };
          sheet.querySelector('#md-search-clear-btn')?.addEventListener('click', () => { activeQuery = ''; close(); render(); });
          if (activeQuery) searchUsers(activeQuery);
          input.focus();
        }
      });
    };

    const openBlockedUsersSheet = () => {
      openSheet({
        title: 'Blocked cooks',
        bodyHtml: `<div id="md-blocked-list">${loadingHtml('Loading…')}</div>`,
        onMount: async sheet => {
          const box = sheet.querySelector('#md-blocked-list');
          const load = async () => {
            try {
              const data = await api('/api/community/blocks');
              const rows = data.users || [];
              box.innerHTML = rows.length
                ? rows.map(u => `<div class="md-user-row"><span class="md-post-avatar sm">${avatarContent(u.displayName, u.avatarUrl)}</span><div class="md-user-row-info"><b>${esc(u.displayName)}</b><small>@${esc(u.username)}</small></div><button type="button" class="md-pill-btn" data-unblock="${esc(u._id)}">Unblock</button></div>`).join('')
                : '<p style="font-size:13px;color:#7f746c">You have not blocked anyone.</p>';
              box.querySelectorAll('[data-unblock]').forEach(btn => {
                btn.onclick = async () => {
                  setBtnBusy(btn, true, 'Unblocking…', false);
                  try { await api('/api/community/users/' + encodeURIComponent(btn.dataset.unblock) + '/block', {method:'POST', body:'{}'}); toast('User unblocked.'); feedCache.clear(); load(); }
                  catch (err) { setBtnBusy(btn, false); toast(err.message); }
                };
              });
            } catch (err) { box.innerHTML = `<p style="color:#9f2718">${esc(err.message)}</p>`; }
          };
          load();
        }
      });
    };

    const openGroupsSheet = ({mode = 'filter', selected = activeGroup, onSelect}) => {
      const list = mode === 'post' ? groups.filter(g => !g.adminOnly || isAdmin) : [{id:'all',name:'All groups',emoji:'✨',description:'See posts from every cooking group.'}, ...groups];
      openSheet({
        title: mode === 'post' ? 'Choose a group' : 'Explore groups',
        bodyHtml: `<div class="md-sheet-menu"><div class="md-sheet-group">${list.map(g => menuRowHtml({
          icon: esc(g.emoji || '💬'),
          label: esc(g.name),
          sub: g.description ? esc(g.description) : '',
          trail: `${typeof g.count === 'number' ? `<span>${g.count}</span>` : ''}${g.id === selected ? ICONS.check : ''}`,
          active: g.id === selected,
          attrs: `data-pick-group="${esc(g.id)}"`
        })).join('')}</div></div>`,
        onMount: (sheet, close) => { sheet.querySelectorAll('[data-pick-group]').forEach(btn => { btn.onclick = () => { close(); onSelect(btn.dataset.pickGroup); }; }); }
      });
    };

    const openPointsSheet = p => {
      const b = p.pointsBreakdown || {posts:0,comments:0,likesReceived:0,votes:0,profile:0};
      const total = Number(p.points) || 0;
      openSheet({
        title: 'Community points',
        bodyHtml: `<p>You have <b style="color:#c7420c">${total} points</b>. Keep sharing dishes, voting in polls, and helping other cooks.</p>
          <div class="md-sheet-menu"><div class="md-sheet-group">
            ${menuRowHtml({tag: 'div', label: 'Posts', sub: '+10 pts per post', trail: `<span class="md-menu-pts">${b.posts} pts</span>`})}
            ${menuRowHtml({tag: 'div', label: 'Comments', sub: '+4 pts per comment', trail: `<span class="md-menu-pts">${b.comments} pts</span>`})}
            ${menuRowHtml({tag: 'div', label: 'Likes received', sub: '+2 pts per like', trail: `<span class="md-menu-pts">${b.likesReceived} pts</span>`})}
            ${menuRowHtml({tag: 'div', label: 'Poll votes', sub: '+2 pts per vote', trail: `<span class="md-menu-pts">${b.votes} pts</span>`})}
            ${menuRowHtml({tag: 'div', label: 'Profile photo & bio', sub: 'One-time bonus', trail: `<span class="md-menu-pts">${b.profile} pts</span>`})}
          </div></div>
          <div class="md-sheet-actions"><button type="button" class="is-primary" data-sheet-cancel>Got it</button></div>`,
        onMount: (sheet, close) => { sheet.querySelector('[data-sheet-cancel]').onclick = close; }
      });
    };

    const openReportSheet = (postId, commentId = '') => {
      const reasons = [['spam','Spam'],['harassment','Harassment'],['misleading','Misleading'],['inappropriate','Inappropriate'],['other','Other']];
      let chosen = 'inappropriate';
      openSheet({
        title: commentId ? 'Report comment' : 'Report post',
        bodyHtml: `<p>Tell our moderators what looks wrong.</p>
          <div class="md-sheet-reasons">${reasons.map(([id, label]) => `<button type="button" class="md-sheet-reason${id === chosen ? ' is-selected' : ''}" data-reason="${id}">${label}</button>`).join('')}</div>
          <textarea id="md-report-details" maxlength="500" placeholder="Optional details for moderators…"></textarea>
          <div class="md-sheet-counter"><span id="md-report-count">0</span> / 500</div>
          <div class="md-sheet-actions"><button type="button" data-sheet-cancel>Cancel</button><button type="button" class="is-danger" data-sheet-ok>Send report</button></div>`,
        onMount: (sheet, close) => {
          const details = sheet.querySelector('#md-report-details');
          const counter = sheet.querySelector('#md-report-count');
          details.addEventListener('input', () => { counter.textContent = String(details.value.length); });
          sheet.querySelectorAll('[data-reason]').forEach(btn => {
            btn.onclick = () => { chosen = btn.dataset.reason; sheet.querySelectorAll('[data-reason]').forEach(b => b.classList.toggle('is-selected', b === btn)); };
          });
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          sheet.querySelector('[data-sheet-ok]').onclick = async () => {
            const btn = sheet.querySelector('[data-sheet-ok]'); setBtnBusy(btn, true, 'Sending…', true);
            try {
              const endpoint = commentId
                ? `/api/community/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}/report`
                : `/api/community/posts/${encodeURIComponent(postId)}/report`;
              await api(endpoint, {method:'POST', body:JSON.stringify({reason:chosen, details:details.value.trim()})});
              close(); toast('Report sent to moderators.');
            } catch (err) { setBtnBusy(btn, false); toast(err.message); }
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
            if (!nextCaption && !existing?.mediaUrl && !existing?.poll && !existing?.recipe) return toast('Add a caption or keep your media.');
            const btn = sheet.querySelector('[data-sheet-ok]'); setBtnBusy(btn, true, 'Saving…', true);
            try {
              const data = await api('/api/community/posts/' + encodeURIComponent(postId), {method:'PATCH', body:JSON.stringify({caption:nextCaption})});
              if (data.post) {
                postCache.set(postId, data.post);
                const idx = posts.findIndex(p => p._id === postId); if (idx >= 0) posts[idx] = data.post;
              }
              close(); toast('Post updated.'); refreshCurrentView(true);
            } catch (err) { setBtnBusy(btn, false); toast(err.message); }
          };
        }
      });
    };

    const openEditCommentSheet = (postId, commentId, currentText) => {
      openSheet({
        title: 'Edit comment',
        bodyHtml: `<textarea id="md-edit-comment" maxlength="500" placeholder="Edit your comment…">${esc(currentText)}</textarea>
          <div class="md-sheet-counter"><span id="md-edit-ccount">${currentText.length}</span> / 500</div>
          <div class="md-sheet-actions"><button type="button" data-sheet-cancel>Cancel</button><button type="button" class="is-primary" data-sheet-ok>Save</button></div>`,
        onMount: (sheet, close) => {
          const area = sheet.querySelector('#md-edit-comment');
          const counter = sheet.querySelector('#md-edit-ccount');
          area.addEventListener('input', () => { counter.textContent = String(area.value.length); });
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          sheet.querySelector('[data-sheet-ok]').onclick = async () => {
            const nextText = area.value.trim();
            if (!nextText) return toast('Write a comment.');
            const btn = sheet.querySelector('[data-sheet-ok]'); setBtnBusy(btn, true, 'Saving…', true);
            try {
              await api(`/api/community/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`, {method:'PATCH', body:JSON.stringify({text:nextText})});
              const box = document.querySelector('#comments-' + CSS.escape(postId));
              if (box) {
                const rows = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
                commentCache.set(postId, rows.comments || []);
                commentCursors.set(postId, rows.next || null);
                renderCommentsInto(box, postId, rows.comments || []);
              }
              close(); toast('Comment updated.');
            } catch (err) { setBtnBusy(btn, false); toast(err.message); }
          };
        }
      });
    };

    const openEditProfileSheet = profile => {
      let avatarUrl = profile.avatarUrl || '';
      let uploadingAvatar = false;
      openSheet({
        title: 'Edit profile',
        bodyHtml: `<form id="profile-edit" style="display:grid;gap:10px">
          <div class="md-avatar-upload-row">
            <div style="position:relative;flex:0 0 auto">
              <div class="md-post-avatar lg" id="md-ep-avatar-preview">${avatarContent(profile.displayName, avatarUrl)}</div>
              <div class="md-avatar-busy-overlay" id="md-ep-avatar-busy" hidden><span class="md-spinner is-light"></span></div>
            </div>
            <div style="display:grid;gap:6px">
              <label for="md-ep-avatar-file" class="md-pill-btn" id="md-ep-upload-label">${ICONS.photo} Upload photo</label>
              <input id="md-ep-avatar-file" class="md-sr-file" type="file" accept="image/*">
              ${avatarUrl ? '<button type="button" class="md-media-remove" id="md-ep-rm-avatar" style="width:fit-content">Remove photo</button>' : ''}
            </div>
          </div>
          <div id="md-ep-avatar-prog" hidden>
            <div class="md-upload-progress-track"><div class="md-upload-progress-fill" id="md-ep-avatar-fill"></div></div>
            <p class="md-upload-progress-text" id="md-ep-avatar-ptext">Uploading photo… 0%</p>
          </div>
          <div id="md-ep-error" class="md-comp-error" hidden></div>
          <input name="displayName" maxlength="60" placeholder="Display name" value="${esc(profile.displayName)}" required>
          <input name="username" maxlength="24" placeholder="Username" value="${esc(profile.username)}" required>
          <textarea name="bio" maxlength="180" placeholder="Tell others what you like to cook">${esc(profile.bio)}</textarea>
          <div class="md-sheet-actions"><button type="button" data-sheet-cancel>Cancel</button><button type="submit" class="is-primary">Save profile</button></div>
        </form>`,
        onMount: (sheet, close) => {
          const preview = sheet.querySelector('#md-ep-avatar-preview');
          const busyDot = sheet.querySelector('#md-ep-avatar-busy');
          const progWrap = sheet.querySelector('#md-ep-avatar-prog');
          const progFill = sheet.querySelector('#md-ep-avatar-fill');
          const progText = sheet.querySelector('#md-ep-avatar-ptext');
          const fileEl = sheet.querySelector('#md-ep-avatar-file');
          const errEl = sheet.querySelector('#md-ep-error');
          const saveBtn = sheet.querySelector('button[type=submit]');
          const showErr = msg => { errEl.textContent = msg || ''; errEl.hidden = !msg; };
          sheet.querySelector('#md-ep-rm-avatar')?.addEventListener('click', e => {
            avatarUrl = '';
            preview.innerHTML = esc((profile.displayName || 'M').slice(0, 1).toUpperCase());
            e.currentTarget.remove();
          });
          fileEl.addEventListener('change', async () => {
            const raw = fileEl.files?.[0]; if (!raw) return;
            showErr(''); uploadingAvatar = true; busyDot.hidden = false; progWrap.hidden = false;
            progFill.style.width = '5%'; progText.textContent = 'Preparing photo…';
            setBtnBusy(saveBtn, true, 'Uploading…', true);
            try {
              const file = await compressImageIfNeeded(raw);
              if (file.size > 10000000) throw Error('Image too large (max 10 MB).');
              const signed = await api('/api/community/upload-signature', {method:'POST', body:JSON.stringify({mediaType:'image'})});
              const uploaded = await uploadToCloudinary(signed, file, pct => {
                progFill.style.width = pct + '%';
                progText.textContent = `Uploading photo… ${pct}%`;
              });
              avatarUrl = uploaded.secure_url;
              preview.innerHTML = avatarContent(profile.displayName, avatarUrl);
            } catch (err) { showErr(err.message); }
            finally { uploadingAvatar = false; busyDot.hidden = true; progWrap.hidden = true; setBtnBusy(saveBtn, false); fileEl.value = ''; }
          });
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          sheet.querySelector('#profile-edit').onsubmit = async e => {
            e.preventDefault(); if (uploadingAvatar) return;
            const f = Object.fromEntries(new FormData(e.target));
            f.avatarUrl = avatarUrl;
            setBtnBusy(saveBtn, true, 'Saving…', true);
            try {
              const res = await api('/api/community/profile', {method:'PATCH', body:JSON.stringify(f)});
              if (res.profile) {
                meInfo = {...meInfo, displayName: res.profile.displayName, avatarUrl: res.profile.avatarUrl, points: res.profile.points, nextMilestone: res.profile.nextMilestone};
                const cachedMe = profileCache.get('me');
                if (cachedMe) { cachedMe.data = {...cachedMe.data, profile: res.profile}; cachedMe.at = Date.now(); }
                else profileCache.delete('me');
              } else profileCache.delete('me');
              close(); toast('Profile saved.'); showProfile('me', currentView.tab || 'posts', {useCache: !!res.profile});
            } catch (err) { setBtnBusy(saveBtn, false); showErr(err.message); }
          };
        }
      });
    };

    const openPostMenuSheet = postId => {
      const post = postCache.get(postId) || posts.find(p => p._id === postId);
      const isOwner = post?.userId === currentUser;
      const rows = [];
      if (post?.groupId) rows.push(actionRowHtml({icon: ICONS.users, label: 'View group', attrs: 'data-menu-group'}));
      if (isOwner) rows.push(actionRowHtml({icon: ICONS.edit, label: 'Edit caption', attrs: 'data-menu-edit'}));
      if (isAdmin) rows.push(actionRowHtml({icon: ICONS.pin, label: post?.pinned ? 'Unpin post' : 'Pin post', attrs: 'data-menu-pin'}));
      if (isAdmin) rows.push(actionRowHtml({icon: ICONS.lock, label: post?.commentsLocked ? 'Unlock comments' : 'Lock comments', attrs: 'data-menu-lock-comments'}));
      if (post?.poll && (isOwner || isAdmin)) rows.push(actionRowHtml({icon: ICONS.lock, label: post.poll.closed ? 'Reopen poll' : 'Close poll', attrs: 'data-menu-poll-close'}));
      rows.push(actionRowHtml({icon: post?.saved ? ICONS.saveFill : ICONS.save, label: post?.saved ? 'Remove from saved' : 'Save post', attrs: 'data-menu-save'}));
      rows.push(actionRowHtml({icon: ICONS.share, label: 'Share', attrs: 'data-menu-share'}));
      if (!isOwner) rows.push(actionRowHtml({icon: ICONS.flag, label: 'Report this content', danger: true, attrs: 'data-menu-report'}));
      if (!isOwner && post?.userId) rows.push(actionRowHtml({icon: ICONS.ban, label: 'Block', danger: true, attrs: 'data-menu-block'}));
      if (isOwner || isAdmin) rows.push(actionRowHtml({icon: ICONS.trash, label: 'Delete post', danger: true, attrs: 'data-menu-delete'}));
      openSheet({
        minimal: true,
        bodyHtml: `<div class="md-action-list">${rows.join('')}</div>`,
        onMount: (sheet, close) => {
          sheet.querySelector('[data-menu-group]')?.addEventListener('click', () => {
            close();
            if (post?.groupId) { activeGroup = post.groupId; const c = feedCache.get(feedKey()); posts = c ? c.posts : []; nextCursor = c ? c.next : null; render({silent: !!c}); }
          });
          sheet.querySelector('[data-menu-edit]')?.addEventListener('click', () => { close(); openEditPostSheet(postId); });
          sheet.querySelector('[data-menu-pin]')?.addEventListener('click', async () => {
            close();
            try {
              const res = await api('/api/community/admin/posts/' + encodeURIComponent(postId) + '/pin', {method:'POST', body:'{}'});
              if (post) post.pinned = !!res.pinned;
              feedCache.clear();
              toast(res.pinned ? 'Post pinned to top.' : 'Post unpinned.');
              await refreshCurrentView(false);
            } catch (err) { toast(err.message); }
          });
          sheet.querySelector('[data-menu-lock-comments]')?.addEventListener('click', async () => {
            close();
            try {
              const res = await api('/api/community/admin/posts/' + encodeURIComponent(postId) + '/lock-comments', {method:'POST', body:'{}'});
              if (post) post.commentsLocked = !!res.commentsLocked;
              toast(res.commentsLocked ? 'Comments locked.' : 'Comments unlocked.');
              await refreshCurrentView(true);
            } catch (err) { toast(err.message); }
          });
          sheet.querySelector('[data-menu-poll-close]')?.addEventListener('click', async () => {
            close();
            try {
              const res = await api('/api/community/posts/' + encodeURIComponent(postId) + '/poll/toggle-close', {method:'POST', body:'{}'});
              if (post && res.poll) post.poll = res.poll;
              toast(res.closed ? 'Poll closed.' : 'Poll reopened.');
              await refreshCurrentView(true);
            } catch (err) { toast(err.message); }
          });
          sheet.querySelector('[data-menu-share]')?.addEventListener('click', () => { close(); if (post) openShareSheet(post); });
          sheet.querySelector('[data-menu-report]')?.addEventListener('click', () => { close(); openReportSheet(postId); });
          sheet.querySelector('[data-menu-block]')?.addEventListener('click', () => {
            close();
            if (!post?.userId) return;
            openConfirm({
              title: 'Block this cook?',
              message: 'You will no longer see each other’s posts or interact.',
              confirmLabel: 'Block',
              danger: true,
              onConfirm: async () => {
                await api('/api/community/users/' + encodeURIComponent(post.userId) + '/block', {method:'POST', body:'{}'});
                posts = posts.filter(p => p.userId !== post.userId);
                feedCache.clear(); profileCache.delete(post.userId);
                toast('User blocked.');
                await refreshCurrentView(true);
              }
            });
          });
          sheet.querySelector('[data-menu-save]')?.addEventListener('click', async () => {
            close();
            try {
              const res = await api('/api/community/posts/' + encodeURIComponent(postId) + '/save', {method:'POST', body:'{}'});
              if (post) post.saved = res.saved;
              toast(res.saved ? 'Post saved.' : 'Removed from saved.');
              if (currentView.name === 'saved') showSaved(); else refreshSaveBtn(postId, res.saved);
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

    const openMuteUserSheet = (userId, displayName = 'this cook', onDone = null) => {
      let chosen = '24h';
      openSheet({
        title: `Mute ${displayName}`,
        bodyHtml: `<p>Choose how long they cannot post, comment, upload or vote.</p>
          <div class="md-sheet-reasons">
            <button type="button" class="md-sheet-reason is-selected" data-mdur="24h">24 hours</button>
            <button type="button" class="md-sheet-reason" data-mdur="7d">7 days</button>
            <button type="button" class="md-sheet-reason" data-mdur="permanent">Permanent ban</button>
          </div>
          <textarea id="md-mute-reason" maxlength="180" placeholder="Optional reason…"></textarea>
          <div class="md-sheet-actions"><button type="button" data-sheet-cancel>Cancel</button><button type="button" class="is-danger" data-sheet-ok>Apply</button></div>`,
        onMount: (sheet, close) => {
          sheet.querySelectorAll('[data-mdur]').forEach(btn => {
            btn.onclick = () => { chosen = btn.dataset.mdur; sheet.querySelectorAll('[data-mdur]').forEach(b => b.classList.toggle('is-selected', b === btn)); };
          });
          sheet.querySelector('[data-sheet-cancel]').onclick = close;
          sheet.querySelector('[data-sheet-ok]').onclick = async () => {
            const okBtn = sheet.querySelector('[data-sheet-ok]');
            setBtnBusy(okBtn, true, 'Applying…', true);
            try {
              const reason = sheet.querySelector('#md-mute-reason').value.trim();
              await api('/api/community/admin/users/' + encodeURIComponent(userId) + '/mute', {method:'POST', body:JSON.stringify({duration:chosen, reason})});
              close(); toast(chosen === 'permanent' ? 'User banned.' : `User muted for ${chosen}.`);
              if (onDone) onDone();
            } catch (err) { setBtnBusy(okBtn, false); toast(err.message); }
          };
        }
      });
    };

    const openProfileMenuSheet = () => {
      const rows = [
        actionRowHtml({icon: ICONS.save, label: 'Saved posts', attrs: 'data-pmenu="saved"'}),
        actionRowHtml({icon: ICONS.bell, label: 'Notifications', trail: unreadCount > 0 ? `<span class="md-tab-badge">${unreadCount > 99 ? '99+' : unreadCount}</span>` : '', attrs: 'data-pmenu="notifications"'}),
        actionRowHtml({icon: ICONS.ban, label: 'Blocked cooks', attrs: 'data-pmenu="blocks"'})
      ];
      if (isAdmin) {
        rows.push('<div class="md-action-sep"></div>');
        rows.push(actionRowHtml({icon: ICONS.shield, label: 'Admin console', attrs: 'data-pmenu="admin"'}));
        rows.push(actionRowHtml({icon: ICONS.flag, label: 'Moderation queue', trail: openReportsCount > 0 ? `<span class="md-tab-badge">${openReportsCount > 99 ? '99+' : openReportsCount}</span>` : '', attrs: 'data-pmenu="moderation"'}));
        rows.push(actionRowHtml({icon: ICONS.eyeOff, label: 'Hidden posts', attrs: 'data-pmenu="hidden"'}));
      }
      openSheet({
        minimal: true,
        bodyHtml: `<div class="md-action-list">${rows.join('')}</div>`,
        onMount: (sheet, close) => {
          sheet.querySelectorAll('[data-pmenu]').forEach(btn => {
            btn.onclick = () => {
              const target = btn.dataset.pmenu; close();
              if (target === 'saved') showSaved();
              else if (target === 'notifications') showProfile('me', 'notifications');
              else if (target === 'blocks') openBlockedUsersSheet();
              else if (target === 'admin') showAdmin('overview');
              else if (target === 'moderation') showAdmin('reports');
              else if (target === 'hidden') showAdmin('hidden');
            };
          });
        }
      });
    };

    const openRecipePickerSheet = ({onSelect}) => {
      let timer = null, seq = 0;
      openSheet({
        title: 'Tag a Mealday recipe',
        bodyHtml: `<input id="md-recipe-search" type="search" placeholder="Search recipes (e.g. biryani, dal, pasta)…" autocomplete="off">
          <div id="md-recipe-results" class="md-recipe-picker-list">${loadingHtml('Loading recipes…')}</div>`,
        onMount: (sheet, close) => {
          const input = sheet.querySelector('#md-recipe-search');
          const list = sheet.querySelector('#md-recipe-results');
          const load = async (q = '') => {
            const id = ++seq;
            list.innerHTML = loadingHtml(q ? 'Searching recipes…' : 'Loading recipes…');
            try {
              const data = await fetch('/api/recipes?q=' + encodeURIComponent(q), {credentials:'same-origin'}).then(r => r.json());
              if (id !== seq) return;
              const rows = Array.isArray(data.recipes) ? data.recipes : [];
              if (!rows.length) { list.innerHTML = '<p style="font-size:13px;color:#7f746c;text-align:center;padding:16px 0">No matching recipes found.</p>'; return; }
              list.innerHTML = rows.map(r => {
                const thumb = safeHttps(r.imageUrl) || (String(r.imageUrl || '').startsWith('/recipes/') ? r.imageUrl : '');
                const meta = [r.cuisine, r.diet, r.minutes ? r.minutes + ' min' : ''].filter(Boolean).join(' · ');
                return `<button type="button" class="md-recipe-picker-row" data-pick-recipe="${esc(r.id)}">${thumb ? `<img src="${esc(thumb)}" alt="" loading="lazy">` : '<span class="md-recipe-thumb" style="width:46px;height:46px"></span>'}<div style="min-width:0"><b>${esc(r.name)}</b><small>${esc(meta)}</small></div></button>`;
              }).join('');
              list.querySelectorAll('[data-pick-recipe]').forEach((btn, idx) => { btn.onclick = () => { close(); onSelect(rows[idx]); }; });
            } catch { if (id === seq) list.innerHTML = '<p style="font-size:13px;color:#9f2718;text-align:center;padding:12px 0">Could not load recipes.</p>'; }
          };
          input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load(input.value.trim()), 200); });
          load(''); input.focus();
        }
      });
    };

    const guessGroupForCuisine = cuisine => {
      const c = String(cuisine || '').toLowerCase();
      if (c.includes('south asian') || c.includes('indian') || c.includes('desi') || c.includes('pakistani')) return 'desi-cooking';
      if (c.includes('emirati') || c.includes('arab') || c.includes('middle eastern')) return 'emirati-arab';
      return 'general';
    };

    // --- Full-screen Multi-photo / Poll / Recipe Composer ---
    let activeComposer = null;
    const closeComposer = () => {
      if (!activeComposer) return;
      revokePreviews();
      document.removeEventListener('keydown', activeComposer.onKey);
      activeComposer.el.remove();
      activeComposer = null;
    };

    const DRAFT_KEY = 'md_community_draft_v1';
    const readDraft = () => {
      try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); return d && typeof d === 'object' ? d : null; }
      catch { return null; }
    };
    const saveDraft = d => {
      try {
        if (!d || (!String(d.caption || '').trim() && !d.recipe)) localStorage.removeItem(DRAFT_KEY);
        else localStorage.setItem(DRAFT_KEY, JSON.stringify({caption: String(d.caption || ''), groupId: String(d.groupId || 'general'), recipe: d.recipe || null, at: Date.now()}));
      } catch {}
    };
    const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY); } catch {} };

    const openComposer = ({withPoll = false, initialGroup = '', initialRecipe = null, initialCaption = '', initialPinned = false} = {}) => {
      closeComposer();
      const restored = (!initialRecipe && !initialCaption && !withPoll && !initialGroup) ? readDraft() : null;
      let selectedGroup = initialGroup || restored?.groupId || (initialRecipe ? guessGroupForCuisine(initialRecipe.cuisine) : (activeGroup !== 'all' && !(groupById(activeGroup).adminOnly && !isAdmin) ? activeGroup : 'general'));
      if (groupById(selectedGroup)?.adminOnly && !isAdmin) selectedGroup = 'general';
      let selectedFiles = [];
      let selectedRecipe = initialRecipe || restored?.recipe || null;
      let startCaption = initialCaption || restored?.caption || '';
      let pollOpen = withPoll;
      let pollOptions = ['', ''];
      let pinOnPost = !!(isAdmin && initialPinned);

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
            ${restored ? '<span class="md-draft-banner" id="md-draft-pill">Draft restored <button type="button" id="md-draft-clear">Clear</button></span>' : ''}
          </div>
          <textarea class="md-composer-textarea" id="md-comp-text" maxlength="1200" placeholder="Say something: share a question, an idea, a poll, an opinion...">${esc(startCaption)}</textarea>
          <div id="md-comp-error" class="md-comp-error" hidden></div>
          <div id="md-comp-recipe-wrap" hidden></div>
          <div id="md-comp-poll-wrap" hidden></div>
          <div id="md-comp-preview" hidden></div>
          <input id="md-comp-file" class="md-sr-file" type="file" accept="image/*,video/mp4,video/webm" multiple>
        </div>
        <div class="md-composer-publishing" id="md-comp-progress" hidden role="status" aria-live="polite">
          <div class="md-publishing-card">
            <span class="md-spinner is-lg" aria-hidden="true"></span>
            <strong id="md-pub-title">Publishing your post…</strong>
            <small id="md-pub-sub">Just a moment — making it live on Community</small>
            <div class="md-pub-progress">
              <div class="md-upload-progress-track is-indeterminate" id="md-comp-track"><div class="md-upload-progress-fill" id="md-comp-fill"></div></div>
              <p class="md-upload-progress-text" id="md-comp-ptext" style="text-align:center">Please wait…</p>
            </div>
          </div>
        </div>
        <div class="md-composer-toolbar">
          <label for="md-comp-file" class="md-pill-btn" id="md-comp-photo">${ICONS.photo} Photo (up to 4)</label>
          <button type="button" class="md-pill-btn" id="md-comp-recipe">${ICONS.recipe} Recipe</button>
          <button type="button" class="md-pill-btn" id="md-comp-poll">${ICONS.poll} Poll</button>
          ${isAdmin ? `<button type="button" class="md-pill-btn${pinOnPost ? ' is-active' : ''}" id="md-comp-pin">${ICONS.pin.replace(/width="18" height="18"/,'width="15" height="15"')} <span>${pinOnPost ? 'Pinned' : 'Pin'}</span></button>` : ''}
        </div>`;

      const onKey = e => { if (e.key === 'Escape' && !activeSheet && !busy) closeComposer(); };
      document.addEventListener('keydown', onKey);
      document.body.appendChild(overlay);
      activeComposer = {el: overlay, onKey};

      const textEl = overlay.querySelector('#md-comp-text');
      const groupBtn = overlay.querySelector('#md-comp-group');
      const closeBtn = overlay.querySelector('.md-composer-x');
      const photoLbl = overlay.querySelector('#md-comp-photo');
      const recipeBtn = overlay.querySelector('#md-comp-recipe');
      const pollBtn = overlay.querySelector('#md-comp-poll');
      const postBtn = overlay.querySelector('#md-comp-post');
      const fileEl = overlay.querySelector('#md-comp-file');
      const previewEl = overlay.querySelector('#md-comp-preview');
      const pollWrap = overlay.querySelector('#md-comp-poll-wrap');
      const recipeWrap = overlay.querySelector('#md-comp-recipe-wrap');
      const progWrap = overlay.querySelector('#md-comp-progress');
      const progTrack = overlay.querySelector('#md-comp-track');
      const progFill = overlay.querySelector('#md-comp-fill');
      const progText = overlay.querySelector('#md-comp-ptext');
      const pubTitle = overlay.querySelector('#md-pub-title');
      const pubSub = overlay.querySelector('#md-pub-sub');
      const errBox = overlay.querySelector('#md-comp-error');
      const showCompError = msg => { if (errBox) { errBox.textContent = msg || ''; errBox.hidden = !msg; } if (msg) toast(msg); };
      const setComposerLocked = locked => {
        closeBtn.disabled = locked; groupBtn.disabled = locked; recipeBtn.disabled = locked; pollBtn.disabled = locked;
        textEl.disabled = locked; fileEl.disabled = locked; photoLbl.classList.toggle('is-disabled', locked);
      };
      const showPublishing = ({title = 'Publishing your post…', sub = 'Just a moment — making it live on Community', pct = null, text = 'Please wait…'} = {}) => {
        progWrap.hidden = false;
        pubTitle.textContent = title;
        pubSub.textContent = sub;
        if (pct === null) {
          progTrack.classList.add('is-indeterminate');
          progFill.style.width = '38%';
        } else {
          progTrack.classList.remove('is-indeterminate');
          progFill.style.width = Math.max(0, Math.min(100, pct)) + '%';
        }
        progText.textContent = text;
      };
      const updateGroupLabel = () => { const g = groupById(selectedGroup); groupBtn.textContent = `${g.emoji} ${g.name} ▾`; };
      const pollReady = () => pollOpen && !!(pollWrap.querySelector('#md-poll-q')?.value.trim()) && pollOptions.filter(x => x.trim()).length >= 2;
      const syncReady = () => {
        const ok = !!(textEl.value.trim() || selectedFiles.length || selectedRecipe || pollReady());
        postBtn.disabled = !ok || busy; postBtn.classList.toggle('is-ready', ok && !busy);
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
        pollWrap.querySelectorAll('[data-poll-opt]').forEach(inp => inp.addEventListener('input', () => { pollOptions[Number(inp.dataset.pollOpt)] = inp.value; syncReady(); }));
        pollWrap.querySelector('#md-poll-remove').onclick = () => { pollOpen = false; pollOptions = ['', '']; renderPollBuilder(); };
        pollWrap.querySelector('#md-poll-add')?.addEventListener('click', () => { pollOptions.push(''); renderPollBuilder(); });
        syncReady();
      };

      const renderPreviews = () => {
        revokePreviews();
        if (!selectedFiles.length) { previewEl.hidden = true; previewEl.innerHTML = ''; syncReady(); return; }
        previewEl.hidden = false;
        const single = selectedFiles.length === 1;
        previewEl.innerHTML = `<div class="${single ? '' : 'md-media-preview-strip'}">${selectedFiles.map((f, idx) => {
          const url = URL.createObjectURL(f); previewObjectUrls.push(url);
          const isVideo = (f.type || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(f.name || '');
          const m = isVideo ? `<video controls playsinline preload="metadata" src="${esc(url)}"></video>` : `<img src="${esc(url)}" alt="Selected preview">`;
          return `<div class="md-media-preview${single ? ' single' : ''}">${m}<div class="md-media-preview-bar"><span>${esc(formatBytes(f.size))}</span><button type="button" class="md-media-remove" data-rm-file="${idx}">×</button></div></div>`;
        }).join('')}</div>`;
        previewEl.querySelectorAll('[data-rm-file]').forEach(btn => {
          btn.onclick = () => { selectedFiles.splice(Number(btn.dataset.rmFile), 1); fileEl.value = ''; renderPreviews(); };
        });
        syncReady();
      };

      const persistDraft = () => saveDraft({caption: textEl.value, groupId: selectedGroup, recipe: selectedRecipe});
      overlay.querySelector('#md-draft-clear')?.addEventListener('click', () => {
        clearDraft(); textEl.value = ''; selectedRecipe = null; selectedGroup = 'general';
        updateGroupLabel(); renderSelectedRecipe(); overlay.querySelector('#md-draft-pill')?.remove(); syncReady();
      });
      overlay.querySelector('.md-composer-x').onclick = closeComposer;
      groupBtn.onclick = () => openGroupsSheet({mode:'post', selected:selectedGroup, onSelect:id => { selectedGroup = id; updateGroupLabel(); persistDraft(); }});
      overlay.querySelector('#md-comp-recipe').onclick = () => openRecipePickerSheet({onSelect:r => { selectedRecipe = r; showCompError(''); renderSelectedRecipe(); persistDraft(); }});
      overlay.querySelector('#md-comp-poll').onclick = () => { pollOpen = !pollOpen; showCompError(''); renderPollBuilder(); };
      overlay.querySelector('#md-comp-pin')?.addEventListener('click', ev => {
        pinOnPost = !pinOnPost;
        ev.currentTarget.classList.toggle('is-active', pinOnPost);
        const s = ev.currentTarget.querySelector('span'); if (s) s.textContent = pinOnPost ? 'Pinned' : 'Pin';
      });
      fileEl.addEventListener('change', async () => {
        showCompError('');
        const picked = Array.from(fileEl.files || []);
        if (!picked.length) return;
        const hasVideo = picked.some(f => (f.type || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(f.name || ''));
        if (hasVideo) {
          if (picked.length > 1 || selectedFiles.length > 0) return showCompError('Post either 1 video or up to 4 photos.');
          if (picked[0].size > 50000000) return showCompError('Video is too large (max 50 MB).');
          selectedFiles = [picked[0]];
        } else {
          const existingHasVid = selectedFiles.some(f => (f.type || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(f.name || ''));
          if (existingHasVid) selectedFiles = [];
          const room = Math.max(0, 4 - selectedFiles.length);
          const origLbl = photoLbl.innerHTML;
          photoLbl.classList.add('is-disabled');
          photoLbl.innerHTML = `<span class="md-spinner is-sm" aria-hidden="true"></span><span>Preparing…</span>`;
          try {
            for (const raw of picked.slice(0, room)) {
              const processed = await compressImageIfNeeded(raw);
              if (processed.size > 10000000) { showCompError('One image is too large (max 10 MB).'); continue; }
              selectedFiles.push(processed);
            }
          } finally {
            photoLbl.innerHTML = origLbl;
            photoLbl.classList.remove('is-disabled');
          }
          if (picked.length > room) showCompError('You can attach up to 4 photos per post.');
        }
        fileEl.value = ''; renderPreviews();
      });
      textEl.addEventListener('input', () => { if (errBox && !errBox.hidden) showCompError(''); persistDraft(); syncReady(); });

      postBtn.onclick = async () => {
        if (busy) return; showCompError('');
        const caption = textEl.value.trim();
        let poll = undefined;
        if (pollOpen) {
          const question = pollWrap.querySelector('#md-poll-q')?.value.trim() || '';
          const options = pollOptions.map(x => x.trim()).filter(Boolean);
          if (!question || options.length < 2) return showCompError('Add a poll question and at least 2 options.');
          poll = {question, options};
        }
        if (!caption && !selectedFiles.length && !selectedRecipe && !poll) return showCompError('Add a photo, a caption, a poll, or tag a recipe.');
        busy = true; setComposerLocked(true); syncReady();
        postBtn.classList.add('is-loading');
        postBtn.innerHTML = `<span class="md-spinner is-sm is-light" aria-hidden="true"></span><span>${selectedFiles.length ? 'Uploading…' : 'Posting…'}</span>`;
        showPublishing(selectedFiles.length
          ? {title: selectedFiles.length > 1 ? `Uploading ${selectedFiles.length} photos…` : 'Uploading your media…', sub: 'Getting your post ready for Community', pct: 4, text: 'Preparing upload…'}
          : {title: 'Publishing your post…', sub: 'Just a moment — making it live on Community', pct: null, text: 'Posting to Community…'});
        try {
          const mediaItems = [];
          if (selectedFiles.length) {
            for (let i = 0; i < selectedFiles.length; i++) {
              const f = selectedFiles[i];
              const mType = ((f.type || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(f.name || '')) ? 'video' : 'image';
              const basePct = Math.round((i / selectedFiles.length) * 100);
              showPublishing({
                title: selectedFiles.length > 1 ? `Uploading ${i + 1} of ${selectedFiles.length}…` : (mType === 'video' ? 'Uploading video…' : 'Uploading photo…'),
                sub: 'Please keep this screen open',
                pct: Math.max(5, basePct),
                text: `Preparing ${i + 1}/${selectedFiles.length}…`
              });
              const signed = await api('/api/community/upload-signature', {method:'POST', body:JSON.stringify({mediaType:mType})});
              const uploaded = await uploadToCloudinary(signed, f, pct => {
                const overall = Math.round(((i + pct / 100) / selectedFiles.length) * 100);
                showPublishing({
                  title: selectedFiles.length > 1 ? `Uploading ${i + 1} of ${selectedFiles.length}…` : (mType === 'video' ? 'Uploading video…' : 'Uploading photo…'),
                  sub: 'Please keep this screen open',
                  pct: overall,
                  text: selectedFiles.length > 1 ? `Uploading ${i + 1}/${selectedFiles.length}… ${overall}%` : `Uploading… ${pct}%`
                });
              });
              mediaItems.push({url: uploaded.secure_url, type: mType});
            }
            postBtn.innerHTML = `<span class="md-spinner is-sm is-light" aria-hidden="true"></span><span>Posting…</span>`;
            showPublishing({title: 'Publishing your post…', sub: 'Upload complete — making your post live!', pct: null, text: 'Almost live…'});
          }
          const mediaUrl = mediaItems[0]?.url || '', mediaType = mediaItems[0]?.type || 'image';
          const created = await api('/api/community/posts', {method:'POST', body:JSON.stringify({caption, mediaUrl, mediaType, ...(mediaItems.length ? {mediaItems} : {}), groupId:selectedGroup, ...(selectedRecipe ? {recipeId:selectedRecipe.id} : {}), ...(poll ? {poll} : {}), ...(isAdmin && pinOnPost ? {pinned:true} : {})})});
          if (created.post) {
            const newPost = created.post; postCache.set(newPost._id, newPost);
            if ((activeGroup === 'all' || newPost.groupId === activeGroup) && !activeQuery && feedSort === 'latest') {
              posts = [newPost, ...posts.filter(p => p._id !== newPost._id)];
              feedCache.set(feedKey(), {posts, next: nextCursor, at: Date.now()});
            }
            feedCache.delete('all::latest');
            meInfo.points = (Number(meInfo.points) || 0) + 10;
            const cachedMe = profileCache.get('me');
            if (cachedMe) {
              cachedMe.data = {...cachedMe.data, profile: {...cachedMe.data.profile, posts: (cachedMe.data.profile.posts || 0) + 1, points: (cachedMe.data.profile.points || 0) + 10}, posts: [newPost, ...(cachedMe.data.posts || [])]};
              cachedMe.at = Date.now();
            }
          }
          clearDraft();
          closeComposer(); toast('Your post is live!');
          if (currentView.name === 'profile') await showProfile('me', 'posts', {useCache: true});
          else await render({skipFetch: !!created.post});
        } catch (err) { progWrap.hidden = true; setComposerLocked(false); showCompError(err.message || 'Could not post right now. Please try again.'); }
        finally { busy = false; if (activeComposer) { setComposerLocked(false); postBtn.classList.remove('is-loading'); postBtn.textContent = 'Post'; syncReady(); } }
      };

      if (initialGroup || selectedRecipe || restored?.groupId) updateGroupLabel();
      renderSelectedRecipe(); renderPollBuilder(); textEl.focus();
    };

    // --- Feed Cards ---
    const renderPoll = (postId, poll) => {
      if (!poll || !Array.isArray(poll.options) || !poll.options.length) return '';
      const voted = !!poll.userVote, closed = !!poll.closed, showResults = voted || closed, total = Number(poll.totalVotes) || 0;
      const opts = poll.options.map(opt => {
        const votes = Number(opt.votes) || 0, pct = showResults && total > 0 ? Math.round((votes / total) * 100) : 0, picked = poll.userVote === opt.id;
        return `<button type="button" class="md-poll-opt${showResults ? ' is-voted' : ''}${picked ? ' is-picked' : ''}" data-vote-post="${esc(postId)}" data-vote-opt="${esc(opt.id)}"${closed ? ' disabled' : ''}>${showResults ? `<span class="md-poll-fill" style="width:${pct}%"></span>` : ''}<span>${esc(opt.text)}</span>${showResults ? `<span class="md-poll-pct">${pct}% · ${votes}</span>` : ''}</button>`;
      }).join('');
      const meta = closed
        ? `Poll closed · ${total} ${total === 1 ? 'response' : 'responses'}`
        : voted ? `${total} ${total === 1 ? 'response' : 'responses'} · Tap another option to change` : `Vote to see the ${total} ${total === 1 ? 'response' : 'responses'}`;
      return `<div class="md-poll-box" data-poll-box="${esc(postId)}">${poll.question ? `<p class="md-poll-q">${esc(poll.question)}</p>` : ''}${opts}<p class="md-poll-meta">${meta}</p></div>`;
    };

    const renderCaption = (postId, rawCaption) => {
      if (!rawCaption) return '';
      const needsMore = rawCaption.length > 180 && !expandedCaptions.has(postId);
      const display = needsMore ? rawCaption.slice(0, 175).trimEnd() + '… ' : rawCaption;
      const lines = display.split('\n');
      const body = lines.length > 1 ? `<strong class="md-cap-title">${esc(lines[0])}</strong>\n${esc(lines.slice(1).join('\n'))}` : esc(display);
      return `<p class="md-post-caption">${body}${needsMore ? `<button type="button" class="md-more-btn" data-expand-caption="${esc(postId)}">more</button>` : ''}</p>`;
    };

    const renderMedia = (p, authorRaw) => {
      const items = Array.isArray(p.mediaItems) && p.mediaItems.length > 1 ? p.mediaItems : (p.mediaUrl ? [{url: p.mediaUrl, type: p.mediaType || 'image'}] : []);
      if (!items.length) return '';
      if (items.length === 1) {
        const m = items[0];
        if (m.type === 'video') return `<div class="md-post-media"><video controls playsinline preload="metadata"><source src="${esc(m.url)}"></video></div>`;
        return `<div class="md-post-media"><img src="${esc(fastImageUrl(m.url, 800))}" data-lightbox="${esc(m.url)}" alt="Dish shared by ${esc(authorRaw)}" loading="lazy" decoding="async"></div>`;
      }
      const cls = items.length === 2 ? 'c2' : items.length === 3 ? 'c3' : 'c4';
      return `<div class="md-media-grid ${cls}">${items.slice(0, 4).map((m, idx) => `<img src="${esc(fastImageUrl(m.url, 600))}" data-lightbox="${esc(m.url)}" data-lb-idx="${idx}" alt="Dish shared by ${esc(authorRaw)}" loading="lazy" decoding="async">`).join('')}</div>`;
    };

    const renderTaggedRecipe = recipe => {
      if (!recipe || !recipe.id || !recipe.name) return '';
      const thumb = safeHttps(recipe.imageUrl) || (String(recipe.imageUrl || '').startsWith('/recipes/') ? recipe.imageUrl : '');
      const meta = [recipe.cuisine, recipe.diet, recipe.minutes ? recipe.minutes + ' min' : ''].filter(Boolean).join(' · ');
      return `<div class="md-recipe-tag" data-recipe-tag="${esc(recipe.id)}"><div class="md-recipe-tag-top">${thumb ? `<img class="md-recipe-thumb" src="${esc(thumb)}" alt="${esc(recipe.name)}" loading="lazy" decoding="async">` : `<span class="md-recipe-thumb"></span>`}<div class="md-recipe-tag-info"><span class="md-recipe-tag-kicker">Mealday recipe</span><b>${esc(recipe.name)}</b>${meta ? `<small>${esc(meta)}</small>` : ''}</div></div><div class="md-recipe-tag-actions"><button type="button" data-view-recipe="${esc(recipe.id)}">View recipe</button><button type="button" class="is-primary" data-add-recipe-week="${esc(recipe.id)}">Add to my week</button></div></div>`;
    };

    const renderTopComment = (postId, tc) => {
      if (!tc) return '';
      const cname = tc.user?.name || 'Mealday cook', cid = esc(tc._id || ''), owner = esc(tc.user?.id || '');
      const liked = !!tc.liked, lCount = Number(tc.likeCount) || 0;
      return `<div class="md-top-comment" data-top-comment="${cid}"><div class="md-tc-head"><button type="button" class="md-post-avatar sm" data-open-profile="${owner}" aria-label="${esc(cname)}">${avatarContent(cname, tc.user?.avatar)}</button><div class="md-tc-body"><div class="md-tc-meta"><button type="button" class="md-author-btn" data-open-profile="${owner}">${esc(cname)}</button><span class="md-post-time">· ${esc(relativeTime(tc.createdAt))}</span></div><p class="md-tc-text">${esc(tc.text)}</p><div class="md-tc-actions"><button type="button" class="${liked ? 'is-liked' : ''}" data-like-comment="${cid}" data-post-id="${esc(postId)}">${liked ? ICONS.heartFill : ICONS.heart} <span>${lCount > 0 ? lCount : 'Like'}</span></button><button type="button" data-reply-comment="${cid}" data-reply-name="${esc(cname)}" data-post-id="${esc(postId)}">${ICONS.comment} Reply</button></div></div></div></div>`;
    };

    const postCard = (p, {showTopComment = true} = {}) => {
      postCache.set(p._id, p);
      const id = esc(p._id), authorRaw = p.author?.name || 'Mealday cook', owner = esc(p.userId || '');
      const g = groupById(p.groupId || 'general');
      const views = Number(p.viewCount) || 0, viewsText = views > 0 ? ` · ${formatCount(views)} views` : '';
      return `<article class="md-community-post" data-post-card="${id}">`
        + (p.pinned ? `<div class="md-pin-badge">${ICONS.pin.replace(/width="18" height="18"/,'width="12" height="12"')} Pinned</div>` : '')
        + `<header class="md-post-author"><button class="md-post-avatar" data-open-profile="${owner}" type="button" aria-label="View ${esc(authorRaw)} profile">${avatarContent(authorRaw, p.author?.avatar)}</button><div class="md-post-byline"><div class="md-byline-top"><button class="md-author-btn" data-open-profile="${owner}" type="button">${esc(authorRaw)}</button>${p.author?.isAdmin ? '<span class="md-admin-badge">Admin</span>' : ''}<span class="md-post-time">· ${esc(relativeTime(p.createdAt))}${p.editedAt ? ' · edited' : ''}</span></div><button class="md-post-group" data-filter-group="${esc(g.id)}" type="button">${esc(g.emoji)} ${esc(g.name)}</button></div><button class="md-post-menu" data-post-menu="${id}" type="button" aria-label="Post options">⋮</button></header>`
        + renderCaption(p._id, p.caption || '')
        + renderMedia(p, authorRaw)
        + renderTaggedRecipe(p.recipe)
        + renderPoll(p._id, p.poll)
        + `<div class="md-post-stats"><span class="md-post-stats-like" data-like-stat="${id}">${ICONS.heartFill} ${p.likeCount || 0}</span><span data-comment-stat="${id}">${p.commentCount || 0} comments${viewsText}</span></div>`
        + `<div class="md-post-actions"><button data-like="${id}" type="button" class="${p.liked ? 'is-liked' : ''}">${p.liked ? ICONS.heartFill : ICONS.heart} <span>${p.liked ? 'Liked' : 'Like'}</span></button><button data-comment="${id}" type="button">${ICONS.comment} <span>Comment</span></button><button data-share-post="${id}" type="button" class="md-icon-action" aria-label="Share">${ICONS.share}</button><button data-save="${id}" type="button" class="md-icon-action${p.saved ? ' is-saved' : ''}" aria-label="${p.saved ? 'Saved' : 'Save'}">${p.saved ? ICONS.saveFill : ICONS.save}</button></div>`
        + (showTopComment ? renderTopComment(p._id, p.topComment) : '')
        + `<div id="comments-${id}" class="md-post-comments" hidden></div></article>`;
    };

    const refreshSaveBtn = (postId, saved) => {
      const btn = screen.querySelector('[data-save="' + CSS.escape(postId) + '"]'); if (!btn) return;
      btn.classList.toggle('is-saved', !!saved); btn.setAttribute('aria-label', saved ? 'Saved' : 'Save'); btn.innerHTML = saved ? ICONS.saveFill : ICONS.save;
    };

    const setCommentCountOnCard = (postId, count) => {
      const stat = screen.querySelector('[data-comment-stat="' + CSS.escape(postId) + '"]');
      const p = postCache.get(postId); if (p) p.commentCount = count;
      if (stat) { const views = Number(p?.viewCount) || 0; stat.textContent = count + ' comments' + (views > 0 ? ' · ' + formatCount(views) + ' views' : ''); }
    };

    const renderCommentsInto = (box, postId, rows) => {
      const rt = replyTargets.get(postId);
      const nextCur = commentCursors.get(postId);
      const moreBtn = nextCur ? `<button type="button" class="md-pill-btn" data-load-more-comments="${esc(postId)}" style="width:fit-content">Load older comments</button>` : '';
      const list = (rows || []).map(c => {
        const cid = esc(c._id || ''), cname = c.user?.name || 'Cook', cuser = esc(c.user?.id || '');
        const isOwn = cid && String(c.user?.id || '') === String(currentUser);
        const canDel = cid && (isAdmin || isOwn);
        const liked = !!c.liked, lCount = Number(c.likeCount) || 0;
        const replyTag = c.replyToName ? `<span class="md-reply-tag">@${esc(c.replyToName)}</span>` : '';
        return `<div class="md-comment-row${c.parentId ? ' is-reply' : ''}" data-comment-row="${cid}">`
          + `<button type="button" class="md-post-avatar sm" ${cuser ? `data-open-profile="${cuser}"` : ''} aria-label="${esc(cname)}">${avatarContent(cname, c.user?.avatar)}</button>`
          + `<div class="md-comment-body"><b>${esc(cname)}</b> ${replyTag}${esc(c.text)}`
          + `<div class="md-comment-meta"><span>${esc(relativeTime(c.createdAt))}${c.editedAt ? ' · edited' : ''}</span>`
          + (cid ? `<button type="button" class="${liked ? 'is-liked' : ''}" data-like-comment="${cid}" data-post-id="${esc(postId)}">${liked ? '♥' : '♡'} ${lCount > 0 ? lCount : 'Like'}</button>` : '')
          + (cid ? `<button type="button" data-reply-comment="${cid}" data-reply-name="${esc(cname)}" data-post-id="${esc(postId)}">Reply</button>` : '')
          + (isOwn ? `<button type="button" data-edit-comment="${cid}" data-post-id="${esc(postId)}" data-comment-text="${esc(c.text)}">Edit</button>` : '')
          + (cid && !isOwn ? `<button type="button" data-report-comment="${cid}" data-post-id="${esc(postId)}">Report</button>` : '')
          + (canDel ? `<button type="button" class="md-comment-del" data-delete-comment="${cid}" data-post-id="${esc(postId)}">Delete</button>` : '')
          + `</div></div></div>`;
      }).join('');
      const replyBanner = rt ? `<div class="md-reply-banner"><span>Replying to @${esc(rt.name)}</span><button type="button" data-cancel-reply="${esc(postId)}" aria-label="Cancel reply">×</button></div>` : '';
      const locked = !!postCache.get(postId)?.commentsLocked;
      const composerPart = locked
        ? `<div class="md-locked-banner">Comments are locked on this post.</div>`
        : replyBanner + `<form class="md-comment-form" data-comment-form="${esc(postId)}"><input maxlength="500" required placeholder="${rt ? `Reply to @${esc(rt.name)}…` : 'Write a comment…'}"><button type="submit">Send</button></form>`;
      box.innerHTML = moreBtn + (list || '<p style="font-size:13px;color:#7f746c;margin:0">No comments yet. Be the first!</p>') + composerPart;
    };

    const refreshCurrentView = async (afterDelete = false) => {
      if (currentView.name === 'profile' || currentView.name === 'user-profile') await showProfile(currentView.id || 'me', currentView.tab || 'posts', {useCache: afterDelete});
      else if (currentView.name === 'saved') await showSaved();
      else if (currentView.name === 'post') { if (afterDelete) await render({skipFetch: true}); else await showPost(currentView.id); }
      else if (currentView.name === 'moderation') await showAdmin('reports');
      else if (currentView.name === 'hidden') await showAdmin('hidden');
      else if (currentView.name === 'admin') await showAdmin(currentView.tab || 'overview');
      else await render({skipFetch: afterDelete});
    };

    const renderFeedCards = (target, more) => {
      if (!target) return;
      target.innerHTML = posts.length
        ? posts.map(p => postCard(p, {showTopComment: true})).join('')
        : `<div class="md-empty-card"><strong>No posts found</strong><p>Try another group or search term, or share the first post!</p></div>`;
      if (more) more.hidden = !nextCursor;
    };

    // --- Main Feed Screen ---
    const render = async ({skipFetch = false, silent = false} = {}) => {
      currentView = {name: 'home', id: null, tab: 'posts'};
      setCommunityHash('');
      const activeG = activeGroup !== 'all' ? groupById(activeGroup) : null;
      const dot = unreadCount > 0 ? `<span class="md-float-dot" aria-label="${unreadCount} unread">${unreadCount > 9 ? '9+' : unreadCount}</span>` : '';
      const cached = feedCache.get(feedKey());
      if (!skipFetch && cached && !posts.length) { posts = cached.posts; nextCursor = cached.next; }
      screen.innerHTML = `<section class="md-community">
        <div id="md-top-loader" class="md-top-loader"${silent ? '' : ' hidden'}></div>
        <div class="md-ptr" id="md-ptr"><span class="md-spinner is-sm" aria-hidden="true"></span><span>Refreshing feed…</span></div>
        <header class="md-community-head"><h1>Community</h1><button type="button" class="md-icon-btn" id="community-search-btn" aria-label="Search">${ICONS.search}</button></header>
        <div class="md-community-subbar">
          <button type="button" class="md-pill-btn${activeG ? ' is-active' : ''}" id="community-explore-groups">${ICONS.groups} <span>${activeG ? esc(activeG.emoji + ' ' + activeG.name) : 'Explore Groups'}</span></button>
          ${activeG ? '<button type="button" class="md-pill-btn is-clear" id="community-clear-group" aria-label="Show all groups">×</button>' : ''}
          <button type="button" class="md-pill-btn${feedSort === 'latest' ? ' is-active' : ''}" id="community-sort-latest">Latest</button>
          <button type="button" class="md-pill-btn${feedSort === 'popular' ? ' is-active' : ''}" id="community-sort-popular">Popular</button>
          ${activeQuery ? `<button type="button" class="md-pill-btn is-active" id="community-clear-q">“${esc(activeQuery)}” ×</button>` : ''}
        </div>
        <div id="community-feed" class="md-community-feed">${posts.length && (skipFetch || cached) ? posts.map(p => postCard(p, {showTopComment: true})).join('') : skeletonFeedHtml(2)}</div>
        <button id="community-more" class="md-community-more" type="button" hidden>Load more posts</button>
        <div class="md-floating-row">
          <button type="button" class="md-float-avatar" data-open-profile="me" aria-label="Open my profile">${avatarContent(meInfo.displayName, meInfo.avatarUrl)}${dot}</button>
          <button type="button" class="md-community-fab" id="community-compose-open">${ICONS.compose} <span>Write a post</span></button>
        </div>
      </section>`;
      screen.querySelector('#community-search-btn')?.addEventListener('click', openSearchSheet);
      screen.querySelector('#community-sort-latest')?.addEventListener('click', () => { feedSort = 'latest'; const c = feedCache.get(feedKey()); posts = c ? c.posts : []; nextCursor = c ? c.next : null; render({silent: !!c}); });
      screen.querySelector('#community-sort-popular')?.addEventListener('click', () => { feedSort = 'popular'; const c = feedCache.get(feedKey()); posts = c ? c.posts : []; nextCursor = c ? c.next : null; render({silent: !!c}); });
      screen.querySelector('#community-explore-groups')?.addEventListener('click', async () => {
        openGroupsSheet({mode:'filter', selected:activeGroup, onSelect:id => { activeGroup = id; const c = feedCache.get(feedKey()); posts = c ? c.posts : []; nextCursor = c ? c.next : null; render({silent: !!c}); }});
        try { const gData = await api('/api/community/groups'); if (gData.groups?.length) groups = gData.groups; } catch {}
      });
      screen.querySelector('#community-clear-group')?.addEventListener('click', () => { activeGroup = 'all'; const c = feedCache.get(feedKey()); posts = c ? c.posts : []; nextCursor = c ? c.next : null; render({silent: !!c}); });
      screen.querySelector('#community-clear-q')?.addEventListener('click', () => { activeQuery = ''; const c = feedCache.get(feedKey()); posts = c ? c.posts : []; nextCursor = c ? c.next : null; render({silent: !!c}); });
      screen.querySelector('#community-compose-open')?.addEventListener('click', () => openComposer());
      screen.querySelector('#community-more')?.addEventListener('click', () => loadFeed(true));
      if (skipFetch) { setTopLoader(false); const more = document.querySelector('#community-more'); if (more) more.hidden = !nextCursor; return; }
      await loadFeed(false, {silent: silent || !!cached});
    };

    async function loadFeed(append = false, {silent = false} = {}) {
      const target = document.querySelector('#community-feed'), more = document.querySelector('#community-more');
      if (!target || feedLoading) return;
      if (append && !nextCursor) return;
      feedLoading = true;
      if (more && append) setBtnBusy(more, true, 'Loading…', false);
      else setTopLoader(true);
      try {
        const params = new URLSearchParams();
        if (append && nextCursor) params.set('cursor', nextCursor);
        if (activeGroup && activeGroup !== 'all') params.set('group', activeGroup);
        if (activeQuery) params.set('q', activeQuery);
        if (feedSort === 'popular') params.set('sort', 'popular');
        const data = await api('/api/community/posts' + (params.toString() ? '?' + params.toString() : ''));
        posts = append ? posts.concat(data.posts || []) : (data.posts || []);
        nextCursor = data.next || null;
        if (!append) { feedCache.set(feedKey(), {posts, next: nextCursor, at: Date.now()}); if (feedKey() === 'all::latest') writeSessionCache(); }
        renderFeedCards(target, more);
      } catch (error) {
        if (!append && !silent) target.innerHTML = '<div class="md-empty-card"><p>' + esc(error.message) + '</p></div>';
        else if (!silent) toast(error.message);
        if (more) more.hidden = !nextCursor;
      } finally { feedLoading = false; setTopLoader(false); if (more) setBtnBusy(more, false); }
    }

    async function showPost(postId) {
      currentView = {name: 'post', id: postId, tab: 'posts'}; setCommunityHash('post/' + encodeURIComponent(postId));
      try {
        const cached = postCache.get(postId);
        if (cached) screen.innerHTML = `<section class="md-community"><div id="md-top-loader" class="md-top-loader"></div><header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b style="font-size:17px">Post</b><span style="width:40px"></span></header><div class="md-community-feed">${postCard(cached, {showTopComment: false})}</div></section>`;
        else screen.innerHTML = `<section class="md-community"><div id="md-top-loader" class="md-top-loader"></div><header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b style="font-size:17px">Post</b><span style="width:40px"></span></header><div class="md-community-feed">${skeletonFeedHtml(1)}</div></section>`;
        const data = cached ? {post: cached} : await api('/api/community/posts/' + encodeURIComponent(postId));
        if (!cached) screen.innerHTML = `<section class="md-community"><div id="md-top-loader" class="md-top-loader"></div><header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b style="font-size:17px">Post</b><span style="width:40px"></span></header><div class="md-community-feed">${postCard(data.post, {showTopComment: false})}</div></section>`;
        if (!viewedPosts.has(postId)) {
          viewedPosts.add(postId);
          api('/api/community/posts/' + encodeURIComponent(postId) + '/view', {method:'POST', body:'{}'}).then(v => { if (v?.viewCount) { data.post.viewCount = v.viewCount; setCommentCountOnCard(postId, data.post.commentCount || 0); } }).catch(() => {});
        }
        const box = document.querySelector('#comments-' + CSS.escape(postId));
        if (box) {
          box.hidden = false;
          box.innerHTML = loadingHtml('Loading comments…');
          try {
            const cdata = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
            commentCache.set(postId, cdata.comments || []); commentCursors.set(postId, cdata.next || null);
            renderCommentsInto(box, postId, cdata.comments || []);
          } catch (err) { box.textContent = err.message; }
        }
        setTopLoader(false);
      } catch (error) {
        screen.innerHTML = `<section class="md-community"><header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b>Post</b><span style="width:40px"></span></header><div class="md-empty-card"><strong>Post unavailable</strong><p>${esc(error.message)}</p></div></section>`;
      }
    }

    // --- Profile Page with pagination ---
    async function showProfile(id = 'me', tab = 'posts', {useCache = false, existingData = null} = {}) {
      const own = id === 'me' || id === currentUser;
      const cacheKey = own ? 'me' : id;
      currentView = {name: own ? 'profile' : 'user-profile', id, tab};
      setCommunityHash(own ? (tab === 'posts' ? 'profile' : 'profile/' + tab) : 'user/' + encodeURIComponent(id));

      const paintProfile = (data, isTabSwitchOnly = false) => {
        const p = data.profile, isMe = own || p._id === currentUser;
        if (isMe) meInfo = {displayName: p.displayName, avatarUrl: p.avatarUrl, points: p.points || 0, nextMilestone: p.nextMilestone || 200};
        const points = Number(p.points) || 0, milestone = Number(p.nextMilestone) || 200, pct = Math.min(100, Math.round((points / milestone) * 100));
        const badge = isMe && unreadCount > 0 ? `<span class="md-tab-badge">${unreadCount > 99 ? '99+' : unreadCount}</span>` : '';

        if (!isTabSwitchOnly || !screen.querySelector('#md-profile-body')) {
          screen.innerHTML = `<section class="md-community">
            <div id="md-top-loader" class="md-top-loader"${data.loading ? '' : ' hidden'}></div>
            <header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><button type="button" class="md-icon-btn" id="md-profile-menu" aria-label="Menu">⋮</button></header>
            <div class="md-profile-hero">
              <div class="md-profile-row">
                <div class="md-avatar-wrap"><div class="md-post-avatar lg">${avatarContent(p.displayName, p.avatarUrl)}</div>${isMe ? '<button type="button" class="md-avatar-plus" id="md-avatar-edit" aria-label="Edit profile photo">+</button>' : ''}</div>
                <div class="md-profile-info">
                  <div class="md-profile-name-row"><h1>${esc(p.displayName || 'Mealday cook')}</h1><button type="button" class="md-points-pill" id="md-points-info">${points} / ${milestone} points ${ICONS.info}</button></div>
                  <div class="md-points-bar"><div class="md-points-fill" style="width:${pct}%"></div></div>
                  <div class="md-profile-stats">
                    <span><b>${p.posts || 0}</b>Posts</span>
                  </div>
                </div>
              </div>
              ${p.bio ? `<p class="md-profile-bio">${esc(p.bio)}</p>` : ''}
              <div class="md-profile-btns">
                ${isMe ? `${!p.bio ? '<button type="button" class="md-pill-btn" id="md-add-bio">+ Add a bio</button>' : ''}<button type="button" class="md-pill-btn" id="md-edit-profile">Edit profile</button>` : `<button type="button" class="md-pill-btn" id="profile-block">${p.blocked ? 'Unblock' : 'Block'}</button>`}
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
          screen.querySelector('#profile-block')?.addEventListener('click', () => {
            openConfirm({
              title: p.blocked ? 'Unblock this cook?' : 'Block this cook?',
              message: p.blocked ? 'You will be able to see each other’s posts again.' : 'You will no longer see each other’s posts or interact.',
              confirmLabel: p.blocked ? 'Unblock' : 'Block', danger: !p.blocked,
              onConfirm: async () => { const r = await api('/api/community/users/' + encodeURIComponent(id) + '/block', {method:'POST', body:'{}'}); toast(r.blocked ? 'User blocked' : 'User unblocked'); profileCache.delete(cacheKey); feedCache.clear(); showProfile(id, tab); }
            });
          });
          screen.querySelectorAll('[data-ptab]').forEach(btn => { btn.onclick = () => showProfile(id, btn.dataset.ptab, {useCache: true, existingData: data}); });
        } else {
          screen.querySelectorAll('[data-ptab]').forEach(btn => btn.classList.toggle('is-active', btn.dataset.ptab === tab));
        }

        const body = screen.querySelector('#md-profile-body');
        if (tab === 'posts') {
          if (data.posts?.length) {
            body.innerHTML = `<div class="md-community-feed" id="md-profile-posts-feed">${data.posts.map(post => postCard(post, {showTopComment: false})).join('')}</div>${data.next ? '<button type="button" class="md-community-more" id="md-profile-more">Load more posts</button>' : ''}`;
            body.querySelector('#md-profile-more')?.addEventListener('click', async ev => {
              const btn = ev.currentTarget; setBtnBusy(btn, true, 'Loading…', false);
              try {
                const more = await api((own ? '/api/community/profile/me' : '/api/community/users/' + encodeURIComponent(id)) + '?cursor=' + encodeURIComponent(data.next));
                data.posts = data.posts.concat(more.posts || []); data.next = more.next || null;
                profileCache.set(cacheKey, {data, at: Date.now()}); paintProfile(data, true);
              } catch (err) { setBtnBusy(btn, false); toast(err.message); }
            });
          } else if (data.loading) body.innerHTML = skeletonFeedHtml(1);
          else if (isMe) {
            body.innerHTML = `<div class="md-profile-empty">${ICONS.bubbles}<p>Share your first ideas with the community!</p><button type="button" class="md-pill-btn" id="empty-create-post">Create a post</button><button type="button" class="md-pill-btn" id="empty-create-poll">Create a poll</button></div>`;
            body.querySelector('#empty-create-post').onclick = () => openComposer({withPoll: false});
            body.querySelector('#empty-create-poll').onclick = () => openComposer({withPoll: true});
          } else body.innerHTML = `<div class="md-profile-empty">${ICONS.bubbles}<p>No posts shared yet.</p></div>`;
        } else if (tab === 'comments') {
          body.innerHTML = loadingHtml('Loading comments…');
          setTopLoader(true);
          api('/api/community/users/' + encodeURIComponent(isMe ? 'me' : id) + '/comments').then(cData => {
            if (currentView.tab !== 'comments') return;
            const rows = cData.comments || [];
            body.innerHTML = rows.length
              ? rows.map(c => `<button type="button" class="md-comment-history-item" data-notif-post="${esc(c.postId)}"><small>On ${esc(c.postAuthor || 'a post')}${c.postCaption ? ' · "' + esc(c.postCaption) + '"' : ''}</small><p>${esc(c.text)}</p><span>${esc(relativeTime(c.createdAt))}</span></button>`).join('')
              : `<div class="md-profile-empty">${ICONS.bubbles}<p>No comments yet.</p></div>`;
          }).catch(err => { body.innerHTML = `<div class="md-empty-card"><p>${esc(err.message)}</p></div>`; }).finally(() => setTopLoader(false));
        } else if (tab === 'notifications' && isMe) {
          body.innerHTML = loadingHtml('Loading notifications…');
          setTopLoader(true);
          let notifRows = [], notifNext = null;
          const drawNotifs = () => {
            const listHtml = notifRows.length
              ? `<div class="md-notif-list">${notifRows.map(n => {
                  const unread = !n.readAt, actorName = n.actor?.name || 'A cook';
                  const actionText = n.type === 'like' ? 'liked your post.' : n.type === 'reply' ? 'replied to your comment.' : n.type === 'comment_like' ? 'liked your comment.' : 'commented on your post.';
                  const attr = `data-notif-id="${esc(n._id || '')}" data-notif-post="${esc(n.postId || '')}" data-notif-profile="${esc(n.actor?.id || '')}"`;
                  return `<button type="button" class="md-notif-item${unread ? ' is-unread' : ''}" ${attr}><span class="md-post-avatar sm">${avatarContent(actorName, n.actor?.avatar)}</span><span class="md-notif-body"><b>${esc(actorName)}</b> ${actionText}<small>${esc(relativeTime(n.createdAt))}</small></span>${unread ? '<span class="md-notif-dot" aria-label="Unread"></span>' : ''}</button>`;
                }).join('')}</div>${notifNext ? '<button type="button" class="md-community-more" id="md-notif-more">Load more notifications</button>' : ''}<div style="padding:14px 16px"><button type="button" class="md-pill-btn" id="notifications-read"${unreadCount === 0 ? ' disabled' : ''}>${unreadCount === 0 ? 'All caught up' : 'Mark all as read'}</button></div>`
              : `<div class="md-profile-empty">${ICONS.bubbles}<p>No notifications yet.</p></div>`;
            body.innerHTML = listHtml;
            body.querySelector('#md-notif-more')?.addEventListener('click', async ev => {
              const btn = ev.currentTarget; setBtnBusy(btn, true, 'Loading…', false);
              try { const more = await api('/api/community/notifications?cursor=' + encodeURIComponent(notifNext)); notifRows = notifRows.concat(more.notifications || []); notifNext = more.next || null; drawNotifs(); }
              catch (err) { setBtnBusy(btn, false); toast(err.message); }
            });
            body.querySelector('#notifications-read')?.addEventListener('click', async ev => {
              const btn = ev.currentTarget; setBtnBusy(btn, true, 'Updating…', false);
              try {
                await api('/api/community/notifications/read', {method:'POST', body:'{}'}); unreadCount = 0;
                screen.querySelectorAll('.md-notif-item.is-unread').forEach(el => { el.classList.remove('is-unread'); el.querySelector('.md-notif-dot')?.remove(); });
                screen.querySelector('[data-ptab="notifications"] .md-tab-badge')?.remove();
                setBtnBusy(btn, false); btn.disabled = true; btn.textContent = 'All caught up'; toast('Activity marked as read.');
              } catch (err) { setBtnBusy(btn, false); toast(err.message); }
            });
          };
          api('/api/community/notifications').then(nData => {
            if (currentView.tab !== 'notifications') return;
            notifRows = nData.notifications || []; notifNext = nData.next || null;
            unreadCount = typeof nData.unreadCount === 'number' ? nData.unreadCount : notifRows.filter(n => !n.readAt).length;
            drawNotifs();
          }).catch(err => { body.innerHTML = `<div class="md-empty-card"><p>${esc(err.message)}</p></div>`; }).finally(() => setTopLoader(false));
        }
      };

      if (existingData) { paintProfile(existingData, true); return; }
      const cached = profileCache.get(cacheKey);
      if (cached) { paintProfile(cached.data, false); if (useCache && Date.now() - cached.at < 30000) return; setTopLoader(true); }
      else if (own) paintProfile({loading: true, profile: {_id: currentUser, displayName: meInfo.displayName, avatarUrl: meInfo.avatarUrl, bio: '', posts: 0, points: meInfo.points || 0, nextMilestone: meInfo.nextMilestone || 200}, posts: [], next: null}, false);
      else screen.innerHTML = `<section class="md-community"><div id="md-top-loader" class="md-top-loader"></div><header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><span></span></header>${skeletonProfileHtml()}</section>`;
      try {
        const data = await api(own ? '/api/community/profile/me' : '/api/community/users/' + encodeURIComponent(id));
        profileCache.set(cacheKey, {data, at: Date.now()});
        if (currentView.name === (own ? 'profile' : 'user-profile') && currentView.id === id) paintProfile(data, false);
      } catch (error) { if (!cached) toast(error.message); }
      finally { setTopLoader(false); }
    }

    async function showSaved(append = false, stateRef = null) {
      currentView = {name: 'saved', id: null, tab: 'posts'}; setCommunityHash('saved');
      const state = stateRef || {posts: [], next: null};
      if (!append) {
        screen.innerHTML = `<section class="md-community"><div id="md-top-loader" class="md-top-loader"></div><header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b style="font-size:17px">Saved posts</b><span style="width:40px"></span></header><div class="md-community-feed">${skeletonFeedHtml(2)}</div></section>`;
      } else {
        setTopLoader(true);
        setBtnBusy(screen.querySelector('#md-saved-more'), true, 'Loading…', false);
      }
      try {
        const data = await api('/api/community/saved' + (append && state.next ? '?cursor=' + encodeURIComponent(state.next) : ''));
        state.posts = append ? state.posts.concat(data.posts || []) : (data.posts || []); state.next = data.next || null;
        screen.innerHTML = `<section class="md-community">
          <div id="md-top-loader" class="md-top-loader" hidden></div>
          <header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="home" aria-label="Back to feed">${ICONS.back}</button><b style="font-size:17px">Saved posts</b><span style="width:40px"></span></header>
          <div class="md-community-feed">${state.posts.length ? state.posts.map(p => postCard(p, {showTopComment: false})).join('') : '<div class="md-empty-card"><strong>No saved posts yet</strong><p>Tap the bookmark icon on any post to save it here.</p></div>'}</div>
          ${state.next ? '<button type="button" class="md-community-more" id="md-saved-more">Load more saved posts</button>' : ''}
        </section>`;
        screen.querySelector('#md-saved-more')?.addEventListener('click', () => showSaved(true, state));
      } catch (error) { setTopLoader(false); if (append) setBtnBusy(screen.querySelector('#md-saved-more'), false); toast(error.message); }
    }

    const AUDIT_LABELS = {
      pin_post: 'Pinned a post', unpin_post: 'Unpinned a post',
      lock_comments: 'Locked comments', unlock_comments: 'Unlocked comments',
      report_hide: 'Hid reported post', report_dismiss: 'Dismissed post report', report_restore: 'Restored reported post',
      comment_report_hide: 'Deleted reported comment', comment_report_dismiss: 'Dismissed comment report',
      restore_post: 'Restored hidden post', delete_post: 'Deleted post', mute_user: 'Muted cook', ban_user: 'Banned cook', unmute_user: 'Unmuted cook'
    };

    async function showAdmin(tab = 'overview') {
      if (!isAdmin) { toast('Moderator access required.'); return showProfile('me', 'posts'); }
      const allowed = ['overview', 'reports', 'users', 'hidden', 'activity'];
      const active = allowed.includes(tab) ? tab : 'overview';
      currentView = {name: 'admin', id: null, tab: active};
      setCommunityHash(active === 'overview' ? 'admin' : 'admin/' + active);
      const tabBtns = [
        ['overview', 'Overview'],
        ['reports', 'Reports' + (openReportsCount > 0 ? ` <span class="md-tab-badge">${openReportsCount > 99 ? '99+' : openReportsCount}</span>` : '')],
        ['users', 'Users'],
        ['hidden', 'Hidden'],
        ['activity', 'Activity']
      ].map(([id, label]) => `<button type="button" class="md-pill-btn${active === id ? ' is-active' : ''}" data-admin-tab="${id}">${label}</button>`).join('');
      screen.innerHTML = `<section class="md-community">
        <div id="md-top-loader" class="md-top-loader"></div>
        <header class="md-profile-top"><button type="button" class="md-icon-btn" data-community-page="profile" aria-label="Back">${ICONS.back}</button><b style="font-size:17px">Admin Console</b><span style="width:40px"></span></header>
        <div class="md-admin-tabs">${tabBtns}</div>
        <div id="md-admin-body">${loadingHtml('Loading admin data…')}</div>
      </section>`;
      screen.querySelectorAll('[data-admin-tab]').forEach(btn => { btn.onclick = () => showAdmin(btn.dataset.adminTab); });
      const body = screen.querySelector('#md-admin-body');

      try {
        if (active === 'overview') {
          const s = await api('/api/community/admin/overview');
          openReportsCount = Number(s.openReports) || 0;
          const maxG = Math.max(1, ...(s.topGroups || []).map(g => g.count || 0));
          const groupRows = (s.topGroups || []).map(g => {
            const info = groupById(g.id);
            const pct = Math.round((g.count / maxG) * 100);
            return `<div class="md-admin-group-row"><span>${esc(info.emoji)} ${esc(info.name)}</span><div class="md-gbar"><i style="width:${pct}%"></i></div><b>${g.count}</b></div>`;
          }).join('');
          body.innerHTML = `<div class="md-admin-grid">
            <div class="md-stat-card"><b>${formatCount(s.posts)}</b><span>Posts</span></div>
            <div class="md-stat-card"><b>${formatCount(s.users)}</b><span>Cooks</span></div>
            <div class="md-stat-card"><b>${formatCount(s.comments)}</b><span>Comments</span></div>
            <div class="md-stat-card"><b>${formatCount(s.likes)}</b><span>Likes</span></div>
            <div class="md-stat-card"><b>${formatCount(s.active7d)}</b><span>Active (7d)</span></div>
            <div class="md-stat-card${s.openReports > 0 ? ' is-alert' : ''}"><b>${s.openReports}</b><span>Open reports</span></div>
            <div class="md-stat-card"><b>${s.hiddenPosts}</b><span>Hidden posts</span></div>
            <div class="md-stat-card"><b>${s.mutedUsers}</b><span>Muted / banned</span></div>
          </div>
          ${groupRows ? `<div class="md-admin-box"><h4>Top groups</h4>${groupRows}</div>` : ''}
          <div class="md-admin-box">
            <h4>Quick actions</h4>
            <button type="button" class="md-pill-btn is-active" id="md-admin-announce" style="justify-content:center;width:100%;min-height:42px">${ICONS.pin.replace(/width="18" height="18"/,'width="15" height="15"')} Post pinned announcement</button>
          </div>`;
          body.querySelector('#md-admin-announce')?.addEventListener('click', () => openComposer({initialGroup: 'mealday-news', initialPinned: true}));
        } else if (active === 'reports') {
          let sub = 'open';
          const loadReports = async () => {
            body.innerHTML = `<div style="display:flex;gap:7px;padding:12px 16px 4px"><button type="button" class="md-pill-btn${sub === 'open' ? ' is-active' : ''}" data-rsub="open">Open</button><button type="button" class="md-pill-btn${sub === 'history' ? ' is-active' : ''}" data-rsub="history">History</button></div><div id="md-reports-list">${loadingHtml('Loading reports…')}</div>`;
            body.querySelectorAll('[data-rsub]').forEach(b => { b.onclick = () => { sub = b.dataset.rsub; loadReports(); }; });
            const listEl = body.querySelector('#md-reports-list');
            if (sub === 'open') {
              const data = await api('/api/community/admin/reports');
              openReportsCount = (data.reports || []).length;
              const cards = (data.reports || []).map(r => {
                const isComment = r.type === 'comment';
                const targetAuthorId = isComment ? (r.comment?.user?.id || '') : (r.post?.userId || '');
                const targetAuthorName = isComment ? (r.comment?.user?.name || 'Cook') : (r.post?.author?.name || 'Cook');
                let preview = `<p class="md-mod-missing">Reported ${isComment ? 'comment' : 'post'} is no longer available.</p>`;
                if (isComment && r.comment) {
                  preview = `<div class="md-mod-preview"><div class="md-mod-preview-head"><span class="md-post-avatar sm">${avatarContent(targetAuthorName, r.comment.user?.avatar)}</span><div><b>${esc(targetAuthorName)}</b><small>Comment · ${esc(relativeTime(r.comment.createdAt))}</small></div></div><p>${esc(r.comment.text)}</p></div>`;
                } else if (!isComment && r.post) {
                  const p = r.post, mediaUrl = esc(p.mediaUrl || '');
                  const media = !mediaUrl ? '' : p.mediaType === 'video' ? `<video controls playsinline preload="metadata"><source src="${mediaUrl}"></video>` : `<img src="${esc(fastImageUrl(p.mediaUrl, 600))}" alt="Reported post media" loading="lazy">`;
                  preview = `<div class="md-mod-preview"><div class="md-mod-preview-head"><span class="md-post-avatar sm">${avatarContent(targetAuthorName, p.author?.avatar)}</span><div><b>${esc(targetAuthorName)}</b><small>${esc(relativeTime(p.createdAt))}${p.status && p.status !== 'published' ? ' · ' + esc(p.status) : ''}</small></div></div>${p.caption ? `<p>${esc(p.caption)}</p>` : ''}${media}</div>`;
                }
                return `<article class="md-mod-card"><div><span class="md-admin-badge">${isComment ? 'Comment report' : 'Post report'}</span> <b style="margin-left:4px">${esc(r.reason)}</b><p style="font-size:12.5px;color:#6f645c;margin:4px 0 0">${esc(r.details || 'No additional details')}</p></div>${preview}<div style="display:flex;flex-wrap:wrap;gap:7px"><button class="md-pill-btn is-active" data-moderate="${esc(r._id)}" data-action="hide">${isComment ? 'Delete comment' : 'Hide post'}</button><button class="md-pill-btn" data-moderate="${esc(r._id)}" data-action="dismiss">Dismiss</button>${targetAuthorId ? `<button class="md-pill-btn" data-admin-mute="${esc(targetAuthorId)}" data-admin-mute-name="${esc(targetAuthorName)}">Mute author</button>` : ''}${!isComment && r.post ? `<button class="md-pill-btn" style="color:#b43a24;border-color:#e9c3bc" data-admin-del-post="${esc(r.post._id)}">Delete forever</button>` : ''}</div></article>`;
              }).join('');
              listEl.innerHTML = cards || '<div class="md-empty-card"><strong>No open reports</strong><p>Everything looks clean right now.</p></div>';
              listEl.querySelectorAll('[data-admin-mute]').forEach(btn => { btn.onclick = () => openMuteUserSheet(btn.dataset.adminMute, btn.dataset.adminMuteName, loadReports); });
              listEl.querySelectorAll('[data-admin-del-post]').forEach(btn => {
                btn.onclick = () => openConfirm({
                  title: 'Delete post forever?', message: 'This permanently deletes the post and removes its media from Cloudinary.', confirmLabel: 'Delete forever', danger: true,
                  onConfirm: async () => { await api('/api/community/posts/' + encodeURIComponent(btn.dataset.adminDelPost), {method:'DELETE'}); toast('Post deleted permanently.'); loadReports(); }
                });
              });
            } else {
              const hist = await api('/api/community/admin/reports/history');
              const rows = (hist.reports || []).map(r => `<div class="md-audit-row"><div><span class="md-admin-badge">${esc(r.type === 'comment' ? 'Comment' : 'Post')}</span> <b>${esc(r.status)}</b> · ${esc(r.reason)}</div><small>${esc(r.details || 'No details')} · ${esc(relativeTime(r.reviewedAt || r.createdAt))}</small></div>`).join('');
              listEl.innerHTML = rows || '<div class="md-empty-card"><strong>No reviewed reports yet</strong></div>';
            }
          };
          await loadReports();
        } else if (active === 'users') {
          let timer = null;
          body.innerHTML = `<div class="md-admin-search"><input id="md-admin-user-q" type="search" placeholder="Search cooks by name or @username…" autocomplete="off"></div><div id="md-admin-users-list">${loadingHtml('Loading cooks…')}</div>`;
          const listEl = body.querySelector('#md-admin-users-list');
          const loadUsers = async (q = '') => {
            listEl.innerHTML = loadingHtml('Loading cooks…');
            const data = await api('/api/community/admin/users' + (q ? '?q=' + encodeURIComponent(q) : ''));
            const rows = data.users || [];
            listEl.innerHTML = rows.length ? rows.map(u => {
              const muteTxt = u.muted ? (u.permanent ? 'Banned' : `Muted · until ${new Date(u.mutedUntil).toLocaleDateString(undefined,{day:'numeric',month:'short'})}`) : '';
              return `<div class="md-admin-user-card"><div class="md-admin-user-top"><span class="md-post-avatar sm">${avatarContent(u.displayName, u.avatarUrl)}</span><div style="flex:1;min-width:0"><b>${esc(u.displayName)}</b> ${muteTxt ? `<span class="md-mute-badge">${esc(muteTxt)}</span>` : ''}<small style="display:block;color:#7f746c;font-size:12px">@${esc(u.username)} · ${u.posts} posts · ${u.comments} comments</small></div></div><div class="md-admin-user-acts"><button type="button" class="md-pill-btn" data-open-profile="${esc(u._id)}">View</button>${u.muted ? `<button type="button" class="md-pill-btn is-active" data-admin-unmute="${esc(u._id)}">Unmute</button>` : (String(u._id) !== String(currentUser) ? `<button type="button" class="md-pill-btn" style="color:#b43a24;border-color:#e9c3bc" data-admin-mute="${esc(u._id)}" data-admin-mute-name="${esc(u.displayName)}">Mute / Ban</button>` : '')}</div></div>`;
            }).join('') : '<div class="md-empty-card"><strong>No matching cooks</strong></div>';
            listEl.querySelectorAll('[data-admin-mute]').forEach(btn => { btn.onclick = () => openMuteUserSheet(btn.dataset.adminMute, btn.dataset.adminMuteName, () => loadUsers(q)); });
            listEl.querySelectorAll('[data-admin-unmute]').forEach(btn => {
              btn.onclick = async () => {
                setBtnBusy(btn, true, 'Updating…', false);
                try { await api('/api/community/admin/users/' + encodeURIComponent(btn.dataset.adminUnmute) + '/unmute', {method:'POST', body:'{}'}); toast('User unmuted.'); loadUsers(q); }
                catch (err) { setBtnBusy(btn, false); toast(err.message); }
              };
            });
          };
          body.querySelector('#md-admin-user-q').addEventListener('input', e => { clearTimeout(timer); timer = setTimeout(() => loadUsers(e.target.value.trim()), 250); });
          await loadUsers('');
        } else if (active === 'hidden') {
          const data = await api('/api/community/admin/hidden');
          body.innerHTML = data.posts?.length ? data.posts.map(p => {
            const media = p.mediaUrl ? (p.mediaType === 'video' ? `<video controls playsinline preload="metadata" style="width:100%;max-height:180px;border-radius:10px;background:#181818"><source src="${esc(p.mediaUrl)}"></video>` : `<img src="${esc(fastImageUrl(p.mediaUrl, 600))}" alt="" style="width:100%;max-height:180px;object-fit:cover;border-radius:10px" loading="lazy">`) : '';
            return `<article class="md-mod-card"><b>${esc(p.author?.name || 'Cook')}</b><p style="margin:0;font-size:13.5px">${esc(p.caption || 'Media post')}</p>${media}<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="md-pill-btn is-active" data-restore="${esc(p._id)}">Restore post</button><button class="md-pill-btn" style="color:#b43a24;border-color:#e9c3bc" data-hidden-del="${esc(p._id)}">Delete forever</button></div></article>`;
          }).join('') : '<div class="md-empty-card"><strong>No hidden posts</strong></div>';
          body.querySelectorAll('[data-hidden-del]').forEach(btn => {
            btn.onclick = () => openConfirm({
              title: 'Delete hidden post forever?', message: 'This permanently deletes the post and removes its media from Cloudinary.', confirmLabel: 'Delete forever', danger: true,
              onConfirm: async () => { await api('/api/community/posts/' + encodeURIComponent(btn.dataset.hiddenDel), {method:'DELETE'}); toast('Post deleted permanently.'); showAdmin('hidden'); }
            });
          });
        } else if (active === 'activity') {
          const data = await api('/api/community/admin/audit');
          body.innerHTML = data.logs?.length
            ? data.logs.map(l => `<div class="md-audit-row"><b>${esc(AUDIT_LABELS[l.action] || l.action)}</b><small>${esc(l.targetType)} · ${esc(l.detail || l.targetId)} · ${esc(relativeTime(l.createdAt))}</small></div>`).join('')
            : '<div class="md-empty-card"><strong>No admin activity yet</strong></div>';
        }
      } catch (err) {
        body.innerHTML = `<div class="md-empty-card"><p>${esc(err.message)}</p></div>`;
      } finally { setTopLoader(false); }
    }
    const showModeration = () => showAdmin('reports');
    const showHidden = () => showAdmin('hidden');

    // --- Event Delegation ---
    screen.addEventListener('click', async event => {
      const lb = event.target.closest('[data-lightbox]');
      if (lb) {
        if (Date.now() - lastDoubleTapAt < 420) return;
        const grid = lb.closest('.md-media-grid');
        if (grid) {
          const allImgs = Array.from(grid.querySelectorAll('[data-lightbox]')).map(el => el.dataset.lightbox);
          openLightbox(allImgs, Number(lb.dataset.lbIdx) || 0);
        } else openLightbox(lb.dataset.lightbox);
        return;
      }
      const page = event.target.closest('[data-community-page]');
      if (page) {
        const v = page.dataset.communityPage;
        if (v === 'profile') showProfile('me', 'posts');
        else if (v === 'saved') showSaved();
        else if (v === 'notifications') showProfile('me', 'notifications');
        else if (v === 'moderation') showModeration();
        else if (v === 'hidden') showHidden();
        else if (v === 'admin') showAdmin('overview');
        else render();
        return;
      }
      const expand = event.target.closest('[data-expand-caption]');
      if (expand) { const id = expand.dataset.expandCaption; expandedCaptions.add(id); const p = postCache.get(id); const pEl = expand.closest('.md-post-caption'); if (p && pEl) pEl.outerHTML = renderCaption(id, p.caption || ''); return; }
      const groupFilter = event.target.closest('[data-filter-group]');
      if (groupFilter) { activeGroup = groupFilter.dataset.filterGroup; render(); return; }
      const viewRecipeBtn = event.target.closest('[data-view-recipe]');
      if (viewRecipeBtn) { if (viewRecipeBtn.dataset.viewRecipe) location.hash = '#recipe/' + encodeURIComponent(viewRecipeBtn.dataset.viewRecipe); return; }
      const addWeekBtn = event.target.closest('[data-add-recipe-week]');
      if (addWeekBtn) {
        const rid = addWeekBtn.dataset.addRecipeWeek; if (!rid) return;
        setBtnBusy(addWeekBtn, true, 'Opening…', true);
        location.hash = '#recipe/' + encodeURIComponent(rid);
        let tries = 0;
        const clickPlace = () => { const placeBtn = document.querySelector('#screen [data-action="place-recipe"]'); if (placeBtn) { placeBtn.click(); return; } if (++tries < 40) setTimeout(clickPlace, 100); };
        setTimeout(clickPlace, 120); return;
      }
      const shareCooked = event.target.closest('[data-share-cooked-id]');
      if (shareCooked) {
        event.preventDefault(); event.stopPropagation();
        setBtnBusy(shareCooked, true, 'Opening…', false);
        try { await window.mealdayShareRecipe?.(shareCooked.dataset.shareCookedId, shareCooked.dataset.shareCookedName || ''); }
        finally { setBtnBusy(shareCooked, false); }
        return;
      }
      const sharePost = event.target.closest('[data-share-post]');
      if (sharePost) { const p = postCache.get(sharePost.dataset.sharePost); if (p) openShareSheet(p); return; }
      const notifPost = event.target.closest('[data-notif-post]');
      if (notifPost) {
        const nid = notifPost.dataset.notifId;
        if (nid && notifPost.classList.contains('is-unread')) {
          notifPost.classList.remove('is-unread');
          notifPost.querySelector('.md-notif-dot')?.remove();
          unreadCount = Math.max(0, unreadCount - 1);
          const badge = screen.querySelector('[data-ptab="notifications"] .md-tab-badge');
          if (badge) { if (unreadCount > 0) badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount); else badge.remove(); }
          api('/api/community/notifications/' + encodeURIComponent(nid) + '/read', {method:'POST', body:'{}'}).catch(() => {});
        }
        if (notifPost.dataset.notifPost) showPost(notifPost.dataset.notifPost);
        else if (notifPost.dataset.notifProfile) showProfile(notifPost.dataset.notifProfile, 'posts');
        return;
      }
      const notifProfile = event.target.closest('[data-notif-profile]');
      if (notifProfile?.dataset.notifProfile) { showProfile(notifProfile.dataset.notifProfile, 'posts'); return; }
      const openProfile = event.target.closest('[data-open-profile]');
      if (openProfile?.dataset.openProfile) { showProfile(openProfile.dataset.openProfile, 'posts'); return; }
      const menuBtn = event.target.closest('[data-post-menu]');
      if (menuBtn) { openPostMenuSheet(menuBtn.dataset.postMenu); return; }

      const loadMoreC = event.target.closest('[data-load-more-comments]');
      if (loadMoreC) {
        const postId = loadMoreC.dataset.loadMoreComments, cur = commentCursors.get(postId);
        if (!cur) return; setBtnBusy(loadMoreC, true, 'Loading…', false);
        try {
          const data = await api(`/api/community/posts/${encodeURIComponent(postId)}/comments?cursor=${encodeURIComponent(cur)}`);
          const merged = (data.comments || []).concat(commentCache.get(postId) || []);
          commentCache.set(postId, merged); commentCursors.set(postId, data.next || null);
          const box = document.querySelector('#comments-' + CSS.escape(postId)); if (box) renderCommentsInto(box, postId, merged);
        } catch (err) { setBtnBusy(loadMoreC, false); toast(err.message); }
        return;
      }

      const replyBtn = event.target.closest('[data-reply-comment]');
      if (replyBtn) {
        const postId = replyBtn.dataset.postId;
        replyTargets.set(postId, {id: replyBtn.dataset.replyComment, name: replyBtn.dataset.replyName || 'Cook'});
        const box = document.querySelector('#comments-' + CSS.escape(postId));
        if (box) {
          box.hidden = false;
          if (commentCache.has(postId)) renderCommentsInto(box, postId, commentCache.get(postId));
          else {
            box.innerHTML = loadingHtml('Loading comments…');
            try {
              const data = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
              commentCache.set(postId, data.comments || []); commentCursors.set(postId, data.next || null);
              renderCommentsInto(box, postId, data.comments || []);
            } catch (err) { box.textContent = err.message; }
          }
          box.querySelector('input')?.focus();
        }
        return;
      }
      const cancelReply = event.target.closest('[data-cancel-reply]');
      if (cancelReply) {
        const postId = cancelReply.dataset.cancelReply; replyTargets.delete(postId);
        const box = document.querySelector('#comments-' + CSS.escape(postId)); if (box) renderCommentsInto(box, postId, commentCache.get(postId) || []);
        return;
      }
      const editC = event.target.closest('[data-edit-comment]');
      if (editC) { openEditCommentSheet(editC.dataset.postId, editC.dataset.editComment, editC.dataset.commentText || ''); return; }
      const repC = event.target.closest('[data-report-comment]');
      if (repC) { openReportSheet(repC.dataset.postId, repC.dataset.reportComment); return; }

      const voteBtn = event.target.closest('[data-vote-post]');
      if (voteBtn) {
        const postId = voteBtn.dataset.votePost, optionId = voteBtn.dataset.voteOpt, box = voteBtn.closest('[data-poll-box]');
        const allOpts = box ? Array.from(box.querySelectorAll('[data-vote-post]')) : [voteBtn];
        allOpts.forEach(b => { b.disabled = true; });
        const origHtml = voteBtn.innerHTML;
        voteBtn.insertAdjacentHTML('beforeend', '<span class="md-spinner is-sm" aria-hidden="true"></span>');
        try {
          const res = await api('/api/community/posts/' + encodeURIComponent(postId) + '/vote', {method:'POST', body:JSON.stringify({optionId})});
          if (res.poll) { const p = postCache.get(postId); if (p) p.poll = res.poll; if (box) box.outerHTML = renderPoll(postId, res.poll); }
        } catch (err) { allOpts.forEach(b => { b.disabled = false; }); voteBtn.innerHTML = origHtml; toast(err.message); }
        return;
      }
      const likeCommentBtn = event.target.closest('[data-like-comment]');
      if (likeCommentBtn) {
        const commentId = likeCommentBtn.dataset.likeComment, postId = likeCommentBtn.dataset.postId;
        likeCommentBtn.disabled = true;
        try {
          const res = await api(`/api/community/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}/like`, {method:'POST', body:'{}'});
          likeCommentBtn.classList.toggle('is-liked', !!res.liked);
          if (likeCommentBtn.closest('.md-tc-actions')) likeCommentBtn.innerHTML = `${res.liked ? ICONS.heartFill : ICONS.heart} <span>${res.likeCount > 0 ? res.likeCount : 'Like'}</span>`;
          else likeCommentBtn.textContent = `${res.liked ? '♥' : '♡'} ${res.likeCount > 0 ? res.likeCount : 'Like'}`;
        } catch (err) { toast(err.message); } finally { likeCommentBtn.disabled = false; }
        return;
      }
      const delComment = event.target.closest('[data-delete-comment]');
      if (delComment) {
        const commentId = delComment.dataset.deleteComment, postId = delComment.dataset.postId;
        openConfirm({
          title: 'Delete comment?', message: 'This comment will be removed from the post.', confirmLabel: 'Delete', danger: true,
          onConfirm: async () => {
            const result = await api(`/api/community/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`, {method:'DELETE'});
            const box = document.querySelector('#comments-' + CSS.escape(postId));
            if (box) {
              const rows = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
              commentCache.set(postId, rows.comments || []); commentCursors.set(postId, rows.next || null);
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
        const postId = like.dataset.like; like.disabled = true;
        const stat = screen.querySelector('[data-like-stat="' + CSS.escape(postId) + '"]');
        const wasLiked = like.classList.contains('is-liked'), oldCount = Number.parseInt(stat?.textContent.replace(/[^0-9]/g, '') || '0', 10) || 0;
        like.classList.toggle('is-liked', !wasLiked); like.innerHTML = `${!wasLiked ? ICONS.heartFill : ICONS.heart} <span>${!wasLiked ? 'Liked' : 'Like'}</span>`;
        if (stat) stat.innerHTML = `${ICONS.heartFill} ${Math.max(0, oldCount + (wasLiked ? -1 : 1))}`;
        try {
          const data = await api('/api/community/posts/' + encodeURIComponent(postId) + '/like', {method:'POST', body:'{}'});
          like.classList.toggle('is-liked', !!data.liked); like.innerHTML = `${data.liked ? ICONS.heartFill : ICONS.heart} <span>${data.liked ? 'Liked' : 'Like'}</span>`;
          if (stat) stat.innerHTML = `${ICONS.heartFill} ${data.likeCount}`;
        } catch (err) {
          like.classList.toggle('is-liked', wasLiked); like.innerHTML = `${wasLiked ? ICONS.heartFill : ICONS.heart} <span>${wasLiked ? 'Liked' : 'Like'}</span>`;
          if (stat) stat.innerHTML = `${ICONS.heartFill} ${oldCount}`; toast(err.message);
        } finally { like.disabled = false; }
        return;
      }
      const save = event.target.closest('[data-save]');
      if (save) {
        const postId = save.dataset.save; save.disabled = true;
        const prevHtml = save.innerHTML;
        save.innerHTML = '<span class="md-spinner is-sm" aria-hidden="true"></span>';
        try {
          const data = await api('/api/community/posts/' + encodeURIComponent(postId) + '/save', {method:'POST', body:'{}'});
          refreshSaveBtn(postId, data.saved); const p = postCache.get(postId); if (p) p.saved = data.saved;
          if (!data.saved && currentView.name === 'saved') showSaved();
        } catch (err) { save.innerHTML = prevHtml; toast(err.message); } finally { save.disabled = false; }
        return;
      }
      const comment = event.target.closest('[data-comment]');
      if (comment) {
        const id = comment.dataset.comment, box = document.querySelector('#comments-' + CSS.escape(id)); if (!box) return;
        box.hidden = !box.hidden;
        if (!box.hidden) {
          box.innerHTML = loadingHtml('Loading comments…');
          try {
            const data = await api('/api/community/posts/' + encodeURIComponent(id) + '/comments');
            commentCache.set(id, data.comments || []); commentCursors.set(id, data.next || null);
            renderCommentsInto(box, id, data.comments || []); box.querySelector('input')?.focus();
          } catch (err) { box.textContent = err.message; }
        }
        return;
      }
      const moderate = event.target.closest('[data-moderate]');
      if (moderate) {
        setBtnBusy(moderate, true, 'Updating…', false);
        try { await api('/api/community/admin/reports/' + encodeURIComponent(moderate.dataset.moderate), {method:'PATCH', body:JSON.stringify({action:moderate.dataset.action})}); openReportsCount = Math.max(0, openReportsCount - 1); toast('Report reviewed.'); showModeration(); }
        catch (err) { setBtnBusy(moderate, false); toast(err.message); }
        return;
      }
      const restore = event.target.closest('[data-restore]');
      if (restore) {
        setBtnBusy(restore, true, 'Restoring…', false);
        try { await api('/api/community/admin/posts/' + encodeURIComponent(restore.dataset.restore) + '/restore', {method:'POST', body:'{}'}); toast('Post restored.'); showHidden(); }
        catch (err) { setBtnBusy(restore, false); toast(err.message); }
      }
    });

    screen.addEventListener('submit', async event => {
      const form = event.target.closest('[data-comment-form]'); if (!form) return;
      event.preventDefault();
      const postId = form.dataset.commentForm, input = form.querySelector('input'), text = input.value.trim();
      if (!text) return;
      const submitBtn = form.querySelector('button[type=submit]');
      setBtnBusy(submitBtn, true, 'Sending…', true);
      input.disabled = true;
      const rt = replyTargets.get(postId);
      try {
        const added = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments', {method:'POST', body:JSON.stringify({text, ...(rt ? {parentId: rt.id, replyToName: rt.name} : {})})});
        replyTargets.delete(postId); toast('Comment added.');
        const box = form.closest('.md-post-comments');
        if (added.comment) {
          const updated = [...(commentCache.get(postId) || []), added.comment];
          commentCache.set(postId, updated); renderCommentsInto(box, postId, updated);
        } else {
          const rows = await api('/api/community/posts/' + encodeURIComponent(postId) + '/comments');
          commentCache.set(postId, rows.comments || []); renderCommentsInto(box, postId, rows.comments || []);
        }
        if (typeof added.commentCount === 'number') setCommentCountOnCard(postId, added.commentCount);
      } catch (err) { input.disabled = false; setBtnBusy(submitBtn, false); toast(err.message); }
    });

    // --- Bootstrap & Routing ---
    const loadCommunityBootstrap = async () => {
      try {
        const res = await fetch('/api/community/bootstrap', {credentials:'same-origin'});
        if (res.ok) {
          const data = await res.json();
          if (!data.signedIn || !data.user) return {signedIn: false};
          csrf = data.csrf || ''; currentUser = data.user.id || null; isAdmin = !!data.admin;
          unreadCount = typeof data.unreadCount === 'number' ? data.unreadCount : 0;
          openReportsCount = typeof data.openReportsCount === 'number' ? data.openReportsCount : 0;
          if (Array.isArray(data.groups) && data.groups.length) groups = data.groups;
          if (data.me) meInfo = {...meInfo, ...data.me};
          if (Array.isArray(data.posts)) { posts = data.posts; nextCursor = data.next || null; feedCache.set('all::latest', {posts, next: nextCursor, at: Date.now()}); writeSessionCache(); }
          sessionReady = true; return {signedIn: true, hasFeed: Array.isArray(data.posts)};
        }
      } catch {}
      const account = await fetch('/api/account', {credentials:'same-origin'}).then(r => r.json());
      csrf = account.csrf || ''; currentUser = account.user?.id || null;
      if (!account.user) return {signedIn: false};
      const [status, feed] = await Promise.all([api('/api/community/session'), api('/api/community/posts').catch(() => null)]);
      isAdmin = !!status.admin; unreadCount = typeof status.unreadCount === 'number' ? status.unreadCount : 0;
      openReportsCount = typeof status.openReportsCount === 'number' ? status.openReportsCount : 0;
      if (Array.isArray(status.groups) && status.groups.length) groups = status.groups;
      if (status.me) meInfo = {...meInfo, ...status.me};
      if (feed && Array.isArray(feed.posts)) { posts = feed.posts; nextCursor = feed.next || null; feedCache.set('all::latest', {posts, next: nextCursor, at: Date.now()}); }
      sessionReady = true; return {signedIn: true, hasFeed: !!(feed && Array.isArray(feed.posts))};
    };

    const showSignInGate = () => {
      screen.innerHTML = '<section style="padding:35px 16px"><h1>Join the Mealday Community</h1><p style="color:#6f645c;line-height:1.6;margin:12px 0 20px">Sign in to share your dishes, vote in polls, and join the conversation.</p><button class="button primary" id="community-login">Go to sign in</button></section>';
      document.querySelector('#community-login').onclick = () => location.hash = '#login';
    };

    const openCommunityRoute = async (hash = location.hash) => {
      markNavActive();
      const target = hash.replace(/^#community\/?/, '');
      if (!sessionReady) {
        button.classList.add('md-nav-loading');
        const showCachedNow = posts.length > 0 && (!target || target === '');
        if (showCachedNow) { render({skipFetch: true}); setTopLoader(true); }
        else if (target === 'profile' || target.startsWith('profile/')) showProfile('me', target.split('/')[1] || 'posts', {useCache: true});
        else screen.innerHTML = `<section class="md-community"><div id="md-top-loader" class="md-top-loader"></div><header class="md-community-head"><h1>Community</h1></header>${skeletonFeedHtml(2)}</section>`;
        try {
          const boot = await loadCommunityBootstrap();
          if (!boot.signedIn) return showSignInGate();
          if (target === 'profile') return showProfile('me', 'posts');
          if (target === 'profile/comments') return showProfile('me', 'comments');
          if (target === 'profile/notifications') return showProfile('me', 'notifications');
          if (target === 'saved') return showSaved();
          if (target === 'moderation') return showModeration();
          if (target === 'hidden') return showHidden();
          if (target === 'admin' || target.startsWith('admin/')) return showAdmin(target.split('/')[1] || 'overview');
          if (target.startsWith('post/')) return showPost(decodeURIComponent(target.slice(5)));
          if (target.startsWith('user/')) return showProfile(decodeURIComponent(target.slice(5)), 'posts');
          await render({skipFetch: boot.hasFeed});
        } catch (error) { setTopLoader(false); if (!showCachedNow) screen.textContent = error.message; }
        finally { button.classList.remove('md-nav-loading'); }
        main?.focus({preventScroll: true}); return;
      }
      if (target === 'profile') await showProfile('me', 'posts');
      else if (target === 'profile/comments') await showProfile('me', 'comments');
      else if (target === 'profile/notifications') await showProfile('me', 'notifications');
      else if (target === 'saved') await showSaved();
      else if (target === 'moderation') await showModeration();
      else if (target === 'hidden') await showHidden();
      else if (target === 'admin' || target.startsWith('admin/')) await showAdmin(target.split('/')[1] || 'overview');
      else if (target.startsWith('post/')) await showPost(decodeURIComponent(target.slice(5)));
      else if (target.startsWith('user/')) await showProfile(decodeURIComponent(target.slice(5)), 'posts');
      else {
        const cached = feedCache.get(feedKey());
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
      setCommunityHash(''); markNavActive();
      if (!sessionReady) {
        const boot = await loadCommunityBootstrap().catch(() => ({signedIn: false}));
        if (!boot.signedIn) return showSignInGate();
        await render({skipFetch: boot.hasFeed});
      }
      openComposer({initialRecipe: recipe, initialCaption: `Just cooked ${recipe.name}!`});
    };

    const enhanceMealdayViews = () => {
      const view = document.body.dataset.view;
      if (view === 'history') {
        screen.querySelectorAll('.cooking-history-list li').forEach(li => {
          if (li.querySelector('[data-share-cooked-id]')) return;
          const viewBtn = li.querySelector('[data-action="recipe"][data-id]');
          const rid = viewBtn?.dataset.id; if (!rid) return;
          const name = li.querySelector('h2')?.textContent?.trim() || 'Mealday recipe';
          const btn = document.createElement('button');
          btn.type = 'button'; btn.className = 'md-share-cooked-btn';
          btn.dataset.shareCookedId = rid; btn.dataset.shareCookedName = name; btn.textContent = 'Share to Community';
          viewBtn.insertAdjacentElement('afterend', btn);
        });
      } else if (view === 'recipe') {
        if (screen.querySelector('.md-recipe-share-bar')) return;
        const m = /^#recipe\/([\w-]+)$/.exec(location.hash);
        const rid = m?.[1]; if (!rid) return;
        const anchor = screen.querySelector('.recipe-plan-entry') || screen.querySelector('.recipe-actions') || screen.querySelector('h1');
        if (!anchor) return;
        const name = screen.querySelector('h1')?.textContent?.trim() || 'Mealday recipe';
        const bar = document.createElement('div');
        bar.className = 'md-recipe-share-bar';
        bar.innerHTML = `<button type="button" data-share-cooked-id="${esc(rid)}" data-share-cooked-name="${esc(name)}">${ICONS.share} Share to Community</button>`;
        anchor.insertAdjacentElement('afterend', bar);
      }
    };
    new MutationObserver(() => enhanceMealdayViews()).observe(screen, {childList: true, subtree: true});
    enhanceMealdayViews();

    // Double-tap like on post photos
    const triggerDoubleTapLike = mediaWrap => {
      const card = mediaWrap?.closest('[data-post-card]');
      if (!card) return;
      const burst = document.createElement('span');
      burst.className = 'md-heart-burst';
      burst.innerHTML = '<svg viewBox="0 0 24 24" width="84" height="84" fill="#fa5c20" stroke="#fff" stroke-width="1.2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>';
      mediaWrap.appendChild(burst);
      setTimeout(() => burst.remove(), 760);
      const likeBtn = card.querySelector('[data-like]');
      if (likeBtn && !likeBtn.classList.contains('is-liked')) likeBtn.click();
    };
    let lastTapAt = 0, lastTapTarget = null, lastDoubleTapAt = 0;
    screen.addEventListener('touchend', event => {
      if (document.body.dataset.view !== 'community') return;
      const img = event.target.closest('.md-post-media img, .md-media-grid img');
      if (!img) return;
      const now = Date.now();
      if (lastTapTarget === img && now - lastTapAt < 290) {
        lastTapAt = 0; lastTapTarget = null; lastDoubleTapAt = now;
        triggerDoubleTapLike(img.closest('.md-post-media, .md-media-grid'));
      } else { lastTapAt = now; lastTapTarget = img; }
    }, {passive: true});
    screen.addEventListener('dblclick', event => {
      if (document.body.dataset.view !== 'community') return;
      const img = event.target.closest('.md-post-media img, .md-media-grid img');
      if (img) { lastDoubleTapAt = Date.now(); triggerDoubleTapLike(img.closest('.md-post-media, .md-media-grid')); }
    });

    // Pull-to-refresh on Community home feed
    let ptrStartY = null, ptrPulling = false;
    screen.addEventListener('touchstart', event => {
      if (document.body.dataset.view !== 'community' || currentView.name !== 'home' || feedLoading) { ptrStartY = null; return; }
      if (window.scrollY <= 0 && !activeComposer && !activeSheet) ptrStartY = event.touches?.[0]?.clientY ?? null;
      else ptrStartY = null;
    }, {passive: true});
    screen.addEventListener('touchmove', event => {
      if (ptrStartY === null || feedLoading) return;
      const dy = (event.touches?.[0]?.clientY ?? ptrStartY) - ptrStartY;
      const ptr = screen.querySelector('#md-ptr');
      if (dy > 58 && window.scrollY <= 0) { ptrPulling = true; ptr?.classList.add('is-active'); }
      else if (dy < 30) { ptrPulling = false; ptr?.classList.remove('is-active'); }
    }, {passive: true});
    screen.addEventListener('touchend', async () => {
      if (!ptrPulling) { ptrStartY = null; return; }
      ptrStartY = null; ptrPulling = false;
      const ptr = screen.querySelector('#md-ptr');
      try { await loadFeed(false, {silent: true}); }
      finally { ptr?.classList.remove('is-active'); }
    }, {passive: true});

    button.addEventListener('click', event => {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      activeGroup = 'all'; activeQuery = ''; feedSort = 'latest';
      setCommunityHash(''); openCommunityRoute('#community');
    }, true);

    if (location.hash === '#community' || location.hash.startsWith('#community/')) {
      const savedHash = location.hash;
      const restoreWhenReady = (tries = 0) => {
        if (window.mealdayStarted || tries >= 60) openCommunityRoute(savedHash);
        else setTimeout(() => restoreWhenReady(tries + 1), 25);
      };
      restoreWhenReady();
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0), {once: true});
  else setTimeout(start, 0);
})();
