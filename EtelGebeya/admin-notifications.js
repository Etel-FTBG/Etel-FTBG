/* Etel Gebeya - Notification centre: bell + page. Items come live from api/notifications.php. */
(function () {
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  var last = { items: [], unread: 0, critical_unread: 0 };

  function paint(d) {
    last = d;
    var n = document.getElementById('eg-bell-n');
    if (n) { n.style.display = d.unread ? 'block' : 'none'; n.textContent = d.unread > 9 ? '9+' : String(d.unread); n.style.background = d.critical_unread ? '#c0392b' : '#d4af37'; }
    var html = rows(d);
    var box = document.getElementById('eg-bell-box'); if (box) box.innerHTML = head() + html;
    var root = document.getElementById('notif-root'); if (root) root.innerHTML = head() + html;
    document.querySelectorAll('[data-nkey]').forEach(function (el) { el.onclick = function () { open(el.getAttribute('data-nkey'), el.getAttribute('data-npage'), el.getAttribute('data-nurl')); }; });
    document.querySelectorAll('[data-nall]').forEach(function (el) { el.onclick = function () { mark('all'); }; });
  }
  function head() { return '<div style="display:flex;justify-content:space-between;align-items:center;padding:.6rem .8rem;font-weight:700">Notifications <button data-nall class="btn btn-secondary" style="font-size:.75rem">Mark all read</button></div>'; }
  function rows(d) {
    if (!d.items.length) return '<p style="padding:.8rem;color:#777">Nothing needs your attention.</p>';
    return d.items.map(function (it) {
      return '<div data-nkey="' + e(it.key) + '" data-npage="' + e(it.page) + '" data-nurl="' + e(it.url || '') + '" style="cursor:pointer;padding:.6rem .8rem;border-top:1px solid #eee;border-left:4px solid ' + (it.level === 'critical' ? '#c0392b' : '#d4af37') + ';' + (it.unread ? 'font-weight:700;background:#fffbe9' : 'opacity:.75') + '">' + e(it.text) + '</div>';
    }).join('');
  }
  async function load() {
    try { var r = await api('notifications', {}, 'GET'); if (r.ok) paint(r.data); } catch (x) { /* quiet */ }
  }
  async function mark(key) {
    try { var r = await api('notifications_mark', { key: key }, 'POST'); if (r.ok) paint(r.data); } catch (x) {}
  }
  function open(key, page, url) {
    mark(key);
    var box = document.getElementById('eg-bell-box'); if (box) box.style.display = 'none';
    if (url && /^https:\/\//.test(url)) { window.open(url, '_blank', 'noopener,noreferrer'); return; }
    var nav = document.querySelector('.nav-item[data-panel="' + page + '"]');
    if (nav && nav.style.display !== 'none' && typeof switchPanel === 'function') switchPanel(page, nav);
  }
  window.egBellToggle = function () {
    var box = document.getElementById('eg-bell-box'); if (!box) return;
    box.style.display = box.style.display === 'block' ? 'none' : 'block';
    if (box.style.display === 'block') load();
  };
  window.loadNotifPanel = load;
  document.addEventListener('click', function (ev) {
    var box = document.getElementById('eg-bell-box'), bell = document.getElementById('eg-bell');
    if (box && box.style.display === 'block' && !box.contains(ev.target) && bell && !bell.contains(ev.target)) box.style.display = 'none';
  });
  setTimeout(load, 900);
  setInterval(function () { if (!document.hidden) load(); }, 60000);
})();
