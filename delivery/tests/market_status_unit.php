<?php
/**
 * Market -> Delivery link, step 5a (Delivery side): PINs back to the Market,
 * and a read-only "how is this job going" answer.
 *
 * Why: a job made for a Market order has a pickup PIN (the seller gives it to
 * the courier) and a delivery PIN (the buyer gives it to the courier). Delivery
 * only showed them to the Market's own account, so nobody could see them and
 * the courier could not finish the job. Now market_delivery_create returns both
 * PINs to the Market server (service key), and the new action
 * market_delivery_status tells the Market how the job is going (never a PIN).
 *
 * No database here: pure rules plus source checks. The real queries need
 * MySQL and are NOT tested by this file.
 *
 * Run: php delivery/tests/market_status_unit.php
 */
$fails = 0;
function check($name, $ok, $info = '') { global $fails; echo ($ok ? "  PASS  " : "  FAIL  ") . $name . ($ok ? '' : '  ' . $info) . "\n"; if (!$ok) $fails++; }

$lib = __DIR__ . '/../api/lib/market_link.php';
require_once __DIR__ . '/../api/lib/package_orders.php';
require_once $lib;
check('the status functions exist', function_exists('etel_market_link_status_name') && function_exists('etel_market_link_status_input') && function_exists('etel_market_link_status'));
if (!function_exists('etel_market_link_status_name')) { echo "FAILED: step 5a is missing\n"; exit(1); }

echo "status words the Market is told\n";
check('pending, assigned, picked_up, delivered, cancelled keep their names', etel_market_link_status_name('pending') === 'pending' && etel_market_link_status_name('assigned') === 'assigned' && etel_market_link_status_name('picked_up') === 'picked_up' && etel_market_link_status_name('delivered') === 'delivered' && etel_market_link_status_name('cancelled') === 'cancelled');
check('in transit counts as picked up', etel_market_link_status_name('in_transit') === 'picked_up');
check('anything unknown is pending, never delivered', etel_market_link_status_name('weird') === 'pending' && etel_market_link_status_name('') === 'pending' && etel_market_link_status_name(null) === 'pending');

echo "what the Market sends\n";
$r = etel_market_link_status_input(array('market_ref' => ' EG-1042 '));
check('a good order code is accepted (spaces trimmed)', is_array($r) && $r['ref'] === 'EG-1042');
foreach (array('', 'ab', 'has space', 'semi;colon', str_repeat('a', 41), 'a/b') as $bad) {
    check('market_ref "' . substr($bad, 0, 12) . '" is refused', is_string(etel_market_link_status_input(array('market_ref' => $bad))));
}
check('missing code or not an array is refused', is_string(etel_market_link_status_input(array())) && is_string(etel_market_link_status_input('x')) && is_string(etel_market_link_status_input(null)));

echo "wiring (source)\n";
$boot = file_get_contents(__DIR__ . '/../api/boot.php');
$ctl = file_get_contents(__DIR__ . '/../api/controllers/MarketLinkController.php');
$src = file_get_contents($lib);
check('boot.php routes market_delivery_status to MarketLinkController', preg_match("#case 'market_delivery_status':[^\\n]*\\n\\s*require __DIR__ \\. '/controllers/MarketLinkController\\.php';#", $boot) === 1);
$c = substr($ctl, strpos($ctl, "case 'market_delivery_status'"));
$k = strpos($c, 'etel_market_link_require_key()'); $s = strpos($c, 'etel_market_link_is_on('); $i = strpos($c, 'etel_market_link_status_input('); $q = strpos($c, 'etel_market_link_status(');
check('order of checks: service key, switch, input, then the lookup', $k !== false && $k < $s && $s < $i && $i < $q);
check('it shares the jobs switch (MARKET_JOBS_ENABLED, default 0)', strpos($c, "etel_env('MARKET_JOBS_ENABLED', 'CFG_MARKET_JOBS_ENABLED', '0')") !== false);
$f = substr($src, strpos($src, 'function etel_market_link_status('));
check('the status answer holds no PIN, phone or token', !preg_match('/pin|phone|token/i', $f));
check('the status code only reads (no INSERT, UPDATE or DELETE)', !preg_match('/\b(INSERT|UPDATE|DELETE)\b/i', substr($src, strpos($src, '// ---- Step 5a'))));
$cr = substr($src, strpos($src, 'function etel_market_link_create'), strpos($src, '// ---- Step 5a') - strpos($src, 'function etel_market_link_create'));
check('the create answer returns both PINs, for a new job and for a repeat', substr_count($cr, "'pickup_pin'") >= 2 && substr_count($cr, "'delivery_pin'") >= 2);
check('the courier flow is untouched (no Market code inside package_orders.php)', stripos(file_get_contents(__DIR__ . '/../api/lib/package_orders.php'), 'market_ref') === false);
check('the new code is ASCII only', !preg_match('/[^\x00-\x7F]/', $ctl . $src));

echo $fails ? "\nFAILED: $fails\n" : "\nAll passed\n";
exit($fails ? 1 : 0);
