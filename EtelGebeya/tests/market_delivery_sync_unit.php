<?php
/**
 * Market: PINs and courier progress from Etel Delivery (step 5b of the
 * Market -> Delivery link).
 *
 * Before: a job made for a Market order had PINs nobody could see, and the
 * Market never learned that the courier had picked up or delivered, so item
 * statuses stayed "confirmed" forever.
 *
 * Now (switch EG_DELIVERY_JOBS_ENABLED=1, off by default): the seller sees
 * the PICKUP PIN, the buyer sees the DELIVERY PIN (never the other one).
 * When the seller or buyer opens their page the Market asks Delivery how the
 * job is going (at most once a minute per order): picked up moves the items
 * to shipped, delivered moves them to delivered. Nothing ever moves backward,
 * cancelled and returned items are never touched, and no money moves: the
 * escrow release stays with the buyer's own confirmation.
 *
 * Runs the real app and a FAKE Delivery. It cannot test the real one.
 *
 * Run: php EtelGebeya/tests/market_delivery_sync_unit.php
 */
require __DIR__ . '/lib/harness.php';
require_once eg_root() . '/app/Core/DeliveryJob.php';

echo "plan() - what a Delivery answer changes (pure)\n";
use App\Core\DeliveryJob;
$it = array(array('id' => 1, 'status' => 'confirmed'), array('id' => 2, 'status' => 'cancelled'), array('id' => 3, 'status' => 'shipped'), array('id' => 4, 'status' => 'returned'), array('id' => 5, 'status' => 'pending'));
$p = DeliveryJob::plan('pending', 'picked_up', $it);
eg_ok($p['set'] === array(1 => 'shipped') && $p['delivery_status'] === 'picked_up', 'picked up: only confirmed items become shipped');
$p = DeliveryJob::plan('picked_up', 'delivered', $it);
eg_ok($p['set'] === array(1 => 'delivered', 3 => 'delivered') && $p['delivery_status'] === 'delivered', 'delivered: confirmed and shipped items become delivered; cancelled, returned and pending are left alone');
$p = DeliveryJob::plan('picked_up', 'pending', $it);
eg_ok($p['set'] === array() && $p['delivery_status'] === 'picked_up', 'a lower status never moves anything backward');
$p = DeliveryJob::plan('delivered', 'picked_up', $it);
eg_ok($p['set'] === array() && $p['delivery_status'] === 'delivered', 'once delivered it stays delivered');
$p = DeliveryJob::plan('pending', 'cancelled', $it);
eg_ok($p['set'] === array() && $p['delivery_status'] === 'cancelled', 'a cancelled job changes no item');
$p = DeliveryJob::plan('pending', 'assigned', $it);
eg_ok($p['set'] === array() && $p['delivery_status'] === 'assigned', 'assigned changes no item');
$p = DeliveryJob::plan('pending', 'weird', $it);
eg_ok($p['set'] === array(), 'an unknown word changes nothing');

