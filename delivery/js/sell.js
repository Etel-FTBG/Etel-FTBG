/* "Sell on ETEL" (sell.html): English / Amharic switch. The Amharic is a draft until a native speaker checks it.
   The choice is kept in etel_lang, the same key the other ETEL pages read. */
(function () {
'use strict';
var AM = {
  for_business: 'ለንግድ', sign_in: 'ግባ', h1: 'ምግብዎን እና ዕቃዎን በETEL ይሽጡ', lead: 'ደንበኞች በETEL ያዝዛሉ፣ እርስዎ ትዕዛዙን ያዘጋጃሉ፣ ተላላኪ ያደርሳል።',
  register: 'ንግድዎን ይመዝግቡ', open_shop: 'ሱቅ አለኝ፦ ግባ', who: 'ማን መሸጥ ይችላል',
  t_restaurant: 'ምግብ ቤት', t_cafe: 'ካፌ', t_fast: 'ፈጣን ምግብ', t_grocery: 'ሸቀጣሸቀጥ', t_pharmacy: 'ፋርማሲ', t_laundry: 'የልብስ ንጽህና', t_electronics: 'ኤሌክትሮኒክስ', t_shop: 'ሱቅ',
  how: 'እንዴት ይሰራል', s1: 'ይመዝገቡ', s1d: 'በEtel-ID ይግቡ። የንግድዎን ስም፣ ዓይነት እና አካባቢ ይጻፉ።', s2: 'ሰነዶችዎን ይላኩ', s2d: 'የሰነዶችዎን ፎቶ፣ ሜኑዎን እና የስራ ሰዓትዎን ያስገቡ።',
  s3: 'ETEL ይመረምራል', s3d: 'የETEL አስተዳዳሪ ንግድዎን ይመረምራል። ከዚያ በፊት ደንበኞች አያዩትም።', s4: 'ትዕዛዝ ይቀበሉ', s4d: 'ሱቅዎን ክፍት አድርገው በስልክዎ ትዕዛዝ ይቀበሉ።',
  get: 'ምን ያገኛሉ', g1: 'የራስዎ ሜኑ', g1d: 'ዕቃዎች፣ ዋጋዎች እና ፎቶዎች። ዝርዝር ማስገባትም ይችላሉ።', g2: 'ትዕዛዞች በስልክዎ', g2d: 'አዲስ ትዕዛዞችን ይመልከቱ፤ በQR ስካን ለተላላኪው ያስረክቡ።',
  g3: 'የሽያጭ ሪፖርት', g3d: 'የዛሬ፣ የዚህ ሳምንት እና የዚህ ወር።', g4: 'ሰራተኞችዎ', g4d: 'ለእያንዳንዱ ሰራተኛ የሚያስፈልገውን ፈቃድ ብቻ ይስጡ።', g5: 'ክፍት ወይም ዝግ', g5d: 'ሰዓትዎን ያስተካክሉ፣ ሲበዛብዎ ይዝጉ።',
  g6: 'ክፍያ', g6d: 'CBE፣ አቢሲኒያ ባንክ ወይም ቴሌብር ይምረጡ።',
  papers: 'እነዚህን ያዘጋጁ', p1: 'የንግድ ፈቃድ', p2: 'የባለቤቱ መታወቂያ', p3: 'የሱቅዎ ፊት ለፊት እና የመንገዱ ፎቶ', p4: 'የህንፃው ወይም የገበያ ማዕከሉ ፎቶ', p5: 'የግብር ከፋይ (TIN) ወረቀት፣ ካለዎት',
  faq: 'ጥያቄዎች', q1: 'Etel-ID የለኝም።', a1: 'መጀመሪያ ይፍጠሩ። ለሁሉም የETEL መተግበሪያዎች አንድ መለያ ነው።', create_id: 'Etel-ID ፍጠር',
  q2: 'ደንበኞች ሱቄን መቼ ያዩታል?', a2: 'የETEL አስተዳዳሪ ንግድዎን ካረጋገጠ በኋላ።', q3: 'ተላላኪ ወይም ሹፌር ነኝ። ሱቅ መመዝገብ እችላለሁ?', a3: 'በዚሁ መለያ አይቻልም። የETEL ቢሮን ይጠይቁ።'
};
var nodes = Array.prototype.slice.call(document.querySelectorAll('[data-t]'));
var EN = nodes.map(function (n) { return n.textContent; });
var btn = document.getElementById('lang');
function get() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
var lang = get();
function paint() {
  nodes.forEach(function (n, i) { n.textContent = lang === 'am' && AM[n.getAttribute('data-t')] ? AM[n.getAttribute('data-t')] : EN[i]; });
  document.documentElement.lang = lang;
  btn.textContent = lang === 'am' ? 'EN' : 'አማ';
}
btn.addEventListener('click', function () { lang = lang === 'am' ? 'en' : 'am'; try { localStorage.setItem('etel_lang', lang); } catch (e) { } paint(); });
paint();
})();
