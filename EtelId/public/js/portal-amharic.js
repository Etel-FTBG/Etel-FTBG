/* Etel-ID admin "Amharic words" editor. Server calls (Super Admin only): etelid_panel_am_list { q, group, show, page },
   etelid_panel_am_save { en, am } and etelid_panel_am_export. Uses the portal's own _eidPanel helper. All words are shown as text. */
(function () {
  'use strict';
  var box = document.getElementById('eid-am-modal');
  if (!box || typeof _eidPanel !== 'function') return;
  function $(id) { return document.getElementById(id); }
  var page = 1, timer = 0, seq = 0;
  function msg(text, kind) { var m = $('eid-am-msg'); m.hidden = !text; m.className = 'eap-msg ' + (kind || ''); m.textContent = text || ''; }

  function row(r) {
    var wrap = document.createElement('div'); wrap.className = 'eap-item eap-amrow';
    var en = document.createElement('div'); en.className = 'eap-amen'; en.lang = 'en';
    var l = document.createElement('span'); l.className = 'eap-lbl'; l.textContent = 'English'; en.appendChild(l);
    var t = document.createElement('div'); t.className = 'eap-t'; t.textContent = r.en; t.setAttribute('data-no-i18n', '1'); en.appendChild(t);   /* the English word must stay English, even in Amharic mode */
    var ta = document.createElement('textarea'); ta.className = 'eap-input eap-amin'; ta.rows = 2; ta.lang = 'am'; ta.maxLength = 600;
    ta.value = r.edit || r.base; ta.setAttribute('aria-label', 'Amharic for: ' + r.en);
    var acts = document.createElement('div'); acts.className = 'eap-amacts';
    var save = document.createElement('button'); save.type = 'button'; save.className = 'eap-btn-gold'; save.textContent = 'Save'; save.disabled = true;
    var reset = document.createElement('button'); reset.type = 'button'; reset.className = 'eap-btn-ghost'; reset.textContent = 'Back to the built word'; reset.hidden = !r.edit;
    var st = document.createElement('span'); st.className = 'eap-m eap-amst'; st.textContent = r.edit ? 'Corrected by you' : '';
    acts.appendChild(save); acts.appendChild(reset); acts.appendChild(st);
    var cur = r.edit || r.base;
    ta.addEventListener('input', function () { save.disabled = ta.value.trim() === cur; st.textContent = save.disabled ? (r.edit ? 'Corrected by you' : '') : 'Not saved yet'; });
    function send(text) {
      save.disabled = true; reset.disabled = true;
      _eidPanel('etelid_panel_am_save', { en: r.en, am: text }).then(function (res) {
        reset.disabled = false;
        if (res && res.success) {
          r.edit = res.data.edit; cur = r.edit || r.base; ta.value = cur; reset.hidden = !r.edit; save.disabled = true;
          st.textContent = r.edit ? 'Saved. Corrected by you' : 'Back to the built word'; msg(''); count(res.data.edited_total);
        } else { save.disabled = false; st.textContent = ''; msg((res && res.data && res.data.message) || 'Could not save.', 'err'); }
      });
    }
    save.addEventListener('click', function () { send(ta.value); });
    reset.addEventListener('click', function () { send(''); });
    wrap.appendChild(en); wrap.appendChild(ta); wrap.appendChild(acts);
    return wrap;
  }
  var editedTotal = 0;
  function count(n) { if (typeof n === 'number') editedTotal = n; }
  function load() {
    var my = ++seq; msg('');
    $('eid-am-count').textContent = 'Loading...';
    _eidPanel('etelid_panel_am_list', { q: $('eid-am-q').value, group: $('eid-am-group').value, show: $('eid-am-show').value, page: page }).then(function (res) {
      if (my !== seq) return;
      var rows = $('eid-am-rows'); rows.textContent = '';
      if (!res || !res.success) { $('eid-am-count').textContent = ''; msg((res && res.data && res.data.message) || 'Could not load the words.', 'err'); return; }
      var d = res.data; page = d.page; editedTotal = d.edited_total;
      $('eid-am-count').textContent = d.total + ' words' + ($('eid-am-q').value ? ' match' : '') + '. You corrected ' + d.edited_total + '.';
      if (!d.rows.length) { var e = document.createElement('p'); e.className = 'eap-empty eap-c'; e.textContent = 'No words found.'; rows.appendChild(e); }
      d.rows.forEach(function (r) { rows.appendChild(row(r)); });
      $('eid-am-pager').hidden = d.pages < 2; $('eid-am-pg').textContent = 'Page ' + d.page + ' of ' + d.pages;
      $('eid-am-prev').disabled = d.page <= 1; $('eid-am-next').disabled = d.page >= d.pages;
    });
  }
  function again() { page = 1; load(); }
  $('eid-am-q').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(again, 350); });
  $('eid-am-group').addEventListener('change', again); $('eid-am-show').addEventListener('change', again);
  $('eid-am-prev').addEventListener('click', function () { page--; load(); });
  $('eid-am-next').addEventListener('click', function () { page++; load(); });
  $('eid-am-export').addEventListener('click', function () {
    _eidPanel('etelid_panel_am_export', {}).then(function (res) {
      if (!res || !res.success) { msg('Could not get the corrections.', 'err'); return; }
      if (!res.data.count) { msg('You have not corrected any word yet.'); return; }
      var txt = res.data.tsv;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { msg('Copied ' + res.data.count + ' corrections. Send them to the developer.', 'ok'); }, function () { msg('Could not copy.', 'err'); });
      else msg('Could not copy on this phone. Use a computer.', 'err');
    });
  });
  window.openAmharicModal = function (e) { if (e) e.preventDefault(); box.style.display = 'flex'; document.body.style.overflow = 'hidden'; page = 1; load(); };
  window.closeAmharicModal = function () { box.style.display = 'none'; document.body.style.overflow = ''; };
  box.addEventListener('click', function (e) { if (e.target === box) window.closeAmharicModal(); });
})();
