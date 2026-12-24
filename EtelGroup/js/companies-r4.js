/* ============================================================
   Etel Group super-page — dynamic company rendering
   Replaces what used to be 4 separate hardcoded lists (nav dropdown,
   mobile nav, company grid, launcher grid) with one fetch from
   api/boot.php?action=list_companies, rendered into the same CSS
   classes/markup shape those lists always used - so this is a
   no-visible-change deploy for anyone browsing the site, but the
   admin panel can now edit/add/reorder companies without touching
   this HTML file again.
   ============================================================ */

(function () {
  'use strict';

  var ICONS = {
    fuel: '<path d="M3 22V8l9-6 9 6v14"/><path d="M9 22V12h6v10"/><circle cx="12" cy="7" r="1.5" fill="{c}" stroke="none"/><path d="M12 10v2"/>',
    cart: '<path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>',
    truck: '<rect x="1" y="3" width="15" height="13" rx="1"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    wallet: '<rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/><path d="M7 15h2M11 15h4"/>',
    ai: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M12 7V3"/><circle cx="12" cy="3" r="1.3" fill="{c}" stroke="none"/><circle cx="8.5" cy="13" r="1.3" fill="{c}" stroke="none"/><circle cx="15.5" cy="13" r="1.3" fill="{c}" stroke="none"/><path d="M8 17h8"/>',
    id: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2.2"/><path d="M13 10h6M13 14h4"/>',
    taxi: '<path d="M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h11a2 2 0 012 2v3"/><rect x="9" y="11" width="14" height="10" rx="2"/><circle cx="12" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>',
    laundry: '<rect x="2" y="3" width="20" height="18" rx="2"/><circle cx="12" cy="12" r="4"/><path d="M4 6h2M7 6h1"/><circle cx="12" cy="12" r="1.5" fill="{c}" stroke="none"/>',
    media: '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/><circle cx="6" cy="12" r="2" fill="{c}" stroke="none"/>',
    luxline: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    generic: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/>',
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function iconSvg(key, color, strokeWidth) {
    var path = (ICONS[key] || ICONS.generic).split('{c}').join(color);
    return '<svg viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="' + (strokeWidth || 1.6) + '" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }

  // The ETEL family badges (transparent pictures in EtelGroup/icons/brand/) are used for the companies that have one, matched by the company's
  // slug and name, so they win over an old logo_path. Delivery and Ride share the transport logo. Other companies keep their logo_path.
  var BADGE_BASE = '/EtelGroup/icons/brand/';
  var BADGES = [
    [/madeya/, 'etel-madeya.webp'], [/gebeya|market/, 'etel-gebeya.webp'], [/delivery/, 'etel-transport.webp'],
    [/(^|[^a-z])ride($|[^a-z])/, 'etel-transport.webp'], [/(^|[^a-z])pay($|[^a-z])/, 'etel-pay.webp'], [/(^|[^a-z])id($|[^a-z])/, 'etel-id.webp'],
    [/media|entertainment/, 'etel-entertainment.webp']
  ];
  function badgeFor(c) {
    var key = ((c.slug || '') + ' ' + (c.name || '')).toLowerCase();
    for (var i = 0; i < BADGES.length; i++) if (BADGES[i][0].test(key)) return BADGE_BASE + BADGES[i][1] + '?v=1';
    return '';
  }
  function logoPath(c) { return badgeFor(c) || c.logo_path || ''; }

  // Renders a company's actual logo image when one has been set in the
  // admin panel (Companies -> Logo path), falling back to the existing
  // themed SVG glyph otherwise. The DB column and admin form for this
  // already existed - logo_path just was never read on the rendering
  // side, so every card showed a generic icon no matter what an admin
  // typed into that field.
  function apiBase() {
    return (window.ETEL_GROUP_API) || '/EtelGroup/api/boot.php';
  }

  function renderNavDropdown(companies) {
    var el = document.getElementById('nav-dropdown-list');
    if (!el) return;
    el.innerHTML = companies.map(function (c) {
      var disabled = c.status !== 'live';
      if (disabled) return '<a href="#services" role="menuitem" style="pointer-events:none;"><span class="dd-dot" style="background:#D4AF37"></span>' + blurTxt('Surprise') + '<span class="dd-sub">Coming Soon</span></a>';
      var href = disabled ? '#services' : esc(c.url);
      return '<a href="' + href + '" ' + (disabled ? '' : 'target="_blank" rel="noopener"') + ' role="menuitem"' +
        (disabled ? ' style="opacity:0.5;pointer-events:none;"' : '') + '>' +
        '<span class="dd-dot" style="background:' + esc(c.dot_color) + '"></span>' +
        esc(c.name) +
        '<span class="dd-sub">' + (disabled ? 'Coming Soon' : esc(c.tagline)) + '</span>' +
        '</a>';
    }).join('');
  }

  function renderMobileNav(companies) {
    var el = document.getElementById('mobile-nav-list');
    if (!el) return;
    el.innerHTML = companies.map(function (c) {
      var disabled = c.status !== 'live';
      if (disabled) return '<a class="mob-company-link" href="#" style="opacity:0.6;pointer-events:none;"><span class="mob-company-dot" style="background:#D4AF37"></span><span class="mob-company-name">' + blurTxt('Surprise') + '</span></a>';
      var shortName = c.name.replace(/^Etel\s+/i, '');
      return '<a class="mob-company-link" href="' + (disabled ? '#' : esc(c.url)) + '" ' +
        (disabled ? 'style="opacity:0.4;pointer-events:none;"' : 'target="_blank" rel="noopener" onclick="closeMob()"') + '>' +
        '<span class="mob-company-dot" style="background:' + esc(c.dot_color) + '"></span>' +
        '<span class="mob-company-name">' + esc(shortName) + '</span>' +
        '</a>';
    }).join('');
  }

  // A slowly turning gold ring with six dots around a company's picture (the same ring as the ETEL Group logo at the top of this section).
  function ringHtml() {
    var h = '<span class="co-orb-ring" aria-hidden="true">';
    for (var k = 0; k < 6; k++) h += '<i style="--a:' + (k * 60) + 'deg"></i>';
    return h + '</span>';
  }

  // The picture inside a ring: the ETEL badge if the company has one, else its own logo (round), else its icon (round disc).
  function orbPicHtml(c) {
    var badge = badgeFor(c);
    if (badge) return '<img class="co-orb-img" src="' + esc(badge) + '" width="640" height="640" alt="' + esc(c.name) + ' logo" loading="lazy" decoding="async">';
    if (c.logo_path) return '<img class="co-orb-img co-orb-round" src="' + esc(c.logo_path) + '" alt="' + esc(c.name) + ' logo" loading="lazy" decoding="async">';
    return '<div class="co-icon co-orb-icon">' + iconSvg(c.icon_key, c.dot_color) + '</div>';
  }

  function blurTxt(t) { return '<span class="eg-blur" aria-hidden="true">' + esc(t) + '</span>'; }
  // "Coming next": one row. A coming-soon company the list names gets a chip; the ones it hides are only counted ("+ N surprises").
  function notifyBtn(slug, name) { return '<button type="button" class="co-notify-btn" data-notify="' + esc(slug) + '" data-name="' + esc(name) + '">Notify me</button>'; }
  function renderSoonRow(companies) {
    var el = document.getElementById('eg-soon');
    if (!el) return;
    var soon = companies.filter(function (c) { return c.status !== 'live'; });
    var named = soon.filter(function (c) { return !c.mystery && c.name; });
    var hidden = soon.filter(function (c) { return c.mystery || !c.name; });
    var html = named.map(function (c) { return '<li class="eg-soon-chip">' + esc(c.name) + (Number(c.notify_enabled) === 1 ? notifyBtn(c.slug, c.name) : '') + '</li>'; }).join('');
    if (hidden.length) {
      var bell = hidden.filter(function (c) { return Number(c.notify_enabled) === 1; })[0];
      html += '<li class="eg-soon-chip">+ ' + hidden.length + ' <span data-en="surprises" data-am="ድንገተኛ አገልግሎቶች">surprises</span>' + (bell ? notifyBtn(bell.slug, 'this surprise') : '') + '</li>';
    }
    el.innerHTML = html;
    var sec = document.getElementById('soon');
    if (sec) sec.hidden = !soon.length;
    if (typeof window.setLang === 'function' && typeof currentLang !== 'undefined') window.setLang(currentLang);
  }

  // ---- "Notify me" sign-up for coming-soon companies ----
  var notifyBot = '';
  var notifyBox = null;
  function closeNotify() { if (notifyBox) { notifyBox.remove(); notifyBox = null; } }
  function openNotify(slug, name) {
    closeNotify();
    notifyBox = document.createElement('div');
    notifyBox.className = 'eg-notify-bg';
    notifyBox.innerHTML = '<div class="eg-notify" role="dialog" aria-modal="true" aria-label="Notify me">' +
      '<button type="button" class="eg-notify-x" aria-label="Close">\u2715</button>' +
      '<h3>Tell me when the surprise launches</h3>' +
      '<p>Leave your email or phone number and we will message you once, on launch day. No spam.</p>' +
      '<form novalidate><input type="text" name="contact" inputmode="email" autocomplete="email" placeholder="Email or phone number" maxlength="160" required>' +
      '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0;height:0">' +
      '<button type="submit" class="btn btn-primary">Notify me</button><div class="eg-notify-msg" role="status"></div></form>' +
      (notifyBot ? '<div class="eg-notify-or"><span>or</span></div><a class="eg-notify-tg" href="https://t.me/' + esc(notifyBot) + '?start=notify_' + esc(slug) + '" target="_blank" rel="noopener">Get it on Telegram</a>' : '') + '</div>';
    document.body.appendChild(notifyBox);
    var input = notifyBox.querySelector('input[name=contact]'); input.focus();
    notifyBox.addEventListener('click', function (e) { if (e.target === notifyBox || e.target.closest('.eg-notify-x')) closeNotify(); });
    notifyBox.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = notifyBox.querySelector('.eg-notify-msg'), btn = notifyBox.querySelector('button[type=submit]');
      var contact = input.value.trim(); if (!contact) { msg.textContent = 'Enter your email or phone number.'; msg.className = 'eg-notify-msg err'; return; }
      btn.disabled = true; msg.textContent = '';
      fetch(apiBase() + '?action=notify_launch', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: slug, contact: contact, website: notifyBox.querySelector('input[name=website]').value }) })
        .then(function (r) { return r.json(); }).then(function (d) {
          if (d && (d.ok || d.success)) { notifyBox.querySelector('form').innerHTML = '<p class="eg-notify-ok">\u2713 Thank you! We will let you know when it launches.</p>'; setTimeout(closeNotify, 3500); }
          else { msg.textContent = (d && (d.error || d.message)) || 'Could not save - try again.'; msg.className = 'eg-notify-msg err'; btn.disabled = false; }
        }).catch(function () { msg.textContent = 'Network error - try again.'; msg.className = 'eg-notify-msg err'; btn.disabled = false; });
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.co-notify-btn'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); openNotify(b.getAttribute('data-notify'), b.getAttribute('data-name') || '');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNotify(); });

  // Every company number on the page comes from this list (never typed in the HTML).
  function renderCounts(companies) {
    var live = companies.filter(function (c) { return c.status === 'live'; }).length;
    var els = document.querySelectorAll('[data-co-count]');
    for (var i = 0; i < els.length; i++) { var k = els[i].getAttribute('data-co-count'); els[i].textContent = k === 'live' ? live : (k === 'soon' ? companies.length - live : companies.length); }
  }

  async function init() {
    var res;
    try {
      res = await fetch(apiBase() + '?action=list_companies');
      var data = await res.json();
      if (!data.ok && !data.success) throw new Error('bad response');
      notifyBot = data.data.notify_bot || '';
      var companies = data.data.companies.slice().sort(function (a, b) { return (b.status === 'live') - (a.status === 'live'); });   // live first (stable)
      renderCounts(companies);
      renderNavDropdown(companies);
      renderMobileNav(companies);
      renderSoonRow(companies);
      // The scroll-reveal IntersectionObserver and 3D tilt binding (see
      // main.js) already ran once by the time this async fetch resolves,
      // so newly-injected cards were never observed/bound - they'd sit
      // at opacity:0 forever, present and clickable but invisible.
      if (typeof window.egRefreshRevealAndTilt === 'function') {
        window.egRefreshRevealAndTilt();
      }
    } catch (e) {
      // Fail quiet - the four containers just stay empty rather than
      // breaking the rest of the page if the API is unreachable.
      console.warn('[EtelGroup] Could not load companies list:', e);
    }
  }

  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();
