<?php
/**
 * Market: sellers are asked to set a real pickup point (map pin).
 *
 * Before: the profile checklist ticked "Pickup location" as soon as the
 * address TEXT was filled, even with no map pin, and nothing on the
 * seller dashboard asked for one. On live, 0 of 3 sellers have a pin, so
 * every order falls back to the flat delivery fee and a courier could not
 * find the shop.
 *
 * Checks: the checklist ticks pickup only with a pin (latitude and
 * longitude); the settings section can be linked (#pickup); the seller
 * dashboard shows a reminder with a link when there is no pin and none
 * when there is; the live checklist script follows the pin; the map
 * picker tells the page when it sets a value; texts exist in en and am.
 *
 * Run: php EtelGebeya/tests/market_seller_pickup_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
INSERT INTO user_roles (user_id,role) VALUES (1,'vendor'),(2,'vendor'),(3,'vendor');
INSERT INTO users (id,full_name,email,status) VALUES (2,'Pinned Owner','pinned@example.test','active'),(3,'Text Owner','text@example.test','active');
INSERT INTO sellers (id,user_id,store_name,store_slug,phone,city,status,created_at,pickup_lat,pickup_lng,pickup_address) VALUES
 (2,2,'Pinned Shop','pinned-shop','0911000002','Hawassa','active','2026-10-02 10:00:00',7.0621,38.4763,'Piassa, Hawassa'),
 (3,3,'Text Shop','text-shop','0911000003','Hawassa','active','2026-10-03 10:00:00',NULL,NULL,'Near the big market');
UPDATE sellers SET pickup_lat=NULL, pickup_lng=NULL, pickup_address=NULL WHERE id=1;
";
list($proc, $port) = eg_start($seed);

function eg_pickup_item($html) {
    return preg_match('#<li data-field="pickup_address" class="([^"]*)"#', $html, $m) ? $m[1] : null;
}

echo "Seller with address text but no pin\n";
$c = eg_login_as($port, 3);
list($st, $html) = eg_get($port, '/vendor-panel/settings', $c);
eg_ok($st === 200, 'settings page opens (200)');
$cls = eg_pickup_item($html);
eg_ok($cls !== null && strpos($cls, 'done') === false, 'checklist does NOT tick pickup (text only, no pin)');
eg_ok(strpos($html, 'id="pickup"') !== false, 'the pickup section can be linked (#pickup)');
list($st, $html) = eg_get($port, '/vendor-panel', $c);
eg_ok($st === 200 && strpos($html, 'vendor-panel/settings#pickup') !== false, 'dashboard shows the pickup reminder with a link');
eg_ok(strpos(eg_text($html), 'Set your pickup point') !== false, 'the reminder says "Set your pickup point"');

echo "Seller with no address at all\n";
$c = eg_login_as($port, 1);
list($st, $html) = eg_get($port, '/vendor-panel', $c);
eg_ok($st === 200 && strpos($html, 'settings#pickup') !== false, 'dashboard shows the reminder');

echo "Seller with a pin\n";
$c = eg_login_as($port, 2);
list($st, $html) = eg_get($port, '/vendor-panel/settings', $c);
$cls = eg_pickup_item($html);
eg_ok($cls !== null && strpos($cls, 'done') !== false, 'checklist ticks pickup when there is a pin');
list($st, $html) = eg_get($port, '/vendor-panel', $c);
eg_ok($st === 200 && strpos($html, 'settings#pickup') === false, 'dashboard shows no pickup reminder');

echo "Live checklist and map picker\n";
$set = file_get_contents(eg_root() . '/app/Views/vendor/settings.php');
eg_ok(strpos($set, "pickup_address: document.getElementById('pickup_address')") === false && strpos($set, "pickup_address: document.getElementById('pickup_lat')") !== false, 'the live checklist follows the pin (pickup_lat), not the text');
$js = file_get_contents(eg_root() . '/public/assets/js/address-picker.js');
eg_ok(strpos($js, "new Event('input'") !== false, 'the map picker fires an input event when it sets a value');

echo "Texts\n";
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
foreach (array('vendor.dashboard.pickup_title', 'vendor.dashboard.pickup_body', 'vendor.dashboard.pickup_cta') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "$k exists in en and am");
}

eg_done();
