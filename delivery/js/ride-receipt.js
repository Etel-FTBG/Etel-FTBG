/* ETEL Ride - trip receipt (additive script for ride/index.html).

   Adds a "Receipt" button to the ride detail card (opened from Ride History) for
   completed trips. It asks the server for the receipt (api: ride_receipt - the rider's own
   ride only, no driver phone, no coordinates), shows it, and lets the rider Share it as text
   (WhatsApp, Telegram, SMS...), copy it, or print / save as PDF. */
(function () {
    'use strict';
    if (window.EtelReceipt) return;
    var doc = document;
    var host = null, shadow = null, current = null;

    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function apiUrl() {
        var path = window.location.pathname, mk = '/delivery/', i = path.indexOf(mk);
        var base = i >= 0 ? path.substring(0, i + mk.length) : path.substring(0, path.lastIndexOf('/') + 1).replace(/\/(driver|ride|courier)\/$/, '/');
        return window.location.protocol + '//' + window.location.host + base + 'api/boot.php';
    }
    function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
    function call(action, extra) {
        var p = { action: action }; for (var k in (extra || {})) p[k] = extra[k];
        return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify(p) })
            .then(function (r) { return r.text(); })
            .then(function (t) { try { return JSON.parse(t); } catch (e) { return { success: false, message: 'Server error. Try again.' }; } })
            .catch(function () { return { success: false, message: 'Cannot reach the server. Check your connection.' }; });
    }
    function money(n) { var v = parseFloat(n) || 0; return (v < 0 ? '- ' : '') + 'ETB ' + Math.abs(v).toFixed(2); }
    function when(s) { return s ? String(s).replace('T', ' ').substring(0, 16) : ''; }

    function asText(r) {
        var L = ['ETEL Ride receipt', r.receipt_no, when(r.completed_at), '',
            'From: ' + (r.pickup || '-'), 'To: ' + (r.dropoff || '-'), r.distance_km + ' km', ''];
        if (r.rider) L.push('Rider: ' + r.rider);
        if (r.driver) L.push('Driver: ' + r.driver + (r.plate ? ' (' + r.plate + ')' : ''));
        (r.lines || []).forEach(function (l) { L.push(l.label + ': ' + money(l.etb)); });
        L.push('Total: ' + money(r.total) + ' (' + r.payment + ')');
        if (r.note) L.push(r.note);
        if (r.tip) L.push('Tip for the driver: ' + money(r.tip.etb) + ' (not in the total)');
        L.push('', 'Thank you for riding with ETEL.');
        return L.join('\n');
    }

    var CSS = ':host{all:initial}*{box-sizing:border-box}' +
        '.bg{position:fixed;inset:0;z-index:2147483000;background:rgba(6,18,48,.55);display:flex;align-items:flex-end;justify-content:center;font-family:Outfit,"Noto Sans Ethiopic",system-ui,-apple-system,sans-serif;--s:#fff;--s2:#F1F4FA;--t:#061230;--t2:#4A5573;--b:#D5DBE8;--blue:#1368E8;--chip:#FCEBB0;--chipT:#4F3A00}' +
        '.bg.dk{--s:#171B26;--s2:#0D0F14;--t:#F2F5FC;--t2:#B4BDD2;--b:#2C3445;--blue:#6AA6FF;--chip:#3B2F08;--chipT:#F6C22B}' +
        '@media(min-width:560px){.bg{align-items:center}}' +
        '.card{width:100%;max-width:420px;max-height:94vh;overflow:auto;background:var(--s2);color:var(--t);border-radius:22px 22px 0 0;padding:14px 14px calc(16px + env(safe-area-inset-bottom,0px));line-height:1.5}' +
        '@media(min-width:560px){.card{border-radius:22px}}' +
        '.top{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}h2{margin:0;font-size:16px;font-weight:700;color:var(--t)}' +
        '.x{width:44px;height:44px;border-radius:50%;border:0;background:var(--s);color:var(--t);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}.x svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}' +
        '.no{color:var(--t2);font-size:14px}.dim{color:var(--t2);font-size:14px}' +
        '.paper{background:var(--s);border:1px solid var(--b);border-radius:18px;padding:14px}' +
        '.big{display:inline-block;margin:6px 0 2px;padding:0 10px;border-radius:10px;background:var(--chip);color:var(--chipT);font-size:32px;font-weight:700;line-height:1.3}' +
        '.rt{margin:12px 0 4px;border:1px solid var(--b);border-radius:16px;padding:4px 14px}.rt .pt{display:flex;align-items:center;gap:12px;min-height:44px;font-size:14px;font-weight:700;color:var(--t)}.rt .pt+.pt{border-top:1px solid var(--b)}.rt .pt span.n{flex:1;min-width:0}.rt .pt span.tm{font-weight:400;color:var(--t2)}' +
        '.dot{width:14px;height:14px;border-radius:50%;border:4px solid var(--blue);flex:0 0 14px}.sq{width:12px;height:12px;border-radius:2px;background:var(--t);flex:0 0 12px;margin:0 1px}' +
        '.ln{display:flex;justify-content:space-between;gap:12px;padding:10px 0;font-size:14px;color:var(--t2);border-bottom:1px solid var(--b)}.ln b{color:var(--t);font-weight:700;white-space:nowrap}' +
        '.tot{display:flex;justify-content:space-between;font-size:16px;font-weight:700;color:var(--t);padding-top:12px}' +
        '.row{display:flex;gap:8px;margin-top:10px}' +
        '.b{flex:1;min-height:52px;padding:0 12px;border-radius:14px;border:1px solid var(--b);background:var(--s);color:var(--t);font:700 16px Outfit,"Noto Sans Ethiopic",system-ui,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px}.b svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:0 0 20px}' +
        '.b.s{min-height:44px;font-size:14px;font-weight:600;color:var(--blue)}';
    function build() {
        if (host) return;
        host = doc.createElement('div');
        host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483000;display:none';
        shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
        shadow.innerHTML = '<style>' + CSS + '</style><div class="bg"><div class="card" id="body"></div></div>';
        doc.body.appendChild(host);
        shadow.querySelector('.bg').addEventListener('click', function (e) { if (e.target === e.currentTarget) close(); });
    }
    function close() { if (host) host.style.display = 'none'; }
    function view(inner) { build(); host.style.display = 'block'; try { shadow.querySelector('.bg').className = 'bg' + (doc.documentElement.getAttribute('data-etel-theme') === 'dark' ? ' dk' : ''); } catch (e) {} shadow.getElementById('body').innerHTML = inner; var x = shadow.getElementById('x'); if (x) x.onclick = close; }
    function am() { try { return localStorage.getItem('etel_lang') === 'am'; } catch (e) { return false; } }
    var L = { en: { rc: 'Receipt', back: 'Back', share: 'Share', cash: 'Paid in cash to', by: 'Paid by', dl: 'Download PDF', help: 'Help with this trip', tip: 'Tip for the driver', tipWait: 'waiting for Etel to confirm', tipSent: 'sent to the driver', lost: 'I lost something', tipNote: 'Paid on its own. Not part of the total above.', copy: 'Copy', total: 'Total, ETB', printer: 'Print on receipt printer', load: 'Loading your receipt…' },
              am: { rc: 'ደረሰኝ', back: 'ተመለስ', share: 'አጋራ', cash: 'በጥሬ ገንዘብ የተከፈለ ለ', by: 'የተከፈለው በ', dl: 'PDF አውርድ', help: 'ስለዚህ ጉዞ እገዛ', tip: 'ለሹፌሩ ቲፕ', tipWait: 'ኢቴል እስኪያረጋግጥ በመጠበቅ ላይ', tipSent: 'ለሹፌሩ ተልኳል', lost: 'የጠፋብኝ ነገር አለ', tipNote: 'ራሱን ችሎ የተከፈለ ነው። ከላይ ባለው ጠቅላላ ውስጥ አይካተትም።', copy: 'ቅዳ', total: 'ጠቅላላ፣ ETB', printer: 'በደረሰኝ አታሚ አትም', load: 'ደረሰኝዎን በመጫን ላይ…' } };
    function lx(k) { return (am() ? L.am : L.en)[k]; }
    var SVG = { back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', share: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>',
                dl: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>', help: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5M12 17h.01"/></svg>' };
    function HEAD() { return '<div class="top"><button class="x" id="x" aria-label="' + lx('back') + '">' + SVG.back + '</button><h2>' + lx('rc') + '</h2><button class="x" id="sh2" aria-label="' + lx('share') + '">' + SVG.share + '</button></div>'; }
    function hm(s) { return s ? String(s).replace('T', ' ').substring(11, 16) : ''; }
    function dmy(s) { if (!s) return ''; try { var d = new Date(String(s).replace(' ', 'T')); if (isNaN(d)) return when(s); return d.toLocaleDateString(am() ? 'am-ET' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + hm(s); } catch (e) { return when(s); } }
    function big(v) { v = parseFloat(v) || 0; return 'ETB ' + (v === Math.round(v) ? String(Math.round(v)) : v.toFixed(2)); }

    function tipRow(r) {
        if (!r.tip) return '';
        return '<div class="ln" style="margin-top:8px"><span>' + lx('tip') + ' (' + (r.tip.status === 'approved' ? lx('tipSent') : lx('tipWait')) + ')</span><b>' + (parseFloat(r.tip.etb) || 0).toFixed(2) + '</b></div><div class="dim">' + lx('tipNote') + '</div>';
    }
    function render(r) {
        current = r;
        var lines = (r.lines || []).map(function (l) { return '<div class="ln"><span>' + esc(l.label) + '</span><b>' + (parseFloat(l.etb) < 0 ? '- ' : '') + Math.abs(parseFloat(l.etb) || 0).toFixed(2) + '</b></div>'; }).join('');
        var who = r.driver ? esc(r.driver) + (r.plate ? ' · ' + esc(r.plate) : '') : '';
        var pay = String(r.payment || 'cash').toLowerCase() === 'cash' ? lx('cash') : lx('by') + ' ' + esc(r.payment) + (who ? ' →' : '');
        view(HEAD() + '<div class="paper"><div class="no">' + esc(dmy(r.completed_at)) + ' · ' + esc(r.receipt_no) + '</div><div class="big">' + big(r.total) + '</div>' +
            '<div class="dim">' + pay + (who ? ' ' + who : '') + '</div>' +
            '<div class="rt"><div class="pt"><span class="dot"></span><span class="n">' + esc(r.pickup || '-') + '</span></div><div class="pt"><span class="sq"></span><span class="n">' + esc(r.dropoff || '-') + '</span><span class="tm">' + esc(hm(r.completed_at)) + '</span></div></div>' +
            lines + '<div class="tot"><span>' + lx('total') + '</span><span>' + (parseFloat(r.total) || 0).toFixed(2) + '</span></div>' + (r.note ? '<div class="dim" style="margin-top:8px">' + esc(r.note) + '</div>' : '') + tipRow(r) + '</div>' +
            '<div class="row"><button class="b" id="print">' + SVG.dl + '<span>' + lx('dl') + '</span></button></div>' +
            (String(r.status || 'completed') === 'completed' && r.ride_id && typeof window.etelOpenLostItem === 'function' ? '<div class="row"><button class="b" id="lost"><span>' + lx('lost') + '</span></button></div>' : '') +
            '<div class="row"><button class="b" id="help">' + SVG.help + '<span>' + lx('help') + '</span></button></div>' +
            '<div class="row"><button class="b s" id="copy">' + lx('copy') + '</button>' + (window.EtelRidePrinter && window.EtelRidePrinter.isSupported() ? '<button class="b s" id="thermal">' + lx('printer') + '</button>' : '') + '</div>' +
            '<div class="dim" id="msg" role="status" style="min-height:20px;margin-top:8px;text-align:center"></div>');
        var msg = shadow.getElementById('msg');
        shadow.getElementById('sh2').onclick = function () {
            var t = asText(r);
            if (navigator.share) { navigator.share({ title: 'ETEL Ride receipt ' + r.receipt_no, text: t }).catch(function () {}); }
            else copy(t, msg);
        };
        var lb = shadow.getElementById('lost'); if (lb) lb.onclick = function () { close(); try { if (typeof window.etelOpenLostItem === 'function') window.etelOpenLostItem(r.ride_id); } catch (e) {} };
        shadow.getElementById('help').onclick = function () { close(); try { if (typeof window.showRideIssues === 'function') window.showRideIssues(); } catch (e) {} };
        shadow.getElementById('copy').onclick = function () { copy(asText(r), msg); };
        shadow.getElementById('print').onclick = function () { printIt(r); };
        var th = shadow.getElementById('thermal');
        if (th) th.onclick = function () {
            msg.textContent = 'Connecting to the printer...';
            window.EtelRidePrinter.printReceipt(r).then(function () { msg.textContent = 'Sent to the printer.'; },
                function (e) { msg.textContent = (e && e.message) || 'Could not reach the printer.'; });
        };
    }
    function copy(t, msg) {
        function done(ok) { msg.textContent = ok ? 'Copied.' : 'Could not copy. Use Share or Print.'; }
        try { navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(false); }); } catch (e) { done(false); }
    }
    function logoUrl() { return apiUrl().replace('api/boot.php', 'icons/etel-ride-coin.png'); }

    /* The designed, printable receipt (A4, colour). Opens in its own window and prints / saves as PDF. */
    function receiptHtml(r) {
        var rows = (r.lines || []).map(function (l) {
            return '<tr><td>' + esc(l.label) + '</td><td class="n">' + money(l.etb) + '</td></tr>';
        }).join('') || '<tr><td>Trip fare</td><td class="n">' + money(r.total) + '</td></tr>';
        var veh = [r.vehicle, r.plate].filter(Boolean).join('  ·  ');
        return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>' + esc(r.receipt_no) + '</title><style>' +
        '@page{size:A4;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
        'html,body{margin:0;background:#EDE7D6}body{font-family:Helvetica,Arial,sans-serif;color:#1A1712}' +
        '.page{width:210mm;min-height:297mm;margin:0 auto;background:#fff;position:relative;overflow:hidden}' +
        '.top{background:linear-gradient(135deg,#14110A 0%,#2A2210 100%);color:#F7F1DE;padding:14mm 16mm 12mm;position:relative}' +
        '.top:after{content:"";position:absolute;left:0;right:0;bottom:0;height:2.2mm;background:linear-gradient(90deg,#8A6A12,#F4D56A 45%,#B8891B 70%,#8A6A12)}' +
        '.brand{display:flex;align-items:center;gap:6mm}.brand img{width:26mm;height:26mm;border-radius:50%;box-shadow:0 0 0 .8mm rgba(244,213,106,.55)}' +
        '.brand h1{margin:0;font-size:22pt;letter-spacing:.04em;font-weight:800;color:#F4D56A}.brand .sub{font-size:9.5pt;letter-spacing:.32em;text-transform:uppercase;color:#D9CFAE;margin-top:1.5mm}' +
        '.meta{position:absolute;right:16mm;top:15mm;text-align:right}.meta .k{font-size:8pt;letter-spacing:.22em;text-transform:uppercase;color:#BFB58F}.meta .v{font-size:12pt;font-weight:700;color:#F4D56A;margin:.5mm 0 3mm}' +
        '.body{padding:11mm 16mm 0}' +
        '.paid{display:inline-block;border:.6mm solid #2E8B57;color:#2E8B57;font-weight:800;letter-spacing:.2em;font-size:9pt;padding:1.2mm 4mm;border-radius:2mm}' +
        '.hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:7mm}.hd h2{margin:0;font-size:15pt;letter-spacing:.02em}' +
        '.route{position:relative;padding-left:9mm;margin-bottom:8mm}.route:before{content:"";position:absolute;left:2.2mm;top:3mm;bottom:3mm;border-left:.5mm dashed #C9A94A}' +
        '.stop{position:relative;margin-bottom:5mm}.stop:last-child{margin-bottom:0}.dot{position:absolute;left:-9mm;top:.6mm;width:5mm;height:5mm;border-radius:50%;background:#fff;border:1.2mm solid #B8891B}.stop.end .dot{background:#B8891B}' +
        '.lab{font-size:7.5pt;letter-spacing:.2em;text-transform:uppercase;color:#8C8466}.val{font-size:12pt;font-weight:700;margin-top:.5mm}' +
        '.grid{display:flex;gap:6mm;margin-bottom:8mm}.card{flex:1;border:.3mm solid #E4D9B6;border-radius:3mm;padding:4mm 5mm;background:#FBF8EE}.card .val{font-size:11.5pt}.card .s{font-size:9.5pt;color:#6F6850;margin-top:1mm}' +
        'table{width:100%;border-collapse:collapse;margin-bottom:2mm}td{padding:3mm 0;border-bottom:.25mm solid #ECE4CA;font-size:11pt}td.n{text-align:right;font-variant-numeric:tabular-nums}' +
        '.total{display:flex;justify-content:space-between;align-items:center;background:linear-gradient(135deg,#14110A,#2A2210);color:#F4D56A;border-radius:3mm;padding:5mm 6mm;margin-top:4mm}.total .l{font-size:10pt;letter-spacing:.22em;text-transform:uppercase;color:#D9CFAE}.total .a{font-size:21pt;font-weight:800}' +
        '.pay{text-align:right;font-size:9.5pt;color:#6F6850;margin-top:2.5mm}' +
        '.thanks{text-align:center;margin:14mm 0 0}.thanks b{font-size:13pt;color:#8A6A12}.thanks div{font-size:9.5pt;color:#6F6850;margin-top:1.5mm}' +
        '.foot{position:absolute;left:0;right:0;bottom:0;padding:5mm 16mm;background:#14110A;color:#BFB58F;font-size:8pt;display:flex;justify-content:space-between;letter-spacing:.04em}.foot b{color:#F4D56A}' +
        '@media screen{.page{margin:0 auto;box-shadow:0 4px 24px rgba(0,0,0,.25)}}' +
        '@media print{html,body{background:#fff}.page{margin:0;box-shadow:none}}' +
        '</style></head><body><div class="page">' +
        '<div class="top"><div class="brand"><img id="lg" src="' + esc(logoUrl()) + '" alt="ETEL Ride"><div><h1>ETEL RIDE</h1><div class="sub">Trip receipt</div></div></div>' +
        '<div class="meta"><div class="k">Receipt no.</div><div class="v">' + esc(r.receipt_no) + '</div><div class="k">Date</div><div class="v" style="margin-bottom:0">' + esc(when(r.completed_at)) + '</div></div></div>' +
        '<div class="body"><div class="hd"><h2>Your trip</h2><span class="paid">PAID</span></div>' +
        '<div class="route"><div class="stop"><span class="dot"></span><div class="lab">Pick-up</div><div class="val">' + esc(r.pickup || '-') + '</div></div>' +
        '<div class="stop end"><span class="dot"></span><div class="lab">Drop-off</div><div class="val">' + esc(r.dropoff || '-') + '</div></div></div>' +
        '<div class="grid"><div class="card"><div class="lab">Driver</div><div class="val">' + esc(r.driver || '-') + '</div><div class="s">' + esc(veh || ' ') + '</div></div>' +
        '<div class="card"><div class="lab">Distance</div><div class="val">' + esc(r.distance_km) + ' km</div><div class="s">Paid by ' + esc(r.payment) + (r.rider ? ' &middot; Rider: ' + esc(r.rider) : '') + '</div></div></div>' +
        '<div class="lab" style="margin-bottom:1mm">Fare details</div><table>' + rows + '</table>' +
        '<div class="total"><span class="l">Total paid</span><span class="a">' + money(r.total) + '</span></div>' + (r.note ? '<div class="lab" style="margin-top:2mm">' + esc(r.note) + '</div>' : '') +
        '<div class="thanks"><b>Thank you for riding with ETEL</b><div>Safe rides across Hawassa, fast and fair.</div></div></div>' +
        '<div class="foot"><span><b>ETEL Group</b> &middot; Hawassa, Ethiopia</span><span>ethelmarket.com</span></div>' +
        '</div></body></html>';
    }
    function printIt(r) {
        var w = window.open('', '_blank');
        if (!w) return;
        w.document.open(); w.document.write(receiptHtml(r)); w.document.close();
        var go = function () { try { w.focus(); w.print(); } catch (e) {} };
        var img = w.document.getElementById('lg');
        var fired = false; function once() { if (!fired) { fired = true; setTimeout(go, 150); } }
        if (img && !img.complete) { img.onload = once; img.onerror = once; setTimeout(once, 2500); } else once();
    }

    function open(id) {
        view(HEAD() + '<p class="dim" role="status" style="padding:14px 0">' + lx('load') + '</p>');
        call('ride_receipt', { id: id }).then(function (d) {
            if (d && d.success && d.data) { render(d.data); return; }
            view(HEAD() + '<p class="dim" role="status" style="padding:14px 0">' + esc((d && d.message) || 'Could not load the receipt.') + '</p><div class="row"><button class="b" id="again">' + (am() ? '\u12A5\u1295\u12F0\u1308\u1293 \u12ED\u121E\u12AD\u1229' : 'Try again') + '</button></div>');
            var ag = shadow.getElementById('again'); if (ag) ag.onclick = function () { open(id); };
        });
    }

    /* Add the button to the ride detail card whenever it opens. */
    function enhance(overlay) {
        var card = overlay.firstElementChild;
        if (!card || card.getAttribute('data-etel-receipt')) return;
        var head = card.firstElementChild, m = head && /Ride #(\d+)\s*[··&]?.*?completed/i.exec(head.textContent || '');
        if (!m) return;
        card.setAttribute('data-etel-receipt', '1');
        var b = doc.createElement('button');
        b.type = 'button'; b.textContent = 'Receipt';
        b.style.cssText = 'width:100%;min-height:46px;margin-top:12px;border-radius:12px;border:1px solid rgba(212,175,55,.5);background:rgba(212,175,55,.12);color:#F4D56A;font:700 14px Outfit,system-ui,sans-serif;cursor:pointer';
        b.addEventListener('click', function () { open(parseInt(m[1], 10)); });
        card.appendChild(b);
    }
    function start() {
        new MutationObserver(function (ms) {
            ms.forEach(function (mu) { [].forEach.call(mu.addedNodes, function (n) {
                if (n.nodeType !== 1) return;
                // The app wraps the card in a plain <div> before adding it to the page, so look inside too.
                var o = n.id === 'ride-detail-overlay' ? n : (n.querySelector ? n.querySelector('#ride-detail-overlay') : null);
                if (o) enhance(o);
            }); });
        }).observe(doc.body, { childList: true, subtree: true });
    }
    window.EtelReceipt = { open: open, _enhance: enhance, _html: receiptHtml };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
