/* ETEL AI - the talk: messages, the typing box and what happens when something goes wrong. */
(function () {
  'use strict';
  var el = UI.el, icon = UI.icon;
  var MAX = 2000;
  var state = { conv: null, lines: [], busy: false, place: null, placeDenied: false };
  var thread, box, sendBtn, onStarted = function () {};

  /* The answer as text. Only **bold** and new lines are shown; nothing is read as HTML. */
  function rich(text) {
    var frag = document.createDocumentFragment();
    String(text).split(/(\*\*[^*\n]+\*\*)/).forEach(function (part) {
      if (/^\*\*[^*\n]+\*\*$/.test(part)) frag.appendChild(el('b', null, part.slice(2, -2)));
      else if (part) frag.appendChild(document.createTextNode(part));
    });
    return frag;
  }

  function add(role, text) {
    var n = el('div', { class: role === 'user' ? 'me' : 'ai', dir: 'auto' });
    n.appendChild(rich(text));
    thread.appendChild(n);
    thread.scrollTop = thread.scrollHeight;
    return n;
  }

  /* A message about a problem, with what the person can do now. */
  function problem(text, actions) {
    var n = el('div', { class: 'problem', role: 'alert' }, icon('alert'), el('div', null, el('p', null, text)));
    (actions || []).forEach(function (a) { n.lastChild.appendChild(el('button', { type: 'button', class: 'btn', onclick: function () { n.remove(); a[1](); } }, a[0])); });
    thread.appendChild(n);
    thread.scrollTop = thread.scrollHeight;
  }

  /* Where the person is, for ride and delivery prices. Asked only when it matters. */
  function askPlace() {
    return new Promise(function (done) {
      if (state.place) return done(state.place);
      if (!navigator.geolocation) { state.placeDenied = true; return done(null); }
      navigator.geolocation.getCurrentPosition(function (p) {
        state.place = { lat: p.coords.latitude, lng: p.coords.longitude };
        state.placeDenied = false;
        done(state.place);
      }, function () { state.placeDenied = true; done(null); }, { maximumAge: 120000, timeout: 8000 });
    });
  }
  async function allowedAlready() {
    try { return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'; } catch (e) { return false; }
  }
  var RIDE = /\b(ride|bajaj|fare|taxi|trip|deliver|delivery|price|order|food|buy|bring)\b|ጉዞ|ባጃጅ|ታክሲ|ምግብ|እዘዝ|ግዛ|አምጣ/i;

  async function send(text) {
    text = String(text === undefined ? box.value : text).trim();
    if (!text || state.busy) return;
    if (text.length > MAX) { problem(t('Your message is too long.')); return; }
    state.busy = true;
    sendBtn.disabled = true;
    box.value = '';
    grow();
    onStarted();
    add('user', text);
    var wait = el('div', { class: 'ai thinking', role: 'status' }, el('i'), el('i'), el('i'), el('span', { class: 'sr' }, t('Thinking')));
    thread.appendChild(wait);
    thread.scrollTop = thread.scrollHeight;

    // A place is asked for when the words are about going or buying, or used if already allowed.
    var aboutTrip = RIDE.test(text);
    if (aboutTrip || (UI.session.signedIn && await allowedAlready())) await askPlace();
    var body = { message: text, project: window.ETEL_FROM || 'etel-ai', lang: window.isAm ? 'am' : 'en', cards: 1 };
    if (UI.session.signedIn) body.conversation_id = state.conv;
    else body.history = state.lines.slice(-10);
    if (state.place) { body.pickup_lat = state.place.lat; body.pickup_lng = state.place.lng; }
    var r = await UI.api('chat.php', body);
    wait.remove();
    state.busy = false;
    sendBtn.disabled = false;

    if (r.ok) {
      state.conv = r.data.conversation_id || null;
      state.lines.push({ role: 'user', content: text }, { role: 'assistant', content: r.data.reply });
      add('assistant', r.data.reply);
      (r.data.cards || []).forEach(function (c) { Cards.add(c); });
      if (aboutTrip && state.placeDenied) problem(t('Location is off. A ride price needs your location. Turn it on in your phone or browser settings.'));
      return;
    }
    box.value = text;
    grow();
    var actions = [];
    if (r.status === 429 && !UI.session.signedIn) actions.push([t('Continue with EtelID'), function () { location.href = 'login.html'; }]);
    else if (r.status === 403) actions.push([t('Try again'), function () { location.reload(); }]);
    else if (r.status !== 429) actions.push([t('Try again'), function () { send(); }]);
    problem(r.error, actions);
  }

  function arrow() {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('class', 'ic'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', 'M12 19V5M5 12l7-7 7 7');
    s.appendChild(p);
    return s;
  }

  function grow() { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight, 120) + 'px'; }

  /* The typing box with the microphone and the send button. */
  function composer() {
    box = el('textarea', { id: 'msg', rows: '1', maxlength: String(MAX), placeholder: t('Ask or tell me what you need'), 'aria-label': t('Ask or tell me what you need') });
    box.oninput = grow;
    box.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } };
    sendBtn = el('button', { type: 'button', id: 'send', class: 'round gold', 'aria-label': t('Send'), onclick: function () { send(); } }, arrow());
    var mic = null;
    if (Voice.possible()) {
      mic = el('button', { type: 'button', id: 'mic', class: 'round plain', 'aria-label': t('Talk') });
      mic.appendChild(Voice.micIcon());
      mic.onclick = function () { Voice.open(function (words) { send(words); }); };
    }
    return el('div', { class: 'comp' }, el('div', { class: 'cin' }, box, mic, sendBtn),
      el('p', { class: 'note' }, t('ETEL AI can be wrong. Check before you act.')));
  }

  window.Chat = {
    thread: function () { if (!thread) thread = el('div', { id: 'thread', 'aria-live': 'polite' }); return thread; },
    composer: composer,
    send: send,
    onStarted: function (f) { onStarted = f; },
    prefill: function (text) { box.value = text; grow(); box.focus(); box.setSelectionRange(text.length, text.length); },
    askPlace: askPlace,
    add: add,
    current: function () { return state.conv; },
    clear: function () { state.conv = null; state.lines = []; Chat.thread().textContent = ''; },
    show: function (conv, messages) {
      Chat.clear();
      state.conv = conv;
      messages.forEach(function (m) { add(m.role === 'user' ? 'user' : 'assistant', m.content); state.lines.push(m); });
    },
    problem: problem
  };
})();
