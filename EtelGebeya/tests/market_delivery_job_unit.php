<?php
/**
 * Market: a seller asks Etel Delivery for a courier for a PAID order
 * (step 4b of the Market -> Delivery link).
 *
 * Before: the seller had to find and arrange a courier alone (the old
 * Market courier page), and Delivery never heard of the order.
 *
 * Now: when EG_DELIVERY_JOBS_ENABLED=1 (off by default) the seller sees
 * "Ask Etel Delivery for a courier" on a confirmed item. It sends one job
 * to Delivery (market_delivery_create) only for simple safe orders: paid
 * online, one seller, every item confirmed, both map pins known. Anything
 * else is refused with a plain reason and nothing is sent. The job code is
 * saved so a second click never makes a second job.
 *
 * Runs the real app and a small FAKE Delivery. It cannot test the real one.
 *
 * Run: php EtelGebeya/tests/market_delivery_job_unit.php
 */
require __DIR__ . '/lib/harness.php';

$tmp = sys_get_temp_dir() . '/eg_fake_job_' . getmypid();
@mkdir($tmp);
file_put_contents($tmp . '/mode', 'ok');
file_put_contents($tmp . '/log', '');
file_put_contents($tmp . '/router.php', '<?php
$tmp = ' . var_export($tmp, true) . ';
$raw = file_get_contents("php://input");
$key = isset($_SERVER["HTTP_X_ETEL_SERVICE_KEY"]) ? $_SERVER["HTTP_X_ETEL_SERVICE_KEY"] : "";
file_put_contents($tmp . "/log", json_encode(array("key" => $key, "body" => json_decode($raw, true))) . "\n", FILE_APPEND);
$mode = trim(file_get_contents($tmp . "/mode"));
header("Content-Type: application/json");
if ($mode === "ok") { echo json_encode(array("success" => true, "data" => array("order_id" => 77, "order_code" => "ETP-AB12CD", "status" => "pending", "delivery_fee" => 120, "repeat" => false, "pickup_pin" => "1111", "delivery_pin" => "2222"))); }
elseif ($mode === "price") { http_response_code(409); echo json_encode(array("success" => false, "message" => "The Delivery price changed (now 140 ETB, buyer was charged 120 ETB). No job was made.")); }
else { echo "<html>not json</html>"; }
');
$fport = 19000 + mt_rand(0, 900);
$fproc = proc_open(array(PHP_BINARY, '-S', '127.0.0.1:' . $fport, $tmp . '/router.php'), array(0 => array('pipe', 'r'), 1 => array('file', '/dev/null', 'w'), 2 => array('file', '/dev/null', 'w')), $fp);
for ($i = 0; $i < 50; $i++) { $s = @fsockopen('127.0.0.1', $fport, $en, $es, 0.2); if ($s) { fclose($s); break; } usleep(100000); }
register_shutdown_function(function () use ($fproc, $tmp) { if (is_resource($fproc)) { proc_terminate($fproc); proc_close($fproc); } foreach (glob($tmp . '/*') as $f) @unlink($f); @rmdir($tmp); });
function eg_fake_mode($m) { global $tmp; file_put_contents($tmp . '/mode', $m); }
function eg_fake_reset() { global $tmp; file_put_contents($tmp . '/log', ''); }
// only the job-creating calls (the status checks that follow a page view are tested in market_delivery_sync_unit.php)
function eg_fake_calls() { global $tmp; $o = array(); foreach (explode("\n", trim(file_get_contents($tmp . '/log'))) as $l) { if ($l === '') continue; $c = json_decode($l, true); if (($c['body']['action'] ?? '') === 'market_delivery_create') $o[] = $c; } return $o; }

$SECRET = 'test-service-key-123';
$cols = 'id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, total_amount REAL, delivery_fee REAL, payment_method TEXT, payment_status TEXT, status TEXT, created_at TEXT, delivery_name TEXT, delivery_phone TEXT, delivery_address TEXT, delivery_city TEXT, delivery_lat REAL, delivery_lng REAL, delivery_job_code TEXT, delivery_pickup_pin TEXT, delivery_drop_pin TEXT, delivery_status TEXT, delivery_synced_at TEXT';
function eg_order($id, $ref, $pay, $paid, $lat = '7.0500', $lng = '38.5200') {
    return "INSERT INTO orders (id,order_ref,user_id,total_amount,delivery_fee,payment_method,payment_status,status,created_at,delivery_name,delivery_phone,delivery_address,delivery_city,delivery_lat,delivery_lng) VALUES ($id,'$ref',5,20120,120,'$pay','$paid','confirmed','2026-12-01 10:00:00','Abebe','0911223344','Tabor, near the church','Hawassa',$lat,$lng);";
}
function eg_item($id, $order, $seller, $status, $drop = 0) {
    return "INSERT INTO order_items (id,order_id,seller_id,product_id,product_name,quantity,total_price,status,is_dropship,created_at) VALUES ($id,$order,$seller,1,'iphone x',1,20000,'$status',$drop,'2026-12-01 10:00:00');";
}
$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
INSERT INTO user_roles (user_id,role) VALUES (1,'vendor'),(2,'vendor'),(3,'vendor');
INSERT INTO users (id,full_name,email,phone,status) VALUES (2,'Second Owner','two@example.test','0911000002','active'),(3,'Third Owner','three@example.test','0911000003','active'),(5,'Buyer One','buyer@example.test','0911999999','active');
INSERT INTO sellers (id,user_id,store_name,store_slug,phone,city,status,created_at,pickup_lat,pickup_lng,pickup_address) VALUES
 (2,2,'Second Shop','second-shop','0911000002','Hawassa','active','2026-10-02 10:00:00',7.0700,38.4800,'Second, Hawassa'),
 (3,3,'No Pin Shop','no-pin-shop','0911000003','Hawassa','active','2026-10-03 10:00:00',NULL,NULL,'Somewhere');
UPDATE sellers SET pickup_lat = 7.0621, pickup_lng = 38.4763, pickup_address = 'Piassa shop' WHERE id = 1;
CREATE TABLE suppliers (id INTEGER PRIMARY KEY, name TEXT, contact_email TEXT, contact_phone TEXT, website TEXT);
CREATE TABLE couriers (id INTEGER PRIMARY KEY, name TEXT, phone TEXT);
CREATE TABLE orders ($cols);
CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, seller_id INTEGER, product_id INTEGER, product_name TEXT, quantity INTEGER, total_price REAL, status TEXT, is_dropship INTEGER DEFAULT 0, supplier_id INTEGER, created_at TEXT, forwarded_at TEXT, forward_method TEXT, tracking_number TEXT, courier_id INTEGER);
" . eg_order(1, 'EG-T1', 'etel_pay', 'paid') . eg_item(1, 1, 1, 'confirmed')
  . eg_order(2, 'EG-T2', 'etel_pay', 'pending') . eg_item(2, 2, 1, 'confirmed')
  . eg_order(3, 'EG-T3', 'cash', 'paid') . eg_item(3, 3, 1, 'confirmed')
  . eg_order(4, 'EG-T4', 'etel_pay', 'paid') . eg_item(4, 4, 1, 'confirmed') . eg_item(5, 4, 2, 'confirmed')
  . eg_order(5, 'EG-T5', 'etel_pay', 'paid') . eg_item(6, 5, 1, 'pending')
  . eg_order(6, 'EG-T6', 'etel_pay', 'paid') . eg_item(7, 6, 1, 'confirmed', 1)
  . eg_order(7, 'EG-T7', 'etel_pay', 'paid', 'NULL', 'NULL') . eg_item(8, 7, 1, 'confirmed')
  . eg_order(8, 'EG-T8', 'etel_pay', 'paid') . eg_item(9, 8, 3, 'confirmed')
  . eg_order(9, 'EG-T9', 'etel_pay', 'paid') . eg_item(10, 9, 1, 'confirmed');
