/* Etel Madeya staff page: "same region and number, another plate category". The staff look at the car and confirm.
   madeyaSendCar(formData, plate) and madeyaSendCars(formData) send to the server, ask when it says NEEDS_CONFIRM, and send again. */
(function () {
  'use strict';
  var EN = {
    title: 'Look at the car', title2: 'Look at these cars',
    one: 'Another plate has the same region and number. Only the category is different.',
    many: 'These plates have the same region and number as another car. Tick the ones that are really a different car.',
    left: 'Cars you do not tick are left out.',
    you: 'This car', other: 'Other car', queue: 'In the queue', fuel: 'Got fuel', file: 'In the same list',
    ask: 'Is it a different car?', yes: 'Yes, different car. Add it', no: 'No, do not add', go: 'Add the ticked cars', back: 'Go back',
    saved: 'Your name is saved with this answer.', out: 'Your sign-in has ended. Refresh the page and sign in again.'
  };
  var AM = {   /* draft, needs a native reader */
    title: '\u1218\u12aa\u1293\u12cd\u1295 \u12ed\u1218\u120d\u12a8\u1271', title2: '\u12a5\u1290\u12da\u1205\u1295 \u1218\u12aa\u1293\u12ce\u127d \u12ed\u1218\u120d\u12a8\u1271',
    one: '\u120c\u120b \u1230\u120c\u12f3 \u1270\u1218\u1233\u1233\u12ed \u12ad\u120d\u120d\u1293 \u1241\u1325\u122d \u12a0\u1208\u12cd\u1362 \u120d\u12e9\u1290\u1271 \u12e8\u1230\u120c\u12f3 \u12d3\u12ed\u1290\u1271 \u1265\u127b \u1290\u12cd\u1362',
    many: '\u12a5\u1290\u12da\u1205 \u1230\u120c\u12f3\u12ce\u127d \u12a8\u120c\u120b \u1218\u12aa\u1293 \u130b\u122d \u1270\u1218\u1233\u1233\u12ed \u12ad\u120d\u120d\u1293 \u1241\u1325\u122d \u12a0\u120b\u1278\u12cd\u1362 \u1260\u12a5\u122d\u130d\u1325 \u120c\u120b \u1218\u12aa\u1293 \u12e8\u1206\u1291\u1275\u1295 \u12ed\u121d\u1228\u1321\u1362',
    left: '\u12eb\u120d\u1270\u1218\u1228\u1321 \u1218\u12aa\u1293\u12ce\u127d \u12a0\u12ed\u1328\u1218\u1229\u121d\u1362',
    you: '\u12ed\u1205 \u1218\u12aa\u1293', other: '\u120c\u120b\u12cd \u1218\u12aa\u1293', queue: '\u1260\u1230\u120d\u134d \u120b\u12ed', fuel: '\u1290\u12f3\u1305 \u1240\u12f5\u1277\u120d', file: '\u1260\u12da\u1201 \u12dd\u122d\u12dd\u122d \u12cd\u1235\u1325',
    ask: '\u120c\u120b \u1218\u12aa\u1293 \u1290\u12cd?', yes: '\u12a0\u12ce\u1363 \u120c\u120b \u1218\u12aa\u1293 \u1290\u12cd\u1362 \u12ed\u1328\u1218\u122d', no: '\u12a0\u12ed\u1363 \u12a0\u12ed\u1328\u1218\u122d', go: '\u12e8\u1270\u1218\u1228\u1321\u1275\u1295 \u12ed\u1328\u121d\u1229', back: '\u1270\u1218\u1208\u1235',
    saved: '\u1235\u121d\u12ce \u12a8\u12da\u1205 \u1218\u120d\u1235 \u130b\u122d \u12ed\u1240\u1218\u1323\u120d\u1362', out: '\u1218\u130d\u1262\u12eb\u12ce \u12a0\u1265\u1245\u1277\u120d\u1362 \u1308\u1339\u1295 \u12a0\u12f5\u1230\u12cd \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u130d\u1261\u1362'
  };
  function words() { var l = ''; try { l = localStorage.getItem('etel_lang') || ''; } catch (e) { /* English */ } return l === 'am' ? AM : EN; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plate(p) { return '<span class="cf-plate">' + (window.plateHtml ? window.plateHtml(p) : esc(p)) + '</span>'; }
  function others(list, w) {
    return list.map(function (o) {
      return '<div class="cf-row"><small>' + esc(w.other) + '</small>' + plate(o.plate) +
        '<span class="cf-why">' + esc(w[o.where] || '') + (o.station ? ': ' + esc(o.station) : '') + (o.where === 'fuel' && o.date ? ' (' + esc(o.date) + ')' : '') + '</span></div>';
    }).join('');
  }

  /* Shows the question. Resolves with the confirmed plates (can be an empty list), or null when the staff go back. */
  window.madeyaConfirmCars = function (cars) {
    return new Promise(function (done) {
      var w = words(), one = cars.length === 1, before = document.activeElement, box = document.createElement('div');
      box.className = 'cf-overlay';
      box.innerHTML = '<div class="cf-box" role="alertdialog" aria-modal="true" aria-labelledby="cfTitle" aria-describedby="cfText">' +
        '<div class="cf-head"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 2.8 20h18.4L12 4z"/><path d="M12 10v4.5M12 17.4v.1"/></svg><b id="cfTitle">' + esc(one ? w.title : w.title2) + '</b></div>' +
        '<div class="cf-body"><p id="cfText">' + esc(one ? w.one : w.many) + '</p>' +
        cars.map(function (c, i) {
          if (one) return '<div class="cf-car"><div class="cf-row"><small>' + esc(w.you) + '</small>' + plate(c.plate) + '</div>' + others(c.others, w) + '</div>';
          return '<div class="cf-car"><label class="cf-tick"><input type="checkbox" value="' + i + '">' + plate(c.plate) + '</label>' + others(c.others, w) + '</div>';
        }).join('') + '<p class="cf-note">' + (one ? '<b>' + esc(w.ask) + '</b> ' : esc(w.left) + ' ') + esc(w.saved) + '</p></div>' +
        '<div class="cf-act"><button type="button" class="cf-yes">' + esc(one ? w.yes : w.go) + '</button><button type="button" class="cf-no">' + esc(one ? w.no : w.back) + '</button></div></div>';
      function end(v) { document.removeEventListener('keydown', key, true); box.remove(); if (before && before.focus) before.focus(); done(v); }
      function key(e) {
        if (e.key === 'Escape') { e.preventDefault(); end(null); return; }
        if (e.key !== 'Tab') return;
        var f = box.querySelectorAll('button,input'), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
      box.querySelector('.cf-no').onclick = function () { end(null); };
      box.querySelector('.cf-yes').onclick = function () {
        if (one) { end([cars[0].plate]); return; }
        end(Array.prototype.map.call(box.querySelectorAll('input:checked'), function (n) { return cars[+n.value].plate; }));
      };
      document.addEventListener('keydown', key, true);
      document.body.appendChild(box);
      box.querySelector('.cf-no').focus();
    });
  };

  function post(fd) {
    return fetch(API, { method: 'POST', body: fd }).then(function (r) {
      if (r.status === 401) return { success: false, message: words().out };
      return r.json();
    });
  }
  function asks(d) { return d && d.code === 'NEEDS_CONFIRM' && d.need_confirm && d.need_confirm.length; }

  window.madeyaSendCar = async function (fd, plateText) {
    var d = await post(fd);
    if (!asks(d)) return d;
    var ok = await window.madeyaConfirmCars(d.need_confirm);
    if (!ok) return { cancelled: true };
    fd.set('confirm_plate', plateText);
    return post(fd);
  };

  window.madeyaSendCars = async function (fd) {
    var confirmed = [];
    for (;;) {
      var d = await post(fd);
      if (!asks(d)) return d;
      var ask = d.need_confirm, ok = await window.madeyaConfirmCars(ask);
      if (!ok) return { cancelled: true };
      var out = ask.map(function (c) { return c.plate; }).filter(function (p) { return ok.indexOf(p) < 0; });
      confirmed = confirmed.concat(ok);
      var keep = String(fd.get('plates')).split('\n').filter(function (l) { return out.indexOf(tidy(l)) < 0; });
      if (!keep.length) return { cancelled: true };
      fd.set('plates', keep.join('\n'));
      fd.set('confirm_plates', confirmed.join('\n'));
    }
  };
  /* The same way of writing as the server: 1 sd 20001 -> 1-SD-20001 */
  function tidy(l) {
    var p = String(l).trim().toUpperCase(), m = /^([1-5]?)([A-Z]{2})(\d+)$/.exec(p.replace(/[^A-Z0-9]/g, ''));
    return m ? (m[1] ? m[1] + '-' : '') + m[2] + '-' + m[3] : p.replace(/[^A-Z0-9-]/g, '').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '');
  }
})();
