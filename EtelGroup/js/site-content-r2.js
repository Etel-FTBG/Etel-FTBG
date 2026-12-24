/* Etel Group master page - applies the texts an admin saved under Admin > Site content.
   Only fields that have a saved value change; everything else keeps the built-in text. Fails quiet if the API is down. */
(function () {
  'use strict';
  function apiBase() { return window.ETEL_GROUP_API || '/EtelGroup/api/boot.php'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function q(sel, root) { return (root || document).querySelector(sel); }

  // Replace the text of an element; keeps the English / Amharic switch working.
  function setText(el, en, am) {
    if (!el) return;
    if (am) {
      if (!el.hasAttribute('data-en')) el.setAttribute('data-en', en || el.textContent.trim());
      if (!el.hasAttribute('data-am')) el.setAttribute('data-am', am);
      if (en) el.setAttribute('data-en', en);
      el.setAttribute('data-am', am);
    } else if (en) {
      if (el.hasAttribute('data-en')) el.setAttribute('data-en', en);
      else el.textContent = en;
    }
  }

  function apply(c) {
    var key;
    // plain fields: every element that carries data-sc="key"
    var els = document.querySelectorAll('[data-sc]');
    for (var i = 0; i < els.length; i++) {
      key = els[i].getAttribute('data-sc');
      if (c[key]) setText(els[i], c[key].en, c[key].am);
    }
    // headline = first part + the gold words
    var h1 = q('[data-sc-h1]');
    if (h1 && (c.hero_h1_a || c.hero_h1_b)) {
      var a = c.hero_h1_a || {}, b = c.hero_h1_b || {};
      var build = function (first, gold, cur) {
        var p = cur.split('<span');
        return (first ? esc(first) : (p[0] || '').trim()) + ' ' + (gold ? '<span class="accent">' + esc(gold) + '</span>' : (p[1] ? '<span' + p[1] : ''));
      };
      var curEn = h1.getAttribute('data-en') || '', curAm = h1.getAttribute('data-am') || '';
      h1.setAttribute('data-en', build(a.en, b.en, curEn));
      h1.setAttribute('data-am', build(a.am, b.am, curAm));
    }
    // social links (contact block + footer share the same button labels)
    var socials = { telegram: 'social_telegram', tiktok: 'social_tiktok', instagram: 'social_instagram', linkedin: 'social_linkedin', youtube: 'social_youtube' };
    var btns = document.querySelectorAll('.social-btn');
    for (var j = 0; j < btns.length; j++) {
      var label = (btns[j].getAttribute('aria-label') || '').toLowerCase(), k = socials[label];
      if (k && c[k] && c[k].en) { btns[j].setAttribute('href', c[k].en); if (/^https?:/i.test(c[k].en)) { btns[j].setAttribute('target', '_blank'); btns[j].setAttribute('rel', 'noopener'); } }
    }
    // leadership cards
    for (var n = 1; n <= 3; n++) {
      var card = q('[data-lead="' + n + '"]'); if (!card) continue;
      var name = c['lead' + n + '_name'], title = c['lead' + n + '_title'], bio = c['lead' + n + '_bio'], photo = c['lead' + n + '_photo'];
      if (!(name && name.en)) continue;               // no name saved: the card stays hidden
      var nameEl = q('.ldr-name', card); if (nameEl) nameEl.textContent = name.en;
      var titleEl = q('.ldr-title', card); if (titleEl && title && title.en) titleEl.textContent = title.en;
      if (bio) {
        var bioEl = q('.ldr-bio', card), bioAm = q('.ldr-bio-eth', card);
        if (bioEl && bio.en) bioEl.textContent = bio.en;
        if (bioAm) { if (bio.am) bioAm.textContent = bio.am; else if (bio.en) bioAm.style.display = 'none'; }
      }
      card.hidden = false; card.classList.add('visible');
      var av = q('.ldr-avatar', card);
      if (av) {
        if (photo && photo.en) { av.textContent = ''; av.style.backgroundImage = 'url("' + photo.en.replace(/"/g, '%22') + '")'; av.style.backgroundSize = 'cover'; av.style.backgroundPosition = 'center'; }
        else av.textContent = name.en.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
      }
    }
    // contact: the phone row and the founder block appear only when something is saved
    var phone = q('.eg-row-phone');
    if (phone && c.contact_phone && c.contact_phone.en) { phone.href = 'tel:' + c.contact_phone.en.replace(/[^0-9+]/g, ''); phone.hidden = false; }
    var f = q('.eg-founder'), fn = c.lead1_name;
    if (f && fn && fn.en) {
      q('.eg-founder-name', f).textContent = fn.en;
      if (c.lead1_title && c.lead1_title.en) q('.eg-founder-title', f).textContent = c.lead1_title.en;
      var pic = q('.eg-founder-pic', f), ph = c.lead1_photo;
      if (ph && ph.en) pic.style.backgroundImage = 'url("' + ph.en.replace(/"/g, '%22') + '")'; else pic.textContent = fn.en.charAt(0).toUpperCase();
      f.hidden = false;
    }
    // governance principles + press line
    var vals = document.querySelectorAll('.ldr-value');
    for (var gv = 0; gv < vals.length && gv < 4; gv++) {
      var g = c['gov' + (gv + 1)]; if (!g) continue;
      var pe2 = q('.pillar-en', vals[gv]), pa = q('.pillar-am', vals[gv]);
      if (g.en && pe2) pe2.textContent = g.en; if (g.am && pa) pa.textContent = g.am;
    }
    if (c.press_body && c.press_body.en) { var pb = q('.ldr-press-body'); if (pb) pb.textContent = c.press_body.en; }
    // re-render the English / Amharic texts with the new attributes
    if (typeof window.setLang === 'function') { try { window.setLang(typeof currentLang !== 'undefined' ? currentLang : 'en'); } catch (e) { /* keep page as is */ } }
  }

  function init() {
    fetch(apiBase() + '?action=get_site_content').then(function (r) { return r.json(); }).then(function (d) {
      if (d && (d.ok || d.success) && d.data && d.data.content) apply(d.data.content);
    }).catch(function () { /* fail quiet: built-in texts stay */ });
  }
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
