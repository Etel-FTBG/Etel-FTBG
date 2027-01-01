/* ETEL AI - talking instead of typing. The words are shown first; only Send sends them. */
(function () {
  'use strict';
  var el = UI.el;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  function micIcon() {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('class', 'ic'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3');
    s.appendChild(p);
    return s;
  }

  function open(done) {
    var said = '', rec = null;
    var words = el('p', { class: 'heard', dir: 'auto', 'aria-live': 'polite' }, t('Say something'));
    var status = el('p', { class: 'status' }, t('Listening'));
    var ok = el('button', { type: 'button', class: 'btn gold', id: 'voice-send', disabled: true }, t('Send'));
    var view = el('div', { id: 'voice', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Talk') },
      el('div', { class: 'voice-in' },
        el('div', { class: 'pulse' }, el('img', { src: '/EtelGroup/icons/brand/etel-ai.webp', alt: '' })),
        status, words,
        el('p', { class: 'note' }, t('Your phone\'s own service turns your voice into words. Check the words, then press Send.')),
        el('div', { class: 'two' }, el('button', { type: 'button', class: 'btn', id: 'voice-cancel' }, t('Cancel')), ok)));

    function close() {
      if (rec) { rec.onend = rec.onresult = rec.onerror = null; try { rec.abort(); } catch (e) { /* already stopped */ } }
      view.remove();
    }
    view.querySelector('#voice-cancel').onclick = close;
    ok.onclick = function () { var text = said; close(); done(text); };
    document.body.appendChild(view);
    view.querySelector('#voice-cancel').focus();

    rec = new SR();
    rec.lang = window.isAm ? 'am-ET' : 'en-US';
    rec.interimResults = true;
    rec.onresult = function (e) {
      said = Array.prototype.map.call(e.results, function (r) { return r[0].transcript; }).join(' ').trim();
      words.textContent = said;
      ok.disabled = !said;
    };
    rec.onend = function () { view.classList.add('quiet'); status.textContent = said ? '' : t('I could not hear you. Try again.'); };
    rec.onerror = function (e) {
      view.classList.add('quiet');
      words.textContent = (e.error === 'not-allowed' || e.error === 'service-not-allowed')
        ? t('The microphone is blocked. Allow it in your browser settings.') : t('I could not hear you. Try again.');
    };
    try { rec.start(); } catch (e) { rec.onerror({ error: 'not-allowed' }); }
  }

  window.Voice = { possible: function () { return !!SR; }, open: open, micIcon: micIcon };
})();
