(() => {
  const start = () => {
    const nav = document.querySelector('.nav');
    const screen = document.querySelector('#screen');
    const main = document.querySelector('#main');
    const communityButton = nav?.querySelector('[data-view="community"]');
    if (!nav || !screen || !communityButton) return;

    communityButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m3-3h-6"/></svg><span>Community</span>';

    communityButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m3-3h-6"/></svg><span>Community</span>';

    communityButton.addEventListener('click', () => {
      document.body.dataset.view = 'community';
      nav.querySelectorAll('button').forEach(button => {
        const active = button === communityButton;
        button.classList.toggle('active', active);
        if (active) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      });
      screen.innerHTML = `
        <section class="page-head" style="padding:28px 20px 18px">
          <p style="color:#e77b35;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:12px">MEALDAY COMMUNITY</p>
          <h1 style="font-size:30px;line-height:1.15;margin:8px 0">Real food. Real people.</h1>
          <p style="color:#737373;line-height:1.6">Share what you cooked, discover ideas from other home cooks, and make every meal inspiring.</p>
          <div style="margin-top:24px;border-radius:22px;background:#fff5ec;padding:24px 20px">
            <div style="font-size:42px;margin-bottom:12px" aria-hidden="true">🍲</div>
            <h2 style="font-size:20px;margin:0 0 8px">A community is cooking</h2>
            <p style="color:#737373;line-height:1.55;margin:0">The Community feed is coming soon. Soon you’ll be able to share your cooked dishes and connect with other Mealday cooks.</p>
          </div>
          <p style="margin-top:22px;color:#8a8a8a;font-size:13px">Your Kitchen tools are still available in the app; this update only changes the bottom navigation.</p>
        </section>`;
      main?.focus({ preventScroll: true });
    });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();