// ---- a fake Delivery ----
$tmp = sys_get_temp_dir() . '/eg_fake_sync_' . getmypid();
@mkdir($tmp);
file_put_contents($tmp . '/mode', 'pending');
file_put_contents($tmp . '/log', '');
file_put_contents($tmp . '/router.php', '<?php
$tmp = ' . var_export($tmp, true) . ';
$raw = file_get_contents("php://input");
$key = isset($_SERVER["HTTP_X_ETEL_SERVICE_KEY"]) ? $_SERVER["HTTP_X_ETEL_SERVICE_KEY"] : "";
$b = json_decode($raw, true);
file_put_contents($tmp . "/log", json_encode(array("key" => $key, "body" => $b)) . "\n", FILE_APPEND);
header("Content-Type: application/json");
$action = isset($b["action"]) ? $b["action"] : "";
if ($action === "market_delivery_create") { echo json_encode(array("success" => true, "data" => array("order_id" => 77, "order_code" => "ETP-AB12CD", "status" => "pending", "delivery_fee" => 120, "repeat" => false, "pickup_pin" => "1111", "delivery_pin" => "2222"))); exit; }
$mode = trim(file_get_contents($tmp . "/mode"));
if ($mode === "garbage") { echo "<html>nope</html>"; exit; }
if ($mode === "off") { http_response_code(503); echo json_encode(array("success" => false, "message" => "off")); exit; }
echo json_encode(array("success" => true, "data" => array("market_ref" => $b["market_ref"], "order_code" => "ETP-AB12CD", "status" => $mode, "delivered_at" => null)));
');
$fport = 19000 + mt_rand(0, 900);
$fproc = proc_open(array(PHP_BINARY, '-S', '127.0.0.1:' . $fport, $tmp . '/router.php'), array(0 => array('pipe', 'r'), 1 => array('file', '/dev/null', 'w'), 2 => array('file', '/dev/null', 'w')), $fp);
for ($i = 0; $i < 50; $i++) { $s = @fsockopen('127.0.0.1', $fport, $en, $es, 0.2); if ($s) { fclose($s); break; } usleep(100000); }
register_shutdown_function(function () use ($fproc, $tmp) { if (is_resource($fproc)) { proc_terminate($fproc); proc_close($fproc); } foreach (glob($tmp . '/*') as $f) @unlink($f); @rmdir($tmp); });
function eg_fake_mode($m) { global $tmp; file_put_contents($tmp . '/mode', $m); }
function eg_fake_reset() { global $tmp; file_put_contents($tmp . '/log', ''); }
function eg_status_calls() { global $tmp; $n = 0; foreach (explode("\n", trim(file_get_contents($tmp . '/log'))) as $l) { if ($l === '') continue; $c = json_decode($l, true); if (($c['body']['action'] ?? '') === 'market_delivery_status') $n++; } return $n; }
function eg_last_status_call() { global $tmp; $last = null; foreach (explode("\n", trim(file_get_contents($tmp . '/log'))) as $l) { if ($l === '') continue; $c = json_decode($l, true); if (($c['body']['action'] ?? '') === 'market_delivery_status') $last = $c; } return $last; }

$SECRET = 'test-service-key-123';
$cols = 'id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, total_amount REAL, delivery_fee REAL, payment_method TEXT, payment_status TEXT, status TEXT, created_at TEXT, delivery_name TEXT, delivery_phone TEXT, delivery_address TEXT, delivery_city TEXT, delivery_lat REAL, delivery_lng REAL, delivery_job_code TEXT, delivery_pickup_pin TEXT, delivery_drop_pin TEXT, delivery_status TEXT, delivery_synced_at TEXT, updated_at TEXT';
function eg_order($id, $ref) {
    return "INSERT INTO orders (id,order_ref,user_id,total_amount,delivery_fee,payment_method,payment_status,status,created_at,delivery_name,delivery_phone,delivery_address,delivery_city,delivery_lat,delivery_lng) VALUES ($id,'$ref',5,20120,120,'etel_pay','paid','confirmed','2026-12-01 10:00:00','Abebe','0911223344','Tabor, near the church','Hawassa',7.0500,38.5200);";
}
function eg_item($id, $order, $status) {
    return "INSERT INTO order_items (id,order_id,seller_id,product_id,product_name,quantity,unit_price,total_price,status,is_dropship,created_at) VALUES ($id,$order,1,1,'iphone x',1,20000,20000,'$status',0,'2026-12-01 10:00:00');";
}
$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
INSERT INTO user_roles (user_id,role) VALUES (1,'vendor');
INSERT INTO users (id,full_name,email,phone,status) VALUES (5,'Buyer One','buyer@example.test','0911999999','active'),(6,'Other Buyer','other@example.test','0911888888','active');
UPDATE sellers SET pickup_lat = 7.0621, pickup_lng = 38.4763, pickup_address = 'Piassa shop' WHERE id = 1;
CREATE TABLE suppliers (id INTEGER PRIMARY KEY, name TEXT, contact_email TEXT, contact_phone TEXT, website TEXT);
CREATE TABLE couriers (id INTEGER PRIMARY KEY, name TEXT, phone TEXT);
CREATE TABLE orders ($cols);
CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, seller_id INTEGER, product_id INTEGER, product_name TEXT, quantity INTEGER, unit_price REAL, total_price REAL, status TEXT, is_dropship INTEGER DEFAULT 0, supplier_id INTEGER, created_at TEXT, delivered_at TEXT, forwarded_at TEXT, forward_method TEXT, tracking_number TEXT, courier_id INTEGER, escrow_status TEXT);
" . eg_order(1, 'EG-S1') . eg_item(1, 1, 'confirmed')
  . eg_order(2, 'EG-S2') . eg_item(2, 2, 'confirmed')
  . eg_order(3, 'EG-S3') . eg_item(3, 3, 'confirmed') . eg_item(4, 3, 'cancelled')
  . eg_order(4, 'EG-S4') . eg_item(5, 4, 'confirmed');
$env = array('ETELID_SERVICE_KEY' => $SECRET, 'EG_DELIVERY_API' => 'http://127.0.0.1:' . $fport . '/api.php');

