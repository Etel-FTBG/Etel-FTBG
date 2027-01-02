/* ETEL - Checkout: the bank receipt is looked up as soon as the customer sends it (api/controllers/CustomerReceiptController.php).
   Additive script, loaded after js/customer.js and js/customer-package.js; it covers the cart checkout and "Send a package".
   It asks the customer for the receipt link, and after confirm_bank_payment it asks the server to check it. Nothing here marks anything paid. */
(function () {
    'use strict';
    if (window.PkgReceipt || !window.api) return;
    window.PkgReceipt = true;
    ETEL_I18N.register('customer-receipt', {
        en: { rcp_ph: 'Paste the receipt link, or type the reference number', rcp_cbe: 'CBE: paste the receipt link from the CBE app. We can check it at once.',
            rcp_ok: 'The bank confirms your receipt. We will confirm your order soon.', pkg_bank_ref: 'Receipt link or reference number' },
        am: { rcp_ph: 'የደረሰኙን ሊንክ ይለጥፉ፣ ወይም የማረጋገጫ ቁጥሩን ይጻፉ', rcp_cbe: 'ንግድ ባንክ፡ ከ CBE መተግበሪያ የደረሰኙን ሊንክ ይለጥፉ። ወዲያውኑ ማረጋገጥ እንችላለን።',
            rcp_ok: 'ባንኩ ደረሰኝዎን አረጋግጧል። ትዕዛዝዎን በቅርቡ እናረጋግጣለን።', pkg_bank_ref: 'የደረሰኝ ሊንክ ወይም የማረጋገጫ ቁጥር' }
    });
    function T(k) { return ETEL_I18N.t(k); }

    var send = window.api;
    window.api = function (action) {
        var p = send.apply(this, arguments);
        if (action === 'confirm_bank_payment') {
            p.then(function (r) {
                if (!r || !r.success || !r.data || !r.data.payment_id) return;
                // not awaited by the checkout: the order is already placed, a slow bank must not hold the customer
                send('customer_receipt_check', { payment_id: r.data.payment_id }).then(function (c) {
                    if (c && c.success && c.data && c.data.result === 'confirmed' && window.showToast) window.showToast(T('rcp_ok'));
                });
            });
        }
        return p;
    };

    // the cart checkout's reference box (drawn by js/customer.js): say what to paste
    function hint(method) {
        var box = document.getElementById('bank-ref');
        if (!box) return;
        box.setAttribute('placeholder', T('rcp_ph'));
        var tip = document.getElementById('bank-ref-tip');
        if (!tip) {
            tip = document.createElement('p');
            tip.id = 'bank-ref-tip';
            tip.style.cssText = 'font-size:13px;margin:6px 0 0';
            box.parentNode.appendChild(tip);
        }
        tip.textContent = method === 'cbe' ? T('rcp_cbe') : '';
    }
    var form = window.updateBankForm;
    if (form) {
        window.updateBankForm = function (method) {
            var out = form.apply(this, arguments);
            hint(method);
            return out;
        };
    }
})();
