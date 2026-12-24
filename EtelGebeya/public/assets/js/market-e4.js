/* E4: the product page. */
(function () {
  'use strict';
  var me = document.currentScript;
  var page = document.querySelector('.p-page');
  if (!me || !page) return;
  var said = page.querySelector('.p-said'), timer;
  function say(text) {
    said.textContent = text; said.hidden = false;
    clearTimeout(timer); timer = setTimeout(function () { said.hidden = true; }, 2500);
  }
  var qty = document.getElementById('qty');
  function amount() {
    var n = parseInt(qty.value, 10) || 1;
    return Math.max(1, Math.min(parseInt(qty.max, 10) || 1, n));
  }
  var slides = page.querySelector('.p-slides'), dots = page.querySelectorAll('.p-dots i');
  if (dots.length) slides.addEventListener('scroll', function () {
    var at = Math.round(slides.scrollLeft / slides.clientWidth);
    dots.forEach(function (d, i) { d.className = i === at ? 'on' : ''; });
  });
  function add(btn, then) {
    btn.disabled = true;
    fetch(me.getAttribute('data-add'), {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' },
      body: 'product_id=' + me.getAttribute('data-id') + '&qty=' + amount() + '&_token=' + encodeURIComponent(me.getAttribute('data-token'))
    }).then(function (r) { return r.json(); }).then(function (d) {
      btn.disabled = false;
      if (!d.ok) { say(d.error || d.msg || me.getAttribute('data-error')); return; }
      then(d);
    }).catch(function () { btn.disabled = false; say(me.getAttribute('data-error')); });
  }
  page.addEventListener('click', function (e) {
    var b = e.target.closest('button, a');
    if (!b) return;
    if (b.hasAttribute('data-p-step')) { qty.value = amount() + parseInt(b.getAttribute('data-p-step'), 10); qty.value = amount(); }
    else if (b.hasAttribute('data-p-add')) add(b, function (d) {
      say(me.getAttribute('data-added'));
      document.querySelectorAll('[data-tab="cart"], .eg-hcart').forEach(function (a) {
        var c = a.querySelector('.eg-cart-badge, .eg-tab-badge');
        if (!c) { c = document.createElement('span'); c.className = a.classList.contains('eg-hcart') ? 'eg-cart-badge' : 'eg-tab-badge'; a.appendChild(c); }
        c.textContent = d.count || '';
      });
    });
    else if (b.hasAttribute('data-p-buy')) add(b, function () { location.href = me.getAttribute('data-checkout'); });
    else if (b.hasAttribute('data-p-share')) {
      if (navigator.share) navigator.share({ title: document.title, url: location.href }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { say(me.getAttribute('data-copied')); });
    } else if (b.hasAttribute('data-p-reviews')) { var t = document.getElementById('tabbtn-reviews'); if (t) t.click(); }
    else if (b.hasAttribute('data-p-filter')) {
      var on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on);
      var photo = page.querySelector('[data-p-filter="photo"].on'), five = page.querySelector('[data-p-filter="five"].on');
      page.querySelectorAll('.p-review').forEach(function (r) {
        r.hidden = (photo && r.getAttribute('data-photo') !== '1') || (five && r.getAttribute('data-five') !== '1');
      });
    }
  });
  window.showTab = function (name, el) {
    page.querySelectorAll('.detail-tab').forEach(function (t) { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); t.setAttribute('tabindex', '-1'); });
    el.classList.add('active'); el.setAttribute('aria-selected', 'true'); el.setAttribute('tabindex', '0');
    document.getElementById('tab-desc').style.display = name === 'desc' ? 'block' : 'none';
    document.getElementById('tab-reviews').style.display = name === 'reviews' ? 'block' : 'none';
  };
  // Left and Right arrow keys move between the tabs.
  window.tabKey = function tabKey(ev) {
    if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].indexOf(ev.key) < 0) return;
    var tabs = Array.prototype.slice.call(page.querySelectorAll('.detail-tab'));
    var i = tabs.indexOf(ev.currentTarget);
    if (ev.key === 'ArrowRight') i = (i + 1) % tabs.length;
    else if (ev.key === 'ArrowLeft') i = (i - 1 + tabs.length) % tabs.length;
    else i = ev.key === 'Home' ? 0 : tabs.length - 1;
    ev.preventDefault(); tabs[i].click(); tabs[i].focus();
  };
})();
