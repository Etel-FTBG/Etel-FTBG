(function () {
  /* page settings come from data attributes on <body> (no inline script) */
  var BODY = document.body;
  var AJAX_URL = BODY.getAttribute('data-ajax');
  var NONCE = BODY.getAttribute('data-nonce');
  var TOKEN = BODY.getAttribute('data-token');
  var FONTS_CSS = BODY.getAttribute('data-fonts');
  window.ETELID_NFC_EM = { ajax: AJAX_URL, token: TOKEN, nonce: NONCE };
  var stage = '';
  var actionToken = '';

  function showStep(id) {
    var steps = document.querySelectorAll('.nfc-step');
    for (var i = 0; i < steps.length; i++) steps[i].classList.remove('active');
    document.getElementById(id).classList.add('active');
  }

  var cardFlipped = false;
  window.nfcFlipCard = function () {
    cardFlipped = !cardFlipped;
    var wrap = document.getElementById('nfc-card-3d');
    if (wrap) wrap.classList.toggle('flipped', cardFlipped);
    var lbl = document.getElementById('nfc-card-side-lbl');
    if (lbl) lbl.textContent = cardFlipped ? 'BACK SIDE' : 'FRONT SIDE';
  };

  function showToast(text) {
    var el = document.getElementById('nfc-toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showToast('Copied to clipboard'); })
        .catch(function () { legacyCopy(text); });
    } else {
      legacyCopy(text);
    }
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { document.execCommand('copy'); showToast('Copied to clipboard'); }
    catch (e) { showToast('Could not copy - long-press to select'); }
    document.body.removeChild(ta);
  }

  // The card owner's own social/bank accounts (added from their
  // portal). A social item opens the profile in a new tab; a bank
  // item copies the account number so the scanner can paste it
  // straight into their banking/mobile-money app - no retyping.
  function renderLinks(links) {
    var section = document.getElementById('nfc-links-section');
    var grid = document.getElementById('nfc-links-grid');
    if (!section || !grid) return;
    grid.innerHTML = '';
    if (!links.length) { section.style.display = 'none'; return; }
    section.style.display = 'block';

    links.forEach(function (l) {
      var item = document.createElement('div');
      item.className = 'nfc-link-item';

      var badge = document.createElement('div');
      badge.className = 'nfc-link-badge';
      if (l.logo) {
        badge.style.background = '#fff';
        var img = document.createElement('img');
        img.src = l.logo;
        img.alt = '';
        img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%;';
        badge.appendChild(img);
      } else {
        badge.style.background = l.color || '#A07820';
        badge.textContent = l.mono || '?';
      }
      item.appendChild(badge);

      var label = document.createElement('div');
      label.className = 'nfc-link-label';
      label.textContent = l.label || '';
      item.appendChild(label);

      var sub = document.createElement('div');
      sub.className = 'nfc-link-sub';
      sub.textContent = l.link_type === 'bank' ? 'Tap to copy' : 'Tap to open';
      item.appendChild(sub);

      item.addEventListener('click', function () {
        if (l.link_type === 'bank') {
          copyText(l.account_value);
        } else if (l.open_url) {
          window.open(l.open_url, '_blank', 'noopener');
        } else {
          copyText(l.account_value);
        }
      });

      grid.appendChild(item);
    });
  }

  // Hides the service rows the signed-in scanner doesn't hold the
  // role for, so the menu shows only what THEY can actually use
  // instead of all 8 actions to every visitor. capabilities is
  // {stage: true|false}; a stage missing from it (an older backend,
  // or a lookup that failed) stays visible rather than vanishing, so
  // this can never silently hide a real action from someone entitled
  // to it.
  function applyCapabilities(capabilities) {
    var rows = document.querySelectorAll('#nfc-step-menu .nfc-btn');
    var visibleCount = 0;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var stg = row.getAttribute('data-stage');
      var allowed = !Object.prototype.hasOwnProperty.call(capabilities, stg) || capabilities[stg];
      row.style.display = allowed ? '' : 'none';
      if (allowed) visibleCount++;
    }
    document.getElementById('nfc-menu-empty').style.display = visibleCount ? 'none' : 'block';
  }

  function post(action, data) {
    var body = 'action=' + encodeURIComponent(action) + '&nonce=' + encodeURIComponent(NONCE);
    for (var k in data) {
      if (Object.prototype.hasOwnProperty.call(data, k)) {
        body += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(data[k]);
      }
    }
    return fetch(AJAX_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    }).then(function (r) { return r.json(); });
  }

  // Reused for every action after the reveal gate below - the scanning
  // person's identity/password only needs to be typed once per visit.
  var gateIdent = '', gatePass = '';

  document.getElementById('nfc-gate-submit').addEventListener('click', function () {
    var ident = document.getElementById('nfc-gate-ident').value.trim();
    var pass = document.getElementById('nfc-gate-pass').value;
    var msg = document.getElementById('nfc-gate-msg');
    msg.className = 'nfc-msg';
    msg.textContent = '';
    if (!ident || !pass) { msg.className = 'nfc-msg error'; msg.textContent = 'Enter your phone/Etel-ID and password.'; return; }

    this.disabled = true;
    var self = this;
    post('etelid_nfc_reveal', { token: TOKEN, identifier: ident, password: pass })
      .then(function (res) {
        self.disabled = false;
        if (!res.success) {
          msg.className = 'nfc-msg error';
          msg.textContent = res.data && res.data.message ? res.data.message : 'Could not continue.';
          return;
        }
        gateIdent = ident;
        gatePass = pass;

        var d = res.data;
        document.title = d.name + ' - EtelID';

        if (d.card_front_html) document.getElementById('nfc-card-front').innerHTML = d.card_front_html;
        if (d.card_back_html) document.getElementById('nfc-card-back').innerHTML = d.card_back_html;

        renderLinks(d.links || []);
        applyCapabilities(d.capabilities || {});
        if (d.is_owner && window.ETELID_NFC_OWNER) window.ETELID_NFC_OWNER.show(ident, pass);

        document.getElementById('nfc-step-gate').classList.remove('active');
        document.getElementById('nfc-revealed').style.display = 'block';
        showStep('nfc-step-menu');
      })
      .catch(function () {
        self.disabled = false;
        msg.className = 'nfc-msg error';
        msg.textContent = 'Network error, please try again.';
      });
  });

  var backs = document.querySelectorAll('.nfc-back');
  for (var b = 0; b < backs.length; b++) {
    backs[b].addEventListener('click', function () {
      document.getElementById('nfc-charge-amount').value = '';
      document.getElementById('nfc-charge-note').value = '';
      document.getElementById('nfc-charge-amount-msg').textContent = '';
      document.getElementById('nfc-cardholder-pay-ident').value = '';
      document.getElementById('nfc-cardholder-pay-pass').value = '';
      document.getElementById('nfc-cardholder-pay-walletpin').value = '';
      document.getElementById('nfc-charge-pin').value = '';
      document.getElementById('nfc-cardholder-pay-msg').textContent = '';
      showStep('nfc-step-menu');
    });
  }

  var menuBtns = document.querySelectorAll('#nfc-step-menu .nfc-btn');
  for (var m = 0; m < menuBtns.length; m++) {
    menuBtns[m].addEventListener('click', function () {
      stage = this.getAttribute('data-stage');
      // Both EtelPay stages need an amount first. Every stage's own
      // identity/authorization now comes from the reveal-gate login
      // above (reused via gateIdent/gatePass in startFlow()) - no
      // separate per-action login step anymore.
      var etelpayStages = (stage === 'etelpay_payout' || stage === 'etelpay_cardholder_pay');
      if (etelpayStages) {
        document.getElementById('nfc-charge-pin-wrap').style.display = (stage === 'etelpay_payout') ? 'block' : 'none';
        showStep('nfc-step-charge-amount');
      } else {
        startFlow({});
      }
    });
  }

  var chargeAmount = 0, chargeNote = '';
  document.getElementById('nfc-charge-amount-next').addEventListener('click', function () {
    var amtEl = document.getElementById('nfc-charge-amount');
    var msg = document.getElementById('nfc-charge-amount-msg');
    var amt = parseFloat(amtEl.value);
    if (!amt || amt <= 0) { msg.className = 'nfc-msg error'; msg.textContent = 'Enter an amount greater than zero.'; return; }
    chargeAmount = amt;
    chargeNote = document.getElementById('nfc-charge-note').value.trim();
    var extra = { amount: chargeAmount, note: chargeNote };
    if (stage === 'etelpay_payout') {
      var pinEl = document.getElementById('nfc-charge-pin');
      if (!pinEl.value) { msg.className = 'nfc-msg error'; msg.textContent = 'Enter your EtelPay wallet PIN.'; return; }
      extra.payer_pin = pinEl.value;
      pinEl.value = '';
    }
    msg.className = 'nfc-msg';
    msg.textContent = '';
    startFlow(extra);
  });

  function startFlow(extra) {
    var doneMsg = document.getElementById('nfc-done-msg');
    doneMsg.className = 'nfc-msg nfc-msg-loading';
    doneMsg.innerHTML = '<span class="nfc-spinner" aria-hidden="true"></span>Please wait...';
    showStep('nfc-step-done');

    var postData = { token: TOKEN, stage: stage, identifier: gateIdent, password: gatePass };
    for (var k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) postData[k] = extra[k]; }

    post('etelid_nfc_start', postData)
      .then(function (res) {
        if (!res.success) {
          doneMsg.className = 'nfc-msg error';
          doneMsg.textContent = res.data && res.data.message ? res.data.message : 'Could not continue.';
          return;
        }
        if (res.data.ride_started) {
          doneMsg.className = 'nfc-msg ok';
          doneMsg.textContent = res.data.message || 'Trip started.';
          return;
        }

        if (res.data.driver_status) {
          renderDriverStatus(res.data.driver_status);
          return;
        }

        if (res.data.payout_done) {
          doneMsg.className = 'nfc-msg ok';
          doneMsg.textContent = res.data.message || 'Payment sent.';
          return;
        }

        if (res.data.madeya_register_done) {
          doneMsg.className = 'nfc-msg ok';
          doneMsg.textContent = res.data.message || 'Registered in queue.';
          return;
        }

        if (res.data.station_pending) {
          actionToken = res.data.action_token;
          document.getElementById('nfc-madeya-station-hint').textContent =
            'Registering ' + res.data.driver_name + '. Pick which station:';
          document.getElementById('nfc-madeya-station-msg').textContent = '';
          var stationList = document.getElementById('nfc-madeya-station-list');
          stationList.innerHTML = '';
          var stations = res.data.stations || [];
          if (!stations.length) {
            var noStations = document.createElement('p');
            noStations.className = 'nfc-msg error';
            noStations.textContent = 'No active stations found.';
            stationList.appendChild(noStations);
          } else {
            stations.forEach(function (s) {
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'nfc-order';
              btn.textContent = s.station_name;
              btn.addEventListener('click', function () { confirmMadeyaStation(s.id); });
              stationList.appendChild(btn);
            });
          }
          showStep('nfc-step-madeya-station');
          return;
        }

        if (res.data.cardholder_pay_pending) {
          actionToken = res.data.action_token;
          document.getElementById('nfc-cardholder-pay-pin-hint').textContent =
            'Charging ' + res.data.payer_name + ' ' + res.data.amount + ' ETB. Hand the device to the cardholder.';
          document.getElementById('nfc-cardholder-pay-msg').textContent = '';
          document.getElementById('nfc-cardholder-pay-ident').value = '';
          document.getElementById('nfc-cardholder-pay-pass').value = '';
          showStep('nfc-step-cardholder-pay-pin');
          return;
        }

        actionToken = res.data.action_token;
        var orders = res.data.orders || [];
        var list = document.getElementById('nfc-order-list');
        list.innerHTML = '';
        if (!orders.length) {
          var p = document.createElement('p');
          p.className = 'nfc-msg';
          p.textContent = 'No matching active orders found for this courier.';
          list.appendChild(p);
        } else {
          orders.forEach(function (o) {
            var el = document.createElement('button');
            el.type = 'button';
            el.className = 'nfc-order';
            var label = o.order_code || ('#' + o.id);
            if (o.from_zone || o.to_zone) {
              label += '  -  ' + o.from_zone + ' to ' + o.to_zone;
            } else if (o.vendor_name || o.amount) {
              label += '  -  ' + (o.vendor_name || '') + (o.amount ? '  (' + o.amount + ' ' + (o.currency || 'ETB') + ')' : '');
            }
            el.textContent = label;
            el.addEventListener('click', function () { confirmOrder(o.id); });
            list.appendChild(el);
          });
        }
        showStep('nfc-step-orders');
      })
      .catch(function () {
        doneMsg.className = 'nfc-msg error';
        doneMsg.textContent = 'Network error, please try again.';
      });
  }

  function renderDriverStatus(d) {
    var doneMsg = document.getElementById('nfc-done-msg');
    doneMsg.className = 'nfc-msg';
    doneMsg.innerHTML = '';

    if (!d.is_driver) {
      doneMsg.textContent = 'This card is not linked to a driver account.';
      return;
    }

    var wrap = document.createElement('div');

    // Print-style receipt built entirely client-side from data the
    // bridge already returned - EtelTaxi has no uploaded receipt photo
    // for association dues (drivers submit a bank/Telebirr reference
    // number, an admin verifies it - see ServiceController.php's
    // last_payment), so this constructs a real text receipt on the fly
    // instead of linking to an image that doesn't exist.
    function buildReceiptUrl(title, rows, badgeText, badgeKind) {
      // Branded receipt (navy and gold, flat) - same look as the card pages,
      // not a bare unstyled table - this is handed to a traffic
      // officer or kept by the driver as a real record.
      var badgeColors = {
        ok:  ['#E5F5EE', '#0F7552', '#0F7552'],
        bad: ['#FDECEC', '#B3261E', '#B3261E'],
        warn:['#FDF3D3', '#8A6100', '#B8860B']
      };
      var bc = badgeColors[badgeKind] || badgeColors.warn;
      var badgeHtml = badgeText
        ? '<div style="display:inline-block;padding:8px 20px;border-radius:30px;background:' + bc[0] + ';color:' + bc[1] + ';border:1px solid ' + bc[2] + ';font-weight:800;font-size:14px;letter-spacing:.4px;text-transform:uppercase;margin-bottom:22px">' + badgeText + '</div>'
        : '';
      var html = '<!DOCTYPE html><html><head><meta charset="utf-8">'
        + '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
        + '<title>' + title + ' Receipt</title>'
        + '<link rel="stylesheet" href="' + FONTS_CSS + '">'
        + '<style>'
        + '*{box-sizing:border-box;margin:0;padding:0}'
        + 'body{font-family:"Outfit",system-ui,sans-serif;background:#F4F6FA;min-height:100vh;padding:36px 18px;color:#061230}'
        + '.receipt{max-width:560px;margin:0 auto;background:#fff;border:1px solid #D5DAE5;border-radius:20px;overflow:hidden}'
        + '.bar{height:6px;background:#061230}'
        + '.body{padding:36px 28px 28px;text-align:center}'
        + '.mark{font-weight:700;font-size:13px;letter-spacing:3px;color:#8A6100;text-transform:uppercase;margin-bottom:6px}'
        + 'h1{font-weight:700;font-size:26px;color:#061230;margin-bottom:20px}'
        + 'table{width:100%;border-collapse:collapse;text-align:left}'
        + 'td{padding:14px 4px;border-bottom:1px solid #D5DAE5;font-size:15px}'
        + 'td:first-child{color:#4A5573;font-weight:600;width:42%}'
        + 'td:last-child{font-weight:700;text-align:right}'
        + 'tr:last-child td{border-bottom:none}'
        + '.foot{padding:16px 28px 24px;text-align:center;font-size:13px;color:#4A5573;border-top:1px solid #D5DAE5}'
        + '.foot strong{color:#8A6100}'
        + '</style></head><body>'
        + '<div class="receipt"><div class="bar"></div><div class="body">'
        + '<div class="mark">ETEL GROUP &middot; OFFICIAL RECEIPT</div>'
        + '<h1>' + title + '</h1>'
        + badgeHtml
        + '<table>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + (r[1] || '&mdash;') + '</td></tr>'; }).join('') + '</table>'
        + '</div><div class="foot">ethelmarket.com &middot; Printed <strong>' + new Date().toLocaleString() + '</strong></div></div>'
        + '</body></html>';
      // A blob: URL, not data: - Chrome blocks top-level/new-tab
      // navigation to data: URLs as an anti-phishing measure, which on
      // some builds tears down the whole tab/browser instead of just
      // failing quietly. blob: URLs open normally.
      var blob = new Blob([html], { type: 'text/html' });
      return URL.createObjectURL(blob);
    }

    if (d.license_photo_url) {
      row('License Photo', 'On file', null, d.license_photo_url, 'View license');
    }

    function row(label, valueText, badgeClass, receiptUrl, receiptLabel) {
      var r = document.createElement('div');
      r.className = 'nfc-driver-row';
      var l = document.createElement('span');
      l.textContent = label;
      var v = document.createElement('span');
      if (badgeClass) v.className = badgeClass;
      v.textContent = valueText;
      r.appendChild(l);
      r.appendChild(v);
      wrap.appendChild(r);
      if (receiptUrl) {
        var link = document.createElement('a');
        link.href = receiptUrl;
        link.target = '_blank';
        link.rel = 'noopener';
        link.className = 'nfc-receipt-link';
        link.textContent = receiptLabel || 'View receipt';
        wrap.appendChild(link);
      }
    }

    row('Vehicle', (d.vehicle_type || '') + (d.vehicle_plate ? ' - ' + d.vehicle_plate : ''));
    if (d.license_name || d.license_masked) {
      row('License', [d.license_name, d.license_masked].filter(Boolean).join(' '));
    }
    row('Identity', d.identity_match ? d.identity_match.charAt(0).toUpperCase() + d.identity_match.slice(1) : 'Unverified',
      'nfc-badge-' + (d.identity_match || 'unverified'));

    // Association dues - live from EtelTaxi's own database, not a
    // Delivery-side field, so this can also legitimately say
    // "unavailable" (EtelTaxi unreachable) or "not registered" (this
    // driver has no EtelTaxi account at all), not just paid/unpaid.
    var a = d.association || {};
    var assocText, assocClass;
    if (a.status === 'active') { assocText = 'Paid / Active'; assocClass = 'nfc-badge-ok'; }
    else if (a.status === 'grace_period') { assocText = 'Due (grace period until ' + (a.window_end || '?') + ')'; assocClass = 'nfc-badge-unverified'; }
    else if (a.status === 'overdue') { assocText = 'OVERDUE' + (a.penalty_owed ? ' - ETB ' + parseFloat(a.penalty_owed).toFixed(2) + ' penalty' : ''); assocClass = 'nfc-badge-bad'; }
    else if (a.status === 'not_registered') { assocText = 'Not registered with EtelTaxi'; assocClass = 'nfc-badge-unverified'; }
    else { assocText = 'Unavailable'; assocClass = 'nfc-badge-unverified'; }
    var assocReceiptUrl = null;
    if (a.last_payment) {
      var lp = a.last_payment;
      var badgeKind = a.status === 'active' ? 'ok' : (a.status === 'overdue' ? 'bad' : 'warn');
      assocReceiptUrl = buildReceiptUrl('Association Due', [
        ['Association', (a.association ? (a.association.name_en || a.association.name_am) : null)],
        ['Period', lp.period_month],
        ['Amount', 'ETB ' + parseFloat(lp.amount || 0).toFixed(2) + (lp.penalty_amount > 0 ? ' + ETB ' + parseFloat(lp.penalty_amount).toFixed(2) + ' penalty' : '')],
        ['Method', lp.payment_method],
        ['Reference', lp.reference_number],
        ['Verified', lp.verified_at],
      ], assocText, badgeKind);
    }
    row('Association Due', assocText, assocClass, assocReceiptUrl);

    // EtelPay wallet - live from EtelPay's own database, same pattern
    // as Association Due. Deliberately shows status only, never a
    // balance (see etelpay_bridge.php's own comment on why) - this is
    // an identity/compliance check, not a financial one.
    var w = d.wallet || {};
    var walletText, walletClass;
    if (w.status === 'active') { walletText = w.kyc_status === 'verified' ? 'Active - KYC Verified' : 'Active - KYC Pending'; walletClass = w.kyc_status === 'verified' ? 'nfc-badge-ok' : 'nfc-badge-unverified'; }
    else if (w.status === 'not_registered') { walletText = 'No EtelPay wallet'; walletClass = 'nfc-badge-unverified'; }
    else if (w.status === 'unavailable') { walletText = 'Unavailable'; walletClass = 'nfc-badge-unverified'; }
    else { walletText = w.status ? w.status.charAt(0).toUpperCase() + w.status.slice(1) : 'Unavailable'; walletClass = 'nfc-badge-bad'; }
    row('EtelPay Wallet', walletText, walletClass);

    function docRow(label, doc) {
      doc = doc || {};
      var text, cls;
      if (doc.status === 'valid') { text = 'Valid until ' + doc.expiry_date; cls = 'nfc-badge-ok'; }
      else if (doc.status === 'expired') { text = 'EXPIRED (' + doc.expiry_date + ')'; cls = 'nfc-badge-bad'; }
      else { text = 'Not on file'; cls = 'nfc-badge-unverified'; }
      row(label, text, cls, doc.receipt_url);
    }
    docRow('Insurance', d.insurance);
    docRow('Technical Inspection', d.technical_inspection);
    docRow('Road Fund', d.road_fund);

    doneMsg.appendChild(wrap);
  }

  function confirmOrder(orderId) {
    post('etelid_nfc_confirm', { action_token: actionToken, order_id: orderId })
      .then(function (res) {
        var doneMsg = document.getElementById('nfc-done-msg');
        if (res.success) {
          doneMsg.className = 'nfc-msg ok';
          doneMsg.textContent = res.data && res.data.message ? res.data.message : 'Confirmed.';
        } else {
          doneMsg.className = 'nfc-msg error';
          doneMsg.textContent = res.data && res.data.message ? res.data.message : 'Could not confirm.';
        }
        showStep('nfc-step-done');
      })
      .catch(function () {
        var doneMsg = document.getElementById('nfc-done-msg');
        doneMsg.className = 'nfc-msg error';
        doneMsg.textContent = 'Network error, please try again.';
        showStep('nfc-step-done');
      });
  }

  function confirmMadeyaStation(stationId) {
    post('etelid_nfc_madeya_station_confirm', { action_token: actionToken, station_id: stationId })
      .then(function (res) {
        var doneMsg = document.getElementById('nfc-done-msg');
        if (res.success) {
          doneMsg.className = 'nfc-msg ok';
          doneMsg.textContent = res.data && res.data.message ? res.data.message : 'Registered in queue.';
        } else {
          doneMsg.className = 'nfc-msg error';
          doneMsg.textContent = res.data && res.data.message ? res.data.message : 'Could not register.';
        }
        showStep('nfc-step-done');
      })
      .catch(function () {
        var doneMsg = document.getElementById('nfc-done-msg');
        doneMsg.className = 'nfc-msg error';
        doneMsg.textContent = 'Network error, please try again.';
        showStep('nfc-step-done');
      });
  }

  document.getElementById('nfc-cardholder-pay-submit').addEventListener('click', function () {
    var ident = document.getElementById('nfc-cardholder-pay-ident').value.trim();
    var pass = document.getElementById('nfc-cardholder-pay-pass').value;
    var walletPin = document.getElementById('nfc-cardholder-pay-walletpin').value;
    var msg = document.getElementById('nfc-cardholder-pay-msg');
    msg.className = 'nfc-msg';
    msg.textContent = '';
    if (!ident || !pass) { msg.className = 'nfc-msg error'; msg.textContent = 'Enter your phone/Etel-ID and password.'; return; }
    if (!walletPin) { msg.className = 'nfc-msg error'; msg.textContent = 'Enter your EtelPay wallet PIN.'; return; }

    this.disabled = true;
    var self = this;
    post('etelid_nfc_cardholder_pay_confirm', { action_token: actionToken, payer_identifier: ident, payer_password: pass, payer_pin: walletPin })
      .then(function (res) {
        self.disabled = false;
        document.getElementById('nfc-cardholder-pay-walletpin').value = '';
        var doneMsg = document.getElementById('nfc-done-msg');
        if (res.success) {
          doneMsg.className = 'nfc-msg ok';
          doneMsg.textContent = res.data && res.data.message ? res.data.message : 'Payment sent.';
        } else {
          doneMsg.className = 'nfc-msg error';
          doneMsg.textContent = res.data && res.data.message ? res.data.message : 'Payment failed.';
        }
        showStep('nfc-step-done');
      })
      .catch(function () {
        self.disabled = false;
        var doneMsg = document.getElementById('nfc-done-msg');
        doneMsg.className = 'nfc-msg error';
        doneMsg.textContent = 'Network error, please try again.';
        showStep('nfc-step-done');
      });
  });

  var scene = document.getElementById('nfc-card-scene');
  if (scene) scene.addEventListener('click', window.nfcFlipCard);
  var flipBtn = document.getElementById('nfc-flip-btn');
  if (flipBtn) flipBtn.addEventListener('click', function (e) { e.stopPropagation(); window.nfcFlipCard(); });
})();
