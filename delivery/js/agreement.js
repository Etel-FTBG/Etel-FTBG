/* ETEL digital agreements: list, read, fill, sign with a finger, and print. Used by agreement.html (people) and agreements-admin.html (printing a signed copy). */
(function () {
    'use strict';
    var CO = 'ETEL Family Technology and Business Group';
    var BADGE = { rider: 'logo.png', customer: 'logo.png', driver: 'logo.png', courier: 'logo-courier.png', service_giver: 'logo-service.png', agent: 'agreement-agent.webp' };
    var box, drawn = false;
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function token() { try { return localStorage.getItem('etel_token') || ''; } catch (e) { return ''; } }
    function api(action, body) {
        var b = { action: action }, k; for (k in body) b[k] = body[k];
        return fetch('api/boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify(b) })
            .then(function (r) { return r.json(); })
            .then(function (j) { if (!j || !j.success) throw new Error((j && j.message) || 'Something went wrong. Try again.'); return j.data; });
    }
    function textHtml(t) {
        var out = '', list = false;
        function end() { if (list) { out += '</ul>'; list = false; } }
        String(t || '').split('\n').forEach(function (l) {
            l = l.trim();
            if (l.indexOf('# ') === 0) { end(); out += '<h2>' + esc(l.slice(2)) + '</h2>'; }
            else if (l.indexOf('- ') === 0) { if (!list) { out += '<ul>'; list = true; } out += '<li>' + esc(l.slice(2)) + '</li>'; }
            else if (l) { end(); out += '<p>' + esc(l) + '</p>'; }
        });
        end(); return out;
    }
    function hero(title, key) {
        var B = 'assets/images/';
        return '<div class="hero"><img src="' + B + 'agreement-group.webp" alt=""><div><small>' + esc(CO) + '</small><h1>' + esc(title) + '</h1><small>Hawassa, Sidama, Ethiopia</small></div>' +
            (BADGE[key] ? '<img src="' + B + BADGE[key] + '" alt="">' : '') + '</div>';
    }
    function parties(name) { return '<p class="note">Between ' + esc(CO) + ', Hawassa, represented by its Owner ("ETEL"), and the ' + esc(name) + ' named below.</p>'; }
    function show(html) { box.innerHTML = html; window.scrollTo(0, 0); }
    function fail(e) { show(hero('AGREEMENTS') + '<div class="card"><p class="msg">' + esc(e.message) + '</p><div class="row"><a class="btn" href="agreement.html">Back</a></div></div>'); }

    function list() {
        api('agreement_mine', {}).then(function (d) {
            var rows = (d.agreements || []).map(function (a) {
                return '<div class="card item"><div><b>' + esc(a.title) + '</b><br><span class="pill' + (a.signed ? ' ok' : '') + '">' + (a.signed ? 'Signed ' + esc(a.signed_at.slice(0, 10)) : 'Not signed') + '</span></div><div>' +
                    (a.signature_id ? '<button class="btn" data-copy="' + a.signature_id + '">View / print</button> ' : '') +
                    (!a.signed && a.open ? '<button class="btn main" data-read="' + esc(a.key) + '">Read and sign</button>' : '') + '</div></div>';
            }).join('');
            show(hero('MY AGREEMENTS') + (rows || '<div class="card">There is no agreement to sign for your account yet.</div>'));
        }).catch(fail);
    }

    function read(key) {
        api('agreement_get', { key: key }).then(function (d) {
            var doc = d.doc, shop = key === 'service_giver';
            function field(id, label, value, extra) { return '<label for="f_' + id + '">' + label + '</label><input type="text" id="f_' + id + '" value="' + esc(value) + '" ' + (extra || '') + '>'; }
            show(hero(doc.title, key) +
                '<div class="card">' + parties(doc.name) + textHtml(doc.text) + '</div>' +
                '<div class="card noprint"><h2>Fill and sign</h2>' +
                field('full_name', 'Full name', d.name, 'maxlength="120" autocomplete="name"') + field('phone', 'Phone (from your account)', d.phone, 'readonly') +
                field('id_number', 'Fayda or Etel-ID number', '', 'maxlength="40"') + field('address', 'Address (city, sub-city, woreda)', '', 'maxlength="200"') +
                (shop ? field('business_name', 'Business name', '', 'maxlength="120"') + field('trade_license', 'Trade license number', '', 'maxlength="60"') : '') +
                '<label>Sign here with your finger</label><canvas id="pad" width="600" height="200" aria-label="Signature box"></canvas>' +
                '<div class="row"><button class="btn" data-clear>Clear signature</button></div>' +
                '<label class="check"><input type="checkbox" id="f_agree"><span>I am 18 or older, my details are true, and I have read and agree to this Agreement.</span></label>' +
                '<div class="msg" role="alert"></div><div class="row"><button class="btn main" data-sign="' + esc(key) + '" data-version="' + esc(doc.version) + '">Sign agreement</button></div>' +
                '<div class="row"><button class="btn" data-paper>Print a paper copy to sign by hand</button></div></div>' +
                '<div class="card paper" hidden></div>');
            pad(document.getElementById('pad'));
        }).catch(fail);
    }

    function pad(c) {
        var g = c.getContext('2d'), down = false, len = 0, last; drawn = false;
        function clear() { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); drawn = false; len = 0; }
        function at(e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; }
        clear(); c.clearPad = clear;
        c.addEventListener('pointerdown', function (e) { down = true; last = at(e); try { c.setPointerCapture(e.pointerId); } catch (x) { /* not needed */ } e.preventDefault(); });
        c.addEventListener('pointermove', function (e) {
            if (!down) return;
            var p = at(e); g.strokeStyle = '#061230'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(p[0], p[1]); g.stroke();
            len += Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]); last = p; if (len > 60) drawn = true;
        });
        ['pointerup', 'pointercancel'].forEach(function (n) { c.addEventListener(n, function () { down = false; }); });
    }

    function sign(btn) {
        var msg = box.querySelector('.msg'), pad_ = document.getElementById('pad');
        function v(id) { var e = document.getElementById('f_' + id); return e ? e.value.trim() : ''; }
        if (!drawn) { msg.textContent = 'Draw your signature.'; return; }
        if (!document.getElementById('f_agree').checked) { msg.textContent = 'Tick the box to say you agree.'; return; }
        btn.disabled = true; msg.textContent = '';
        api('agreement_sign', { key: btn.getAttribute('data-sign'), version: btn.getAttribute('data-version'), full_name: v('full_name'), id_number: v('id_number'), address: v('address'),
            business_name: v('business_name'), trade_license: v('trade_license'), agree: 1, signature: pad_.toDataURL('image/png') })
            .then(function (d) { copy(d.id); })
            .catch(function (e) { btn.disabled = false; msg.textContent = e.message; });
    }

    var LABEL = { full_name: 'Full name', phone: 'Phone', id_number: 'ID number', address: 'Address', business_name: 'Business name', trade_license: 'Trade license' };
    function copyHtml(c) {
        var f = c.fields || {}, rows = Object.keys(LABEL).filter(function (k) { return f[k]; }).map(function (k) { return '<p><b>' + LABEL[k] + ':</b> ' + esc(f[k]) + '</p>'; }).join('');
        return hero(c.title, c.key) + '<div class="card">' + parties(c.name) + rows + textHtml(c.text) + '<h2>Signature</h2><p><b>' + esc(f.full_name) + '</b></p>' +
            (/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(c.signature) ? '<img class="sigimg" src="' + c.signature + '" alt="Signature">' : '') +
            '<p class="note">Signed digitally on ' + esc(c.signed_at) + ' (Ethiopia time). Text version ' + esc(c.version) + '. Record ' + esc(c.id) + ', check code ' + esc(String(c.doc_hash).slice(0, 20)) + '.</p></div>';
    }
    function copy(id, admin) {
        api(admin ? 'admin_agreement_copy' : 'agreement_copy', { id: id }).then(function (d) {
            show(copyHtml(d.copy) + '<div class="row noprint"><button class="btn main" data-print>Print or save as PDF</button><a class="btn" href="' + (admin ? 'agreements-admin.html' : 'agreement.html') + '">Back</a></div>');
        }).catch(fail);
    }

    /* The paper version: the same text with empty lines to fill by hand. */
    function paper() {
        var card = box.querySelector('.card').innerHTML, head = box.querySelector('.hero').outerHTML;
        function line(l) { return '<div><b>' + l + '</b><div class="line"></div></div>'; }
        var names = ['Full name', 'Phone', 'Fayda or Etel-ID number', 'Address', 'Signature', 'Date', 'For ETEL (name and signature)', 'Stamp', 'Witness 1', 'Witness 2'];
        show(head + '<div class="card">' + card + '<h2>Sign by hand</h2><div class="sign">' + names.map(line).join('') + '</div></div><div class="row noprint"><button class="btn main" data-print>Print or save as PDF</button><a class="btn" href="agreement.html">Back</a></div>');
    }

    function start() {
        box = document.getElementById('agr');
        box.addEventListener('click', function (e) {
            var t = e.target.closest('button'); if (!t) return;
            if (t.hasAttribute('data-read')) read(t.getAttribute('data-read'));
            else if (t.hasAttribute('data-copy')) copy(t.getAttribute('data-copy'));
            else if (t.hasAttribute('data-clear')) document.getElementById('pad').clearPad();
            else if (t.hasAttribute('data-sign')) sign(t);
            else if (t.hasAttribute('data-paper')) paper();
            else if (t.hasAttribute('data-print')) window.print();
        });
        if (box.getAttribute('data-mode') === 'admin') return;
        if (!token()) { show(hero('AGREEMENTS') + '<div class="card">Sign in first.<div class="row"><a class="btn main" href="login.html">Sign in</a></div></div>'); return; }
        list();
    }
    window.EtelAgreement = { copy: copy, show: show, esc: esc, api: api, hero: hero };
    start();
})();
