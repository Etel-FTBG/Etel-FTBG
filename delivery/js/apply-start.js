/* apply.html for someone who is not signed in: Etel-ID comes first. Create it (EtelId brings the person straight back, signed in, to choose
   Driver, Courier or Business) or sign in with one. English / Amharic (the Amharic is a draft until a native speaker checks it). */
(function () {
'use strict';
var AM = {
  'Bigger things, gifts and benefits are coming.': 'ትልልቅ ነገሮች፣ ስጦታዎች እና ጥቅማጥቅሞች እየመጡ ነው።',
  'Join ETEL': 'ኢትኤልን ይቀላቀሉ', 'Drivers, couriers and shops in Hawassa': 'በሀዋሳ ያሉ ሾፌሮች፣ ተላላኪዎች እና ሱቆች',
  'First: your Etel-ID': 'በመጀመሪያ፦ የእርስዎ Etel-ID', 'Everyone who works with ETEL needs an Etel-ID. Create it once, and we take you straight on to choose your work.': 'ከETEL ጋር የሚሰራ ሁሉ Etel-ID ያስፈልገዋል። አንድ ጊዜ ይፍጠሩ፤ ከዚያ ስራዎን ወደሚመርጡበት በቀጥታ እንወስድዎታለን።',
  'Create your Etel-ID': 'Etel-ID ይፍጠሩ', 'About 4 minutes, with your photo and Fayda ID.': '4 ደቂቃ ያህል፤ በፎቶዎ እና በፋይዳ መታወቂያዎ።',
  'Choose your work': 'ስራዎን ይምረጡ', 'Driver, courier or business.': 'ሹፌር፣ ተላላኪ ወይም ንግድ።',
  'ETEL checks and calls you': 'ETEL መርምሮ ይደውልልዎታል', 'You start when you are approved.': 'ሲፈቀድልዎ ይጀምራሉ።',
  'Have ready: your phone, a photo of yourself, and your Fayda ID (front and back).': 'ያዘጋጁ፦ ስልክዎ፣ ፎቶዎ እና የፋይዳ መታወቂያዎ (ፊት እና ጀርባ)።',
  'Create my Etel-ID': 'Etel-IDዬን ፍጠር', 'I already have an Etel-ID: sign in': 'Etel-ID አለኝ፦ ግባ',
  'Driver': 'ሹፌር', 'Courier': 'ተላላኪ', 'Business': 'ንግድ',
  'Verify your phone number in your Etel-ID first, then sign in here.': 'በመጀመሪያ በEtel-IDዎ ስልክ ቁጥርዎን ያረጋግጡ፤ ከዚያ እዚህ ይግቡ።',
  'Your Etel-ID still needs your photo and Fayda ID. Add them in Etel-ID, then sign in here.': 'Etel-IDዎ ገና ፎቶዎን እና ፋይዳ መታወቂያዎን ይፈልጋል። በEtel-ID ያስገቡ፤ ከዚያ እዚህ ይግቡ።',
  'Sign in to continue.': 'ለመቀጠል ይግቡ።', 'Open my Etel-ID': 'Etel-IDዬን ክፈት'
};
var ERR = { phone_unverified: 'Verify your phone number in your Etel-ID first, then sign in here.', profile_incomplete: 'Your Etel-ID still needs your photo and Fayda ID. Add them in Etel-ID, then sign in here.' };
function T(s) { var am = false; try { am = localStorage.getItem('etel_lang') === 'am'; } catch (e) { } return am && AM[s] ? AM[s] : s; }

/* The secret only this tab knows: EtelId sends it back with the one-time code, so nobody else's link can sign this browser in. */
function state() {
  var s = ''; try { s = sessionStorage.getItem('etel_join_state') || ''; } catch (e) { }
  if (!s) {
    var a = new Uint8Array(24); crypto.getRandomValues(a);
    s = btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    try { sessionStorage.setItem('etel_join_state', s); } catch (e) { }
  }
  return s;
}

/* h: { el, show, problem } where problem is an EtelId error code or a message. */
window.ETELApplyStart = function (h) {
  var el = h.el;
  function step(n, title, sub) { return el('li', {}, [el('i', { text: String(n) }), el('div', {}, [el('b', { text: T(title) }), el('span', { text: T(sub) })])]); }
  function role(img, name) { return el('figure', {}, [el('img', { src: 'assets/images/' + img + '.webp', alt: '', width: '56', height: '56' }), el('figcaption', { text: T(name) })]); }
  var create = el('a', { 'class': 'gold', id: 'wa-create', text: T('Create my Etel-ID'),
    href: '/EtelId/apply/?next=delivery&state=' + state() + '&return=' + encodeURIComponent(location.origin + location.pathname) });
  var signIn = el('a', { 'class': 'ghost', id: 'wa-signin', href: 'login.html?apply=1', text: T('I already have an Etel-ID: sign in') });
  signIn.addEventListener('click', function () { try { sessionStorage.setItem('etel_want_apply', '1'); } catch (e) { } });
  var nodes = [
    el('header', { 'class': 'hero' }, [el('img', { src: '/EtelGroup/icons/brand/etel-group-master.webp', alt: 'ETEL Group', width: '104', height: '104' }),
      el('h1', { text: T('Join ETEL') }), el('p', { text: T('Drivers, couriers and shops in Hawassa') }), el('p', { 'class': 'gift', text: T('Bigger things, gifts and benefits are coming.') })]),
    el('div', { 'class': 'roles' }, [role('logo-driver', 'Driver'), role('logo-courier', 'Courier'), role('logo-service', 'Business')])
  ];
  if (h.problem) nodes.push(el('div', { 'class': 'note', role: 'alert' }, [el('p', { text: T(ERR[h.problem] || 'Sign in to continue.') }),
    el('a', { 'class': 'back', href: '/EtelId/portal/', text: T('Open my Etel-ID') })]));
  nodes.push(el('section', { 'class': 'first' }, [el('h2', { text: T('First: your Etel-ID') }),
    el('p', { text: T('Everyone who works with ETEL needs an Etel-ID. Create it once, and we take you straight on to choose your work.') }),
    el('ol', { 'class': 'path' }, [step(1, 'Create your Etel-ID', 'About 4 minutes, with your photo and Fayda ID.'), step(2, 'Choose your work', 'Driver, courier or business.'), step(3, 'ETEL checks and calls you', 'You start when you are approved.')])]));
  nodes.push(el('p', { 'class': 'ready', text: T('Have ready: your phone, a photo of yourself, and your Fayda ID (front and back).') }), create, signIn);
  h.show(nodes);
};
})();
