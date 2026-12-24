/* About page: English / Amharic (same choice as the home page) and the Etel-ID card tiers. */
var currentLang = 'en';
try { if (localStorage.getItem('etel_lang') === 'am') currentLang = 'am'; } catch (e) {}
function paintCard() {
    var b = document.querySelector('.eid-tier-btn.active'), c = document.getElementById('eid-card-visual');
    if (!b || !c) return;
    c.setAttribute('data-tier', b.getAttribute('data-tier'));
    document.getElementById('card-tier-display').textContent = b.getAttribute('data-card-' + currentLang);
}
function setLang(l) {
    currentLang = l === 'am' ? 'am' : 'en';
    try { localStorage.setItem('etel_lang', currentLang); } catch (e) {}
    document.documentElement.lang = currentLang;
    [].slice.call(document.querySelectorAll('[data-en][data-am]')).forEach(function (el) { el.innerHTML = el.getAttribute('data-' + currentLang); });
    [].slice.call(document.querySelectorAll('.eg-lang button')).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-l') === currentLang ? 'true' : 'false'); });
    paintCard();
}
document.addEventListener('click', function (e) {
    var l = e.target.closest && e.target.closest('.eg-lang button');
    if (l) { setLang(l.getAttribute('data-l')); return; }
    var t = e.target.closest && e.target.closest('.eid-tier-btn');
    if (!t) return;
    [].slice.call(document.querySelectorAll('.eid-tier-btn')).forEach(function (x) { x.classList.toggle('active', x === t); });
    paintCard();
});
setLang(currentLang);