$env = array('ETELID_SERVICE_KEY' => $SECRET, 'EG_DELIVERY_API' => 'http://127.0.0.1:' . $fport . '/api.php');

function eg_token($port, $c) { list($st, $html) = eg_get($port, '/vendor-panel/orders', $c); return array(preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '', $html); }
function eg_ask($port, $c, $orderId) { list($tok) = eg_token($port, $c); eg_post($port, '/vendor-panel/orders/request-courier', array('_token' => $tok, 'order_id' => $orderId), $c); list($st, $html) = eg_get($port, '/vendor-panel/orders', $c); return eg_text($html); }
function eg_job_code($order) { $r = eg_db()->query('SELECT delivery_job_code FROM orders WHERE id = ' . (int)$order)->fetch(PDO::FETCH_NUM); return $r ? $r[0] : null; }

echo "A) Switch OFF (the default)\n";
list($proc, $port) = eg_start($seed, $env);
$c = eg_login_as($port, 1);
list($tok, $html) = eg_token($port, $c);
eg_ok(strpos($html, 'request-courier') === false, 'no "Ask Etel Delivery" button');
$text = eg_ask($port, $c, 1);
eg_ok(strpos($text, 'not switched on') !== false, 'a direct post is refused: not switched on');
eg_ok(count(eg_fake_calls()) === 0, 'Delivery was NOT called');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

