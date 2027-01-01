(() => {
  const WA_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>';

  const STYLES = `
.md-wa-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:10px 0 12px}
.md-wa-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:42px;padding:9px 16px;border-radius:14px;border:1px solid #bce2c9;background:#edf8f0;color:#176c3a;font:inherit;font-size:13.5px;font-weight:750;cursor:pointer;transition:background .12s ease,transform .1s ease;box-sizing:border-box}
.md-wa-btn:hover{background:#e1f4e6}
.md-wa-btn:active{transform:scale(.98)}
.md-wa-btn svg{color:#1d8a4b;flex:0 0 auto}
`;

  const start = () => {
    if (!document.querySelector('#md-wa-styles')) {
      document.head.insertAdjacentHTML('beforeend', `<style id="md-wa-styles">${STYLES}</style>`);
    }
    const screen = document.querySelector('#screen');
    if (!screen) return;

    const toast = msg => {
      const node = document.querySelector('#toast');
      if (node) {
        node.textContent = msg;
        clearTimeout(node._mdWaTimer);
        node._mdWaTimer = setTimeout(() => { node.textContent = ''; }, 3000);
      }
    };

    const buildShoppingText = () => {
      const rows = Array.from(screen.querySelectorAll('.basket-row:not(.checked)'));
      if (!rows.length) return '';
      const store = screen.querySelector('#shopping-store')?.value || '';
      const total = screen.querySelector('.shopping-head strong')?.textContent?.trim() || '';
      const lines = rows.map(row => {
        const name = row.querySelector('strong')?.textContent?.trim() || '';
        const qty = row.querySelector('.basket-buy-quantity')?.textContent?.trim() || '';
        const price = row.querySelector('.price')?.textContent?.trim() || '';
        if (!name) return '';
        const extras = [qty && qty !== 'Extra item' ? qty : '', price && price.startsWith('AED') ? price : ''].filter(Boolean).join(' · ');
        return `• ${name}${extras ? ' — ' + extras : ''}`;
      }).filter(Boolean);
      const header = `🛒 *Mealday Grocery List*${store && store !== 'Any supermarket' ? ' (' + store + ')' : ''}`;
      const footer = total && total.startsWith('AED') ? `\n\nEstimated total: *${total}*` : '';
      return `${header}\n\n${lines.join('\n')}${footer}`;
    };

    const buildWeekText = () => {
      const rows = Array.from(screen.querySelectorAll('.meal-row'));
      if (!rows.length) return '';
      let currentDay = '';
      const lines = [];
      for (const row of rows) {
        const dayBtn = row.querySelector('.meal-day')?.textContent?.trim();
        if (dayBtn) currentDay = dayBtn;
        const dish = row.querySelector('.meal-name')?.textContent?.trim() || '';
        const tag = row.querySelector('.meal-tag')?.textContent?.trim() || '';
        const mins = row.querySelector('.meta')?.textContent?.match(/\d+\s*min/i)?.[0] || '';
        if (!dish) continue;
        const prefix = currentDay ? `*${currentDay}*` : '';
        const meta = [tag && !['Cooked'].includes(tag) ? tag : '', mins].filter(Boolean).join(', ');
        lines.push(`${prefix ? prefix + ': ' : '• '}${dish}${meta ? ' (' + meta + ')' : ''}`);
      }
      if (!lines.length) return '';
      return `🍽️ *Mealday Weekly Menu*\n\n${lines.join('\n')}`;
    };

    const openWhatsApp = async (text, emptyMsg) => {
      if (!text) return toast(emptyMsg);
      const url = 'https://wa.me/?text=' + encodeURIComponent(text);
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (!opened) {
        try { await navigator.clipboard.writeText(text); toast('List copied! Paste in WhatsApp.'); }
        catch { location.href = url; }
      }
    };

    const inject = () => {
      const view = document.body.dataset.view;
      if (view === 'shopping') {
        const rows = screen.querySelectorAll('.basket-row:not(.checked)');
        const existing = screen.querySelector('[data-md-wa="shopping"]');
        if (!rows.length) { existing?.closest('.md-wa-bar')?.remove(); return; }
        if (existing) { const s = existing.querySelector('span'); const label = `Send grocery list on WhatsApp (${rows.length})`; if (s && s.textContent !== label) s.textContent = label; return; }
        const anchor = screen.querySelector('.shopping-progress') || screen.querySelector('.grocery-controls');
        if (!anchor) return;
        const wrap = document.createElement('div');
        wrap.className = 'md-wa-bar';
        wrap.innerHTML = `<button type="button" class="md-wa-btn" data-md-wa="shopping">${WA_ICON}<span>Send grocery list on WhatsApp (${rows.length})</span></button>`;
        wrap.querySelector('button').onclick = () => openWhatsApp(buildShoppingText(), 'No unchecked items left to send.');
        anchor.insertAdjacentElement('afterend', wrap);
      } else if (view === 'week') {
        if (screen.querySelector('[data-md-wa="week"]')) return;
        const rows = screen.querySelectorAll('.meal-row');
        if (!rows.length) return;
        const anchor = screen.querySelector('.plan-greeting');
        if (!anchor) return;
        const wrap = document.createElement('div');
        wrap.className = 'md-wa-bar';
        wrap.innerHTML = `<button type="button" class="md-wa-btn" data-md-wa="week">${WA_ICON}<span>Share weekly menu on WhatsApp</span></button>`;
        wrap.querySelector('button').onclick = () => openWhatsApp(buildWeekText(), 'Build your weekly plan first.');
        anchor.insertAdjacentElement('afterend', wrap);
      }
    };

    new MutationObserver(inject).observe(screen, {childList: true, subtree: true});
    inject();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0), {once: true});
  else setTimeout(start, 0);
})();