function eg_token($port, $c) { list($st, $html) = eg_get($port, '/vendor-panel/orders', $c); return array(preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '', $html); }
function eg_ask($port, $c, $orderId) { list($tok) = eg_token($port, $c); eg_post($port, '/vendor-panel/orders/request-courier', array('_token' => $tok, 'order_id' => $orderId), $c); }
function eg_seller_page($port, $c) { list($st, $html) = eg_get($port, '/vendor-panel/orders', $c); return eg_text($html); }
function eg_buyer_page($port, $c, $ref) { list($st, $html) = eg_get($port, '/account/orders/' . $ref, $c); return array($st, eg_text($html)); }
function eg_row($sql) { $r = eg_db()->query($sql)->fetch(PDO::FETCH_NUM); return $r ? $r[0] : null; }
function eg_unthrottle() { eg_db()->exec("UPDATE orders SET delivery_synced_at = NULL"); }

echo "A) Switch OFF: no PINs, no calls\n";
list($proc, $port) = eg_start($seed, $env);
$c = eg_login_as($port, 1); $cb = eg_login_as($port, 5);
eg_fake_reset();
eg_seller_page($port, $c);
list($st, $t) = eg_buyer_page($port, $cb, 'EG-S1');
eg_ok(eg_status_calls() === 0, 'Delivery was NOT asked for a status');
eg_ok($st === 200 && strpos($t, 'Etel Delivery courier') === false, 'the buyer page shows no courier box');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

echo "B) Switch ON: PINs go to the right person only\n";
list($proc, $port) = eg_start($seed, $env + array('EG_DELIVERY_JOBS_ENABLED' => '1'));
$c = eg_login_as($port, 1); $cb = eg_login_as($port, 5); $co = eg_login_as($port, 6);
eg_fake_mode('pending'); eg_fake_reset();
eg_ask($port, $c, 1);
eg_ok(eg_row('SELECT delivery_pickup_pin FROM orders WHERE id = 1') === '1111' && eg_row('SELECT delivery_drop_pin FROM orders WHERE id = 1') === '2222', 'both PINs are saved with the job');
$t = eg_seller_page($port, $c);
eg_ok(strpos($t, 'Pickup PIN') !== false && strpos($t, '1111') !== false, 'the seller sees the PICKUP PIN');
eg_ok(strpos($t, '2222') === false, 'the seller does NOT see the delivery PIN');
list($st, $t) = eg_buyer_page($port, $cb, 'EG-S1');
eg_ok($st === 200 && strpos($t, 'Etel Delivery courier') !== false && strpos($t, '2222') !== false, 'the buyer sees the DELIVERY PIN');
eg_ok(strpos($t, '1111') === false, 'the buyer does NOT see the pickup PIN');
eg_ok(strpos($t, 'Waiting for a courier') !== false, 'the buyer sees "Waiting for a courier"');
list($st, $t) = eg_buyer_page($port, $co, 'EG-S1');
eg_ok(strpos($t, '2222') === false && strpos($t, '1111') === false, 'another buyer sees neither PIN');

echo "C) Courier assigned: nothing changes, and it asks at most once a minute\n";
eg_fake_mode('assigned'); eg_unthrottle(); eg_fake_reset();
list($st, $t) = eg_buyer_page($port, $cb, 'EG-S1');
eg_ok(eg_status_calls() === 1, 'one status call');
$last = eg_last_status_call();
eg_ok($last && $last['key'] === $SECRET && ($last['body']['market_ref'] ?? '') === 'EG-S1', 'sent with the service key and the order code');
eg_ok(strpos($t, 'on the way to the shop') !== false, 'the buyer sees the courier is on the way to the shop');
eg_buyer_page($port, $cb, 'EG-S1'); eg_seller_page($port, $c);
eg_ok(eg_status_calls() === 1, 'opening pages again within a minute makes no new call');
eg_ok(eg_row('SELECT status FROM order_items WHERE id = 1') === 'confirmed', 'the item is still confirmed');

echo "D) Picked up: items become shipped\n";
eg_fake_mode('picked_up'); eg_unthrottle();
$t = eg_seller_page($port, $c);
eg_ok(eg_row('SELECT status FROM order_items WHERE id = 1') === 'shipped', 'the item is now shipped');
eg_ok(strpos($t, '1111') === false, 'the pickup PIN is no longer shown to the seller');
list($st, $t) = eg_buyer_page($port, $cb, 'EG-S1');
eg_ok(strpos($t, 'On the way to you') !== false && strpos($t, '2222') !== false, 'the buyer sees "On the way to you" and still has the delivery PIN');