echo "B) Switch ON: a paid, simple order\n";
list($proc, $port) = eg_start($seed, $env + array('EG_DELIVERY_JOBS_ENABLED' => '1'));
eg_fake_mode('ok'); eg_fake_reset();
$c = eg_login_as($port, 1);
list($tok, $html) = eg_token($port, $c);
eg_ok(strpos($html, 'request-courier') !== false, 'the button is shown');
$text = eg_ask($port, $c, 1);
$calls = eg_fake_calls();
eg_ok(count($calls) === 1, 'Delivery was asked once');
$b = $calls ? $calls[0]['body'] : array();
eg_ok($calls && $calls[0]['key'] === $SECRET, 'service key sent in X-Etel-Service-Key');
eg_ok(($b['action'] ?? '') === 'market_delivery_create', 'action is market_delivery_create');
eg_ok(($b['market_ref'] ?? '') === 'EG-T1', 'market_ref is the order code');
eg_ok((int)($b['expected_fee'] ?? 0) === 120, 'expected_fee is what the buyer was charged (120)');
eg_ok(abs(($b['pickup']['lat'] ?? 0) - 7.0621) < 0.0001 && abs(($b['drop']['lng'] ?? 0) - 38.52) < 0.0001, 'pickup is the shop pin, drop is the buyer pin');
eg_ok(($b['recipient_name'] ?? '') === 'Abebe' && ($b['recipient_phone'] ?? '') === '0911223344', 'recipient name and phone are sent');
eg_ok(eg_job_code(1) === 'ETP-AB12CD', 'the Delivery job code is saved on the order');
eg_ok(strpos($text, 'ETP-AB12CD') !== false, 'the seller sees the job code');
eg_ok($calls && strpos(json_encode($calls[0]), 'CHANGE_ME') === false, 'no placeholder key was sent');
$st = eg_db()->query('SELECT status FROM order_items WHERE id = 1')->fetch(PDO::FETCH_NUM);
eg_ok($st && $st[0] === 'confirmed', 'asking for a courier does not by itself change the item status');
eg_fake_reset();
$text = eg_ask($port, $c, 1);
eg_ok(count(eg_fake_calls()) === 0 && strpos($text, 'already') !== false, 'a second click makes no second job');
list($tok, $html) = eg_token($port, $c);
eg_ok(strpos(eg_text($html), 'Delivery job') !== false, 'the page shows the job instead of the button for that order');

