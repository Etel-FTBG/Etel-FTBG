/* ETEL AI - "Privacy and memory": what it may use, what it remembers, and delete. */
(function () {
  'use strict';
  var el = UI.el, icon = UI.icon;
  var ROWS = [
    ['ride', 'car', 'ETEL Ride', 'See and book'], ['delivery', 'package', 'ETEL Delivery', 'See and order'],
    ['gebeya', 'store', 'EtelGebeya', 'See products and my orders'], ['madeya', 'flame', 'Etel-Madeya', 'See my queue'],
    ['id', 'idcard', 'EtelID', 'See my own card'], ['pay', 'wallet', 'ETEL Pay', 'See balance only']
  ];

  /* The page's content. done() is called after everything was deleted. */
  function body(done) {
    var box = el('div', { class: 'sheet-body privacy' });
    load();

    async function load() {
      box.textContent = '';
      box.appendChild(el('p', { class: 'empty', role: 'status' }, t('Loading')));
      var r = await UI.api('me.php', { action: 'get' });
      box.textContent = '';
      if (!r.ok) {
        box.appendChild(el('p', { class: 'empty', role: 'alert' }, r.error));
        box.appendChild(el('button', { type: 'button', class: 'btn', onclick: load }, t('Try again')));
        return;
      }
      show(r.data);
    }

    function problem(text) {
      var old = box.querySelector('.card-error');
      if (old) old.remove();
      box.insertBefore(el('p', { class: 'card-error', role: 'alert' }, text), box.firstChild);
      box.scrollTop = 0;
    }

    function row(kind, name, title, sub, end) {
      return el('div', { class: 'pref' }, el('span', { class: 'co co-' + kind }, icon(name)),
        el('span', { class: 'm' }, el('b', { dir: 'auto' }, title), el('small', null, sub)), end);
    }

    function show(d) {
      box.appendChild(el('p', { class: 'head' }, t('What ETEL AI can use')));
      var uses = el('div', { class: 'group' });
      ROWS.forEach(function (a) {
        var sw = el('button', { type: 'button', role: 'switch', class: 'switch', 'data-use': a[0], 'aria-checked': String(!!d.uses[a[0]]), 'aria-label': a[2], onclick: async function () {
          var on = sw.getAttribute('aria-checked') !== 'true';
          sw.disabled = true;
          var r = await UI.api('me.php', { action: 'use', name: a[0], on: on });
          sw.disabled = false;
          if (!r.ok) { problem(r.error); return; }
          sw.setAttribute('aria-checked', String(!!r.data.uses[a[0]]));
          Cards.changed();
        } }, el('i'));
        uses.appendChild(row(a[0], a[1], a[2], t(a[3]), sw));
      });
      box.appendChild(uses);

      box.appendChild(el('p', { class: 'head' }, t('What it remembers')));
      var facts = el('div', { class: 'group' });
      var none = function () { facts.appendChild(el('p', { class: 'empty' }, t('Nothing saved. Write "remember ..." in the chat to save something.'))); };
      d.facts.forEach(function (f) {
        var x = el('button', { type: 'button', class: 'round forget', 'aria-label': t('Delete') + ': ' + f.text, onclick: async function () {
          x.disabled = true;
          var r = await UI.api('me.php', { action: 'forget', key: f.key });
          if (!r.ok && r.status !== 404) { x.disabled = false; problem(r.error); return; }
          line.remove();
          if (!facts.firstChild) none();
        } }, icon('x'));
        var line = row('fact', 'message', f.text, t('Saved on') + ' ' + f.day, x);
        facts.appendChild(line);
      });
      if (!d.facts.length) none();
      box.appendChild(facts);

      box.appendChild(el('p', { class: 'note-line' }, icon('lock'), el('span', null, t('Your ID number and phone number are never sent to the AI.'))));
      box.appendChild(el('p', { class: 'note-line' }, icon('clock'), el('span', null, t('Chats older than this many days are deleted:') + ' ' + d.keep_days)));
      box.appendChild(el('p', { class: 'note-line' }, icon('help'), el('span', null, t('Messages you sent to Etel Help stay with the Help team.'))));
      box.appendChild(el('button', { type: 'button', class: 'btn del-all', onclick: function () {
        History_.confirm(t('Delete all chats and memory? This cannot be undone.'), t('Delete'), async function () {
          var r = await UI.api('me.php', { action: 'delete_all' });
          if (!r.ok) { problem(r.error); return; }
          done();
        });
      } }, t('Delete all chats and memory')));
    }
    return box;
  }

  window.Privacy = { body: body };
})();
