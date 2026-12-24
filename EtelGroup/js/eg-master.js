/* Master page: the service tiles follow the company list (api/boot.php?action=list_companies).
   A live company gets its own link; a company that is not live loses its tile. If the list cannot load, the built-in links stay. */
(function () {
    'use strict';
    var WANT = { ride: /(^|[^a-z])ride($|[^a-z])/, food: /delivery/, package: /delivery/, gas: /madeya/ };
    function apply(list) {
        [].slice.call(document.querySelectorAll('[data-svc]')).forEach(function (a) {
            var re = WANT[a.getAttribute('data-svc')];
            var c = list.filter(function (x) { return re.test(((x.slug || '') + ' ' + (x.name || '')).toLowerCase()); })[0];
            var live = !!c && c.status === 'live';
            a.hidden = !live;
            if (live && c.url) a.setAttribute('href', c.url);
        });
    }
    var api = window.ETEL_GROUP_API || '/EtelGroup/api/boot.php';
    fetch(api + '?action=list_companies').then(function (r) { return r.json(); }).then(function (d) {
        var list = d && (d.ok || d.success) && d.data && d.data.companies;
        if (list && list.length) apply(list);
    }).catch(function () { /* keep the built-in links */ });
})();

// a link to the app list opens the folded list first
document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#egap-footer"]');
    var d = document.querySelector('.eg-apps-all');
    if (a && d) d.open = true;
});
