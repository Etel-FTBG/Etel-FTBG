/* ETEL AI - the sign-in page. Sign in happens in EtelID; this page only brings the answer
   to our server. EtelID returns a one-time code in the #fragment, which is wiped at once. */
(function () {
  'use strict';
  var got = null, csrf = '';
  var h = location.hash || '';
  if (h.indexOf('etelid_code=') > -1) {
    var p = new URLSearchParams(h.slice(1));
    got = { code: p.get('etelid_code') || '', state: p.get('etelid_state') || '' };
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* keep going */ }
  }
  function el(id) { return document.getElementById(id); }
  function show(id, on) { el(id).hidden = !on; }
  function problem(text) { el('problem').textContent = (lang() === 'am' && AM[text]) || text; show('problem', !!text); }

  // English or Amharic. The same choice as the other ETEL apps (key etel_lang).
  var AM = {
    'No signal. Please try again.': 'ኔትወርክ የለም። እባክዎ እንደገና ይሞክሩ።',
    'Could not sign you in. Please try again.': 'ማስገባት አልተቻለም። እባክዎ እንደገና ይሞክሩ።'
  };
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function words() {
    var am = lang() === 'am';
    document.documentElement.lang = am ? 'am' : 'en';
    document.querySelectorAll('[data-am]').forEach(function (n) {
      if (!n.dataset.en) n.dataset.en = n.textContent;
      n.textContent = am ? n.dataset.am : n.dataset.en;
    });
  }

  async function call(action, body) {
    var opt = { credentials: 'same-origin' };
    if (body) {
      opt.method = 'POST';
      opt.headers = { 'Content-Type': 'application/json' };
      if (csrf) opt.headers['X-CSRF'] = csrf;
      opt.body = JSON.stringify(body);
    }
    var res = await fetch('api/auth.php?action=' + action, opt);
    return res.json();
  }

  async function draw() {
    try {
      var d = await call('me');
      var inside = !!(d.ok && d.data.signed_in);
      csrf = inside ? d.data.csrf : '';
      if (inside) el('who').textContent = d.data.member.full_name;
      show('signed-in', inside);
      show('signed-out', !inside);
    } catch (e) {
      show('signed-out', true);
      problem('No signal. Please try again.');
    }
    show('wait', false);
  }

  async function leave(action) {
    try { await call(action, {}); } catch (e) { problem('No signal. Please try again.'); return; }
    try { localStorage.removeItem('etelai_member'); } catch (e) { /* nothing kept */ }
    draw();
  }

  async function start() {
    words();
    el('go').onclick = function () { location.href = 'api/auth.php?action=start'; };
    el('out').onclick = function () { leave('logout'); };
    el('out-all').onclick = function () { leave('logout_all'); };
    if (got) {
      try {
        var d = await call('redeem', got);
        if (d.ok) { location.replace('index.html'); return; }
        problem(d.error || 'Could not sign you in. Please try again.');
      } catch (e) { problem('No signal. Please try again.'); }
    }
    draw();
  }
  start();
})();
