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

  // Coming soon = a surprise. The public list hides the real name, text, link and picture of these companies; they show as a blurred mystery card.
  var TEASERS = ['A new chapter is on its way.', 'Built in Ethiopia. Revealed soon.', 'Not yet. Very soon.', 'Watch this space.', 'Something new is coming.'];
  var SOON_COLORS = ['#D4AF37', '#E6C24F', '#C8922A', '#F2CC6B'];
  function isSoon(c) { return c.status !== 'live'; }
  function blurTxt(t) { return '<span class="eg-blur" aria-hidden="true">' + esc(t) + '</span>'; }
  function mysteryCardHtml(c, i) {
    var extra = '';
    if (c.launch_text) extra += '<span class="co-launch">' + esc(c.launch_text) + '</span>';
    if (Number(c.notify_enabled) === 1) extra += '<button type="button" class="co-notify-btn" data-notify="' + esc(c.slug) + '" data-name="this surprise">Notify me</button>';
    return '<div class="co-card co-orb-card js-card co-card-soon co-card-mystery" style="--co-color:' + SOON_COLORS[i % SOON_COLORS.length] + '" data-delay="' + Math.min(i, 9) + '">' +
      '<div class="co-orb">' + ringHtml() + '<span class="co-mystery-pic" aria-hidden="true"><b>?</b></span></div>' +
      '<p class="co-name">Surprise</p>' +
      '<p class="co-category">' + blurTxt('Coming soon') + '</p>' +
      '<p class="co-desc">' + TEASERS[i % TEASERS.length] + '</p>' +
      '<div class="co-meta"><span class="co-badge co-badge-plan"><span class="co-badge-dot"></span>Coming Soon</span>' + extra + '</div>' +
      '</div>';
  }

  function coCardHtml(c, i) {
    if (isSoon(c)) return mysteryCardHtml(c, i);
    var isLive = c.status === 'live';
    var href = isLive ? esc(c.url) : '#';
    var badgeClass = isLive ? 'co-badge-live' : 'co-badge-plan';
    var badgeText = isLive ? 'Live' : 'Coming Soon';
    var badge = badgeFor(c);
    var hasLogo = !!logoPath(c);
    var pic = orbPicHtml(c);
    // Live: a real online/offline dot (same check the Platform launcher uses). Coming soon: launch text + "Notify me".
    var extra = '';
    if (isLive) {
      extra = '<span class="co-online" title="Checked from your browser"><span class="lc-dot" id="cs-' + esc(c.slug) + '"></span><span class="co-online-text" id="cl-' + esc(c.slug) + '">checking...</span></span>';
    } else {
      if (c.launch_text) extra += '<span class="co-launch"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6.2" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8l2.4 1.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>' + esc(c.launch_text) + '</span>';
      if (Number(c.notify_enabled) === 1) extra += '<button type="button" class="co-notify-btn" data-notify="' + esc(c.slug) + '" data-name="' + esc(c.name) + '">Notify me</button>';
    }
    var tag = isLive ? 'a' : 'div';
    return (
      '<' + tag + (isLive ? ' href="' + href + '" target="_blank" rel="noopener"' : '') + ' class="co-card co-orb-card js-card' + (hasLogo ? ' co-card-has-logo' : '') + (badge ? ' co-card-badge' : '') + (isLive ? '' : ' co-card-soon') + '" style="--co-color:' + esc(c.dot_color) + '" data-delay="' + Math.min(i, 9) + '">' +
      '<div class="co-orb">' + ringHtml() + pic + '</div>' +
      '<p class="co-name">' + esc(c.name) + '</p>' +
      '<p class="co-category">' + esc(c.tagline) + '</p>' +
      '<p class="co-desc">' + esc(c.description_short) + '</p>' +
      '<div class="co-meta"><span class="co-badge ' + badgeClass + '"><span class="co-badge-dot"></span>' + badgeText + '</span>' + extra + '</div>' +
      (isLive ? '<span class="co-arrow"><svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 6h8M7 3l3 3-3 3" stroke="#D4AF37" stroke-width="1.5" stroke-linecap="round"/></svg></span>' : '') +
      '</' + tag + '>'
    );
  }

  // Two separate groups: the live companies first, then the ones that are still coming soon.
  function renderCoCardGrid(companies) {
    var liveEl = document.getElementById('companies-grid-live');
    var soonEl = document.getElementById('companies-grid-soon');
    if (!soonEl) return;   // the live companies are the tiles at the top now (js/eg-master.js)
    var live = companies.filter(function (c) { return c.status === 'live'; });
    var soon = companies.filter(function (c) { return c.status !== 'live'; });
    if (liveEl) liveEl.innerHTML = live.map(coCardHtml).join('');
    soonEl.innerHTML = soon.map(coCardHtml).join('');
    var gl = document.getElementById('co-group-live'), gs = document.getElementById('co-group-soon');
    if (gl) gl.style.display = live.length ? '' : 'none';
    if (gs) gs.style.display = soon.length ? '' : 'none';
    var cl = document.getElementById('co-count-live'), cs = document.getElementById('co-count-soon');
    if (cl) cl.textContent = live.length;
    if (cs) cs.textContent = soon.length;
    if (typeof window.egRecheckLauncherStatus === 'function') {
      window.egRecheckLauncherStatus(live.map(function (c) { return { url: c.url, dot: 'cs-' + c.slug, label: 'cl-' + c.slug }; }));
    }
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

  function renderLauncherGrid(companies) {
    var el = document.getElementById('launcher-grid-list');
    if (!el) return;
    var live = companies.filter(function (c) { return c.status === 'live'; });
    el.innerHTML = live.map(function (c, i) {
      var num = String(i + 1).padStart(2, '0');
      var tags = (c.tags || '').split(',').filter(Boolean).map(function (t) { return '<span>' + esc(t.trim()) + '</span>'; }).join('');
      var hasLogo = !!logoPath(c);
      return (
        '<div class="launcher-card lc-orb-card js-lcard' + (hasLogo ? ' co-card-has-logo' : '') + (badgeFor(c) ? ' co-card-badge' : '') + '" style="--lc-color:' + esc(c.dot_color) + '" data-url="' + esc(c.url) + '" data-delay="' + Math.min(i, 9) + '">' +
        '<div class="lc-status-bar">' +
        '<span class="lc-dot" id="ls-' + esc(c.slug) + '"></span>' +
        '<span class="lc-label" id="ll-' + esc(c.slug) + '">checking...</span>' +
        '<span class="lc-tag lc-tag-live">' + esc(c.tagline) + '</span>' +
        '</div>' +
        '<div class="co-orb lc-orb">' + ringHtml() + orbPicHtml(c) + '</div>' +
        '<div class="lc-body">' +
        '<p class="lc-num">' + num + '</p>' +
        '<p class="lc-name">' + esc(c.name) + '</p>' +
        '<p class="lc-cat">' + esc(c.tagline) + (c.tagline_am ? ' &nbsp;\u00b7&nbsp; ' + esc(c.tagline_am) : '') + '</p>' +
        '<p class="lc-desc">' + esc(c.description_long || c.description_short) + '</p>' +
        '<div class="lc-tags">' + tags + '</div>' +
        '</div>' +
        '<a href="' + esc(c.url) + '" target="_blank" rel="noopener" class="lc-btn">Launch &nbsp;<svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6h8M7 3l3 3-3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></a>' +
        '</div>'
      );
    }).join('');
    // Re-run the live status checker (main.js) against this dynamic
    // set now that the dot/label elements exist in the DOM.
    if (typeof window.egRecheckLauncherStatus === 'function') {
      window.egRecheckLauncherStatus(live.map(function (c) { return { url: c.url, dot: 'ls-' + c.slug, label: 'll-' + c.slug }; }));
    }
  }

  // Was a 5th hand-maintained copy of the company list living directly in
  // index.html, separate from the API-driven nav/grid/launcher above - it
  // could silently disagree with reality the moment a company was added,
  // renamed, or reordered in the admin panel. Now renders from the same
  // fetch everything else on the page already uses.
  function renderFooterCompanies(companies) {
    var el = document.getElementById('footer-companies-list');
    if (!el) return;
    el.innerHTML = companies.map(function (c) {
      var disabled = c.status !== 'live';
      if (disabled) return '<a href="#" style="opacity:0.55;pointer-events:none;" class="footer-link"><span class="footer-link-dot" style="color:#D4AF37"></span>' + blurTxt('Surprise') + '</a>';
      return '<a href="' + (disabled ? '#' : esc(c.url)) + '" ' +
        (disabled ? 'style="opacity:0.45;pointer-events:none;"' : 'target="_blank" rel="noopener"') +
        ' class="footer-link"><span class="footer-link-dot" style="color:' + esc(c.dot_color) + '"></span>' +
        esc(c.name) + '</a>';
    }).join('');
  }

  // Every company number on the page comes from this list (never typed in the HTML).
  function renderCounts(companies) {
    var live = companies.filter(function (c) { return c.status === 'live'; }).length;
    var els = document.querySelectorAll('[data-co-count]');
    for (var i = 0; i < els.length; i++) els[i].textContent = els[i].getAttribute('data-co-count') === 'live' ? live : companies.length;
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
      renderCoCardGrid(companies);
      renderLauncherGrid(companies);
      renderFooterCompanies(companies);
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
