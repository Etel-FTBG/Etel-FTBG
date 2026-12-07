<?php
/**
 * Market -> Delivery link, step 4 (Delivery side): make the job for a Market
 * order the buyer already paid.
 *
 * New service action market_delivery_create. It is OFF by default (its own
 * switch MARKET_JOBS_ENABLED, separate from the quote switch), needs the
 * service key first, a Market account on Delivery (MARKET_BRIDGE_USER_ID),
 * never makes a second job for the same Market order code, refuses when the
 * price changed since the buyer was charged, and marks the job paid so the
 * courier collects no cash.
 *
 * No database here: this checks the pure input rules and, by reading the
 * source, that the action is wired safely. The real job creation (it needs
 * MySQL) is NOT tested by this file.
 *
 * Run: php delivery/tests/market_job_unit.php
 */
$fails = 0;
function check($name, $ok, $info = '') { global $fails; echo ($ok ? "  PASS  " : "  FAIL  ") . $name . ($ok ? '' : '  ' . $info) . "\n"; if (!$ok) $fails++; }

$lib = __DIR__ . '/../api/lib/market_link.php';
require_once __DIR__ . '/../api/lib/package_orders.php';
require_once $lib;
check('the job input function exists', function_exists('etel_market_link_job_input'));
if (!function_exists('etel_market_link_job_input')) { echo "FAILED: step 4 is missing\n"; exit(1); }

$good = array('market_ref' => 'EG-1042', 'expected_fee' => 120,
    'pickup' => array('lat' => 7.0621, 'lng' => 38.4763, 'address' => 'Piassa shop'), 'drop' => array('lat' => 7.05, 'lng' => 38.49, 'address' => 'Buyer home'),
    'weight_kg' => 1.5, 'size' => 'small', 'recipient_name' => 'Abebe', 'recipient_phone' => '0911223344', 'description' => 'Shoes');

echo "what the Market sends\n";
$j = etel_market_link_job_input($good);
check('a good order becomes a job input', is_array($j) && $j['ref'] === 'EG-1042' && $j['expected_fee'] === 120 && $j['recipient_name'] === 'Abebe' && $j['description'] === 'Shoes');
check('pickup and drop pins are kept', is_array($j) && $j['base']['pickup']['lat'] == 7.0621 && $j['base']['drop']['lng'] == 38.49);
check('no description gives a plain one with the order code', ($x = etel_market_link_job_input(array_diff_key($good, array('description' => 1)))) && is_array($x) && strpos($x['description'], 'EG-1042') !== false);
foreach (array('', 'ab', 'has space', 'semi;colon', str_repeat('a', 41), "x\ny\nz", 'a/b/c') as $bad) {
    check('market_ref "' . str_replace("\n", '\\n', substr($bad, 0, 12)) . '" is refused', is_string(etel_market_link_job_input(array_merge($good, array('market_ref' => $bad)))));
}
check('a missing order code is refused', is_string(etel_market_link_job_input(array_diff_key($good, array('market_ref' => 1)))));
foreach (array(0, -5, 'free', null, 99999) as $bad) {
    check('expected_fee ' . var_export($bad, true) . ' is refused', is_string(etel_market_link_job_input(array_merge($good, array('expected_fee' => $bad)))));
}
check('no recipient name is refused', is_string(etel_market_link_job_input(array_merge($good, array('recipient_name' => '  ')))));
check('no shop pin is refused (reuses the quote rules)', is_string(etel_market_link_job_input(array_merge($good, array('pickup' => array('address' => 'x'))))));
check('not an array is refused', is_string(etel_market_link_job_input('x')) && is_string(etel_market_link_job_input(null)));
$x = etel_market_link_job_input(array_merge($good, array('notes' => str_repeat('n', 900) . "\x01")));
check('notes are cut to 400 characters with no control characters', is_array($x) && strlen($x['notes']) <= 400 && !preg_match('/[\x00-\x1F]/', $x['notes']));

echo "wiring (source)\n";
$boot = file_get_contents(__DIR__ . '/../api/boot.php');
$ctl = file_get_contents(__DIR__ . '/../api/controllers/MarketLinkController.php');
$src = file_get_contents($lib);
check('boot.php routes market_delivery_create to MarketLinkController', preg_match("#case 'market_delivery_create':[^\\n]*\\n\\s*require __DIR__ \\. '/controllers/MarketLinkController\\.php';#", $boot) === 1);
$c = substr($ctl, strpos($ctl, "case 'market_delivery_create'"));
$k = strpos($c, 'etel_market_link_require_key()'); $s = strpos($c, 'etel_market_link_is_on('); $i = strpos($c, 'etel_market_link_job_input('); $b = strpos($c, 'MARKET_BRIDGE_USER_ID'); $m = strpos($c, 'etel_market_link_create(');
check('order of checks: service key, switch, input, Market account, then create', $k !== false && $k < $s && $s < $i && $i < $b && $b < $m);
check('the jobs switch is its own and off by default (MARKET_JOBS_ENABLED, default 0)', strpos($c, "etel_env('MARKET_JOBS_ENABLED', 'CFG_MARKET_JOBS_ENABLED', '0')") !== false && strpos($c, 'MARKET_LINK_ENABLED') === false);
check('the Market account must be a real active customer', strpos($c, "role = 'customer'") !== false && strpos($c, 'active = 1') !== false);
$f = substr($src, strpos($src, 'function etel_market_link_create'));
check('an existing job for the same order code is returned, not duplicated', strpos($f, 'etel_market_link_find(') !== false && strpos($f, "'repeat' => true") !== false && strpos($f, 'etel_market_link_find(') < strpos($f, 'etel_package_create('));
check('a price that changed since the buyer was charged is refused before any job exists', strpos($f, "intval(\$pick['fee']) !== intval(\$job['expected_fee'])") !== false && strpos($f, "'code' => 409") !== false && strpos($f, "'code' => 409") < strpos($f, 'etel_package_create('));
check('the job is marked paid and tagged with market_ref, never as cash', strpos($f, "payment_status = 'paid', market_ref = ?") !== false && strpos($f, "'payment_method' => 'telebirr'") !== false && strpos($f, "'cash'") === false);
check('market_ref is unique in the database (one job per Market order)', strpos($src, 'UNIQUE KEY uq_orders_market_ref') !== false);
check('Delivery re-quotes the price itself, it never trusts one from the Market', strpos($f, 'etel_package_quote(') !== false);
check('a cancelled job is recognised, any other is not (pure)', function_exists('etel_market_link_is_cancelled') && etel_market_link_is_cancelled(array('status' => 'cancelled')) === true && etel_market_link_is_cancelled(array('status' => 'delivered')) === false && etel_market_link_is_cancelled(array('status' => 'pending')) === false && etel_market_link_is_cancelled(null) === false);
check('a cancelled job frees its order code so a fresh job can be made', strpos($f, 'etel_market_link_is_cancelled($have)') !== false && strpos($f, "SET market_ref = NULL WHERE id = ? AND status = 'cancelled'") !== false && strpos($f, "SET market_ref = NULL") < strpos($f, 'etel_package_create('));
check('the new files are ASCII only', !preg_match('/[^\x00-\x7F]/', $ctl . $src));

echo $fails ? "\nFAILED: $fails\n" : "\nAll passed\n";
exit($fails ? 1 : 0);
