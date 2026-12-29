/* ETEL Ride - tip your driver (additive script, no bundle release).

   After a trip the rider can leave a tip: pick an amount, send it to one of Etel's bank accounts (copy the number
   here), enter the transfer reference. The tip waits until an admin confirms the money arrived; then the driver gets all
   of it. One tip per trip, within 72 hours. Entry points: a button on the "Rate your driver" screen and Profile >
   "Tip your driver" (for the last trip). Text is translated by ride-i18n.js. Fails quietly. */
(function () {
    'use strict';
    if (window.__etelRideTip) return;
    window.__etelRideTip = true;

    function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
    function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
    function api(action, body) {
        return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
            body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function (r) { return r.json(); });
    }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

    var HEART = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>';
    /* The window's own words (Amharic is a draft until a native speaker checks it). Server messages are shown as they come. */
    var T = { en: { t: 'Tip your driver', tn: 'Tip {n}', s: 'Your driver gets all of it, after Etel confirms the money.', sn: '{n} gets all of it, after Etel confirms the money.', close: 'Close', other: 'Or another amount', step1: 'Send the money to one of these', step2: 'Write the reference from your bank message', ex: 'Example: FT2436ABCD',
            copy: 'Copy', copied: 'Copied', send: 'Send tip', sendN: 'Send ETB {a} tip', chapa: 'Pay with Chapa', opening: 'Opening Chapa...', cfail: 'Could not open Chapa. Try again.', none: 'Etel has not set up a bank account for tips yet.', load: 'Loading...', lerr: 'Could not load. Try again.', retry: 'Try again', min: 'Choose an amount of at least ETB 5', ref: 'Enter the transfer reference from your bank', sfail: 'Could not send the tip. Try again.', thanks: 'Thank you!',
            after: 'Tip after a completed trip.', notrip: 'No completed trip to tip for yet.', cannot: 'You cannot tip for this trip', pending: 'Waiting for Etel to confirm your transfer', approved: 'Sent to your driver. Thank you!', rejected: 'Etel could not find the transfer' },
        am: { t: 'ለሾፌርዎ ጉርሻ ይስጡ', tn: 'ለ{n} ጉርሻ', s: 'ኢቴል ገንዘቡን ካረጋገጠ በኋላ ሙሉው ለሾፌርዎ ይደርሳል።', sn: 'ኢቴል ገንዘቡን ካረጋገጠ በኋላ ሙሉው ለ{n} ይደርሳል።', close: 'ዝጋ', other: 'ወይም ሌላ መጠን', step1: 'ገንዘቡን ከእነዚህ ወደ አንዱ ይላኩ', step2: 'ከባንክ መልዕክትዎ ማጣቀሻ ቁጥሩን ይጻፉ', ex: 'ምሳሌ፦ FT2436ABCD',
            copy: 'ቅዳ', copied: 'ተቀድቷል', send: 'ጉርሻ ላክ', sendN: 'ETB {a} ጉርሻ ላክ', chapa: 'በChapa ይክፈሉ', opening: 'Chapa በመክፈት ላይ...', cfail: 'Chapaን መክፈት አልተቻለም። እንደገና ይሞክሩ።', none: 'ኢቴል ለጉርሻ የባንክ ሂሳብ ገና አላዘጋጀም።', load: 'በመጫን ላይ...', lerr: 'መጫን አልተቻለም። እንደገና ይሞክሩ።', retry: 'እንደገና ሞክር', min: 'ቢያንስ ETB 5 ይምረጡ', ref: 'ከባንክዎ ያገኙትን ማጣቀሻ ቁጥር ያስገቡ', sfail: 'ጉርሻውን መላክ አልተቻለም። እንደገና ይሞክሩ።', thanks: 'እናመሰግናለን!',
            after: 'ጉዞ ከተጠናቀቀ በኋላ ጉርሻ ይስጡ።', notrip: 'ጉርሻ የሚሰጥበት የተጠናቀቀ ጉዞ ገና የለም።', cannot: 'ለዚህ ጉዞ ጉርሻ መስጠት አይችሉም', pending: 'ኢቴል ዝውውርዎን እስኪያረጋግጥ በመጠበቅ ላይ', approved: 'ለሾፌርዎ ተልኳል። እናመሰግናለን!', rejected: 'ኢቴል ዝውውሩን ማግኘት አልቻለም' } };
    function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
    function tx(k, o) { var v = (T[lang()] || T.en)[k]; if (v == null) v = T.en[k] || k; for (var x in (o || {})) v = v.split('{' + x + '}').join(o[x]); return v; }

    function $(id) { return document.getElementById(id); }
    function icon(n) { return '<svg class="w1-ic" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
    function closeDlg() { if (window.EtelRideWin && EtelRideWin.kind() === 'tip') EtelRideWin.close(); }
    /* One window (js/ride-w1.js): Back, Escape, focus and SOS are handled there. */
    function shell(inner, title, sub) {
        if (!window.EtelRideWin) return;
        var box = EtelRideWin.open('tip', title || tx('t'), sub || '', '<div id="tp-dlg">' + inner + '</div>');
        var x = box.querySelector('.w1-x'); if (x) { x.id = 'tp-close'; x.setAttribute('aria-label', tx('close')); }
    }
    function line(s) { return '<p class="w1-none">' + esc(s) + '</p>'; }
    function note(msg, bad) { var n = $('tp-note'); if (n) { n.textContent = msg || ''; n.className = 'w1-msg' + (bad ? ' bad' : ' good'); if (msg) n.scrollIntoView({ block: 'nearest' }); } }

    function copy(text, btn) {
        var done = function () { if (btn) { btn.textContent = tx('copied'); setTimeout(function () { btn.textContent = tx('copy'); }, 1500); } };
        try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, done); return; } } catch (e) {}
        try { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); } catch (e) {}
        done();
    }

    function open(rideId, pre) {
        if (!token()) return;
        if (!rideId) { shell(line(tx('after'))); return; }
        shell(line(tx('load')));
        var box = $('tp-dlg');
        function retry() {
            shell(line(tx('lerr')) + '<button type="button" class="w1-btn gold" id="tp-retry">' + esc(tx('retry')) + '</button>');
            var b = $('tp-retry'); if (b) b.onclick = function () { open(rideId, pre); };
        }
        api('ride_tip_info', { ride_id: rideId }).then(function (r) {
            if (!box || !box.isConnected) return;   /* closed while loading */
            var d = (r && r.data) || {};
            if (!r || !r.success) { shell(line((r && r.message) || tx('lerr'))); return; }
            if (d.existing) { shell('<p class="w1-big">ETB ' + esc(parseFloat(d.existing.amount)) + '</p>' + line(tx(d.existing.status))); return; }
            if (!d.eligible) { shell(line(d.reason || tx('cannot'))); return; }
            form(rideId, d, pre);
        }).catch(function () { if (box && box.isConnected) retry(); });
    }

    function form(rideId, d, pre) {
        var amount = 0, bank = '';
        var name = String(d.driver_name || '').trim().split(/\s+/)[0];
        var chips = (d.presets || [10, 20, 50, 100]).map(function (p) { return '<button type="button" class="w1-chip tp-chip" aria-pressed="false" data-a="' + esc(p) + '">ETB ' + esc(p) + '</button>'; }).join('');
        var accs = (d.accounts || []).map(function (a) {
            return '<div class="w1-bank"><div><b>' + esc(a.display_name) + '</b><small>' + esc(a.account_name) + '</small><span class="w1-num">' + esc(a.account_number) + '</span></div>' +
                '<button type="button" class="w1-copy tp-copy" data-n="' + esc(a.account_number) + '" data-k="' + esc(a.bank_key) + '">' + esc(tx('copy')) + '</button></div>';
        }).join('') || '<div class="w1-note warn">' + icon('alert') + '<div>' + esc(tx('none')) + '</div></div>';
        shell('<div class="w1-four">' + chips + '</div>' +
            '<label class="w1-label" for="tp-amount">' + esc(tx('other')) + '</label><input id="tp-amount" class="w1-in" type="number" inputmode="decimal" min="5" max="' + esc(d.max) + '" step="any" placeholder="ETB">' +
            '<p class="w1-label"><b>1.</b> ' + esc(tx('step1')) + '</p>' + accs +
            '<label class="w1-label" for="tp-ref"><b>2.</b> ' + esc(tx('step2')) + '</label><input id="tp-ref" class="w1-in" type="text" maxlength="60" autocomplete="off" placeholder="' + esc(tx('ex')) + '">' +
            '<p class="w1-msg" id="tp-note" role="status"></p>' +
            '<button type="button" class="w1-btn gold" id="tp-send">' + esc(tx('send')) + '</button>' +
            (d.chapa ? '<button type="button" class="w1-btn" id="tp-chapa">' + esc(tx('chapa')) + '</button>' : ''),
            name ? tx('tn', { n: name }) : tx('t'), name ? tx('sn', { n: name }) : tx('s'));
        var o = $('tp-dlg'), i;
        var cs = o.querySelectorAll('.tp-chip');
        function mark(hit) {
            for (var j = 0; j < cs.length; j++) { cs[j].className = 'w1-chip tp-chip' + (cs[j] === hit ? ' on' : ''); cs[j].setAttribute('aria-pressed', cs[j] === hit ? 'true' : 'false'); }
            $('tp-send').textContent = amount >= 5 ? tx('sendN', { a: amount }) : tx('send');
        }
        for (i = 0; i < cs.length; i++) cs[i].onclick = function () { amount = parseFloat(this.getAttribute('data-a')); $('tp-amount').value = ''; mark(this); };
        $('tp-amount').oninput = function () { amount = parseFloat(this.value) || 0; mark(null); };
        var cp = o.querySelectorAll('.tp-copy');
        for (i = 0; i < cp.length; i++) cp[i].onclick = function () { bank = this.getAttribute('data-k'); copy(this.getAttribute('data-n'), this); };
        pre = parseFloat(pre) || 0;
        if (pre >= 5) {
            var hit = null; for (i = 0; i < cs.length; i++) { if (parseFloat(cs[i].getAttribute('data-a')) === pre) hit = cs[i]; }
            if (hit) hit.onclick(); else { amount = pre; $('tp-amount').value = pre; mark(null); }
        }
        var cb = $('tp-chapa');
        if (cb) cb.onclick = function () {
            if (!(amount >= 5)) { note(tx('min'), true); return; }
            var b = this; b.disabled = true; note(tx('opening'));
            api('ride_tip_chapa_init', { ride_id: rideId, amount: amount }).then(function (r) {
                if (r && r.success && r.data && r.data.checkout_url) { window.location.href = r.data.checkout_url; return; }
                note((r && r.message) || tx('cfail'), true); b.disabled = false;
            }).catch(function () { note(tx('cfail'), true); b.disabled = false; });
        };
        $('tp-send').onclick = function () {
            var ref = $('tp-ref').value.trim();
            if (!(amount >= 5)) { note(tx('min'), true); return; }
            if (ref.length < 4) { note(tx('ref'), true); return; }
            this.disabled = true;
            var btn = this;
            api('ride_tip_give', { ride_id: rideId, amount: amount, bank_key: bank, payment_ref: ref }).then(function (r) {
                if (r && r.success) shell(line((r.data && r.data.message) || r.message || tx('thanks')));
                else { note((r && r.message) || tx('sfail'), true); btn.disabled = false; }
            }).catch(function () { note(tx('sfail'), true); btn.disabled = false; });
        };
    }

    /* ---------- entry points ---------- */
    function addRatingButton() {
        var v = document.getElementById('view-rating');
        if (!v || document.getElementById('tp-open')) return;
        var skip = v.querySelector('.btn-outline');
        var b = document.createElement('button');
        b.type = 'button'; b.id = 'tp-open'; b.className = 'tp-open';
        b.innerHTML = HEART + '<span>Tip your driver</span>';
        b.onclick = function () { open(window.RIDE && RIDE.currentRideId); };
        if (skip && skip.parentNode) skip.parentNode.insertBefore(b, skip); else v.appendChild(b);
    }
    function addProfileRow() {
        if (document.getElementById('tp-profile-row')) return;
        var rows = document.querySelectorAll('#my-profile-modal .mp-row');
        var anchor = null;
        for (var i = 0; i < rows.length; i++) { if (/Settings\s*&\s*Privacy/i.test(rows[i].textContent || '')) { anchor = rows[i]; break; } }
        if (!anchor || !anchor.parentNode) return;
        var row = document.createElement('div'); row.className = 'mp-row'; row.id = 'tp-profile-row';
        row.innerHTML = '<div data-no-emoji-icons class="mp-row-icon">' + HEART + '</div><div><div class="mp-row-label">Tip your driver</div><div class="mp-row-sub">For your last trip</div></div><div class="mp-row-arrow">&rsaquo;</div>';
        row.onclick = function () {
            try { if (window.closeMyProfile) window.closeMyProfile(); } catch (e) {}
            shell(line(tx('load')));
            api('ride_history', {}).then(function (r) {
                var rides = (r && r.data && (r.data.rides || r.data)) || [];
                var last = null;
                for (var k = 0; k < rides.length; k++) { if (rides[k] && rides[k].status === 'completed') { last = rides[k]; break; } }
                if (!last) { shell(line(tx('notrip'))); return; }
                open(last.id);
            }).catch(function () { shell(line(tx('lerr'))); });
        };
        anchor.parentNode.insertBefore(row, anchor);
    }
    window.EtelRideTip = { open: open };
    function init() { addRatingButton(); addProfileRow(); }
    var mo = new MutationObserver(function () { addRatingButton(); addProfileRow(); });
    function start() { init(); try { mo.observe(document.body, { childList: true, subtree: true }); } catch (e) {} }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
