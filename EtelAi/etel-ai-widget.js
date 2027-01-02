// ETEL AI - the small helper inside other Etel apps.
//
//   <script src="/EtelAi/etel-ai-widget.js?v=3" data-project="gebeya"></script>
//
// A small button. Nothing of the chat is loaded until it is tapped; then the ETEL AI app itself opens
// in a sheet, so it has the same cards, the same Confirm buttons and the same safety rules.
//   data-fab="off"      no floating button (the page has its own: any element with data-etelai-open)
// The button moves up, or hides, so that it never covers a button, a bottom bar or a trip card.
(() => {
  'use strict';
  const script = document.currentScript || document.querySelector('script[src*="etel-ai-widget"]');
  const project = (script && script.dataset.project) || 'etel-ai';
  const withFab = !(script && script.dataset.fab === 'off');
  // Pages on an *.etel.et name use etel.et, where the ETEL AI sign-in lives.
  const home = /\.etel\.et$/i.test(location.hostname) && !/^www\./i.test(location.hostname)
    ? 'https://etel.et' : ((script && script.src) ? new URL(script.src, location.href).origin : location.origin);

  // ---- COMING SOON switch -------------------------------------------------
  // true  = tapping shows "Coming Soon". Nothing is loaded and nothing is called.
  // false = the helper opens. (Staff can try it on a page by adding ?etelai=live to the address.)
  const COMING_SOON = true;
  const live = !COMING_SOON || /[?&]etelai=live\b/.test(location.search);

  const am = () => { try { return localStorage.getItem('etel_lang') === 'am'; } catch (e) { return false; } };
  const word = (en, amh) => (am() ? amh : en);   // Amharic is a draft until a native speaker checks it

  const css = `
    #etelai-bubble{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));width:48px;height:48px;padding:0;
      border-radius:50%;border:1.5px solid #F6C22B;background:#061230;color:#F6C22B;display:flex;align-items:center;justify-content:center;
      cursor:pointer;z-index:9990;box-shadow:0 4px 14px rgba(6,18,48,.28)}
    #etelai-bubble svg{width:24px;height:24px}
    #etelai-shade{position:fixed;inset:0;background:rgba(6,18,48,.45);z-index:100000;display:none;align-items:flex-end;justify-content:flex-end}
    #etelai-shade.open{display:flex}
    #etelai-sheet{position:relative;width:100%;height:92vh;height:92dvh;background:#F5F7FB;border-radius:22px 22px 0 0;overflow:hidden}
    #etelai-sheet iframe{width:100%;height:100%;border:0;display:block}
    #etelai-wait{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;
      background:#F5F7FB;color:#061230;font:16px/1.4 Outfit,'Noto Sans Ethiopic',system-ui,sans-serif;text-align:center;padding:20px}
    #etelai-wait a,#etelai-wait button,#etelai-soon button{min-height:44px;min-width:160px;display:flex;align-items:center;justify-content:center;
      border-radius:14px;border:1.5px solid #DFE5F0;background:#fff;color:#061230;font:700 15px Outfit,'Noto Sans Ethiopic',system-ui,sans-serif;
      text-decoration:none;cursor:pointer;padding:0 18px}
    #etelai-soon{position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom,0px));max-width:320px;margin-left:auto;
      background:#fff;color:#061230;border:1.5px solid #B8860B;border-radius:20px;box-shadow:0 16px 40px rgba(6,18,48,.3);
      padding:18px;z-index:100000;display:none;flex-direction:column;align-items:center;gap:8px;text-align:center;
      font:14px/1.5 Outfit,'Noto Sans Ethiopic',system-ui,sans-serif}
    #etelai-soon.open{display:flex}
    #etelai-soon b{font-size:18px}
    @media (min-width:700px){#etelai-shade{align-items:stretch}#etelai-sheet{width:420px;height:100%;border-radius:22px 0 0 22px}}`;

  function style() {
    if (document.getElementById('etelai-styles')) return;
    const s = document.createElement('style');
    s.id = 'etelai-styles';
    s.textContent = css;
    document.head.appendChild(s);
  }
  function make(tag, attrs, text) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text) n.textContent = text;
    return n;
  }

  /* ---- the sheet with the app in it ---- */
  let shade = null, frame = null, wait = null, slow = 0;
  function close() { if (shade) shade.classList.remove('open'); }
  function sheet() {
    if (!shade) {
      shade = make('div', { id: 'etelai-shade' });
      const box = make('div', { id: 'etelai-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'ETEL AI' });
      frame = make('iframe', { title: 'ETEL AI', allow: 'geolocation; microphone', src: home + '/EtelAi/index.html?embed=1&from=' + encodeURIComponent(project) });
      wait = make('div', { id: 'etelai-wait' });
      wait.appendChild(make('p', { role: 'status' }, word('Loading', 'በመጫን ላይ')));
      box.appendChild(frame);
      box.appendChild(wait);
      shade.appendChild(box);
      shade.addEventListener('click', (e) => { if (e.target === shade) close(); });
      document.body.appendChild(shade);
      // If the app cannot show inside this page, offer to open it by itself.
      slow = setTimeout(() => {
        wait.firstChild.textContent = word('ETEL AI cannot open inside this page.', 'ETEL AI እዚህ ገጽ ውስጥ መክፈት አይችልም።');
        const a = make('a', { href: home + '/EtelAi/index.html?from=' + encodeURIComponent(project), target: '_blank', rel: 'noopener' }, word('Open ETEL AI', 'ETEL AI ክፈት'));
        const x = make('button', { type: 'button' }, word('Close', 'ዝጋ'));
        x.onclick = close;
        wait.appendChild(a);
        wait.appendChild(x);
      }, 8000);
    }
    shade.classList.add('open');
  }
  window.addEventListener('message', (e) => {
    if (!frame || e.origin !== home || e.source !== frame.contentWindow || !e.data) return;
    if (e.data.etelai === 'ready') { clearTimeout(slow); if (wait) { wait.remove(); wait = null; } }
    if (e.data.etelai === 'close') close();
  });

  function soon() {
    let card = document.getElementById('etelai-soon');
    if (!card) {
      card = make('div', { id: 'etelai-soon', role: 'dialog', 'aria-label': 'ETEL AI' });
      card.appendChild(make('b', {}, 'ETEL AI'));
      card.appendChild(make('p', {}, 'Coming Soon. Your ETEL helper is on the way.'));
      card.appendChild(make('p', { lang: 'am' }, 'በቅርቡ ይመጣል። የኢተል ረዳትዎ እየመጣ ነው።'));
      const x = make('button', { type: 'button' }, word('Close', 'ዝጋ'));
      x.onclick = () => card.classList.remove('open');
      card.appendChild(x);
      document.body.appendChild(card);
    }
    card.classList.add('open');
  }

  function open() {
    style();
    if (!live) return soon();
    // Another site (ride.etel.et and so on) cannot hold the app inside its page: open ETEL AI itself.
    if (home !== location.origin) { window.open(home + '/EtelAi/index.html?from=' + encodeURIComponent(project), '_blank', 'noopener'); return; }
    sheet();
  }

  /* ---- keep the button off other things ---- */
  const BUSY = 'button,a,input,select,textarea,label,summary,[role=button],[onclick]';
  // What is under one point: 'free', 'hide', or the top edge of the thing in the way.
  function under(x, y, bubble) {
    const hit = document.elementsFromPoint(x, y).find((n) => n !== bubble && !bubble.contains(n));
    if (!hit || hit === document.body || hit === document.documentElement) return 'free';
    for (let n = hit; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n), r = n.getBoundingClientRect();
      if (s.position === 'fixed' || s.position === 'sticky') {
        if (r.height < innerHeight * 0.9) return r.top;
        // a full-screen cover (a popup is open): stay out of the way
        if (n.getAttribute('aria-modal') === 'true' || /rgba\([^)]*,\s*0?\.\d+\)/.test(s.backgroundColor)) return 'hide';
      }
    }
    const b = hit.closest(BUSY);
    return b ? b.getBoundingClientRect().top : 'free';
  }
  function place() {
    const bubble = document.getElementById('etelai-bubble');
    if (!bubble || getComputedStyle(bubble).display === 'none') return;
    bubble.style.visibility = 'hidden';
    bubble.style.bottom = '';
    const base = bubble.getBoundingClientRect();
    let top = base.top, ok = false;
    for (let tries = 0; tries < 8 && !ok; tries++) {
      let lift = null;
      for (const [x, y] of [[base.left + 2, top + 2], [base.right - 2, top + 2], [base.left + 24, top + 24], [base.left + 2, top + 46], [base.right - 2, top + 46]]) {
        const u = under(x, y, bubble);
        if (u === 'hide') return;
        if (u !== 'free') lift = lift === null ? u : Math.min(lift, u);
      }
      if (lift === null) { ok = true; break; }
      top = Math.min(lift - base.height - 10, top - 10);
      if (top < innerHeight * 0.35) return;   // no free place: stay hidden
    }
    if (!ok) return;
    if (top !== base.top) bubble.style.bottom = (innerHeight - top - base.height) + 'px';
    bubble.style.visibility = '';
  }

  function init() {
    style();
    document.querySelectorAll('[data-etelai-open]').forEach((n) => { n.hidden = false; });
    document.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('[data-etelai-open]')) { e.preventDefault(); open(); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    if (!withFab) return;
    const bubble = make('button', { type: 'button', id: 'etelai-bubble', 'aria-label': live ? 'ETEL AI' : 'ETEL AI, Coming Soon', title: 'ETEL AI' });
    bubble.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 21l2.2-5.4A8.4 8.4 0 1 1 21 11.5Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></svg>';
    bubble.onclick = open;
    document.body.appendChild(bubble);
    let timer = 0;
    const later = () => { clearTimeout(timer); timer = setTimeout(place, 180); };
    new MutationObserver((list) => { if (list.some((m) => m.target !== bubble)) later(); })
      .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    window.addEventListener('resize', later);
    window.addEventListener('scroll', later, { passive: true, capture: true });
    place();
    setTimeout(place, 1200);
  }

  window.EtelAI = { open: open, close: close, place: place };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
