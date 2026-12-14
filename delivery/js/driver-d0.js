/* ETEL Driver D0 (Phase 2 live bugs). Additive: the frozen release bundle is not touched.
   The bundle writes emoji, gradients and tiny font sizes into the page at run time, so this script cleans them as they appear:
   - emoji in text become a line icon from img/etel-icons.svg (icon-only buttons get an aria-label) or are dropped;
   - inline styles and <style> text: gradients become one flat colour, font sizes under 13px become 13px, Sora / Syne /
     JetBrains Mono / Cormorant become Outfit;
   - the vehicle name in Profile starts with a capital (bajaj -> Bajaj).
   ASCII only. No fee percent is written here. */
(function () {
  'use strict';
  if (window.__etelDriverD0) return;
  window.__etelDriverD0 = true;

  var ICON = {
    '1f4b3': 'wallet', '1f4b0': 'cash', '1f4b5': 'cash', '1f3e6': 'store', '1f9fe': 'receipt', '1f6fa': 'bajaj', '1f697': 'car', '1f696': 'car',
    '1f4cb': 'file', '1f4c4': 'file', '1f4f0': 'file', '1f6e1': 'shield', '1f6df': 'shield', '1f3e2': 'store', '1f6aa': 'logout', '1f6e3': 'route',
    '26fd': 'flame', '2795': 'plus', '1f91d': 'users', '26a0': 'alert', '1f4f8': 'camera', '1f504': 'refresh', '1f4ac': 'message', '1f464': 'user',
    '1f4e1': 'signal', '1f3c6': 'star', '2b50': 'star', '1f4c8': 'chart', '1f4ca': 'chart', '2705': 'check', '1f558': 'clock', '23f1': 'clock',
    '1f4f1': 'phone', '1f4f2': 'phone', '1f514': 'bell', '1f4cd': 'pin', '1f465': 'users', '26a1': 'bolt', '1f527': 'sliders', '1f310': 'globe',
    '1f5d1': 'x', '1f512': 'lock', '1f5a8': 'file', '1f520': 'globe', '1f9f9': 'x', '1f4e6': 'package', '1f6d1': 'alert', '274c': 'x', '2139': 'help',
    '1f525': 'flame', '1f4de': 'phone', '1f3c1': 'check', '1f697': 'car', '1f3cd': 'bike', '1f319': 'moon', '2600': 'sun', '1f4b8': 'cash', '1f381': 'gift'
  };
  var EMO, SMALL = /(font-size:\s*)(\d|1[0-2])(\.\d+)?px/gi, FONTS = /(['"]?)(Sora|Syne|JetBrains Mono|Cormorant Garamond)\1/g;
  try { EMO = new RegExp('(?:\\p{Extended_Pictographic}|[\\u{1F1E6}-\\u{1F1FF}])\\uFE0F?\\u200D?', 'gu'); }
  catch (e) { EMO = /(?:[\u2600-\u27bf]|\ud83c[\udc00-\udfff]|\ud83d[\udc00-\udfff]|\ud83e[\udc00-\udfff])\ufe0f?/g; }
  var SPRITE = (function () {
    var s = document.currentScript || document.querySelector('script[src*="driver-d0.js"]');
    var src = (s && s.getAttribute('src')) || '../js/driver-d0.js';
    return src.replace(/js\/driver-d0\.js.*$/, 'img/etel-icons.svg');
  })();

  function flat(t) {
    var out = '', i = 0, re = /(repeating-)?(linear|radial|conic)-gradient\(/g, m;
    while ((m = re.exec(t)) !== null) {
      out += t.substring(i, m.index);
      var j = re.lastIndex, d = 1;
      while (d && j < t.length) { var c = t.charAt(j); if (c === '(') d++; else if (c === ')') d--; j++; }
      var parts = [], cur = '', dd = 0, body = t.substring(re.lastIndex, j - 1), k;
      for (k = 0; k < body.length; k++) {
        var ch = body.charAt(k);
        if (ch === '(') dd++; if (ch === ')') dd--;
        if (ch === ',' && dd === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch;
      }
      parts.push(cur.trim());
      var cols = parts.filter(function (p) { return /^(#|rgb|hsl|var\(|transparent|[a-z]+\b)/i.test(p) && !/^(to |\d|circle|ellipse|at |closest|farthest)/i.test(p); });
      var col = cols.length ? cols[0].replace(/\s+[\d.]+(%|px)$/, '') : 'transparent';
      if (m[2] === 'radial' && cols.some(function (p) { return /transparent/i.test(p); })) col = 'transparent';
      out += col; i = j; re.lastIndex = j;
    }
    return out + t.substring(i);
  }
  function css(t) {
    if (!t) return t;
    if (t.indexOf('gradient(') >= 0) t = flat(t);
    t = t.replace(SMALL, '$113px').replace(FONTS, 'Outfit');
    return t;
  }

  function svg(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'd0-ic'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18'); s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    u.setAttributeNS('http://www.w3.org/1999/xlink', 'href', SPRITE + '#i-' + name); u.setAttribute('href', SPRITE + '#i-' + name);
    s.appendChild(u); return s;
  }
  function cp(ch) { return ch.codePointAt(0).toString(16); }
  function iconFor(str) { var m = str.match(EMO); EMO.lastIndex = 0; if (!m) return null; return ICON[cp(m[0])] || 'dot'; }

  var NO = { SCRIPT: 1, TEXTAREA: 1, OPTION: 1, TITLE: 1, NOSCRIPT: 1 };
  function fixText(n) {
    var p = n.parentNode, v = n.nodeValue;
    if (!p || !v) return;
    if (p.nodeName === 'STYLE') { var c = css(v); if (c !== v) n.nodeValue = c; return; }
    if (NO[p.nodeName]) { if (p.nodeName !== 'SCRIPT') { EMO.lastIndex = 0; if (EMO.test(v)) { EMO.lastIndex = 0; n.nodeValue = v.replace(EMO, '').replace(/^\s+/, ''); } } return; }
    EMO.lastIndex = 0;
    if (!EMO.test(v)) return;
    EMO.lastIndex = 0;
    var name = iconFor(v); EMO.lastIndex = 0; var at = v.search(EMO); EMO.lastIndex = 0; var lead = at >= 0 && v.slice(0, at).trim() === '';
    var rest = v.replace(EMO, '').replace(/\s{2,}/g, ' ').replace(/^\s+/, '');
    var onlyIcon = rest.replace(/\s+/g, '') === '';
    n.nodeValue = onlyIcon ? '' : rest;
    if (name && (lead || onlyIcon) && p.nodeType === 1 && !p.querySelector(':scope > svg.d0-ic') ) {
      p.insertBefore(svg(name), n);
      if (onlyIcon && /^(BUTTON|A)$/.test(p.nodeName) && !p.getAttribute('aria-label') && !p.textContent.trim()) p.setAttribute('aria-label', p.getAttribute('title') || name);
    }
  }
  function fixAttrs(el) {
    if (el.nodeType !== 1) return;
    var s = el.getAttribute && el.getAttribute('style');
    if (s && (s.indexOf('gradient(') >= 0 || /font-size:\s*(\d|1[0-2])(\.\d+)?px/i.test(s) || FONTS.test(s))) { FONTS.lastIndex = 0; var c = css(s); if (c !== s) el.setAttribute('style', c); }
    FONTS.lastIndex = 0;
    ['placeholder', 'title', 'aria-label', 'alt'].forEach(function (a) {
      var v = el.getAttribute(a); if (!v) return; EMO.lastIndex = 0;
      if (EMO.test(v)) { EMO.lastIndex = 0; el.setAttribute(a, v.replace(EMO, '').replace(/\s{2,}/g, ' ').trim()); }
    });
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1) fixAttrs(root);
    var tw = document.createTreeWalker(root, 1 | 4, null, false), n, list = [];
    while ((n = tw.nextNode())) list.push(n);
    list.forEach(function (x) { if (x.nodeType === 3) fixText(x); else fixAttrs(x); });
  }
  function caps() {
    ['prof-vehicle-name', 'prof-service', 'reg-summary-type'].forEach(function (id) {
      var el = document.getElementById(id), t = el && el.textContent;
      if (t && /^[a-z]/.test(t)) el.textContent = t.charAt(0).toUpperCase() + t.slice(1);
    });
    var v = document.querySelectorAll('.vehicle-name');
    for (var i = 0; i < v.length; i++) { var s = v[i].textContent; if (/^[a-z]/.test(s)) v[i].textContent = s.charAt(0).toUpperCase() + s.slice(1); }
  }

  var busy = false;
  var mo = new MutationObserver(function (list) {
    if (busy) return; busy = true;
    try {
      list.forEach(function (m) {
        if (m.type === 'childList') { for (var i = 0; i < m.addedNodes.length; i++) walk(m.addedNodes[i]); if (m.target && m.target.nodeType === 1 && m.target.id && /^(prof-|reg-summary)/.test(m.target.id)) caps(); }
        else if (m.type === 'characterData') { fixText(m.target); var p = m.target.parentNode; if (p && p.id && /^(prof-|reg-summary)/.test(p.id)) caps(); }
        else if (m.type === 'attributes') fixAttrs(m.target);
      });
    } catch (e) { /* never break the page */ }
    busy = false;
  });
  function start() {
    walk(document.documentElement); caps();
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style', 'placeholder', 'title', 'aria-label'] });
    window.EtelDriverD0 = { clean: function (root) { busy = true; try { walk(root || document.documentElement); caps(); } finally { busy = false; } }, flat: css };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
