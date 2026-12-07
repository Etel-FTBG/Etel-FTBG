<?php
/**
 * Market -> Delivery link, step 8: a cancelled Delivery job.
 *
 * Before: once a job existed the seller could never ask again ("already"), and Delivery
 * kept handing back the cancelled job for the same order code, so an order whose job was
 * cancelled was stuck with no courier.
 *
 * Now: when Delivery says the job is cancelled, the seller is told, and may (1) ask for a
 * courier again, which makes a fresh job, or (2) send the items by hand as always.
 * A job that is not cancelled still cannot be asked for twice. Items and money are not
 * touched by a cancellation.
 *
 * Runs the real Market and a FAKE Delivery. The Delivery side (freeing the order code) is
 * checked in delivery/tests/market_job_unit.php; the real Delivery server is NOT tested.
 *
 * Run: php EtelGebeya/tests/market_delivery_recancel_unit.php
 */
require __DIR__ . '/lib/harness.php';
require_once eg_root() . '/app/Core/DeliveryJob.php';

use App\Core\DeliveryJob;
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
if ($action === "market_delivery_create") { $n = (int)@file_get_contents($tmp . "/n") + 1; file_put_contents($tmp . "/n", (string)$n); echo json_encode(array("success" => true, "data" => array("order_id" => 70 + $n, "order_code" => "ETP-JOB" . $n, "status" => "pending", "delivery_fee" => 120, "repeat" => false, "pickup_pin" => (string)(1000 + $n), "delivery_pin" => (string)(2000 + $n)))); exit; }
$mode = trim(file_get_contents($tmp . "/mode"));
if ($mode === "garbage") { echo "<html>nope</html>"; exit; }
if ($mode === "off") { http_response_code(503); echo json_encode(array("success" => false, "message" => "off")); exit; }
echo json_encode(array("success" => true, "data" => array("market_ref" => $b["market_ref"], "order_code" => "ETP-JOB1", "status" => $mode, "delivered_at" => null)));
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


$jb = file_get_contents(eg_root() . '/app/Core/DeliveryJob.php');
if (strpos($jb, "'cancelled'") === false || strpos($jb, "!== 'cancelled') return 'already'") === false) { echo "FAILED: a cancelled job cannot be asked for again\n"; }

echo "A) The cancelled job: the seller and the buyer are told\n";
list($proc, $port) = eg_start($seed, $env + array('EG_DELIVERY_JOBS_ENABLED' => '1'));
$c = eg_login_as($port, 1); $cb = eg_login_as($port, 5);
eg_fake_mode('pending'); eg_fake_reset();
eg_ask($port, $c, 1);
eg_ok(eg_row('SELECT delivery_job_code FROM orders WHERE id = 1') === 'ETP-JOB1', 'the first job is made');
eg_ask($port, $c, 1);
eg_ok(eg_row('SELECT delivery_job_code FROM orders WHERE id = 1') === 'ETP-JOB1', 'a job that is NOT cancelled cannot be asked for twice');
eg_fake_mode('cancelled'); eg_unthrottle();
$t = eg_seller_page($port, $c);
eg_ok(eg_row('SELECT delivery_status FROM orders WHERE id = 1') === 'cancelled' && eg_row('SELECT status FROM order_items WHERE id = 1') === 'confirmed', 'the job is marked cancelled and the item stays confirmed');
eg_ok(strpos($t, 'courier job was cancelled') !== false, 'the seller is told the courier job was cancelled');
eg_ok(strpos($t, 'Ask Etel Delivery for a courier') !== false, 'the seller can ask again (the button is back)');
eg_ok(strpos($t, '1001') === false, 'the old pickup PIN is not shown');
list($st, $t) = eg_buyer_page($port, $cb, 'EG-S1');
eg_ok(strpos($t, 'Delivery cancelled') !== false && strpos($t, 'arrange another delivery') !== false, 'the buyer is told, and that the seller will arrange another delivery');
eg_ok(strpos($t, '2001') === false, 'the old delivery PIN is not shown');

echo "B) Ask again: a fresh job with fresh PINs\n";
eg_fake_mode('pending'); eg_fake_reset();
eg_ask($port, $c, 1);
eg_ok(eg_row('SELECT delivery_job_code FROM orders WHERE id = 1') === 'ETP-JOB2' && eg_row('SELECT delivery_status FROM orders WHERE id = 1') === 'pending', 'a second job is made and the status starts again at pending');
eg_ok(eg_row('SELECT delivery_pickup_pin FROM orders WHERE id = 1') === '1002' && eg_row('SELECT delivery_drop_pin FROM orders WHERE id = 1') === '2002', 'the new PINs replace the old ones');
$t = eg_seller_page($port, $c);
eg_ok(strpos($t, '1002') !== false && strpos($t, 'courier job was cancelled') === false, 'the seller sees the new pickup PIN and no cancelled note');
list($st, $t) = eg_buyer_page($port, $cb, 'EG-S1');
eg_ok(strpos($t, '2002') !== false && strpos($t, 'arrange another delivery') === false, 'the buyer sees the new delivery PIN');
eg_ask($port, $c, 1);
eg_ok(eg_row('SELECT delivery_job_code FROM orders WHERE id = 1') === 'ETP-JOB2', 'and the new job cannot be asked for twice either');

echo "C) Or the seller sends it by hand\n";
eg_fake_mode('pending'); eg_ask($port, $c, 2);
eg_fake_mode('cancelled'); eg_unthrottle(); eg_seller_page($port, $c);
list($tok) = eg_token($port, $c);
list($st) = eg_post($port, '/vendor-panel/orders/item-status', array('_token' => $tok, 'item_id' => 2, 'status' => 'shipped', 'tracking_number' => 'BY-HAND-1'), $c);
eg_ok(eg_row('SELECT status FROM order_items WHERE id = 2') === 'shipped' && eg_row('SELECT tracking_number FROM order_items WHERE id = 2') === 'BY-HAND-1', 'the seller can mark it shipped by hand after a cancelled job');

echo "D) Nothing else changes\n";
eg_ok(eg_row("SELECT payment_status FROM orders WHERE id = 1") === 'paid' && eg_row('SELECT escrow_status FROM order_items WHERE id = 1') === null, 'payment status and escrow are untouched');
eg_ok(!preg_match('/[^\x00-\x7F]/', $jb), 'DeliveryJob is ASCII only');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

eg_done();
