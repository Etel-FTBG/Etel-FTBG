/* Etel-Madeya driver page: "Tell me when 3 cars are left" (phone alert or SMS) and "Install the app".
   Uses API, escHtml, currentLang and madLogin of the page. */
(function () {
  'use strict';
  var info = null, busy = false, msg = '', msgPlate = '', last = null, anchor = null;
  /* [English, Amharic]. Amharic is a draft until a native reader checks it. */
  var W = {
    title: ['Tell me when 3 cars are left', '3 መኪና ሲቀር ንገረኝ'], push: ['Phone alert (free)', 'የስልክ ማሳወቂያ (ነጻ)'], sms: ['SMS', 'SMS'],
    pushon: ['Phone alert is on', 'የስልክ ማሳወቂያ በርቷል'], smson: ['SMS is on', 'SMS በርቷል'], stop: ['Stop', 'አቁም'], signin: ['Sign in for SMS', 'ለSMS ይግቡ'],
    will: ['We will tell you when 3 cars are before you.', 'ከፊትዎ 3 መኪና ሲቀር እንነግርዎታለን።'],
    denied: ['Alerts are blocked in your phone settings.', 'ማሳወቂያ በስልክዎ ቅንብር ተዘግቷል።'], nopush: ['This phone cannot get alerts. On iPhone, install the app first.', 'ይህ ስልክ ማሳወቂያ መቀበል አይችልም። በአይፎን መጀመሪያ መተግበሪያውን ይጫኑ።'],
    ALREADY_NEAR: ['Your turn is near already. Please be ready.', 'ተራዎ ቀርቧል። እባክዎ ይዘጋጁ።'], NOT_QUEUED: ['This car is not in a queue now.', 'ይህ መኪና አሁን ወረፋ ውስጥ የለም።'], SMS_LIMIT: ['You have used your SMS alerts for today.', 'የዛሬ SMS ማሳወቂያዎን ጨርሰዋል።'], NO_SMS: ['SMS is not available now.', 'SMS አሁን የለም።'],
    FULL: ['This car already has alerts on other phones.', 'ይህ መኪና በሌሎች ስልኮች ማሳወቂያ አለው።'], SLOW_DOWN: ['Too many tries. Try again later.', 'ብዙ ሙከራ። ቆይተው ይሞክሩ።'],
    failed: ['Did not work. Try again.', 'አልተሳካም። እንደገና ይሞክሩ።']
  };
  function t(k) { return W[k][currentLang === 'am' ? 1 : 0]; }
  function tr(k) { return '<span data-t="' + escHtml(W[k][0]) + '|' + escHtml(W[k][1]) + '">' + escHtml(t(k)) + '</span>'; }
  function kept(plate) { try { return JSON.parse(localStorage.getItem('mad_alert') || '{}')[plate] || {}; } catch (e) { return {}; } }
  function keep(plate, channel, on) {
    try { var all = JSON.parse(localStorage.getItem('mad_alert') || '{}'), one = all[plate] || {}; if (on) one[channel] = 1; else delete one[channel]; all = {}; all[plate] = one; localStorage.setItem('mad_alert', JSON.stringify(all)); } catch (e) { /* not remembered */ }
  }
  var canPush = function () { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; };
  var worker = function () { return navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready; }); };

  /* Called each time "My turn" is drawn. */
  window.madAlert = function (car, after) {
    last = car; anchor = after;
    if (msgPlate !== car.plate_number) msg = '';
    if (!info) {
      fetch(API + '&action=alert_status', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { if (d.success) { info = d; if (last && anchor && anchor.isConnected) draw(); } }).catch(function () { /* no card without a connection */ });
      return;
    }
    draw();
  };

  function draw() {
    var car = last, old = document.getElementById('madAlert');
    if (old) old.remove();
    if (!info || !anchor || !anchor.isConnected || car.queue_type !== 'normal' || car.ahead === null || car.ahead <= info.ahead) return;
    var on = kept(car.plate_number), box = document.createElement('div');
    box.id = 'madAlert'; box.className = 'm-card al-card';
    var html = '<b>' + tr('title') + '</b>';
    ['push', 'sms'].forEach(function (c) {
      if (c === 'sms' && !info.sms) return;
      if (on[c]) html += '<div class="al-on"><span>' + tr(c + 'on') + '</span><button type="button" data-al="stop-' + c + '">' + tr('stop') + '</button></div>';
      else if (c === 'sms' && !info.signed_in) html += '<button type="button" class="m-btn soft" data-al="signin">' + tr('signin') + '</button>';
      else html += '<button type="button" class="m-btn ' + (c === 'push' ? 'navy' : 'soft') + '" data-al="' + c + '"' + (busy ? ' disabled' : '') + '>' + tr(c) + '</button>';
    });
    if (on.push || on.sms) html += '<small>' + tr('will') + '</small>';
    if (msg) html += '<p class="al-msg" role="status">' + tr(msg) + '</p>';
    box.innerHTML = html;
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
  }

  function bytes(s) { var p = (s + '===='.slice(0, (4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(p), function (c) { return c.charCodeAt(0); }); }
  function subscription(make) {
    return worker().then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) { return s || (make ? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(info.key) }) : null); });
    });
  }
  function send(action, channel, sub) {
    var fd = new FormData(); fd.append('plate', last.plate_number); fd.append('channel', channel); fd.append('lang', currentLang === 'am' ? 'am' : 'en');
    if (sub) fd.append('subscription', JSON.stringify(sub));
    return fetch(API + '&action=' + action, { method: 'POST', body: fd }).then(function (r) { return r.json(); });
  }
  function say(k) { msg = W[k] ? k : 'failed'; msgPlate = last.plate_number; }

  function go(channel, on) {
    if (busy) return;
    var plate = last.plate_number, action = on ? 'alert_subscribe' : 'alert_stop', step;
    msg = ''; busy = true;
    if (channel === 'sms') step = send(action, 'sms');
    else if (!canPush()) { busy = false; say('nopush'); draw(); return; }
    else {
      // the permission question must start from the tap itself
      var ask = on ? Notification.requestPermission() : Promise.resolve('granted');
      step = ask.then(function (p) {
        if (p !== 'granted') return { success: false, code: 'denied' };
        return subscription(on).then(function (s) { return s ? send(action, 'push', s) : { success: !on }; });
      });
    }
    draw();
    step.then(function (d) { if (d.success) keep(plate, channel, on); else say(d.code); })
      .catch(function () { say('failed'); }).then(function () { busy = false; draw(); });
  }

  /* Install: Chrome gives a prompt; an iPhone gets the two steps in words. */
  var prompt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); prompt = e; var b = document.getElementById('accInstall'); if (b) b.hidden = false; });
  window.addEventListener('appinstalled', function () { var b = document.getElementById('accInstall'); if (b) b.hidden = true; });

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('#accInstall') && prompt) { prompt.prompt(); prompt = null; document.getElementById('accInstall').hidden = true; return; }
    var b = e.target.closest('[data-al]'); if (!b || !last) return;
    var a = b.getAttribute('data-al');
    if (a === 'signin') { if (window.madLogin) madLogin(); return; }
    if (a.indexOf('stop-') === 0) go(a.slice(5), false); else go(a, true);
  });

  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  document.addEventListener('DOMContentLoaded', function () {
    var row = document.getElementById('accInstallIos'); if (row && ios) row.hidden = false;
    if ('serviceWorker' in navigator) worker().catch(function () { /* the page works without it */ });
  });
})();