echo "E) Delivered: items delivered, no money moved\n";
$pay0 = eg_row('SELECT payment_status FROM orders WHERE id = 1');
eg_fake_mode('delivered'); eg_unthrottle();
list($st, $t) = eg_buyer_page($port, $cb, 'EG-S1');
eg_ok(eg_row('SELECT status FROM order_items WHERE id = 1') === 'delivered' && eg_row('SELECT delivered_at FROM order_items WHERE id = 1') !== null, 'the item is delivered, with a time');
eg_ok(strpos($t, '2222') === false && strpos($t, 'Delivered') !== false, 'the delivery PIN is hidden once delivered');
// The whole-order status uses the shared OrderFulfillment code, which calls MySQL's NOW(): SQLite cannot run it, so that part is NOT tested here.
eg_ok(eg_row('SELECT payment_status FROM orders WHERE id = 1') === $pay0 && eg_row('SELECT escrow_status FROM order_items WHERE id = 1') === null, 'payment status and escrow are untouched');
eg_fake_reset(); eg_unthrottle();
eg_buyer_page($port, $cb, 'EG-S1'); eg_seller_page($port, $c);
eg_ok(eg_status_calls() === 0, 'a delivered job is never asked about again');

echo "F) Never backward\n";
eg_fake_mode('pending'); eg_ask($port, $c, 2);
eg_fake_mode('picked_up'); eg_unthrottle(); eg_seller_page($port, $c);
eg_fake_mode('pending'); eg_unthrottle(); eg_seller_page($port, $c);
eg_ok(eg_row('SELECT status FROM order_items WHERE id = 2') === 'shipped' && eg_row('SELECT delivery_status FROM orders WHERE id = 2') === 'picked_up', 'after picked up, a later "pending" changes nothing');

echo "G) A cancelled item stays cancelled\n";
eg_fake_mode('pending'); eg_ask($port, $c, 3);
eg_fake_mode('delivered'); eg_unthrottle(); eg_seller_page($port, $c);
eg_ok(eg_row('SELECT status FROM order_items WHERE id = 3') === 'delivered' && eg_row('SELECT status FROM order_items WHERE id = 4') === 'cancelled', 'the confirmed item is delivered, the cancelled item is not touched');

echo "H) Courier job cancelled, or Delivery gives a bad answer\n";
eg_fake_mode('pending'); eg_ask($port, $c, 4);
eg_fake_mode('cancelled'); eg_unthrottle();
list($st, $t) = eg_buyer_page($port, $cb, 'EG-S4');
eg_ok(eg_row('SELECT status FROM order_items WHERE id = 5') === 'confirmed' && eg_row('SELECT delivery_status FROM orders WHERE id = 4') === 'cancelled', 'cancelled job: the item is unchanged, the job is marked cancelled');
eg_ok(strpos($t, 'Delivery cancelled') !== false, 'the buyer is told the delivery was cancelled');
eg_db()->exec("UPDATE orders SET delivery_status = 'pending', delivery_synced_at = NULL WHERE id = 4");
foreach (array('garbage', 'off') as $mode) {
    eg_fake_mode($mode); eg_db()->exec("UPDATE orders SET delivery_synced_at = NULL WHERE id = 4");
    list($st, $t) = eg_buyer_page($port, $cb, 'EG-S4');
    eg_ok($st === 200 && eg_row('SELECT status FROM order_items WHERE id = 5') === 'confirmed' && eg_row('SELECT delivery_status FROM orders WHERE id = 4') === 'pending', "Delivery answers '$mode': the page still opens and nothing changes");
}
eg_ok(eg_row('SELECT delivery_synced_at FROM orders WHERE id = 4') !== null, 'a failed check is still remembered, so it is not repeated every second');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

echo "Source rules\n";
$dj = file_get_contents(eg_root() . '/app/Core/DeliveryJob.php');
$dq = file_get_contents(eg_root() . '/app/Core/DeliveryQuote.php');
eg_ok(stripos($dj, 'EscrowService') === false && stripos($dj, 'escrowRelease') === false && !preg_match('/UPDATE\s+orders\s+SET[^;]*payment_status/i', $dj), 'sync code never releases escrow or changes payment status');
eg_ok(strpos(file_get_contents(eg_root() . '/app/Controllers/CustomerController.php'), 'DeliveryJob::syncBuyer') !== false && strpos(file_get_contents(eg_root() . '/app/Controllers/VendorController.php'), 'DeliveryJob::syncSeller') !== false, 'seller orders page and buyer order page both ask for the status');
eg_ok(!preg_match('/[^\x00-\x7F]/', $dj . $dq), 'the classes are ASCII only');

eg_done();
