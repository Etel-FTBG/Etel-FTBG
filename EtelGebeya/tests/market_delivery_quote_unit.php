<?php
/**
 * Market: charge the buyer the Delivery price for the trip (step 3 of the
 * Market -> Delivery link).
 *
 * Before: the Market charged its own fee (50 ETB up to 2 km, +15 ETB per
 * km, 30 ETB flat with no shop pin), lower than a Delivery parcel, so a
 * courier would be paid less than on a normal Delivery job.
 *
 * Now: when the link is switched on (EG_DELIVERY_LINK_ENABLED=1, off by
 * default) and the shop has a map pin, the Market asks Delivery
 * (market_delivery_quote, service key) and charges that fee. If the link
 * is off, the shop has no pin, or Delivery does not answer properly, the
 * old Market fee is used, so checkout never breaks.
 *
 * This test runs the real app and a small FAKE Delivery on another port.
 * It cannot test the real Delivery server.
 *
 * Run: php EtelGebeya/tests/market_delivery_quote_unit.php
 */
require __DIR__ . '/lib/harness.php';

// ---- a fake Delivery: records every request, answers by a mode file ----
$tmp = sys_get_temp_dir() . '/eg_fake_delivery_' . getmypid();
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
if ($mode === "ok")      { echo json_encode(array("success" => true, "data" => array("currency" => "ETB", "fee" => 120, "vehicle_class" => "moto", "label" => "Motorbike", "distance_km" => 5.2, "eta_min" => 45, "options" => array()))); }
elseif ($mode === "off") { http_response_code(503); echo json_encode(array("success" => false, "message" => "The Market delivery link is not switched on.")); }
elseif ($mode === "zero"){ echo json_encode(array("success" => true, "data" => array("currency" => "ETB", "fee" => 0))); }
elseif ($mode === "neg") { echo json_encode(array("success" => true, "data" => array("currency" => "ETB", "fee" => -50))); }
elseif ($mode === "huge"){ echo json_encode(array("success" => true, "data" => array("currency" => "ETB", "fee" => 9999999))); }
elseif ($mode === "usd") { echo json_encode(array("success" => true, "data" => array("currency" => "USD", "fee" => 3))); }
elseif ($mode === "text"){ echo json_encode(array("success" => true, "data" => array("currency" => "ETB", "fee" => "free"))); }
else                     { echo "<html>not json</html>"; }
');
$fport = 19000 + mt_rand(0, 900);
$fproc = proc_open(array(PHP_BINARY, '-S', '127.0.0.1:' . $fport, $tmp . '/router.php'), array(0 => array('pipe', 'r'), 1 => array('file', '/dev/null', 'w'), 2 => array('file', '/dev/null', 'w')), $fp);
for ($i = 0; $i < 50; $i++) { $s = @fsockopen('127.0.0.1', $fport, $en, $es, 0.2); if ($s) { fclose($s); break; } usleep(100000); }
register_shutdown_function(function () use ($fproc, $tmp) { if (is_resource($fproc)) { proc_terminate($fproc); proc_close($fproc); } foreach (glob($tmp . '/*') as $f) @unlink($f); @rmdir($tmp); });
function eg_fake_mode($m) { global $tmp; file_put_contents($tmp . '/mode', $m); }
function eg_fake_calls() { global $tmp; $out = array(); foreach (explode("\n", trim(file_get_contents($tmp . '/log'))) as $l) { if ($l !== '') $out[] = json_decode($l, true); } return $out; }
function eg_fake_reset() { global $tmp; file_put_contents($tmp . '/log', ''); }

$SECRET = 'test-service-key-123';
$seed = eg_seed_live_like() . "
UPDATE sellers SET pickup_lat = 7.0621, pickup_lng = 38.4763, pickup_address = 'Piassa shop' WHERE id = 1;
INSERT INTO users (id,full_name,email,status) VALUES (5,'Buyer One','buyer@example.test','active');
";
$env = array('ETELID_SERVICE_KEY' => $SECRET, 'EG_DELIVERY_API' => 'http://127.0.0.1:' . $fport . '/api.php');

function eg_quote($port, $lat, $lng) {
    $c = eg_login_as($port, 5);
    list($st, $html) = eg_get($port, '/product/iphone-x', $c);
    $tok = preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '';
    eg_post($port, '/cart/add', array('_token' => $tok, 'product_id' => 1, 'qty' => 1), $c);
    list($st, $body) = eg_post($port, '/checkout/quote-shipping', array('_token' => $tok, 'lat' => $lat, 'lng' => $lng), $c);
    return json_decode($body, true) ?: array('ok' => false, 'raw' => $body);
}
// the buyer's pin about 5 km from the shop
$BLAT = 7.0500; $BLNG = 38.5200;

echo "A) Link OFF (the default): the Market keeps its own fee\n";
list($proc, $port) = eg_start($seed, $env);
$r = eg_quote($port, $BLAT, $BLNG);
$old = $r['shipping'] ?? null;
eg_ok(!empty($r['ok']) && is_numeric($old) && $old >= 50, 'quote works with the Market fee (' . var_export($old, true) . ' ETB)');
eg_ok(count(eg_fake_calls()) === 0, 'Delivery was NOT called');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

