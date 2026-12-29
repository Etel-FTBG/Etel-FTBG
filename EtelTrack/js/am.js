/* ETEL TRACK - shows the screen in Amharic. It only changes what is SHOWN: exact words of the app and a few
   sentences with numbers. Names, plates and records stay as they were written. Loaded before app.js. */
(function () {
  var TRK = window.TRK, W = window.TRK_AM_WORDS;
  if (!TRK || TRK.lang() !== 'am' || !W) { return; }

  // sentences with numbers or names in them: [pattern, Amharic]. $1.. are kept as written.
  var P = [
    [/^(\d+) days left$/, '$1 ቀን ቀረው'], [/^(\d+) days late$/, '$1 ቀን አልፏል'], [/^ends today$/, 'ዛሬ ያበቃል'],
    [/^(\d{4}-\d\d-\d\d) · (\d+) days left$/, '$1 · $2 ቀን ቀረው'], [/^(\d{4}-\d\d-\d\d) · (\d+) days late$/, '$1 · $2 ቀን አልፏል'],
    [/^(\d+) h (\d+) min$/, '$1 ሰዓት $2 ደቂቃ'], [/^(\d+) min$/, '$1 ደቂቃ'], [/^(\d\d:\d\d) - now$/, '$1 - አሁን'],
    [/^(.*) · top (\d+) km\/h · avg (\d+)$/, function (m, a, b, c) { return tr(a) + ' · ከፍተኛ ' + b + ' km/h · አማካይ ' + c; }],
    [/^(\d{4}-\d\d-\d\d \d\d:\d\d) · open$/, '$1 · ያልታየ'], [/^and (\d+) more$/, 'እና ሌሎች $1'], [/^(\d\d\d\d-\d\d-\d\d) · since (.*)$/, '$1 · ከ $2'],
    [/^(.+) · since (\d{4}-\d\d-\d\d \d\d:\d\d)$/, '$1 · ከ $2 ጀምሮ'], [/^(\d+) days$/, '$1 ቀን'], [/^(\d+) demo vehicles$/, '$1 የማሳያ ተሽከርካሪዎች'],
    [/^Share location of (.+)$/, 'የ $1 ቦታ አጋራ'], [/^of (.+)$/, 'የ $1'], [/^(.+) on (Linux|Windows|Android|iPhone|Mac)$/i, '$1 በ $2'],
    [/^(.+) · Alert when a vehicle (enters or leaves|enters|leaves)( · demo)?$/, function (m, a, b, c) { return tr(a) + ' · ' + tr('Alert when a vehicle ' + b) + (c ? ' · ማሳያ' : ''); }],
    [/^(\d{4}-\d\d-\d\d|\d\d\/\d\d): not enough driving \((.*)\)$/, '$1፦ በቂ መንዳት የለም ($2)'],
    [/^ends in (.+)$/, 'የሚያበቃው ከ $1 በኋላ'], [/^opened (\d+) times$/, '$1 ጊዜ ተከፍቷል'],
    [/^(petrol|diesel|electric|hybrid) \/ (.+)$/, function (m, a, b) { return W[a] + ' / ' + b; }], [/^(\S+@\S+) · (admin|officer|viewer)$/, function (m, a, b) { return a + ' · ' + W[b]; }],
    [/^(.*) · ends in (.+) · opened (\d+) times$/, function (m, a, b, c) { return tr(a) + ' · የሚያበቃው ከ ' + b + ' በኋላ · ' + c + ' ጊዜ ተከፍቷል'; }],
    [/^ends in (.+) · opened (\d+) times$/, 'የሚያበቃው ከ $1 በኋላ · $2 ጊዜ ተከፍቷል'],
    [/^(.+) → (.+)$/, function (m, a, b) { return tr(a) + ' → ' + tr(b); }],
    // alerts, as the server writes them
    [/^(.+) at (\d+) km\/h \(limit (\d+)\)$/, '$1 በ $2 km/h (ገደብ $3)'], [/^(.+): tracker battery (\d+)%$/, '$1፦ የመከታተያ ባትሪ $2%'],
    [/^(.+) entered zone: (.+)$/, '$1 ዞን ገብቷል፦ $2'], [/^(.+) left zone: (.+)$/, '$1 ዞን ወጥቷል፦ $2'], [/^(.+) is back online$/, '$1 ወደ መስመር ተመልሷል'],
    [/^(.+): engine started$/, '$1፦ ሞተር ተነስቷል'], [/^(.+): engine stopped$/, '$1፦ ሞተር ጠፍቷል'], [/^(.+) is back in its area: (.+)$/, '$1 ወደ ቦታው ተመልሷል፦ $2'],
    [/^(.+): door opened while parked$/, '$1፦ ቆሞ ሳለ በር ተከፍቷል'],
    [/^(.+): EMERGENCY button pressed(.*)$/, function (m, a, b) {
      return a + '፦ የአደጋ ቁልፍ ተጭኗል' + b.replace(/ - pressed (.+?), arrived late/, ' - የተጫነው $1፣ ዘግይቶ ደረሰ').replace(/ \(no GPS now; last GPS place, (.+?)\)/, ' (አሁን ጂፒኤስ የለም፤ መጨረሻ የታወቀው ቦታ $1)')
        .replace(' (no GPS; place not known)', ' (ጂፒኤስ የለም፤ ቦታው አይታወቅም)').replace(/ \(tracker clock looks wrong: (.+?)\)/, ' (የመከታተያው ሰዓት የተሳሳተ ይመስላል፦ $1)');
    }]
  ];
  function tr(s) {
    if (Object.prototype.hasOwnProperty.call(W, s)) { return W[s]; }
    for (var i = 0; i < P.length; i++) { if (P[i][0].test(s)) { return s.replace(P[i][0], P[i][1]); } }
    return s;
  }
  TRK.amText = tr;

  var SKIP = 'script,style,svg,textarea,code,pre,.mono,.keybox,.code,.leaflet-container,[data-user]';
  function text(n) {
    var p = n.parentElement; if (!p || p.closest(SKIP)) { return; }
    var raw = n.nodeValue, s = raw.replace(/\s+/g, ' ').trim(); if (!s || !/[A-Za-z]/.test(s)) { return; }
    var out = tr(s); if (out === s) { return; }
    // an <option> without a value sends its words: keep the English word as the value
    if (p.tagName === 'OPTION' && !p.hasAttribute('value')) { p.setAttribute('value', s); }
    n.nodeValue = raw.match(/^\s*/)[0] + out + raw.match(/\s*$/)[0];
  }
  var ATTR = ['placeholder', 'title', 'aria-label'];
  function attrs(e) { if (e.closest('.leaflet-container')) { return; } ATTR.forEach(function (a) { var s = e.getAttribute(a); if (s) { var o = tr(s); if (o !== s) { e.setAttribute(a, o); } } }); }
  function walk(node) {
    if (node.nodeType === 3) { text(node); return; }
    if (node.nodeType !== 1) { return; }
    var tw = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), n, list = [];
    while ((n = tw.nextNode())) { list.push(n); }
    list.forEach(text);
    if (node.matches('[placeholder],[title],[aria-label]')) { attrs(node); }
    Array.prototype.forEach.call(node.querySelectorAll('[placeholder],[title],[aria-label]'), attrs);
  }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === 'characterData') { text(m.target); } else if (m.type === 'attributes') { attrs(m.target); } else { Array.prototype.forEach.call(m.addedNodes, walk); }
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  walk(document.body);
})();
