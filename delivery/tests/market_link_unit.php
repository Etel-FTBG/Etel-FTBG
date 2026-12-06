<?php
/**
 * Market -> Delivery link, step 2: a read-only price quote for the Market.
 *
 * The Market must charge the buyer the same price a Delivery parcel costs,
 * so couriers are paid like on any Delivery job (courier pay = delivery
 * fee). The new service action market_delivery_quote answers "what would
 * a parcel from here to there cost?" and creates nothing.
 *
 * No database needed: this checks the pure rules in api/lib/market_link.php
 * and, by reading the source, that the action is wired safely (service
 * key first, then the off-by-default switch, then the quote).
 *
 * Run: php delivery/tests/market_link_unit.php
 */
$fails = 0;
function check($name, $ok, $info = '') { global $fails; echo ($ok ? "  PASS  " : "  FAIL  ") . $name . ($ok ? '' : '  ' . $info) . "\n"; if (!$ok) $fails++; }

$lib = __DIR__ . '/../api/lib/market_link.php';
check('api/lib/market_link.php exists', is_file($lib));
if (!is_file($lib)) { echo "FAILED: the library is missing\n"; exit(1); }
require_once __DIR__ . '/../api/lib/package_orders.php';
require_once $lib;

echo "switch (off unless clearly on)\n";
check('empty, 0, off, no, a typo and null are all OFF', !etel_market_link_is_on('') && !etel_market_link_is_on('0') && !etel_market_link_is_on('off') && !etel_market_link_is_on('no') && !etel_market_link_is_on('enabled?') && !etel_market_link_is_on(null));
check('1, true, on and yes (any case, with spaces) are ON', etel_market_link_is_on('1') && etel_market_link_is_on(' TRUE ') && etel_market_link_is_on('On') && etel_market_link_is_on('yes'));

echo "what the Market sends\n";
$good = array('pickup' => array('lat' => 7.0621, 'lng' => 38.4763, 'address' => 'Piassa shop'), 'drop' => array('lat' => 7.0500, 'lng' => 38.4900, 'address' => 'Buyer home'), 'weight_kg' => 2.5, 'size' => 'medium');
$r = etel_market_link_input($good);
check('good input becomes pickup, drop and details', is_array($r) && $r['pickup']['lat'] == 7.0621 && $r['drop']['address'] === 'Buyer home' && $r['details']['weight_kg'] == 2.5 && $r['details']['size'] === 'medium');
$r = etel_market_link_input(array('pickup' => array('lat' => 7.06, 'lng' => 38.47), 'drop' => array('lat' => 7.05, 'lng' => 38.49)));
check('no weight or size: 1 kg, small; no address: a plain label', is_array($r) && $r['details']['weight_kg'] == 1 && $r['details']['size'] === 'small' && $r['pickup']['address'] !== '' && $r['drop']['address'] !== '');
check('no pin for the seller is refused (a pin is required, no guessing)', is_string(etel_market_link_input(array('pickup' => array('address' => 'x'), 'drop' => $good['drop']))));
check('no pin for the buyer is refused', is_string(etel_market_link_input(array('pickup' => $good['pickup'], 'drop' => array('lat' => '', 'lng' => '')))));
check('a pin outside Ethiopia is refused', is_string(etel_market_link_input(array('pickup' => array('lat' => 51.5, 'lng' => -0.1), 'drop' => $good['drop']))));
check('text instead of numbers is refused', is_string(etel_market_link_input(array('pickup' => array('lat' => 'abc', 'lng' => 'def'), 'drop' => $good['drop']))));
check('an unknown size falls back to small, not an error', ($x = etel_market_link_input(array_merge($good, array('size' => 'huge-yacht')))) && is_array($x) && $x['details']['size'] === 'small');
check('a silly weight is pulled into range (0.1 to 1000 kg)', ($a = etel_market_link_input(array_merge($good, array('weight_kg' => -4)))) && $a['details']['weight_kg'] == 0.1 && ($b = etel_market_link_input(array_merge($good, array('weight_kg' => 99999)))) && $b['details']['weight_kg'] == 1000);
$long = str_repeat('a', 400) . "\x01\x02";
$x = etel_market_link_input(array_merge($good, array('drop' => array('lat' => 7.05, 'lng' => 38.49, 'address' => $long))));
check('a long address is cut to 255 characters with no control characters', is_array($x) && strlen($x['drop']['address']) <= 255 && !preg_match('/[\x00-\x1F]/', $x['drop']['address']));
check('not an array at all is refused', is_string(etel_market_link_input('nope')) && is_string(etel_market_link_input(null)));

