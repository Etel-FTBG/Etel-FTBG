<?php
/**
 * Market: admin "Mark as verified" for shops.
 *
 * The seller page shows "Verified seller" only when sellers.verified_at
 * is set, but nothing in the app could set it. This checks:
 *  - the admin shops list shows who is verified and offers the button
 *    only for active shops;
 *  - an admin can mark a shop verified and take it back; the public
 *    shop page follows;
 *  - guests, ordinary users, posts without the form token and pending
 *    shops change nothing.
 *
 * Run: php EtelGebeya/tests/market_admin_verify_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, total_amount REAL, payment_method TEXT, payment_status TEXT, status TEXT, created_at TEXT);
INSERT INTO users (id,full_name,email,status) VALUES (2,'Second Owner','two@example.test','active'),(3,'Pending Owner','three@example.test','active'),(8,'Plain User','plain@example.test','active'),(9,'Admin User','admin@example.test','active');
INSERT INTO user_roles (user_id,role) VALUES (2,'vendor'),(8,'customer'),(9,'admin');
INSERT INTO sellers (id,user_id,store_name,store_slug,city,status,created_at) VALUES (2,2,'Unchecked Shop','unchecked-shop','Adama','active','2026-10-02 10:00:00');
INSERT INTO sellers (id,user_id,store_name,store_slug,city,status,created_at) VALUES (3,3,'Waiting Shop','waiting-shop','Hawassa','pending','2026-11-02 10:00:00');
";
list($proc, $port) = eg_start($seed, array('APP_DEBUG' => getenv('EG_DEBUG') ? 'true' : 'false'));

function eg_verified_at($id) {
    return eg_db()->query('SELECT verified_at FROM sellers WHERE id=' . (int)$id)->fetchColumn();
}
function eg_form_token($html) {
    return preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '';
}

echo "Who may verify\n";
list($st, $b, $h) = eg_post($port, '/admin/vendors/2/verify', array('action' => 'verify'));
eg_ok($st === 302 && eg_verified_at(2) === null, 'a guest is sent away and nothing changes');
$plain = eg_login_as($port, 8);
list($st, $html) = eg_get($port, '/', $plain);
list($st, $b, $h) = eg_post($port, '/admin/vendors/2/verify', array('action' => 'verify', '_token' => eg_form_token($html)), $plain);
eg_ok($st === 302 && eg_verified_at(2) === null, 'an ordinary user is sent away and nothing changes');

echo "Admin shops list\n";
$admin = eg_login_as($port, 9);
list($st, $html) = eg_get($port, '/admin/vendors', $admin);
eg_ok($st === 200, '/admin/vendors opens for an admin (200)');
eg_ok(strpos($html, '/admin/vendors/2/verify"') !== false, 'an active, unchecked shop has a "Mark as verified" button');
eg_ok(strpos($html, '/admin/vendors/3/verify"') === false, 'a pending shop has no verify button');
eg_ok(strpos(eg_text($html), 'Verified since Jan 2026') !== false, 'a verified shop shows since when');
eg_ok(strpos($html, 'name="action" value="unverify"') !== false, 'a verified shop can have it taken back');
$token = eg_form_token($html);

echo "Marking and taking back\n";
list($st, $b, $h) = eg_post($port, '/admin/vendors/2/verify', array('action' => 'verify'), $admin);
eg_ok(eg_verified_at(2) === null, 'no form token: nothing changes');
list($st, $b, $h) = eg_post($port, '/admin/vendors/3/verify', array('action' => 'verify', '_token' => $token), $admin);
eg_ok(eg_verified_at(3) === null, 'a pending shop cannot be verified');
list($st, $b, $h) = eg_post($port, '/admin/vendors/2/verify', array('action' => 'verify', '_token' => $token), $admin);
eg_ok($st === 302 && substr(eg_location($h), -14) === '/admin/vendors', 'verify: back to the shops list');
eg_ok(is_string(eg_verified_at(2)) && strlen((string)eg_verified_at(2)) >= 10, 'verify: the date is saved');
list($st, $html) = eg_get($port, '/vendor/unchecked-shop');
eg_ok(strpos(eg_text($html), 'Verified seller') !== false, 'the public shop page now says "Verified seller"');
list($st, $html) = eg_get($port, '/admin/vendors', $admin);
eg_ok(strpos(eg_text($html), 'marked as verified') !== false, 'the admin sees a confirmation');

list($st, $b, $h) = eg_post($port, '/admin/vendors/2/verify', array('action' => 'unverify', '_token' => $token), $admin);
eg_ok(eg_verified_at(2) === null, 'take back: the date is cleared');
list($st, $html) = eg_get($port, '/vendor/unchecked-shop');
eg_ok(strpos(eg_text($html), 'Verified seller') === false, 'the public shop page no longer says "Verified seller"');

eg_done();
