/* G4: "Which app?" on the sign-in page. Shown only when ONE account has more than one app (the server says so: ask_app).
   One app = no question. "Remember my choice" skips the question next time. Nothing here changes how sign-in works: it runs
   AFTER a successful sign-in and only picks which page to open. The page to open comes from a fixed list, never from the server text. */
var SI_APP_PAGES = { 'ride/': 1, 'customer.html': 1, 'courier/': 1, 'driver/': 1, 'servicegiver.html': 1, 'agent/': 1 };
var SI_APP_INFO = {
  ride: ['ETEL Ride', 'Book a ride', 'car'], delivery: ['Delivery', 'Food, shops, packages', 'food'],
  courier: ['Courier', 'Deliver orders', 'bike'], driver: ['Driver', 'Take rides', 'route'],
  service: ['Shop', 'Manage your shop', 'store'], agent: ['Agent', 'Your code, riders, pay', 'idcard']
};
var SI_CHOICE_KEY = 'etel_app_choice';
function siAppGo(url) {
  if (!SI_APP_PAGES[url]) return;
  location.href = (window.etelRideHome ? etelRideHome(url) : url);
}
function siAppRemembered(uid) {
  try { var c = JSON.parse(localStorage.getItem(SI_CHOICE_KEY) || 'null'); return (c && String(c.uid) === String(uid)) ? c.key : ''; } catch (e) { return ''; }
}
function siAppIcon(id) {
  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'si-ic'); svg.setAttribute('aria-hidden', 'true');
  var use = document.createElementNS(NS, 'use'); use.setAttribute('href', 'img/etel-icons.svg#i-' + id); svg.appendChild(use);
  return svg;
}
/* Returns true when it took over (showed the question, or opened the remembered app). False = carry on as before. */
function siAskApp(data, u) {
  try {
    var apps = (data && data.apps) || [];
    if (!data || !data.ask_app || apps.length < 2 || !u) return false;
    var ready = apps.filter(function (a) { return a.ready && SI_APP_PAGES[a.url] && SI_APP_INFO[a.key]; });
    if (ready.length < 2) return false;
    var forced = /[?&]choose=1/.test(location.search);
    var rem = siAppRemembered(u.id);
    if (rem && !forced) {
      for (var i = 0; i < ready.length; i++) if (ready[i].key === rem) { siAppGo(ready[i].url); return true; }
    }
    var sel = (u.role === 'customer') ? 'delivery' : ({ courier: 'courier', driver: 'driver', service_giver: 'service' }[u.role] || ready[0].key);
    if (!ready.some(function (a) { return a.key === sel; })) sel = ready[0].key;
    var list = document.getElementById('si-apps-list'), go = document.getElementById('si-apps-go');
    if (!list || !go) return false;
    list.textContent = '';
    function label() { return siT('apps_open', 'Open {app}', { app: SI_APP_INFO[sel][0] }); }
    apps.forEach(function (a) {
      var info = SI_APP_INFO[a.key]; if (!info || !SI_APP_PAGES[a.url]) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'si-app'; b.setAttribute('role', 'radio'); b.dataset.key = a.key;
      var ic = document.createElement('span'); ic.className = 'si-app-ic'; ic.appendChild(siAppIcon(info[2])); b.appendChild(ic);
      var tx = document.createElement('span'); tx.className = 'si-app-tx';
      var n = document.createElement('b'); n.textContent = info[0]; tx.appendChild(n);
      var d = document.createElement('span'); d.textContent = a.ready ? info[1] : siT('app_wait', 'Not approved yet'); tx.appendChild(d); b.appendChild(tx);
      var tk = document.createElement('span'); tk.className = 'si-app-tick'; tk.appendChild(siAppIcon('check')); b.appendChild(tk);
      if (!a.ready) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      b.addEventListener('click', function () { if (b.disabled) return; sel = a.key; paint(); });
      list.appendChild(b);
    });
    function paint() {
      Array.prototype.forEach.call(list.children, function (b) { var on = b.dataset.key === sel; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      go.textContent = label();
    }
    go.onclick = function () {
      var a = ready.filter(function (x) { return x.key === sel; })[0]; if (!a) return;
      var rm = document.getElementById('si-remember');
      try { if (rm && rm.checked) localStorage.setItem(SI_CHOICE_KEY, JSON.stringify({ uid: u.id, key: sel })); else localStorage.removeItem(SI_CHOICE_KEY); } catch (e) {}
      siAppGo(a.url);
    };
    paint();
    var first = String(u.name || '').trim().split(/\s+/)[0];
    siSetTitle(document.getElementById('del-card-title'), first ? (siT('hello_word', 'Hello,') + ' ' + first) : siT('welcome_back_auto', 'Welcome back'));
    var sub = document.getElementById('del-card-sub'); if (sub) sub.textContent = siT('apps_sub', 'Your account works in {n} apps. Where to?', { n: ready.length });
    ['fv-login', 'fv-register'].forEach(function (id) { var e = document.getElementById(id); if (e) e.classList.remove('on'); });
    document.getElementById('fv-apps').classList.add('on');
    var al = document.getElementById('falert'); if (al) al.className = 'del-falert';
    return true;
  } catch (e) { return false; }
}
