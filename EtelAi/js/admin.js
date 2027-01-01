/* ETEL AI - admin: the AI services and their keys. The server checks the admin role on every call.
   Keys are shown hidden; a saved key is never sent back to the browser. */
(function () {
  'use strict';
  var el = UI.el, icon = UI.icon;
  var root = document.getElementById('admin');

  function head() {
    root.textContent = '';
    root.appendChild(el('header', null,
      el('a', { class: 'round', href: 'index.html', 'aria-label': t('Back to ETEL AI') }, icon('left')),
      el('h1', null, t('AI service and keys')),
      el('span', { class: 'del-lang-switch', hidden: true })));
  }
  function note(text, actions) {
    var n = el('div', { class: 'card', role: 'alert' }, el('p', null, text));
    if (actions) n.appendChild(actions);
    root.appendChild(n);
  }
  function button(label, action, cls) {
    return el('button', { type: 'button', class: 'btn small ' + (cls || ''), onclick: action }, label);
  }

  async function change(body) {
    var r = await UI.api('providers.php', body);
    if (!r.ok) { alertBox(r.error); return null; }
    await draw();
    return r.data;
  }
  function alertBox(text) {
    var n = el('div', { class: 'card', role: 'alert' }, el('p', { class: 'bad' }, text));
    root.insertBefore(n, root.children[1] || null);
    window.scrollTo(0, 0);
  }

  function keyRow(p, k) {
    var result = el('p', { role: 'status' });
    var stateText = !k.enabled ? t('Off') : (k.status === 'cooldown' ? t('Resting after an error') : t('On'));
    return el('div', { class: 'key' },
      el('b', null, k.label),
      el('small', null, (k.masked_key || '') + ' · ' + (k.model || '') + ' · ' + stateText),
      k.last_error ? el('small', { class: 'bad' }, String(k.last_error).slice(0, 160)) : null,
      el('div', { class: 'line' },
        button(t('Test'), async function () {
          result.textContent = t('Loading');
          var r = await UI.api('providers.php', { action: 'test_key', provider_id: p.id, key_id: k.id });
          var good = r.ok && r.data.success;
          result.className = good ? 'good' : 'bad';
          result.textContent = good ? t('Works') : t('Does not work') + ': ' + String((r.ok ? r.data.message : r.error) || '').slice(0, 160);
        }),
        button(k.enabled ? t('Turn off') : t('Turn on'), function () { change({ action: 'toggle_key', provider_id: p.id, key_id: k.id, enabled: !k.enabled }); }),
        button(t('Remove'), function () { if (window.confirm(t('Remove this key?'))) change({ action: 'remove_key', provider_id: p.id, key_id: k.id }); })),
      result);
  }

  function addForm(p) {
    function field(id, label, type, required) {
      var input = el('input', { id: p.id + '-' + id, name: id, type: type || 'text', required: !!required, autocomplete: 'off', spellcheck: 'false' });
      return [el('label', { for: p.id + '-' + id }, label), input];
    }
    var form = el('form', null, ...field('label', t('Name for this key'), 'text', true), ...field('key', t('Key'), 'password', true),
      ...field('model', t('Model'), 'text', true), ...field('base', t('Address (only if needed)')),
      el('button', { type: 'submit', class: 'btn gold' }, t('Save')));
    form.onsubmit = function (e) {
      e.preventDefault();
      var f = new FormData(form);
      change({ action: 'add_key', provider_id: p.id, label: f.get('label'), key: f.get('key'), model: f.get('model'), base: f.get('base') });
    };
    return el('details', null, el('summary', null, icon('plus'), t('Add a key')), form);
  }

  async function draw() {
    var r = await UI.api('providers.php');
    head();
    if (!r.ok) {
      note(r.status === 403 ? t('This is for admins only.') : r.error,
        r.status === 401 ? el('a', { class: 'btn gold', href: 'login.html' }, t('Continue with EtelID')) : null);
      return;
    }
    r.data.providers.forEach(function (p) {
      var card = el('section', { class: 'card' },
        el('div', { class: 'line' }, el('h2', null, p.name),
          el('span', { class: p.enabled ? 'good' : '' }, p.enabled ? t('On') : t('Off')),
          button(p.enabled ? t('Turn off') : t('Turn on'), function () { change({ action: 'toggle', id: p.id, enabled: !p.enabled }); })));
      if (!p.keys.length) card.appendChild(el('p', { class: 'empty' }, t('No key yet')));
      p.keys.forEach(function (k) { card.appendChild(keyRow(p, k)); });
      card.appendChild(addForm(p));
      root.appendChild(card);
    });
    root.appendChild(el('p', { class: 'empty' }, t('More Admin tools come later.')));
  }

  head();
  UI.whoAmI().then(draw);
})();
