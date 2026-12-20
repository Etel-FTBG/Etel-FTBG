/* Customer app, step C0 (live bugs). Loaded after customer.js. A safety net for text and styles that are built in JavaScript
   or come from the server, where a stylesheet cannot reach:
   1. emoji become icons from img/etel-icons.svg (an unknown emoji is dropped),
   2. a gradient that is set in a style attribute or by another script becomes one flat colour,
   3. text under 13px becomes 13px.
   It works on the page once, then on every part of the page that is added later. No inline script, no network. */
(function () {
    'use strict';
    if (window.__etelCustomerC0) return;
    window.__etelCustomerC0 = true;

    var SPRITE = 'img/etel-icons.svg';
    // emoji (first character) -> icon id in img/etel-icons.svg
    var MAP = {
        '\u{1F4CD}': 'pin', '\u{1F4CC}': 'pin', '\u{1F5FA}': 'pin', '\u{1F514}': 'bell', '\u{1F6CE}': 'bell', '\u{1F6D2}': 'cart', '\u{1F6CD}': 'cart',
        '\u{1F4E6}': 'package', '\u{1F4B3}': 'wallet', '\u{1F4B0}': 'wallet', '\u{1F45B}': 'wallet', '\u{1F4B5}': 'cash', '\u{1F4B8}': 'cash',
        '\u2B50': 'star', '\u{1F31F}': 'star', '\u2605': 'star', '\u2606': 'star', '\u{1F48E}': 'star', '\u2764': 'star', '\u{1F496}': 'star',
        '\u{1F4AC}': 'message', '\u2709': 'message', '\u{1F4E9}': 'message', '\u{1F4E7}': 'message', '\u{1F381}': 'gift', '\u{1F389}': 'gift',
        '\u2699': 'sliders', '\u{1F6E0}': 'sliders', '\u{1F37D}': 'food', '\u{1F355}': 'food', '\u{1F354}': 'food', '\u{1F35C}': 'food',
        '\u{1F958}': 'food', '\u{1F957}': 'food', '\u{1F363}': 'food', '\u{1F9C1}': 'food', '\u2615': 'food', '\u{1F959}': 'food', '\u{1F35E}': 'food',
        '\u{1F357}': 'food', '\u{1F32F}': 'food', '\u{1F36F}': 'food', '\u{1F964}': 'food', '\u{1F370}': 'food', '\u{1F969}': 'food', '\u{1F373}': 'food',
        '\u2715': 'x', '\u2716': 'x', '\u2717': 'x', '\u2718': 'x', '\u274C': 'x', '\u2713': 'check', '\u2714': 'check', '\u2705': 'check',
        '\u{1F69A}': 'truck', '\u{1F69B}': 'truck', '\u{1F696}': 'car', '\u{1F697}': 'car', '\u{1F695}': 'car', '\u{1F6FA}': 'bajaj',
        '\u{1F6F5}': 'bike', '\u{1F3CD}': 'bike', '\u{1F6B2}': 'bike', '\u{1F525}': 'flame', '\u{1F454}': 'store', '\u{1F3EA}': 'store', '\u{1F3EC}': 'store',
        '\u{1F9FA}': 'store', '\u{1F4F7}': 'camera', '\u{1F4F8}': 'camera', '\u{1F51C}': 'clock', '\u23F1': 'clock', '\u23F0': 'clock', '\u{1F550}': 'clock',
        '\u{1F551}': 'clock', '\u{1F552}': 'clock', '\u231B': 'clock', '\u26A0': 'alert', '\u{1F6A8}': 'alert', '\u{1F4DE}': 'phone', '\u{1F4F1}': 'phone',
        '\u260E': 'phone', '\u{1F512}': 'lock', '\u{1F510}': 'lock', '\u{1F50D}': 'search', '\u{1F3E0}': 'home', '\u{1F464}': 'user', '\u{1F465}': 'users',
        '\u{1F319}': 'moon', '\u2600': 'sun', '\u{1F4C5}': 'calendar', '\u{1F9FE}': 'receipt', '\u{1F48A}': 'pharmacy', '\u{1F3F7}': 'tag',
        '\u26A1': 'bolt', '\u{1F310}': 'globe', '\u{1F4C4}': 'file', '\u{1F4CB}': 'file', '\u{1F9ED}': 'nav', '\u{1F9ED}': 'nav', '\u2795': 'plus',
        '\u{1F6E1}': 'shield', '\u{1F4CA}': 'chart', '\u{1F4C8}': 'chart', '\u{1F6B6}': 'route', '\u27A1': 'right', '\u{1F4B2}': 'cash', '\u{1F4B1}': 'cash',
        '\u{1F91D}': 'users', '\u2B06': 'up', '\u2B07': 'down', '\u{1F501}': 'refresh', '\u{1F504}': 'refresh', '\u{1F501}': 'refresh', '\u{1F4B6}': 'cash',
        '\u{1F455}': 'store', '\u{1F3E6}': 'wallet', '\u{1F3DB}': 'wallet', '\u{1F374}': 'food', '\u23F3': 'clock', '\u{1F6AA}': 'logout',
        '\u{1F4F2}': 'phone', '\u{1F9D1}': 'user', '\u{1F468}': 'user', '\u{1F313}': 'moon', '\u{1F4BE}': 'download', '\u{1F392}': 'package',
        '\u{1F9F3}': 'package', '\u{1F3C1}': 'check', '\u2630': 'menu'
    };
    // emoji, with an optional variation selector, skin tone, and joined (zero-width joiner) parts
    var EMO = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}\u{2B07}\u{2B1B}\u{2B1C}\u{2300}-\u{23FF}\u{1F000}-\u{1F2FF}][\uFE0E\uFE0F]?(?:\u200D[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}][\uFE0F]?)*/gu;
    var SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|SVG|TITLE|CODE|PRE)$/;

    function iconFor(ch) { return MAP[Array.from(ch)[0]] || ''; }
    function makeIcon(id) {
        var NS = 'http://www.w3.org/2000/svg';
        var s = document.createElementNS(NS, 'svg');
        s.setAttribute('class', 'c0-ic'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
        var u = document.createElementNS(NS, 'use'); u.setAttribute('href', SPRITE + '#i-' + id); s.appendChild(u);
        return s;
    }
    function fixText(node) {
        var v = node.nodeValue;
        if (!v || !EMO.test(v)) { EMO.lastIndex = 0; return; }
        EMO.lastIndex = 0;
        var p = node.parentNode;
        if (!p || SKIP.test(p.nodeName.toUpperCase()) || p.nodeName.toUpperCase() === 'OPTION' || (p.closest && p.closest('svg'))) {
            if (p && p.nodeName.toUpperCase() === 'OPTION') node.nodeValue = v.replace(EMO, '').replace(/^\s+/, '');
            return;
        }
        var frag = document.createDocumentFragment(), last = 0, m;
        EMO.lastIndex = 0;
        while ((m = EMO.exec(v))) {
            if (m.index > last) frag.appendChild(document.createTextNode(v.slice(last, m.index)));
            var id = iconFor(m[0]);
            if (id) frag.appendChild(makeIcon(id));
            last = m.index + m[0].length;
        }
        if (last < v.length) frag.appendChild(document.createTextNode(v.slice(last).replace(/^ (?=$)/, '')));
        // a string that was only an emoji and a space keeps no stray blank in front of the next word
        p.replaceChild(frag, node);
    }

    // one flat colour for a gradient: the first real colour of the bottom layer; null for a plain dark photo shade
    function split(s) {
        var a = [], d = 0, cur = '';
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            if (c === '(') d++;
            if (c === ')') d--;
            if (c === ',' && d === 0) { a.push(cur.replace(/^\s+|\s+$/g, '')); cur = ''; } else cur += c;
        }
        if (cur.replace(/\s/g, '')) a.push(cur.replace(/^\s+|\s+$/g, ''));
        return a;
    }
    function isShade(bi) {
        var stops = bi.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}|transparent/gi) || [];
        if (!stops.length) return false;
        for (var i = 0; i < stops.length; i++) {
            if (/^transparent$/i.test(stops[i])) continue;
            if (!/^rgba?\(\s*0\s*,\s*0\s*,\s*0\s*[,)]/i.test(stops[i])) return false;
        }
        return true;
    }
    function flatColour(bi) {
        var layers = split(bi), base = layers[layers.length - 1], m = base.match(/gradient\((.*)\)\s*$/);
        if (!m) return '';
        var parts = split(m[1]), i = /^(to |-?[\d.]+(deg|turn|rad)|circle|ellipse|at |closest|farthest)/.test(parts[0]) ? 1 : 0;
        for (; i < parts.length; i++) {
            var c = parts[i].replace(/\s+-?[\d.]+(%|px)?(\s+-?[\d.]+(%|px)?)?$/, '').replace(/^\s+|\s+$/g, '');
            if (c && c !== 'transparent') return c;
        }
        return '';
    }
    function fixLook(el) {
        if (el.nodeType !== 1 || SKIP.test(el.nodeName.toUpperCase())) return;
        var cs = window.getComputedStyle(el), bi = cs.backgroundImage;
        if (bi && bi.indexOf('gradient') >= 0 && bi.indexOf('url(') < 0 && !isShade(bi)) {
            var col = flatColour(bi);
            el.style.setProperty('background-image', 'none', 'important');
            if (col) el.style.setProperty('background-color', col, 'important');
        }
        var own = false;
        for (var n = el.firstChild; n; n = n.nextSibling) { if (n.nodeType === 3 && /\S/.test(n.nodeValue)) { own = true; break; } }
        if (own && parseFloat(cs.fontSize) < 12.99) el.style.setProperty('font-size', '13px', 'important');
    }
    function walk(root) {
        if (!root || root.nodeType === 8) return;
        if (root.nodeType === 3) { fixText(root); return; }
        if (root.nodeType !== 1 || SKIP.test(root.nodeName.toUpperCase())) return;
        var tw = document.createTreeWalker(root, 4 /* text */, null), texts = [], t;
        while ((t = tw.nextNode())) texts.push(t);
        for (var i = 0; i < texts.length; i++) fixText(texts[i]);
        fixLook(root);
        var all = root.getElementsByTagName('*');
        for (var j = 0; j < all.length; j++) fixLook(all[j]);
    }

    var queue = [], scheduled = false;
    function flush() {
        scheduled = false;
        var q = queue; queue = [];
        for (var i = 0; i < q.length; i++) { if (q[i].isConnected !== false) walk(q[i]); }
    }
    function later(n) {
        queue.push(n);
        if (!scheduled) { scheduled = true; (window.requestAnimationFrame || setTimeout)(flush, 16); }
    }
    function start() {
        walk(document.body);
        new MutationObserver(function (list) {
            for (var i = 0; i < list.length; i++) {
                var r = list[i];
                if (r.type === 'characterData') { if (EMO.test(r.target.nodeValue || '')) later(r.target); EMO.lastIndex = 0; continue; }
                for (var j = 0; j < r.addedNodes.length; j++) later(r.addedNodes[j]);
                if (r.type === 'attributes' && r.target.nodeType === 1 && r.attributeName === 'style') later(r.target);
            }
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
