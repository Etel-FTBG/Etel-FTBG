// ETEL AI - who is signed in, for the current pages (index.html, admin.html).
// The sign-in is a cookie that pages cannot read. No key is kept in web storage:
// only the name and the menu rights, so the page can draw itself at once.
(function () {
  'use strict';
  var STORE = 'etelai_member', AUTH = 'api/auth.php', csrf = '';
  var realFetch = window.fetch.bind(window);

  function stored() { try { return localStorage.getItem(STORE); } catch (e) { return null; } }
  function keep(text) {
    try {
      if (text) localStorage.setItem(STORE, text); else localStorage.removeItem(STORE);
      return stored() === (text || null);
    } catch (e) { return false; }
  }
  var member = null;
  try { member = JSON.parse(stored() || 'null'); } catch (e) { member = null; }

  var ready = realFetch(AUTH + '?action=me', { credentials: 'same-origin' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || !d.ok) return;
      csrf = d.data.csrf || '';
      var next = d.data.signed_in ? JSON.stringify(d.data.member) : null;
      // The page was drawn for somebody else: draw it again, once.
      if (next !== stored() && keep(next)) location.reload();
    })
    .catch(function () { /* no signal: keep what is shown */ });

  // Every change sent to our own server carries the check value.
  window.fetch = function (url, options) {
    var u = String(url && url.url ? url.url : url);
    var ours = /^(\/EtelAi\/)?api\//.test(u);
    var changes = ours && (((options && options.method) || 'GET').toUpperCase() !== 'GET' || u.indexOf('search.php') !== -1);
    if (!changes) return realFetch(url, options);
    return ready.then(function () {
      var o = Object.assign({ credentials: 'same-origin' }, options);
      o.headers = Object.assign({}, o.headers, csrf ? { 'X-CSRF': csrf } : {});
      return realFetch(url, o);
    });
  };

  function signInPage() { location.href = 'login.html'; }

  window.EtelIDAuth = {
    getMember: function () { return member; },
    // The old pages only ask "is somebody signed in?". This is not a key.
    getToken: function () { return member ? 'session' : null; },
    isLoggedIn: function () { return !!member; },
    showModal: signInPage,
    logout: function () {
      window.fetch(AUTH + '?action=logout', { method: 'POST' })
        .catch(function () {})
        .then(function () { keep(null); location.reload(); });
    }
  };
})();