echo "C) Not safe to send: refused with a reason, nothing sent\n";
$cases = array(array(2, 'not paid', 'has not paid'), array(3, 'cash on delivery', 'Cash on delivery'), array(4, 'two sellers', 'other sellers'), array(5, 'item not confirmed', 'confirmed first'),
    array(6, 'dropship item', 'Dropship'), array(7, 'buyer has no pin', 'did not pin'));
foreach ($cases as $k) {
    eg_fake_reset();
    $text = eg_ask($port, $c, $k[0]);
    eg_ok(count(eg_fake_calls()) === 0 && strpos($text, $k[2]) !== false && eg_job_code($k[0]) === null, $k[1] . ': refused, nothing sent');
}
$c3 = eg_login_as($port, 3);
eg_fake_reset();
$text = eg_ask($port, $c3, 8);
eg_ok(count(eg_fake_calls()) === 0 && strpos($text, 'pickup point') !== false, 'seller with no pin: refused, nothing sent');
$c2 = eg_login_as($port, 2);
eg_fake_reset();
$text = eg_ask($port, $c2, 9);
eg_ok(count(eg_fake_calls()) === 0 && eg_job_code(9) === null, 'another seller cannot ask for a courier on someone else\'s order');

echo "D) Delivery refuses or answers badly: nothing saved\n";
eg_fake_mode('price'); eg_fake_reset();
$text = eg_ask($port, $c, 9);
eg_ok(count(eg_fake_calls()) === 1 && eg_job_code(9) === null, 'price changed (409): no job code saved');
eg_ok(strpos($text, 'could not take this job') !== false && strpos($text, 'price changed') !== false, 'the seller is told why');
eg_fake_mode('garbage');
$text = eg_ask($port, $c, 9);
eg_ok(eg_job_code(9) === null, 'a non-JSON answer: no job code saved');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

echo "E) Delivery unreachable: quick, nothing saved\n";
list($proc, $port) = eg_start($seed, array('ETELID_SERVICE_KEY' => $SECRET, 'EG_DELIVERY_API' => 'http://127.0.0.1:9/api.php', 'EG_DELIVERY_JOBS_ENABLED' => '1'));
$c = eg_login_as($port, 1);
$t = microtime(true);
$text = eg_ask($port, $c, 1);
eg_ok(eg_job_code(1) === null && strpos($text, 'Could not reach') !== false, 'seller told to try again, nothing saved');
eg_ok(microtime(true) - $t < 9, 'it did not hang');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

echo "F) No real key: switch on but the key is the placeholder\n";
list($proc, $port) = eg_start($seed, array('ETELID_SERVICE_KEY' => 'CHANGE_ME', 'EG_DELIVERY_API' => $env['EG_DELIVERY_API'], 'EG_DELIVERY_JOBS_ENABLED' => '1'));
$c = eg_login_as($port, 1);
eg_fake_reset();
list($tok, $html) = eg_token($port, $c);
eg_ok(strpos($html, 'request-courier') === false && count(eg_fake_calls()) === 0, 'no button and no call');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

echo "Source rules\n";
$dj = is_file(eg_root() . '/app/Core/DeliveryJob.php') ? file_get_contents(eg_root() . '/app/Core/DeliveryJob.php') : '';
$dq = file_get_contents(eg_root() . '/app/Core/DeliveryQuote.php');
eg_ok(strpos($dj, "'EG_DELIVERY_JOBS_ENABLED'") !== false && strpos($dj, "'0'") !== false, 'the switch is EG_DELIVERY_JOBS_ENABLED and defaults to off');
eg_ok(strpos(file_get_contents(eg_root() . '/public/index.php'), '/vendor-panel/orders/request-courier') !== false, 'the route exists');
eg_ok($dj !== '' && !preg_match('/[^\x00-\x7F]/', $dj . $dq), 'the new classes are ASCII only');
eg_ok(stripos($dj, 'EscrowService') === false && stripos($dj, 'escrowRelease') === false && !preg_match('/UPDATE\s+orders\s+SET[^;]*payment_status/i', $dj), 'the class never touches escrow or changes payment status (no money moves here)');

eg_done();
