<?php
/**
 * Market: when may the courier's delivery PIN release the seller's money (link step 6).
 *
 * Rule: off by default (EG_ESCROW_PIN_RELEASE). When on, the PIN delivery releases the
 * money only for a seller the admin verified AND a buyer with at least 3 earlier released
 * orders and no dispute ever. Anything else waits for the buyer's own confirmation.
 *
 * Pure rule and wiring (source) only. The real release needs Etel Pay and MySQL and is
 * NOT tested here.
 *
 * Run: php EtelGebeya/tests/market_escrow_rule_unit.php
 */
$fails = 0;
function chk($n, $ok) { global $fails; echo ($ok ? "  PASS  " : "  FAIL  ") . $n . "\n"; if (!$ok) $fails++; }
$root = dirname(__DIR__);
if (!is_file($root . '/app/Core/EscrowRule.php')) { echo "FAILED: EscrowRule is missing\n"; exit(1); }
require_once $root . '/app/Core/Database.php';
require_once $root . '/app/Core/EscrowRule.php';
use App\Core\EscrowRule as R;

echo "decide() - the rule (pure)\n";
chk('all conditions true: release', R::decide(true, true, true, 3, 0) === true);
chk('switch off: wait for the buyer', R::decide(false, true, true, 9, 0) === false);
chk('not delivered by PIN: wait', R::decide(true, false, true, 9, 0) === false);
chk('seller not verified: wait', R::decide(true, true, false, 9, 0) === false);
chk('buyer with only 2 earlier orders: wait', R::decide(true, true, true, 2, 0) === false);
chk('buyer with a dispute in history: wait', R::decide(true, true, true, 9, 1) === false);
chk('a new buyer (0 orders): wait', R::decide(true, true, true, 0, 0) === false);

echo "switch\n";
putenv('EG_ESCROW_PIN_RELEASE'); chk('off when not set', R::enabled() === false);
foreach (array('0', 'no', '', 'maybe') as $v) { putenv('EG_ESCROW_PIN_RELEASE=' . $v); chk('off for "' . $v . '"', R::enabled() === false); }
foreach (array('1', 'on', 'true', 'yes') as $v) { putenv('EG_ESCROW_PIN_RELEASE=' . $v); chk('on for "' . $v . '"', R::enabled() === true); }
putenv('EG_ESCROW_PIN_RELEASE');

echo "wiring (source)\n";
$r = file_get_contents($root . '/app/Core/EscrowRule.php');
$d = file_get_contents($root . '/app/Core/DeliveryJob.php');
chk('maybeRelease checks the switch first', strpos($r, 'self::enabled()') !== false && strpos($r, 'self::enabled()') < strpos($r, 'releaseOrder('));
chk('every seller on the order must be verified', strpos($r, 'verified_at') !== false && strpos($r, 'FROM sellers') !== false);
chk('it uses the normal escrow release, with its own dispute and undelivered checks', strpos($r, '->releaseOrder($orderId') !== false && strpos($r, 'escrowRelease') === false);
chk('it never throws into the page', strpos($r, 'catch (\\Throwable') !== false);
$s = substr($d, strpos($d, 'function syncOrder'));
chk('sync calls the rule only after the job is saved as delivered', strpos($s, "'delivered' && \$p['set']") !== false && strpos($s, 'EscrowRule::maybeRelease') > strpos($s, 'UPDATE orders SET delivery_status'));
chk('DeliveryJob itself still has no escrow or payment code', stripos($d, 'EscrowService') === false && !preg_match('/UPDATE\s+orders\s+SET[^;]*payment_status/i', $d));
chk('the new file is ASCII only', !preg_match('/[^\x00-\x7F]/', $r . $d));

echo $fails ? "\nFAILED: $fails\n" : "\nAll passed\n";
exit($fails ? 1 : 0);