echo "B) Link ON: the buyer is charged Delivery's price\n";
list($proc, $port) = eg_start($seed, $env + array('EG_DELIVERY_LINK_ENABLED' => '1'));
eg_fake_mode('ok'); eg_fake_reset();
$r = eg_quote($port, $BLAT, $BLNG);
eg_ok(!empty($r['ok']) && (float)$r['shipping'] === 120.0, 'the quote is 120 ETB (Delivery price), not the Market fee');
$calls = eg_fake_calls();
eg_ok(count($calls) === 1, 'Delivery was asked once');
$c0 = $calls ? $calls[0] : array('key' => '', 'body' => array());
eg_ok($c0['key'] === $SECRET, 'the service key was sent in X-Etel-Service-Key');
eg_ok(($c0['body']['action'] ?? '') === 'market_delivery_quote', 'action is market_delivery_quote');
eg_ok(abs(($c0['body']['pickup']['lat'] ?? 0) - 7.0621) < 0.0001 && abs(($c0['body']['pickup']['lng'] ?? 0) - 38.4763) < 0.0001, 'pickup is the shop pin');
eg_ok(abs(($c0['body']['drop']['lat'] ?? 0) - $BLAT) < 0.0001 && abs(($c0['body']['drop']['lng'] ?? 0) - $BLNG) < 0.0001, 'drop is the buyer pin');
eg_ok(strpos(json_encode($r), $SECRET) === false, 'the service key is never in the answer to the browser');
eg_ok(isset($r['note']) && strpos($r['note'], 'Br 50 within 2km') === false, 'the note no longer promises the old Market fee when Delivery priced it');

echo "C) Link ON but Delivery answers badly: fall back to the Market fee\n";
foreach (array('off', 'zero', 'neg', 'huge', 'usd', 'text', 'garbage') as $mode) {
    eg_fake_mode($mode);
    $r = eg_quote($port, $BLAT, $BLNG);
    eg_ok(!empty($r['ok']) && (float)$r['shipping'] === (float)$old, "Delivery says '$mode': the Market fee is used ($old ETB)");
}

echo "D) Link ON, seller has no pin: no call, flat fee\n";
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');
list($proc, $port) = eg_start(eg_seed_live_like() . "INSERT INTO users (id,full_name,email,status) VALUES (5,'Buyer One','buyer@example.test','active');", $env + array('EG_DELIVERY_LINK_ENABLED' => '1'));
eg_fake_mode('ok'); eg_fake_reset();
$r = eg_quote($port, $BLAT, $BLNG);
eg_ok(!empty($r['ok']) && (float)$r['shipping'] === 30.0, 'flat 30 ETB as before');
eg_ok(count(eg_fake_calls()) === 0, 'Delivery was NOT called (it needs a shop pin)');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

echo "E) Link ON but the service key is not set: no call\n";
list($proc, $port) = eg_start($seed, array('ETELID_SERVICE_KEY' => 'CHANGE_ME', 'EG_DELIVERY_API' => $env['EG_DELIVERY_API'], 'EG_DELIVERY_LINK_ENABLED' => '1'));
eg_fake_reset();
$r = eg_quote($port, $BLAT, $BLNG);
eg_ok(!empty($r['ok']) && (float)$r['shipping'] === (float)$old, 'the Market fee is used');
eg_ok(count(eg_fake_calls()) === 0, 'Delivery was NOT called');
eg_stop($proc); @unlink(eg_root() . '/storage/database.sqlite');

echo "F) Link ON but Delivery is unreachable: fallback, and quick\n";
list($proc, $port) = eg_start($seed, array('ETELID_SERVICE_KEY' => $SECRET, 'EG_DELIVERY_API' => 'http://127.0.0.1:9/api.php', 'EG_DELIVERY_LINK_ENABLED' => '1'));
$t = microtime(true);
$r = eg_quote($port, $BLAT, $BLNG);
$secs = microtime(true) - $t;
eg_ok(!empty($r['ok']) && (float)$r['shipping'] === (float)$old, 'the Market fee is used');
eg_ok($secs < 8, 'it did not hang (' . round($secs, 1) . ' s)');

echo "Source rules\n";
$cc = file_get_contents(eg_root() . '/app/Controllers/CheckoutController.php');
eg_ok(substr_count($cc, 'DeliveryQuote::') >= 1, 'CheckoutController asks DeliveryQuote');
eg_ok(preg_match('/\$shipping\s*=\s*\$this->shippingFee\(\$cart,\s*\$deliveryLat,\s*\$deliveryLng\)/', $cc) === 1, 'placing an order re-prices on the server with the same function (the page figure is never trusted)');
$dq = is_file(eg_root() . '/app/Core/DeliveryQuote.php') ? file_get_contents(eg_root() . '/app/Core/DeliveryQuote.php') : '';
eg_ok($dq !== '' && strpos($dq, "'EG_DELIVERY_LINK_ENABLED'") !== false && strpos($dq, "'0'") !== false, 'the switch is EG_DELIVERY_LINK_ENABLED and defaults to off');
eg_ok($dq !== '' && !preg_match('/[^\x00-\x7F]/', $dq), 'the new class is ASCII only');

eg_done();
