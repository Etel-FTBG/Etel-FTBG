/* Owner screen for digital agreements: switch each one on, set the values, edit the text, see who signed and print any copy. */
(function () {
    'use strict';
    var A = window.EtelAgreement, esc = A.esc, D = null;
    var NUM = [['notice_days', 'Days of notice to end'], ['settle_days', 'Business days to settle money'], ['change_days', 'Days of notice before a change'], ['cash_hours', 'Hours for a courier to hand in cash'], ['payout_schedule', 'When payouts are made'], ['shop_commission', 'Shop commission %']];
    function view(note) {
        var v = D.values;
        A.show(A.hero('AGREEMENTS - ADMIN') +
            '<div class="card"><h2>Values used in the texts</h2><p class="note">Platform fee, launch rates, debt limit, courier share, cancel fee and agent fees are read from your live settings.</p>' +
            NUM.map(function (n) { return '<label>' + n[1] + '</label><input type="text" data-val="' + n[0] + '" value="' + esc(v[n[0]]) + '">'; }).join('') + '</div>' +
            D.docs.map(function (d) {
                return '<div class="card"><label class="check"><input type="checkbox" data-on="' + d.key + '"' + (d.on ? ' checked' : '') + '><span><b>' + esc(d.label) + '</b> - open for signing</span></label>' +
                    '<details><summary>Edit the text</summary><textarea rows="16" data-text="' + d.key + '">' + esc(d.text) + '</textarea></details></div>';
            }).join('') +
            '<div class="msg" role="status">' + esc(note || '') + '</div><div class="row"><button type="button" class="btn main" id="agrSave">Save</button><a class="btn" href="admin.html">Back to Admin</a></div>' +
            '<div class="card"><h2>Signed (' + D.signed.length + ')</h2>' + (D.signed.map(function (s) {
                return '<div class="item"><span>' + esc(s.name || 'Deleted account') + ' - ' + esc(s.role_key.replace('_', ' ')) + ' - ' + esc(s.signed_at.slice(0, 10)) + '</span><button type="button" class="btn" data-adm="' + s.id + '">View</button></div>';
            }).join('') || '<p class="note">Nobody has signed yet.</p>') + '</div>');
    }
    function load(note) {
        A.api('admin_agreement_get', {}).then(function (d) { D = d; view(note); })
            .catch(function (e) { A.show(A.hero('AGREEMENTS - ADMIN') + '<div class="card"><p class="msg">' + esc(e.message) + '</p><a class="btn" href="admin-login.html">Admin sign in</a></div>'); });
    }
    function save(btn) {
        var on = {}, values = {}, texts = {};
        document.querySelectorAll('[data-on]').forEach(function (e) { on[e.getAttribute('data-on')] = e.checked ? 1 : 0; });
        document.querySelectorAll('[data-val]').forEach(function (e) { values[e.getAttribute('data-val')] = e.value.trim(); });
        document.querySelectorAll('[data-text]').forEach(function (e) { texts[e.getAttribute('data-text')] = e.value; });
        btn.disabled = true;
        A.api('admin_agreement_save', { on: on, values: values, texts: texts }).then(function () { load('Saved.'); })
            .catch(function (e) { btn.disabled = false; document.querySelector('.msg').textContent = e.message; });
    }
    document.getElementById('agr').addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.id === 'agrSave') save(b); else if (b.hasAttribute('data-adm')) A.copy(b.getAttribute('data-adm'), true);
    });
    load();
})();
