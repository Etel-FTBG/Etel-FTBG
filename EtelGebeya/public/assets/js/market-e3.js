/* E3: suggestions and recent searches under the header search box. */
(function () {
  'use strict';
  var box = document.querySelector('.eg-header .eg-search');
  var input = box && box.querySelector('input[name=q]');
  var me = document.currentScript;
  if (!input || !me) return;
  var url = me.getAttribute('data-suggest'), search = me.getAttribute('data-search');
  var text = { recent: me.getAttribute('data-recent'), clear: me.getAttribute('data-clear') };
  var KEY = 'eg_recent', timer = null, seq = 0;
  var list = document.createElement('div');
  list.className = 'eg-suggest';
  list.hidden = true;
  box.appendChild(list);

  function recent() {
    try { var r = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(r) ? r.slice(0, 6) : []; } catch (e) { return []; }
  }
  function remember(q) {
    q = (q || '').trim().slice(0, 80);
    if (!q) return;
    var r = recent().filter(function (x) { return x !== q; });
    r.unshift(q);
    try { localStorage.setItem(KEY, JSON.stringify(r.slice(0, 6))); } catch (e) {}
  }
  function add(tag, label, cls) {
    var el = document.createElement(tag);
    el.textContent = label;
    if (cls) el.className = cls;
    list.appendChild(el);
    return el;
  }
  function showRecent() {
    var r = recent();
    list.textContent = '';
    if (!r.length) { list.hidden = true; return; }
    add('div', text.recent, 't');
    r.forEach(function (q) { add('a', q).href = search + '?q=' + encodeURIComponent(q); });
    var c = add('button', text.clear);
    c.type = 'button';
    c.addEventListener('click', function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      list.hidden = true;
    });
    list.hidden = false;
  }
  function suggest() {
    var q = input.value.trim(), mine = ++seq;
    if (q.length < 2) { if (!q) showRecent(); else list.hidden = true; return; }
    fetch(url + '?q=' + encodeURIComponent(q), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (mine !== seq) return;
        list.textContent = '';
        ['products', 'categories', 'shops'].forEach(function (k) {
          (d[k] || []).forEach(function (x) { add('a', x.name).href = x.url; });
        });
        list.hidden = !list.firstChild;
      })
      .catch(function () { list.hidden = true; });
  }
  input.addEventListener('focus', suggest);
  input.addEventListener('input', function () { list.hidden = true; clearTimeout(timer); timer = setTimeout(suggest, 250); });
  input.form.addEventListener('submit', function () { remember(input.value); });
  document.addEventListener('click', function (e) { if (!box.contains(e.target)) list.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') list.hidden = true; });
  remember(new URLSearchParams(location.search).get('q'));
})();
