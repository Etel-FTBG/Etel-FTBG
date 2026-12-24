<?php
// Run: php delivery/tests/agents/backend_riders.php   (needs the local MariaDB test database from run_integration.sh; it only adds and then removes its own rows)
// A5 "My riders": the read-only progress added to fa_agent_referrals. Runs the REAL controller and lib files. Checks: trips so far and days left for each rider
// still inside the window, a rider with the repeat bonus already earned gets no progress, an old rider gets none, short or unpaid trips do not count,
// the count stops at the required number, only this agent's riders, a pending agent is refused, the phone stays masked, nothing is written.
error_reporting(E_ALL); ini_set('display_errors', '1');
define('APP_VER', 'test'); define('TOKEN_SECRET_FINAL', 'test-secret');
date_default_timezone_set('Africa/Addis_Ababa');
$API = dirname(__DIR__, 2) . '/api';
class Resp extends Error { public $data; public $code2; public $ok; }
function ok($d = null) { $r = new Resp('ok'); $r->ok = true; $r->data = $d; throw $r; }
function fail($m, $c = 400, $x = array()) { $r = new Resp($m); $r->ok = false; $r->code2 = $c; $r->data = $x; throw $r; }
function db() { global $PDO; return $PDO; }
function require_auth($pdo) { return $GLOBALS['CUR']; }
$PDO = new PDO('mysql:host=127.0.0.1;dbname=etel_delivery;charset=utf8mb4', 'etel', 'etel_test_pw', array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC));
$PASS = 0; $FAILS = array();
function t($name, $cond, $extra = '') { global $PASS, $FAILS; if ($cond) $PASS++; else $FAILS[] = $name . ($extra !== '' ? '  -> ' . $extra : ''); }
$tag = 'A5T' . substr(md5(uniqid('', true)), 0, 6);
function mkuser($phone) { global $PDO, $tag; $PDO->prepare('INSERT INTO users (name, phone, password_hash, created_at) VALUES (?,?,?,NOW())')->execute(array($GLOBALS['tag'] . ' u', $phone, 'x')); return intval($PDO->lastInsertId()); }
function mkagent($uid, $status, $code) { global $PDO; $PDO->prepare("INSERT INTO fa_agents (user_id, full_name, phone, venue_name, venue_zone, payout_phone, code, status, created_at) VALUES (?,?,?,?,?,?,?,?,NOW())")
    ->execute(array($uid, 'Agent ' . $code, '0911000' . substr($code, -3), 'Venue', 'Z', '0911000' . substr($code, -3), $code, $status)); return intval($PDO->lastInsertId()); }
function mkref($agent, $rider, $status, $daysAgoFirst) { global $PDO;
    $first = $daysAgoFirst === null ? null : date('Y-m-d H:i:s', time() - 86400 * $daysAgoFirst);
    $PDO->prepare("INSERT INTO fa_referrals (agent_id, rider_user_id, claimed_at, status, first_ride_at, created_at) VALUES (?,?,NOW(),?,?,NOW())")->execute(array($agent, $rider, $status, $first)); return intval($PDO->lastInsertId()); }
