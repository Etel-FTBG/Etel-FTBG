<?php
/**
 * Market -> Delivery link: the list of what the Market owes Delivery.
 *
 * Delivery pays the courier for a Market job, so the Market owes the fee for every DELIVERED job.
 * Staff see the list (by market_ref) in Admin > Money > "Market owes" and mark a batch repaid.
 * Cancelled, unfinished, free and already repaid jobs are never owed.
 *
 * Pure rules and source checks only. The real queries need MySQL and are NOT tested here.
 *
 * Run: php delivery/tests/market_owed_unit.php
 */
$fails = 0;
function check($name, $ok, $info = '') { global $fails; echo ($ok ? "  PASS  " : "  FAIL  ") . $name . ($ok ? '' : '  ' . $info) . "\n"; if (!$ok) $fails++; }
$lib = __DIR__ . '/../api/lib/market_owed.php';
if (!is_file($lib)) { echo "FAILED: the owes list is missing\n"; exit(1); }
require_once __DIR__ . '/../api/lib/package_orders.php';
require_once $lib;

echo "who owes what (pure)\n";
$rows = array(
    array('id' => 1, 'market_ref' => 'EG-1', 'order_code' => 'ETP-A', 'status' => 'delivered', 'delivery_fee' => '120.00', 'delivered_at' => '2026-12-01 10:00:00', 'market_repaid_at' => null),
    array('id' => 2, 'market_ref' => 'EG-2', 'order_code' => 'ETP-B', 'status' => 'cancelled', 'delivery_fee' => 90, 'market_repaid_at' => null),
    array('id' => 3, 'market_ref' => 'EG-3', 'order_code' => 'ETP-C', 'status' => 'in_transit', 'delivery_fee' => 80, 'market_repaid_at' => null),
    array('id' => 4, 'market_ref' => 'EG-4', 'order_code' => 'ETP-D', 'status' => 'delivered', 'delivery_fee' => 60, 'market_repaid_at' => '2026-12-02 09:00:00'),
    array('id' => 5, 'market_ref' => null, 'order_code' => 'ETP-E', 'status' => 'delivered', 'delivery_fee' => 70, 'market_repaid_at' => null),
    array('id' => 6, 'market_ref' => 'EG-6', 'order_code' => 'ETP-F', 'status' => 'delivered', 'delivery_fee' => 0, 'market_repaid_at' => null),
    array('id' => 7, 'market_ref' => 'EG-7', 'order_code' => 'ETP-G', 'status' => 'delivered', 'delivery_fee' => 150, 'delivered_at' => '2026-12-03 11:00:00', 'market_repaid_at' => null),
);
$s = etel_market_owed_summary($rows);
check('only delivered, unrepaid Market jobs with a fee are owed', array_map(function ($j) { return $j['market_ref']; }, $s['jobs']) === array('EG-1', 'EG-7'));
check('the total adds up (120 + 150)', $s['total'] === 270 && $s['count'] === 2);
check('up_to_id is the highest owed job, so a job delivered later is not settled by mistake', $s['up_to_id'] === 7);
check('nothing owed gives an empty list', ($e = etel_market_owed_summary(array())) && $e['total'] === 0 && $e['count'] === 0 && $e['up_to_id'] === 0 && $e['jobs'] === array());
check('junk rows are ignored', etel_market_owed_summary(array('x', null, 5))['count'] === 0);
foreach (array('', 'Telebirr 0911', 'BANK#12/ab-c.d_e') as $ok) check('reference "' . $ok . '" is allowed', etel_market_owed_reference($ok) === trim($ok));
foreach (array("a\nb", 'x;DROP', '<b>', str_repeat('a', 61)) as $bad) check('reference "' . str_replace("\n", '\\n', substr($bad, 0, 10)) . '" is refused', etel_market_owed_reference($bad) === null);

echo "wiring (source)\n";
$lb = file_get_contents($lib);
$ct = file_get_contents(__DIR__ . '/../api/controllers/MarketOwedController.php');
$boot = file_get_contents(__DIR__ . '/../api/boot.php');
$js = file_get_contents(__DIR__ . '/../js/admin-money.js');
check('both actions are routed', preg_match("#case 'admin_market_owed_report': case 'admin_market_owed_settle':\\s+require __DIR__ \\. '/controllers/MarketOwedController\\.php';#", $boot) === 1);
check('both actions are Delivery-only admin actions', substr_count($boot, "'admin_market_owed_report','admin_market_owed_settle'") === 1);
check('viewing needs finance.view and changing needs finance.manage', preg_match("#admin_market_owed_report':.*?finance\\.view.*?admin_market_owed_settle':.*?finance\\.manage#s", $ct) === 1);
check('only delivered jobs are listed and settled', substr_count($lb, "status = 'delivered'") >= 2);
check('settling never touches a repaid job twice and stays within up_to_id', strpos($lb, 'market_repaid_at IS NULL AND id <= ?') !== false);
check('it records only: no fee, status or payment column is changed', !preg_match('/UPDATE\s+orders\s+SET\s+(?!market_repaid)/i', $lb));
check('the admin screen has the Market owes tab and a confirm before settling', strpos($js, "'Market owes'") !== false && strpos($js, 'admin_market_owed_settle') !== false && strpos($js, 'window.confirm') !== false);
check('the new files are ASCII only', !preg_match('/[^\x00-\x7F]/', $lb . $ct));

echo $fails ? "\nFAILED: $fails\n" : "\nAll passed\n";
exit($fails ? 1 : 0);
