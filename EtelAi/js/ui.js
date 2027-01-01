/* ETEL AI - small helpers: building the page, line icons, and talking to our own server. */
(function () {
  'use strict';
  var ICONS = '/delivery/img/etel-icons.svg';

  /* el('div', {class:'x', onclick:f}, child, 'text'). Text is always added as text, never as HTML. */
  function el(tag, attrs) {
    var n = document.createElement(tag), i, k;
    for (k in (attrs || {})) {
      if (k.indexOf('on') === 0) n[k] = attrs[k];
      else if (attrs[k] !== null && attrs[k] !== false) n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    for (i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return n;
  }
  function icon(name) {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), u = document.createElementNS(ns, 'use');
    s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', ICONS + '#i-' + name);
    s.appendChild(u);
    return s;
  }

  var session = { signedIn: false, member: null, csrf: '' };

  /* One call to our server. Always resolves: {ok, data} or {ok:false, error, status, offline}. */
  async function api(path, body) {
    var opt = { credentials: 'same-origin', headers: {} };
    if (body !== undefined) {
      opt.method = 'POST';
      opt.headers['Content-Type'] = 'application/json';
      if (session.csrf) opt.headers['X-CSRF'] = session.csrf;
      opt.body = JSON.stringify(body);
    }
    var res;
    try { res = await fetch('api/' + path, opt); }
    catch (e) { return { ok: false, offline: true, error: t('There is no signal. Check your internet.') }; }
    var d = null;
    try { d = await res.json(); } catch (e) { d = null; }
    if (d && d.ok) return { ok: true, data: d.data };
    return { ok: false, status: res.status, error: (d && (d.error || d.message)) || t('Something went wrong. Please try again.') };
  }

  async function whoAmI() {
    var r = await api('auth.php?action=me');
    session.signedIn = !!(r.ok && r.data.signed_in);
    session.member = session.signedIn ? r.data.member : null;
    session.csrf = session.signedIn ? r.data.csrf : '';
    return r;
  }

  window.UI = { el: el, icon: icon, api: api, whoAmI: whoAmI, session: session };
})();