function ride($rider, $hoursAfterFirst, $first, $km = 4, $mins = 12, $paid = 85, $status = 'completed') { global $PDO;
    $end = date('Y-m-d H:i:s', strtotime($first) + 3600 * $hoursAfterFirst); $start = date('Y-m-d H:i:s', strtotime($end) - $mins * 60);
    $PDO->prepare('INSERT INTO rides (passenger_id, driver_id, distance_km, traveled_km, fare_final, fare_paid, payment_method, status, started_at, arrived_at, completed_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
        ->execute(array($rider, 1, $km, $km, $paid, $status === 'completed' ? $paid : 0, 'wallet', $status, $start, $end, $end, $start)); }
function call($action, $body, $user) { $GLOBALS['CUR'] = $user; global $API, $PDO;
    try { require $API . '/controllers/FieldAgentController.php'; throw new Exception('no response'); } catch (Resp $r) { return $r; } }
function days($daysAgo) { return date('Y-m-d H:i:s', time() - 86400 * $daysAgo); }

$au = mkuser('0900' . rand(100000, 999999)); $agent = mkagent($au, 'approved', 'T' . rand(10000, 99999));
$bu = mkuser('0900' . rand(100000, 999999)); $other = mkagent($bu, 'approved', 'T' . rand(10000, 99999));
$pu = mkuser('0900' . rand(100000, 999999)); $pend = mkagent($pu, 'pending', 'T' . rand(10000, 99999));
$riders = array();
foreach (array('r2', 'r0', 'r3', 'old', 'paid', 'short', 'unpaid', 'claimed', 'theirs') as $k) $riders[$k] = mkuser('0911' . rand(100000, 999999));
$ref = array();
$ref['r2'] = mkref($agent, $riders['r2'], 'qualified', 5);       ride($riders['r2'], 0, days(5)); ride($riders['r2'], 30, days(5));
$ref['r0'] = mkref($agent, $riders['r0'], 'qualified', 1);       ride($riders['r0'], 0, days(1));
$ref['r3'] = mkref($agent, $riders['r3'], 'qualified', 10);      foreach (array(0, 20, 40, 60, 80) as $h) ride($riders['r3'], $h, days(10));
$ref['old'] = mkref($agent, $riders['old'], 'qualified', 45);    ride($riders['old'], 0, days(45)); ride($riders['old'], 30, days(45));
$ref['paid'] = mkref($agent, $riders['paid'], 'qualified', 6);   foreach (array(0, 10, 20) as $h) ride($riders['paid'], $h, days(6));
$PDO->prepare("INSERT INTO fa_earnings (agent_id, referral_id, kind, amount, status, earned_at, created_at) VALUES (?,?,?,?,?,NOW(),NOW())")->execute(array($agent, $ref['paid'], 'repeat3', 20, 'paid'));
$ref['short'] = mkref($agent, $riders['short'], 'qualified', 3); ride($riders['short'], 0, days(3)); ride($riders['short'], 5, days(3), 0.2, 1); ride($riders['short'], 9, days(3), 4, 12, 85, 'cancelled');
$ref['unpaid'] = mkref($agent, $riders['unpaid'], 'qualified', 3); ride($riders['unpaid'], 0, days(3)); ride($riders['unpaid'], 5, days(3), 4, 12, 0);
$ref['claimed'] = mkref($agent, $riders['claimed'], 'claimed', null);
$ref['theirs'] = mkref($other, $riders['theirs'], 'qualified', 2); ride($riders['theirs'], 0, days(2));

$before = array('e' => $PDO->query('SELECT COUNT(*) FROM fa_earnings')->fetchColumn(), 'r' => $PDO->query('SELECT COUNT(*) FROM fa_referrals')->fetchColumn(), 'n' => $PDO->query('SELECT COUNT(*) FROM fa_notifications')->fetchColumn());
$r = call('fa_agent_referrals', array(), array('id' => $au));
t('the call answers ok', $r->ok === true, json_encode($r->data));
$by = array(); foreach ($r->data['referrals'] as $x) $by[$x['id']] = $x;
t('this agent sees 8 riders, not the other agent\'s', count($by) === 8 && !isset($by[$ref['theirs']]), (string) count($by));
$p = function ($k) use ($by, $ref) { return $by[$ref[$k]]['progress']; };
t('2 trips so far: trips 2, need 3, about 25 days left', $p('r2')['trips'] === 2 && $p('r2')['need'] === 3 && $p('r2')['days_left'] >= 24 && $p('r2')['days_left'] <= 26, json_encode($p('r2')));
t('1 trip so far: trips 1, about 29 days left', $p('r0')['trips'] === 1 && $p('r0')['days_left'] >= 28 && $p('r0')['days_left'] <= 30, json_encode($p('r0')));
t('five trips count only up to the 3 needed', $p('r3')['trips'] === 3 && $p('r3')['need'] === 3, json_encode($p('r3')));
t('a rider outside the 30 day window has no progress', $p('old') === null);
t('a rider whose repeat bonus is already earned has no progress', $p('paid') === null);
t('short trips and cancelled trips do not count (only the first one)', $p('short')['trips'] === 1, json_encode($p('short')));
t('an unpaid trip does not count (only the first one)', $p('unpaid')['trips'] === 1, json_encode($p('unpaid')));
t('a rider who has not ridden yet has no progress', $p('claimed') === null);
t('the rider phone is still masked', strpos($by[$ref['r2']]['rider'], '*') !== false || strpos($by[$ref['r2']]['rider'], 'X') !== false || strpos($by[$ref['r2']]['rider'], "\xe2\x80\xa2") !== false, $by[$ref['r2']]['rider']);
t('every old field is still there (id, rider, claimed_at, status, reason, earnings)', !array_diff(array('id', 'rider', 'claimed_at', 'status', 'reason', 'earnings'), array_keys($by[$ref['r2']])));
$after = array('e' => $PDO->query('SELECT COUNT(*) FROM fa_earnings')->fetchColumn(), 'r' => $PDO->query('SELECT COUNT(*) FROM fa_referrals')->fetchColumn(), 'n' => $PDO->query('SELECT COUNT(*) FROM fa_notifications')->fetchColumn());
t('nothing was written (earnings, referrals, notifications unchanged)', $before === $after, json_encode(array($before, $after)));
$r2 = call('fa_agent_referrals', array(), array('id' => $pu));
t('a pending agent gets a list with no progress and no error', $r2->ok === true && $r2->data['referrals'] === array());
$r3 = call('fa_agent_referrals', array(), array('id' => $riders['r2']));
t('a rider who is not an agent is refused (403)', $r3->ok === false && $r3->code2 === 403);

// clean up only what this test made
$ids = implode(',', array_map('intval', array_merge(array($au, $bu, $pu), array_values($riders))));
$PDO->exec("DELETE FROM fa_earnings WHERE agent_id IN ($agent,$other,$pend)"); $PDO->exec("DELETE FROM fa_referrals WHERE agent_id IN ($agent,$other,$pend)");
$PDO->exec("DELETE FROM rides WHERE passenger_id IN ($ids)"); $PDO->exec("DELETE FROM fa_agents WHERE id IN ($agent,$other,$pend)"); $PDO->exec("DELETE FROM users WHERE id IN ($ids)");
echo 'PASSED: ' . $PASS . "\n"; echo 'FAILED: ' . count($FAILS) . "\n"; foreach ($FAILS as $f) echo '  FAIL ' . $f . "\n"; exit(count($FAILS) ? 1 : 0);
