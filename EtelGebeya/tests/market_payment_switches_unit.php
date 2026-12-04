<?php
/**
 * Market: payment methods are offered only when they can really work.
 *
 * Before: Telebirr and CBE Birr were ON by default with made-up sandbox
 * details, so a buyer could pick CBE Birr and be told to transfer money
 * to the placeholder account 1000123456789; the old admin rows
 * site_telebirr_enabled / site_chapa_enabled / site_cod_enabled were
 * read by nothing; and the server took any method the browser sent.
 *
 * Checks, in two runs of the real app:
 *  A) server settings left at their defaults (as in config/app.php):
 *     Telebirr, CBE Birr and Chapa are greyed out, the footer does not
 *     list them, the placeholder account never appears, and a forged post
 *     choosing CBE Birr is refused (no order);
 *  B) real CBE and Telebirr details set: CBE Birr is offered; Telebirr
 *     stays off because the admin row says 0; Cash on Delivery switched
 *     off in the admin row is greyed out and refused by the server.
 *
 * Run: php EtelGebeya/tests/market_payment_switches_unit.php
 */
require __DIR__ . '/lib/harness.php';

$base = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE user_addresses (id INTEGER PRIMARY KEY, user_id INTEGER, is_default INTEGER);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, total_amount REAL, payment_method TEXT, payment_status TEXT, status TEXT, created_at TEXT);
INSERT INTO users (id,full_name,email,status) VALUES (5,'Buyer One','buyer@example.test','active');
";

/** Sign in, put the iPhone in the cart, open checkout. Returns [cookie, token, checkoutHtml]. */
function eg_to_checkout($port) {
    $c = eg_login_as($port, 5);
    list($st, $html) = eg_get($port, '/product/iphone-x', $c);
    $tok = preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '';
    eg_post($port, '/cart/add', array('_token' => $tok, 'product_id' => 1, 'qty' => 1), $c);
    list($st, $html) = eg_get($port, '/checkout', $c);
    return array($c, $tok, $html);
}
function eg_radio_off($html, $value) {
    return preg_match('#<input type="radio" name="payment"[^>]*value="' . $value . '"[^>]*\sdisabled#s', $html) === 1;
}
function eg_radio_on($html, $value) {
    return strpos($html, 'value="' . $value . '"') !== false && !eg_radio_off($html, $value);
}
function eg_footer_text($html) {
    return eg_text(substr($html, (int)strpos($html, '<footer')));
}
function eg_order_count() {
    return (int)eg_db()->query('SELECT COUNT(*) FROM orders')->fetchColumn();
}

echo "A) Server settings at their defaults (sandbox details)\n";
list($proc, $port) = eg_start($base . "
INSERT INTO settings (key_name,value) VALUES ('site_telebirr_enabled','0'),('site_chapa_enabled','0'),('site_cod_enabled','1');
", array('EG_CBE_ACCOUNT' => '', 'EG_TELEBIRR_SHORT_CODE' => '', 'EG_CHAPA_SECRET' => ''));
list($c, $tok, $html) = eg_to_checkout($port);
eg_ok(strpos($html, 'value="cod"') !== false, 'checkout opens with the payment list');
eg_ok(eg_radio_off($html, 'telebirr'), 'Telebirr is greyed out (no real merchant code)');
eg_ok(eg_radio_off($html, 'cbe'), 'CBE Birr is greyed out (no real account)');
eg_ok(eg_radio_off($html, 'chapa'), 'Chapa is greyed out (no real keys)');
eg_ok(eg_radio_on($html, 'cod'), 'Cash on Delivery is offered');
eg_ok(strpos($html, '1000123456789') === false, 'the placeholder bank account never appears');
$ft = eg_footer_text($html);
eg_ok(strpos($ft, 'Telebirr') === false && strpos($ft, 'CBE Birr') === false && strpos($ft, 'Cards') === false, 'footer lists only methods that work');
list($st, $b, $h) = eg_post($port, '/checkout/place', array('_token' => $tok, 'payment' => 'cbe', 'full_name' => 'Buyer One', 'phone' => '0911000002', 'city' => 'Hawassa', 'address' => 'Piassa'), $c);
eg_ok($st === 302 && substr(eg_location($h), -9) === '/checkout', 'a forged CBE Birr order is sent back to checkout');
list($st, $html) = eg_get($port, '/checkout', $c);
eg_ok(strpos(eg_text($html), 'is not available right now') !== false, 'the buyer is told the method is not available');
eg_ok(eg_order_count() === 0, 'no order is made');
eg_stop($proc);

echo "B) Real CBE and Telebirr details; admin rows switch Telebirr and Cash off\n";
list($proc, $port) = eg_start($base . "
INSERT INTO settings (key_name,value) VALUES ('site_telebirr_enabled','0'),('site_chapa_enabled','0'),('site_cod_enabled','0');
", array('EG_CBE_ACCOUNT' => '1000999888777', 'EG_CBE_ACCOUNT_NAME' => 'Etel Test Account', 'EG_TELEBIRR_SHORT_CODE' => '889900', 'EG_CHAPA_SECRET' => ''));
list($c, $tok, $html) = eg_to_checkout($port);
eg_ok(eg_radio_on($html, 'cbe'), 'CBE Birr is offered once a real account is set');
eg_ok(eg_radio_off($html, 'telebirr'), 'Telebirr stays off: the admin row says 0');
eg_ok(eg_radio_off($html, 'cod'), 'Cash on Delivery is greyed out: the admin row says 0');
$ft = eg_footer_text($html);
eg_ok(strpos($ft, 'CBE Birr') !== false && strpos($ft, 'Telebirr') === false && strpos($ft, 'Cash on Delivery') === false, 'footer follows the same switches');
list($st, $b, $h) = eg_post($port, '/checkout/place', array('_token' => $tok, 'payment' => 'cod', 'full_name' => 'Buyer One', 'phone' => '0911000002', 'city' => 'Hawassa', 'address' => 'Piassa'), $c);
eg_ok($st === 302 && substr(eg_location($h), -9) === '/checkout' && eg_order_count() === 0, 'a Cash on Delivery post is refused while it is off');
list($st, $html) = eg_get($port, '/checkout', $c);
eg_ok(strpos(eg_text($html), 'Cash on Delivery is not available right now') !== false, 'the buyer is told Cash on Delivery is not available');

echo "Admin settings page\n";
eg_db()->exec("INSERT INTO users (id,full_name,email,status) VALUES (9,'Admin User','admin@example.test','active'); INSERT INTO user_roles (user_id,role) VALUES (9,'admin');");
$admin = eg_login_as($port, 9);
list($st, $html) = eg_get($port, '/admin/settings', $admin);
$box = substr($html, (int)strpos($html, 'id="payment-methods"'), 6000);
eg_ok($st === 200 && strpos($html, 'id="payment-methods"') !== false, 'admin settings shows a "Payment methods" box');
eg_ok(preg_match('#CBE Birr</span>\s*<span>\s*<span class="badge badge-active">On#', $box) === 1, 'it says CBE Birr is On');
eg_ok(substr_count(eg_text($box), 'switched off by the old admin switch') === 3, 'it says why the others are Off (old admin switch: Chapa, Telebirr, Cash)');

echo "Success page\n";
$succ = file_get_contents(eg_root() . '/app/Views/storefront/checkout_success.php');
eg_ok(strpos($succ, '1000123456789') === false && strpos($succ, 'ETEL GROUP PLC') === false, 'the success page has no made-up account to fall back on');

eg_done();
