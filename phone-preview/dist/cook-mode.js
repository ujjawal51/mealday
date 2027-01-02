(() => {
  const ICONS = {
    speaker: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    timer: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2"/><path d="M9 2h6"/></svg>',
    sun: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>'
  };

  const STYLES = `
.md-cook-bar{margin:10px 0 6px}
.md-cook-launch{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:42px;border-radius:14px;border:1px solid #f2c8b4;background:#fff1e7;color:#c7420c;font:inherit;font-size:13.5px;font-weight:750;cursor:pointer;transition:background .12s ease}
.md-cook-launch:hover{background:#ffe5d6}
.md-cook-overlay{position:fixed;inset:0;z-index:1150;background:#fff8e9;color:#261e19;display:flex;flex-direction:column;padding:14px 18px calc(22px + env(safe-area-inset-bottom));box-sizing:border-box}
.md-cook-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.md-cook-top strong{font-size:15px;font-weight:750;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}
.md-cook-close{border:0;background:#f2e9da;color:#3d322b;width:36px;height:36px;border-radius:50%;font-size:22px;line-height:1;cursor:pointer;flex:0 0 auto}
.md-cook-track{height:6px;background:#efe4cc;border-radius:999px;overflow:hidden;margin:12px 0 6px}
.md-cook-fill{height:100%;background:#fa5c20;border-radius:999px;transition:width .25s ease}
.md-cook-meta{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;font-weight:650;color:#7f746c}
.md-wake-pill{display:inline-flex;align-items:center;gap:5px;background:#edf8f0;color:#176c3a;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:700}
.md-cook-body{flex:1;display:flex;flex-direction:column;justify-content:center;gap:18px;padding:16px 4px;overflow:auto}
.md-cook-step{font-size:24px;line-height:1.45;font-weight:650;letter-spacing:-.2px;color:#261e19;margin:0}
.md-cook-tools{display:flex;flex-wrap:wrap;gap:9px}
.md-cook-tool{display:inline-flex;align-items:center;gap:7px;border:1px solid #e2d6bc;background:#fff;color:#261e19;border-radius:999px;padding:9px 15px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}
.md-cook-tool.is-active{background:#fa5c20;border-color:#fa5c20;color:#fff}
.md-cook-nav{display:grid;grid-template-columns:1fr 1.4fr;gap:10px}
.md-cook-nav button{min-height:52px;border-radius:16px;border:1px solid #e2d6bc;background:#fff;color:#261e19;font:inherit;font-size:15px;font-weight:750;cursor:pointer}
.md-cook-nav button.is-primary{background:#fa5c20;border-color:#fa5c20;color:#fff}
.md-cook-nav button:disabled{opacity:.42;cursor:not-allowed}
@media(min-width:761px){.md-cook-body{max-width:680px;margin:0 auto;width:100%}.md-cook-step{font-size:28px}}
`;

  const formatClock = s => {
    const m = Math.floor(s / 60), r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  };

  const detectMinutes = text => {
    const m = String(text || '').match(/\b(\d{1,3})\s*(?:min|mins|minute|minutes)\b/i);
    if (!m) return 0;
    const n = Number(m[1]);
    return n > 0 && n <= 180 ? n : 0;
  };

  const chime = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = 880; gain.gain.value = 0.14;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); setTimeout(() => { osc.stop(); ctx.close().catch(() => {}); }, 360);
    } catch {}
  };

  const openCookMode = async (title, steps) => {
    if (!steps.length) return;
    let idx = 0, wakeLock = null, timerId = null, remaining = 0, speaking = false;
    const overlay = document.createElement('div');
    overlay.className = 'md-cook-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="md-cook-top">
        <strong>${title.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}</strong>
        <button type="button" class="md-cook-close" aria-label="Exit cook mode">×</button>
      </div>
      <div class="md-cook-track"><div class="md-cook-fill" id="md-cook-fill"></div></div>
      <div class="md-cook-meta"><span id="md-cook-count"></span><span class="md-wake-pill" id="md-cook-wake" hidden>${ICONS.sun} Screen awake</span></div>
      <div class="md-cook-body">
        <p class="md-cook-step" id="md-cook-text"></p>
        <div class="md-cook-tools">
          <button type="button" class="md-cook-tool" id="md-cook-speak">${ICONS.speaker}<span>Read step</span></button>
          <button type="button" class="md-cook-tool" id="md-cook-timer" hidden>${ICONS.timer}<span id="md-cook-timer-lbl"></span></button>
        </div>
      </div>
      <div class="md-cook-nav">
        <button type="button" id="md-cook-prev">Back</button>
        <button type="button" class="is-primary" id="md-cook-next">Next step</button>
      </div>`;
    document.body.appendChild(overlay);

    const stopSpeech = () => { try { window.speechSynthesis?.cancel(); } catch {} speaking = false; speakBtn.classList.remove('is-active'); speakBtn.querySelector('span').textContent = 'Read step'; };
    const stopTimer = () => { if (timerId) { clearInterval(timerId); timerId = null; } remaining = 0; };
    const close = () => {
      stopSpeech(); stopTimer();
      try { wakeLock?.release?.(); } catch {}
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    };
    const onKey = e => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' && idx < steps.length - 1) { idx++; draw(); }
      else if (e.key === 'ArrowLeft' && idx > 0) { idx--; draw(); }
    };

    const fill = overlay.querySelector('#md-cook-fill');
    const count = overlay.querySelector('#md-cook-count');
    const stepText = overlay.querySelector('#md-cook-text');
    const speakBtn = overlay.querySelector('#md-cook-speak');
    const timerBtn = overlay.querySelector('#md-cook-timer');
    const timerLbl = overlay.querySelector('#md-cook-timer-lbl');
    const prevBtn = overlay.querySelector('#md-cook-prev');
    const nextBtn = overlay.querySelector('#md-cook-next');
    const wakePill = overlay.querySelector('#md-cook-wake');

    const draw = () => {
      stopSpeech(); stopTimer();
      const s = steps[idx];
      fill.style.width = Math.round(((idx + 1) / steps.length) * 100) + '%';
      count.textContent = `Step ${idx + 1} of ${steps.length}`;
      stepText.textContent = s;
      prevBtn.disabled = idx === 0;
      nextBtn.textContent = idx === steps.length - 1 ? 'Done!' : 'Next step';
      const mins = detectMinutes(s);
      if (mins > 0) {
        timerBtn.hidden = false;
        timerBtn.classList.remove('is-active');
        timerLbl.textContent = `Start ${mins}m timer`;
        timerBtn.dataset.mins = String(mins);
      } else {
        timerBtn.hidden = true;
      }
      if (!('speechSynthesis' in window)) speakBtn.hidden = true;
    };

    speakBtn.onclick = () => {
      if (speaking) { stopSpeech(); return; }
      try {
        const u = new SpeechSynthesisUtterance(steps[idx]);
        u.rate = 0.96;
        u.onend = () => stopSpeech();
        u.onerror = () => stopSpeech();
        speaking = true;
        speakBtn.classList.add('is-active');
        speakBtn.querySelector('span').textContent = 'Stop reading';
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      } catch { stopSpeech(); }
    };

    timerBtn.onclick = () => {
      if (timerId) {
        stopTimer();
        timerBtn.classList.remove('is-active');
        timerLbl.textContent = `Start ${timerBtn.dataset.mins}m timer`;
        return;
      }
      const mins = Number(timerBtn.dataset.mins) || 1;
      remaining = mins * 60;
      timerBtn.classList.add('is-active');
      timerLbl.textContent = formatClock(remaining) + ' · Tap to stop';
      timerId = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          stopTimer(); chime();
          timerBtn.classList.remove('is-active');
          timerLbl.textContent = 'Timer done!';
          return;
        }
        timerLbl.textContent = formatClock(remaining) + ' · Tap to stop';
      }, 1000);
    };

    prevBtn.onclick = () => { if (idx > 0) { idx--; draw(); } };
    nextBtn.onclick = () => { if (idx < steps.length - 1) { idx++; draw(); } else close(); };
    overlay.querySelector('.md-cook-close').onclick = close;
    document.addEventListener('keydown', onKey);
    draw();

    try {
      if ('wakeLock' in navigator) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakePill.hidden = false;
      }
    } catch {}
  };

  const fetchStepsFromApi = async () => {
    const m = /^#recipe\/([\w-]+)$/.exec(location.hash);
    if (!m?.[1]) return [];
    try {
      const data = await fetch('/api/recipe/' + encodeURIComponent(m[1]), {credentials: 'same-origin'}).then(r => r.ok ? r.json() : null);
      if (Array.isArray(data?.steps)) return data.steps.map(s => typeof s === 'string' ? s.trim() : String(s?.text || '').trim()).filter(Boolean);
    } catch {}
    return [];
  };

  const start = () => {
    if (!document.querySelector('#md-cook-styles')) {
      document.head.insertAdjacentHTML('beforeend', `<style id="md-cook-styles">${STYLES}</style>`);
    }
    const screen = document.querySelector('#screen');
    if (!screen) return;

    const inject = () => {
      if (document.body.dataset.view !== 'recipe') return;
      if (screen.querySelector('.md-cook-bar')) return;
      const anchor = screen.querySelector('.recipe-buttons') || screen.querySelector('.recipe-cook-entry');
      if (!anchor) return;
      const bar = document.createElement('div');
      bar.className = 'md-cook-bar';
      bar.innerHTML = `<button type="button" class="md-cook-launch">${ICONS.speaker}<span>Hands-free cook mode (voice &amp; timer)</span></button>`;
      bar.querySelector('button').onclick = async ev => {
        const btn = ev.currentTarget;
        const domSteps = Array.from(screen.querySelectorAll('.recipe-instructions ol li span')).map(el => el.textContent.trim()).filter(Boolean);
        let steps = domSteps;
        if (!steps.length) {
          btn.disabled = true;
          steps = await fetchStepsFromApi();
          btn.disabled = false;
        }
        const title = screen.querySelector('h1')?.textContent?.trim() || 'Cook mode';
        if (steps.length) openCookMode(title, steps);
      };
      anchor.insertAdjacentElement('afterend', bar);
    };

    new MutationObserver(inject).observe(screen, {childList: true, subtree: true});
    inject();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0), {once: true});
  else setTimeout(start, 0);
})();
