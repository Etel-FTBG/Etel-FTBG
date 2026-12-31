/* ETEL shop app: the kitchen ticket and receipt open ON the page, with Back and Print (additive script).
   Before, they opened in a "new window"; inside the ETEL app that is the same window, so the shop page was written over and Back did nothing.
   Replaces printKitchenTicketWindow from servicegiver.js. The slips themselves are unchanged. */
(function () {
  'use strict';
  if (window.__etelSgTicket || typeof window.kitchenSlipHtml !== 'function') return;
  window.__etelSgTicket = true;
  var SLIP_CSS = 'body{font-family:"Courier New",monospace;margin:0;padding:14px;color:#000;background:#fff}.slip{max-width:300px;margin:0 auto 24px;page-break-after:always}' +
    '.header-logo{display:block;max-width:84px;max-height:84px;margin:0 auto 4px;object-fit:contain}.company-name{text-align:center;font-size:14px;font-weight:900;letter-spacing:2px;text-transform:uppercase}' +
    '.rule-solid{border:0;border-top:3px solid #000;margin:8px 0}.rule-dash{border:0;border-top:2px dashed #000;margin:8px 0}h1{font-size:18px;margin:0 0 2px;text-align:center;letter-spacing:2px;font-weight:900}' +
    '.reprint-stamp{text-align:center;font-size:13px;font-weight:900;border:2px solid #000;padding:3px 0;margin:6px 0}.meta{font-size:13px;font-weight:bold;text-align:center;margin-bottom:4px}' +
    'table{width:100%;border-collapse:collapse}td{padding:5px 2px;vertical-align:top;font-size:19px;font-weight:900;line-height:1.25}.qty{width:44px}' +
    '.line-item{display:flex;align-items:baseline;font-size:15px;font-weight:900;margin:5px 0}.line-item .label{min-width:0}.line-item .leader{flex:1;border-bottom:2px dotted #000;margin:0 5px 3px;min-width:8px}.line-item .price{white-space:nowrap}' +
    '.section-label{font-size:13px;font-weight:bold;text-transform:uppercase}.total{font-size:19px;font-weight:900;text-align:center}.thanks{text-align:center;font-size:13px;font-weight:bold;margin-top:10px}' +
    '.notes{font-size:14px;font-weight:bold;margin-top:6px;padding:6px 7px;border:2px solid #000}.footer{text-align:center;margin-top:10px}.footer-logo{display:block;max-width:26px;max-height:26px;margin:0 auto 3px}.footer-brand{font-size:11px;font-weight:700;color:#444}' +
    '@page{size:80mm auto;margin:4mm}@media print{body{padding:0}.slip{max-width:72mm}}';
  var CSS = '#sg-tk{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;background:#EEF1F8;font-family:Outfit,"Noto Sans Ethiopic",system-ui,sans-serif}' +
    'html body #sg-tk .sg-tk-hd{padding:14px 16px;background:#061230;color:#fff !important;-webkit-text-fill-color:#fff;font-size:18px;font-weight:700;border-bottom:3px solid #F6C22B}' +
    '#sg-tk iframe{flex:1;width:auto;margin:12px;border:1px solid #D5DAE5;border-radius:16px;background:#fff;min-height:0}' +
    'html body #sg-tk .sg-tk-note{margin:0 16px 8px;font-size:14px;line-height:1.4;color:#4A5573 !important;-webkit-text-fill-color:#4A5573;text-align:center}' +
    '#sg-tk .sg-tk-bar{display:flex;gap:10px;padding:10px 12px calc(12px + env(safe-area-inset-bottom,0px));background:#fff;border-top:1px solid #D5DAE5}' +
    'html body #sg-tk .sg-tk-bar button{flex:1;min-height:52px;border-radius:14px;font:700 16px Outfit,"Noto Sans Ethiopic",system-ui,sans-serif;cursor:pointer;color:#061230 !important;-webkit-text-fill-color:#061230}' +
    'html body #sg-tk .sg-tk-back{background:#fff;border:1.5px solid #C5CBDA}html body #sg-tk .sg-tk-print{background:#F6C22B;border:0}';
  function t(k) { return window.escapeHtml(window.sgT(k)); }
  function gone() { var e = document.getElementById('sg-tk'); if (e) e.remove(); }
  window.addEventListener('popstate', gone);   /* the phone's Back button */
  function back() { if (history.state && history.state.sgTicket) history.back(); gone(); }
  window.printKitchenTicketWindow = function (ticket, businessName) {
    if (!document.getElementById('sg-tk-css')) { var st = document.createElement('style'); st.id = 'sg-tk-css'; st.textContent = CSS; document.head.appendChild(st); }
    gone();
    var app = !!window.ReactNativeWebView;
    var el = document.createElement('div'); el.id = 'sg-tk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="sg-tk-hd">' + window.escapeHtml(ticket.order_code || '') + '</div><iframe title="Ticket"></iframe>' +
      (app ? '<p class="sg-tk-note">To print, connect the Bluetooth printer in Settings, or open ETEL Services in Chrome.</p>' : '') +
      '<div class="sg-tk-bar"><button type="button" class="sg-tk-back">' + t('sg_back') + '</button><button type="button" class="sg-tk-print">' + t('sg_print') + '</button></div>';
    document.body.appendChild(el);
    var frame = el.querySelector('iframe');
    frame.srcdoc = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="' + window.escapeHtml(window.location.href.split('#')[0]) + '"><style>' + SLIP_CSS + '</style></head><body>' +
      window.kitchenSlipHtml(ticket, businessName) + window.deliverySlipHtml(ticket, businessName) + '</body></html>';
    el.querySelector('.sg-tk-back').addEventListener('click', back);
    el.querySelector('.sg-tk-print').addEventListener('click', function () {
      if (app) { el.querySelector('.sg-tk-note').scrollIntoView(); return; }
      try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (e) { window.print(); }
    });
    try { if (!(history.state && history.state.sgTicket)) history.pushState({ sgTicket: 1 }, ''); } catch (e) { /* Back button on screen still works */ }
    el.querySelector('.sg-tk-back').focus();
  };
})();
