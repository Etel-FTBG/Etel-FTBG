/* ETEL - Send a package: what the sender sees while a Telebirr or bank package waits for its money (api/lib/package_guard.php).
   Additive script, loaded after js/customer-package.js. It changes the tracking heading and the "payment not recorded" message.
   Nothing here talks to the server. */
(function () {
    'use strict';
    if (window.PkgHold) return;
    window.PkgHold = true;
    ETEL_I18N.register('customer-package-hold', {
        en: { pkgh_wait: 'Waiting for your payment to be confirmed', pkgh_wait_sub: 'We call a courier as soon as we confirm it.',
            pkgh_norec: 'Your package is booked, but we could not record the payment. Call support with your package number, or cancel it and book again.' },
        am: { pkgh_wait: 'ክፍያዎ እስኪረጋገጥ በመጠበቅ ላይ', pkgh_wait_sub: 'ክፍያዎን እንዳረጋገጥን ሹፌር እንጠራለን።',
            pkgh_norec: 'ጥቅልዎ ተይዟል፣ ክፍያውን ግን መመዝገብ አልቻልንም። የጥቅል ቁጥርዎን ይዘው ወደ ድጋፍ ይደውሉ፣ ወይም ሰርዘው እንደገና ያስይዙ።' }
    });
    function T(k) { return ETEL_I18N.t(k); }

    var track = window.renderTrackPackage;
    if (track) {
        window.renderTrackPackage = function (o) {
            track.apply(this, arguments);
            if (!o || !o.awaiting_payment) return;
            var head = document.querySelector('#track-package-card .pkg-j-k');
            if (!head) return;
            head.textContent = T('pkgh_wait');
            var sub = document.createElement('p');
            sub.className = 'pkgh-sub';
            sub.textContent = T('pkgh_wait_sub');
            head.parentNode.appendChild(sub);
        };
    }

    // the booking wizard's older messages say "pay the courier in cash": a package waiting for money has no courier to pay
    var toast = window.showToast;
    if (toast) {
        window.showToast = function (msg) {
            var args = Array.prototype.slice.call(arguments);
            if (/^Package booked, but /.test(String(msg))) args[0] = T('pkgh_norec');
            return toast.apply(this, args);
        };
    }
})();
