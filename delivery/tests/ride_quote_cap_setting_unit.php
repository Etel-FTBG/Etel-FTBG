<?php
/* php delivery/tests/ride_quote_cap_setting_unit.php
 * The owner can set the fare cap percent in Admin > Pricing. Runs the real rides_quote_cap_pct and hub settings rules on SQLite. */
function rides_rule_value($pdo, $key, $default) {
    $s = $pdo->prepare('SELECT rule_value FROM pricing_rules WHERE rule_key=?'); $s->execute(array($key)); $v = $s->fetchColumn();
    return ($v === false || $v === '') ? $default : floatval($v);
}
require __DIR__ . '/../api/lib/ride_quote_cap.php';
require __DIR__ . '/../api/lib/hub_content.php';
$pdo = new PDO('sqlite::memory:'); $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pass = 0; $fail = 0;
function ok($n, $c) { global $pass, $fail; if ($c) $pass++; else { $fail++; echo "FAIL: $n\n"; } }
$pdo->exec('CREATE TABLE pricing_rules (rule_key TEXT, rule_value TEXT)');
ok('no table and nothing saved: 25', rides_quote_cap_pct($pdo) === 25.0);
$pdo->exec("INSERT INTO pricing_rules VALUES ('ride_quote_cap_pct','30')");
ok('the old rule still works', rides_quote_cap_pct($pdo) === 30.0);
$pdo->exec('CREATE TABLE app_hub_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT)');
$pdo->exec("INSERT INTO app_hub_settings VALUES ('ride_quote_cap_pct','15')");
ok('the Admin box wins', rides_quote_cap_pct($pdo) === 15.0);
$pdo->exec("UPDATE app_hub_settings SET setting_value='0'");
ok('0 = no cap', rides_quote_cap_pct($pdo) == 0);
$info = rides_quote_cap_info(15, 200, 500, false, null);
ok('15 percent: a 200 quote is billed at most 230', abs($info['fare'] - 230) < 0.01);
$rules = hub_settings_rules();
ok('Admin may save it', isset($rules['ride_quote_cap_pct']));
$r = isset($rules['ride_quote_cap_pct']) ? $rules['ride_quote_cap_pct'] : 'none';
$c = hub_settings_clean_one($r, '25', 'x'); ok('25 is accepted', $c === array('25', ''));
foreach (array('101', '-1', 'abc', '2.5') as $bad) { $c = hub_settings_clean_one($r, $bad, 'x'); ok("$bad is refused", $c[1] !== ''); }
ok('empty goes back to the default', hub_settings_clean_one($r, '', 'x') === array('', ''));
echo "quote_cap_setting: $pass passed, $fail failed\n";
exit($fail ? 1 : 0);
