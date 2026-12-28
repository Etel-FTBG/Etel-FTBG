/* Etel-ID Connect & Pay accounts page and the Telegram link (Premium v2, M2).
   Moved out of portal.php with the SAME server calls and fields (etelid_links_list, etelid_links_save, etelid_links_delete,
   etelid_get_telegram_link). The form is the sheet #eid-sh-link (portal-secflows.js gives window.eidSheet). No browser confirm or alert box:
   removing an account and re-linking Telegram ask a second tap. Account text is set with textContent only. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var S;
  /* the admin "Platform logos" panel in portal.php reads and writes _PL.platforms and calls loadLinks() */
  var PL = window._PL = window._PL || { platforms: null, type: 'social', editingId: 0, links: [] };
  var list;
  /* portal-secflows.js is deferred too and may come after this file: start when every deferred script has run */
  function start() { S = window.eidSheet; list = $('eid-ac-list'); if (S && list) init(); }
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', start); else start();
  function init() {

  function state(text) { list.textContent = ''; var p = document.createElement('p'); p.className = 'eid-ac-empty'; p.id = 'eid-ac-state'; p.textContent = text; list.appendChild(p); }
  function badge(meta) {
    var b = document.createElement('span'); b.className = 'eid-ac-badge';
    if (meta && meta.logo) { var i = document.createElement('img'); i.src = meta.logo; i.alt = ''; b.appendChild(i); }
    else { b.textContent = (meta && meta.mono) ? meta.mono : '?'; if (meta && meta.color) b.style.background = meta.color; }
    return b;
  }
  function render(links) {
    if (!links.length) { state('No accounts added yet. Add your social profiles or bank and mobile money accounts.'); return; }
    list.textContent = '';
    links.forEach(function (l) {
      var row = document.createElement('button'); row.type = 'button'; row.className = 'eid-ac-row';
      var tx = document.createElement('span'); tx.className = 'eid-ac-tx';
      var nm = document.createElement('b'); nm.textContent = l.label;
      var vl = document.createElement('span'); vl.textContent = (l.link_type === 'bank' && l.account_name) ? (l.account_name + ' \u00b7 ' + l.account_value) : l.account_value;
      vl.setAttribute('data-no-i18n', '1'); nm.setAttribute('data-no-i18n', '1');
      tx.appendChild(nm); tx.appendChild(vl);
      var ed = document.createElement('span'); ed.className = 'eid-ac-edit'; ed.textContent = 'Edit';
      row.appendChild(badge(l.meta)); row.appendChild(tx); row.appendChild(ed);
      row.addEventListener('click', function () { edit(l, row); });
      list.appendChild(row);
    });
  }
  window.loadLinks = function () {
    return S.post('etelid_links_list', {}).then(function (res) {
      if (!res.success) { state('Could not load your accounts.'); return; }
      PL.platforms = res.data.platforms || {}; PL.links = res.data.links || [];
      render(PL.links); fillPlatforms();
      $('p-logos-admin-btn').hidden = !res.data.is_admin;
    });
  };

  /* ---- the sheet ---- */
  function fillPlatforms() {
    var sel = $('p-link-platform'); if (!sel || !PL.platforms) return;
    var group = PL.platforms[PL.type] || {}, cur = sel.value; sel.textContent = '';
    Object.keys(group).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = group[k].label; sel.appendChild(o); });
    if (cur && group[cur]) sel.value = cur;
    $('eid-lk-name-row').hidden = (PL.type !== 'bank');
    $('p-link-value').placeholder = (PL.type === 'bank') ? 'Account number' : 'Handle or profile link (e.g. yourname)';
    $('eid-lk-value-lbl').textContent = (PL.type === 'bank') ? 'Account number' : 'Handle or profile link';
  }
  function setType(t) {
    PL.type = t;
    $('eid-lk-social').setAttribute('aria-pressed', t === 'social' ? 'true' : 'false');
    $('eid-lk-bank').setAttribute('aria-pressed', t === 'bank' ? 'true' : 'false');
    fillPlatforms();
  }
  function openForm(title, saveText, hasDel, from) {
    $('eid-sh-link-t').textContent = title; $('eid-lk-save').textContent = saveText; $('eid-lk-del').hidden = !hasDel;
    S.say('eid-sh-link-msg', ''); S.open('eid-sh-link');
  }
  function add() {
    PL.editingId = 0; $('p-link-value').value = ''; $('p-link-account-name').value = '';
    setType('social'); openForm('Add account', 'Save account', false);
    if (!PL.platforms) window.loadLinks();
  }
  function edit(l) {
    PL.editingId = l.id; PL.type = l.link_type;
    setType(l.link_type);
    $('p-link-platform').value = l.platform; $('p-link-value').value = l.account_value; $('p-link-account-name').value = l.account_name || '';
    openForm('Edit account', 'Update account', true);
  }
  $('eid-ac-add').addEventListener('click', add);
  $('eid-lk-social').addEventListener('click', function () { setType('social'); });
  $('eid-lk-bank').addEventListener('click', function () { setType('bank'); });
  $('eid-lk-save').addEventListener('click', function () {
    var value = $('p-link-value').value.trim();
    if (!value) { S.say('eid-sh-link-msg', PL.type === 'bank' ? 'Enter the account number.' : 'Enter your handle or profile link.', 'err'); return; }
    var btn = this; btn.disabled = true;
    S.post('etelid_links_save', { id: PL.editingId || 0, link_type: PL.type, platform: $('p-link-platform').value, account_value: value, account_name: $('p-link-account-name').value.trim() }).then(function (res) {
      btn.disabled = false;
      if (!res.success) { S.say('eid-sh-link-msg', S.msgOf(res, 'Could not save.'), 'err'); return; }
      PL.links = res.data.links || []; render(PL.links); PL.editingId = 0; S.close('eid-sh-link');
    });
  });
  $('eid-lk-del').addEventListener('click', function () {
    var id = PL.editingId;
    S.twoTap(this, 'Tap again to remove', function () {
      S.post('etelid_links_delete', { id: id }).then(function (res) {
        if (res.success) { PL.links = res.data.links || []; render(PL.links); PL.editingId = 0; S.close('eid-sh-link'); }
        else S.say('eid-sh-link-msg', S.msgOf(res, 'Could not remove.'), 'err');
      });
    });
  });

  /* the list loads the first time the page opens (the old card loaded it at page load) */
  var loaded = false;
  function maybeLoad() { if (!loaded && document.documentElement.getAttribute('data-eid-view') === 'accounts') { loaded = true; window.loadLinks(); } }
  new MutationObserver(maybeLoad).observe(document.documentElement, { attributes: true, attributeFilter: ['data-eid-view'] });
  maybeLoad();

  /* ---- Telegram (Profile page) ---- */
  var tg = $('eid-tg-btn');
  if (tg) {
    var pending = '';
    var tmsg = function (t, bad) { var m = $('eid-tg-msg'); m.textContent = t || ''; m.className = 'eid-tg-msg' + (bad ? ' err' : ''); };
    tg.addEventListener('click', function () {
      if (pending) { var u = pending; pending = ''; tg.classList.remove('armed'); tg.textContent = 'Link again'; tmsg(''); window.open(u, '_blank'); return; }
      tg.disabled = true;
      S.post('etelid_get_telegram_link', {}).then(function (res) {
        tg.disabled = false;
        if (!res.success) { tmsg(S.msgOf(res, 'Could not get Telegram link.'), true); return; }
        if (res.data.already_linked) { pending = res.data.url; tg.classList.add('armed'); tg.textContent = 'Tap again to re-link'; tmsg('Telegram is already linked. Tap again to open the link again, for example if you switched Telegram accounts.'); return; }
        window.open(res.data.url, '_blank');
      });
    });
  }
  }
})();