echo "choosing the vehicle\n";
$quote = array('ok' => true, 'distance_km' => 5.2, 'eta_min' => 45, 'options' => array(
    array('vehicle_class' => 'bike', 'label' => 'Bicycle', 'price' => 90),
    array('vehicle_class' => 'moto', 'label' => 'Motorbike', 'price' => 120),
    array('vehicle_class' => 'car', 'label' => 'Car', 'price' => 260)));
$p = etel_market_link_pick($quote);
check('a motorbike is the default when it can carry the parcel', $p && $p['vehicle_class'] === 'moto' && $p['fee'] === 120);
$noMoto = $quote; array_splice($noMoto['options'], 1, 1);
$p = etel_market_link_pick($noMoto);
check('without a motorbike it takes the cheapest vehicle that can carry it', $p && $p['vehicle_class'] === 'bike' && $p['fee'] === 90);
check('no vehicle at all gives nothing (never a made-up price)', etel_market_link_pick(array('ok' => true, 'options' => array())) === null && etel_market_link_pick(array('ok' => false, 'message' => 'x')) === null);

echo "the answer\n";
$a = etel_market_link_answer($quote, etel_market_link_pick($quote));
check('answer: ETB, fee, vehicle, distance, time and every option', $a['currency'] === 'ETB' && $a['fee'] === 120 && $a['vehicle_class'] === 'moto' && $a['distance_km'] == 5.2 && $a['eta_min'] == 45 && count($a['options']) === 3 && $a['options'][2]['fee'] === 260);
check('answer holds no PIN, token or phone', strpos(json_encode($a), 'pin') === false && strpos(json_encode($a), 'token') === false && strpos(json_encode($a), 'phone') === false);

echo "wiring (source)\n";
$boot = file_get_contents(__DIR__ . '/../api/boot.php');
$ctl = is_file(__DIR__ . '/../api/controllers/MarketLinkController.php') ? file_get_contents(__DIR__ . '/../api/controllers/MarketLinkController.php') : '';
check('boot.php routes market_delivery_quote to MarketLinkController', preg_match("#case 'market_delivery_quote':[^\\n]*\\n\\s*require __DIR__ \\. '/controllers/MarketLinkController\\.php';#", $boot) === 1);
$k = strpos($ctl, 'etel_market_link_require_key()'); $s = strpos($ctl, 'etel_market_link_is_on('); $q = strpos($ctl, 'etel_package_quote(');
check('the controller checks the service key first, then the switch, then quotes', $k !== false && $s !== false && $q !== false && $k < $s && $s < $q);
check('the switch is off by default (MARKET_LINK_ENABLED, default 0)', strpos($ctl, "etel_env('MARKET_LINK_ENABLED', 'CFG_MARKET_LINK_ENABLED', '0')") !== false);
$quoteCtl = substr($ctl, 0, strpos($ctl, "case 'market_delivery_create'") ?: strlen($ctl));
$quoteLib = substr(file_get_contents($lib), 0, strpos(file_get_contents($lib), '// ---- Step 4') ?: strlen(file_get_contents($lib)));
check('the quote creates nothing: no INSERT, UPDATE or DELETE in the quote code', !preg_match('/\b(INSERT|UPDATE|DELETE)\b/i', $quoteCtl . $quoteLib));
check('the new files are ASCII only', !preg_match('/[^\x00-\x7F]/', $ctl . file_get_contents($lib)));

echo $fails ? "\nFAILED: $fails\n" : "\nAll passed\n";
exit($fails ? 1 : 0);
