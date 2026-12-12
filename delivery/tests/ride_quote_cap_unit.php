<?php
/**
 * Ride fare versus quote and the peak-window check (no database needed).
 *
 *   php delivery/tests/ride_quote_cap_unit.php
 *
 * Covers api/lib/ride_quote_cap.php (cap at estimate + X percent, rules that skip the cap) and
 * api/lib/ride_peak_check.php (surge covering most of the week, overlaps, very high multipliers).
 */
define('APP_VER', 'test');
require_once __DIR__ . '/../api/lib/ride_fare.php';
require_once __DIR__ . '/../api/lib/ride_quote_cap.php';
require_once __DIR__ . '/../api/lib/ride_peak_check.php';
require_once __DIR__ . '/../api/lib/ride_open_alert.php';

$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }

/* ---- quote cap ---- */
$i = rides_quote_cap_info(25, 205.68, 527.41, false, null);   // ride 372
check('ride 372: meter 527.41 against quote 205.68 is capped', $i['applies'] && $i['capped']);
check('ride 372: final fare is quote + 25 percent = 257.10', abs($i['fare'] - 257.10) < 0.005);
check('ride 372: the meter value is kept for the office', abs($i['uncapped'] - 527.41) < 0.005);

$i = rides_quote_cap_info(25, 200, 230, false, null);
check('a fare inside the limit is charged as metered', $i['applies'] && !$i['capped'] && abs($i['fare'] - 230) < 0.005);
check('a fare above the estimate but inside the limit is flagged "over" for the warning', $i['over'] === true);

$i = rides_quote_cap_info(25, 200, 180, false, null);
check('a fare below the estimate is never raised and not "over"', abs($i['fare'] - 180) < 0.005 && $i['over'] === false);

$i = rides_quote_cap_info(25, 200, 250, false, null);
check('a fare exactly at the limit is not capped', !$i['capped'] && abs($i['fare'] - 250) < 0.005);

$i = rides_quote_cap_info(0, 200, 900, false, null);
check('cap percent 0 switches the cap off', $i['applies'] && !$i['capped'] && abs($i['fare'] - 900) < 0.005 && $i['cap'] === null);

$i = rides_quote_cap_info(25, 200, 900, true, null);
check('an open trip (no destination) is not capped', empty($i['applies']) && abs($i['fare'] - 900) < 0.005);

$i = rides_quote_cap_info(25, 0, 900, false, null);
check('no estimate on the ride: no cap', empty($i['applies']));

$i = rides_quote_cap_info(25, 200, 900, false, 250);
check('a trip with an agreed price is left to the agreed price rule', empty($i['applies']));

$i = rides_quote_cap_info(10, 100, 120, false, null);
check('another percent works (10 percent: 100 -> cap 110)', $i['capped'] && abs($i['fare'] - 110) < 0.005);

/* ---- peak windows ---- */
$live = json_decode('[{"label":"Morning rush","days":[4,5,6,7,1,2,3],"start":"18:00","end":"20:00","multiplier":1.2},{"label":"Evening","days":[3,4,5,1,2,6,7],"start":"12:00","end":"02:00","multiplier":1.2},{"label":"nights","days":[2,1,3,4,5,7,6],"start":"06:00","end":"08:30","multiplier":1.2},{"label":"Over night","days":[2,1,3,4,5,6,7],"start":"09:00","end":"11:30","multiplier":1.3},{"label":"Midnight","days":[3,1,2,4,5,6,7],"start":"11:30","end":"24:00","multiplier":1.5}]', true);
$w = rides_peak_windows_warnings($live);
$txt = implode(' | ', $w);
check('the 17 Nov live schedule is flagged for covering most of the week', strpos($txt, 'percent of the week') !== false);
check('the 17 Nov live schedule is flagged for overlaps', strpos($txt, 'overlap') !== false);

$good = array(
    array('label' => 'Morning rush', 'days' => array(1, 2, 3, 4, 5, 6, 7), 'start' => '06:30', 'end' => '09:00', 'multiplier' => 1.2),
    array('label' => 'Evening rush', 'days' => array(1, 2, 3, 4, 5, 6, 7), 'start' => '16:30', 'end' => '19:30', 'multiplier' => 1.3),
    array('label' => 'Weekend night', 'days' => array(5, 6), 'start' => '19:30', 'end' => '23:00', 'multiplier' => 1.2),
);
check('a normal rush-hour schedule gives no warning', count(rides_peak_windows_warnings($good)) === 0);

$wrapA = array(array('label' => 'A', 'days' => array(5), 'start' => '22:00', 'end' => '02:00', 'multiplier' => 1.2),
               array('label' => 'B', 'days' => array(6), 'start' => '01:00', 'end' => '03:00', 'multiplier' => 1.2));
check('an overnight window that runs into the next day overlaps correctly', count(rides_peak_windows_warnings($wrapA)) === 1);

$sundayWrap = array(array('label' => 'A', 'days' => array(7), 'start' => '23:00', 'end' => '01:00', 'multiplier' => 1.2),
                    array('label' => 'B', 'days' => array(1), 'start' => '00:00', 'end' => '02:00', 'multiplier' => 1.2));
check('Sunday night runs into Monday', count(rides_peak_windows_warnings($sundayWrap)) === 1);

$noOverlap = array(array('label' => 'A', 'days' => array(5), 'start' => '22:00', 'end' => '02:00', 'multiplier' => 1.2),
                   array('label' => 'B', 'days' => array(5), 'start' => '02:00', 'end' => '06:00', 'multiplier' => 1.2));
check('windows that only touch do not overlap', count(rides_peak_windows_warnings($noOverlap)) === 0);

$high = array(array('label' => 'Crazy', 'days' => array(1), 'start' => '10:00', 'end' => '11:00', 'multiplier' => 2.5));
check('a multiplier above 1.5 is flagged', count(rides_peak_windows_warnings($high)) === 1);
check('no windows: no warnings', count(rides_peak_windows_warnings(array())) === 0);

/* ---- peak window names against their times (audit C6) ---- */
$labTxt = function ($ws) { return implode(' | ', rides_peak_windows_warnings($ws)); };
check('the 17 Nov live schedule is flagged: "Morning rush" at 18:00', strpos($txt, '"Morning rush" is named for the morning but it starts at 18:00') !== false);
check('the 17 Nov live schedule is flagged: "Evening" from 12:00', strpos($txt, '"Evening" is named for the evening but it starts at 12:00') !== false);
check('the built-in default schedule has no label warning', count(rides_peak_label_warnings(rides_default_peak_windows())) === 0);
check('good names (Morning rush 06:30, Evening rush 16:30, Weekend night Fri-Sat 19:30) give no warning', count(rides_peak_label_warnings($good)) === 0);
$eth = array(array('label' => 'Morning rush 6-9am', 'days' => array(1, 2, 3, 4, 5), 'start' => '12:00', 'end' => '15:00', 'multiplier' => 1.2));
$t = $labTxt($eth);
check('a time range in the name that differs from the times is flagged', strpos($t, 'says 6 to 9 but the times are 12:00 to 15:00') !== false, $t);
check('and it says this looks like the Ethiopian clock', strpos($t, 'Ethiopian clock') !== false, $t);
$ok = array(array('label' => 'Rush 6-9am', 'days' => array(1), 'start' => '06:00', 'end' => '09:00', 'multiplier' => 1.2),
            array('label' => 'Evening 4pm-8pm', 'days' => array(2), 'start' => '16:00', 'end' => '20:00', 'multiplier' => 1.2),
            array('label' => 'Lunch 12:00-14:00', 'days' => array(3), 'start' => '12:00', 'end' => '14:00', 'multiplier' => 1.2),
            array('label' => 'Late 22-02', 'days' => array(4), 'start' => '22:00', 'end' => '02:00', 'multiplier' => 1.2));
check('a time range in the name that matches gives no warning (am/pm, 24h, past midnight)', count(rides_peak_label_warnings($ok)) === 0, $labTxt($ok));
$wd = array(array('label' => 'Weekday rush', 'days' => array(1, 2, 3, 4, 5, 6), 'start' => '07:00', 'end' => '09:00', 'multiplier' => 1.2));
check('"weekday" with Saturday ticked is flagged', strpos($labTxt($wd), 'says weekdays but Saturday is ticked') !== false);
$we = array(array('label' => 'Weekend night', 'days' => array(1, 6), 'start' => '20:00', 'end' => '23:00', 'multiplier' => 1.2));
check('"weekend" with Monday ticked is flagged', strpos($labTxt($we), 'says weekend but Monday to Thursday is ticked') !== false);
$fr = array(array('label' => 'Friday night', 'days' => array(6), 'start' => '20:00', 'end' => '23:00', 'multiplier' => 1.2));
check('a named day that is not ticked is flagged', strpos($labTxt($fr), 'names Friday but that day is not ticked') !== false);
$dl = array(array('label' => 'Daily rush', 'days' => array(1, 2, 3), 'start' => '07:00', 'end' => '09:00', 'multiplier' => 1.2));
check('"daily" with 3 days is flagged', strpos($labTxt($dl), 'says every day but only 3 day(s) are ticked') !== false);
$nm = array(array('label' => 'Month end rush', 'days' => array(1), 'start' => '07:00', 'end' => '09:00', 'multiplier' => 1.2),
            array('label' => 'Sunrise', 'days' => array(2), 'start' => '05:00', 'end' => '07:00', 'multiplier' => 1.2));
check('words that only look like days (Month, Sunrise) are not flagged', count(rides_peak_label_warnings($nm)) === 0, $labTxt($nm));
$nt = array(array('label' => 'Night', 'days' => array(1), 'start' => '10:00', 'end' => '12:00', 'multiplier' => 1.2));
check('"Night" starting at 10:00 is flagged', strpos($labTxt($nt), 'named for the night') !== false);
check('a name with no time or day words gives no label warning', count(rides_peak_label_warnings(array(array('label' => 'Window 1', 'days' => array(1), 'start' => '10:00', 'end' => '12:00')))) === 0);
check('the window summary is readable', rides_peak_window_summary(array('days' => array(1, 2, 3, 4, 5), 'start' => '06:00', 'end' => '09:00', 'multiplier' => 1.3)) === 'Mon-Fri, 06:00 to 09:00 (x1.3)');

/* ---- open trip alert level (audit I3) ---- */
$o = rides_open_alert_info(500, true, null, 0, 620);
check('open alert: an open trip at 620 reaches the level 500', $o['applies'] && $o['over'] && $o['level'] === 500);
$o = rides_open_alert_info(500, true, null, 0, 499.99);
check('open alert: 499.99 is below the level', $o['applies'] && !$o['over']);
$o = rides_open_alert_info(500, true, null, 0, 500);
check('open alert: exactly the level counts as reached', $o['applies'] && $o['over']);
check('open alert: level 0 switches it off', !rides_open_alert_info(0, true, null, 0, 9999)['applies']);
check('open alert: a normal trip (has a destination) is not an open trip', !rides_open_alert_info(500, false, null, 200, 9999)['applies']);
check('open alert: an agreed price is left alone', !rides_open_alert_info(500, true, 250, 0, 9999)['applies']);
check('open alert: an open trip that somehow has an estimate uses the quote rule, not this one', !rides_open_alert_info(500, true, null, 300, 9999)['applies']);

/* ---- database part: rides_quote_cap_apply on a throwaway in-memory database (skipped without pdo_sqlite) ---- */
if (extension_loaded('pdo_sqlite')) {
    $issues = array();
    function rides_sweeper_issue($pdo, $rideId, $reporterId, $category, $details, $status) {
        global $issues; $issues[] = array($rideId, $category, $details, $status);
    }
    $db = new PDO('sqlite::memory:');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec("CREATE TABLE pricing_rules (rule_key TEXT, rule_value TEXT)");
    $db->exec("CREATE TABLE ride_issues (ride_id INT, category TEXT, details TEXT)");
    $db->exec("CREATE TABLE app_hub_settings (setting_key TEXT, setting_value TEXT)");
    $db->exec("CREATE TABLE rides (id INT, fare_estimate REAL, fare_final REAL, agreed_fare REAL, open_trip INT, driver_id INT, fare_breakdown_json TEXT)");
    $b = json_encode(array('fare_base' => 100, 'fare_distance' => 305.7, 'fare_total' => 527.41));
    $db->exec("INSERT INTO rides VALUES (372, 205.68, 527.41, NULL, 0, 5, '" . $b . "')");
    $db->exec("INSERT INTO rides VALUES (373, 200, 230, NULL, 0, 5, '" . $b . "')");
    $db->exec("INSERT INTO rides VALUES (374, 0, 800, NULL, 1, 5, '" . $b . "')");
    $db->exec("INSERT INTO rides VALUES (375, 200, 900, 250, 0, 5, '" . $b . "')");

    $fare = rides_quote_cap_apply($db, 372, 527.41);
    $row = $db->query("SELECT fare_final, fare_breakdown_json FROM rides WHERE id=372")->fetch(PDO::FETCH_ASSOC);
    $bj = json_decode($row['fare_breakdown_json'], true);
    check('apply: ride 372 is billed 257.10', abs($fare - 257.10) < 0.005 && abs(floatval($row['fare_final']) - 257.10) < 0.005);
    check('apply: the saved breakdown keeps estimate, cap, the meter value and the new total',
        $bj['quote_estimate'] == 205.68 && $bj['quote_capped'] == 1 && $bj['quote_uncapped'] == 527.41 && abs($bj['fare_total'] - 257.10) < 0.005);
    check('apply: the office gets one review item', count($issues) === 1 && $issues[0][1] === 'fare_review' && strpos($issues[0][2], 'Fare capped') === 0);

    $fare = rides_quote_cap_apply($db, 373, 230);
    $row = $db->query("SELECT fare_final, fare_breakdown_json FROM rides WHERE id=373")->fetch(PDO::FETCH_ASSOC);
    $bj = json_decode($row['fare_breakdown_json'], true);
    check('apply: a fare inside the limit is unchanged but the estimate is saved', abs($fare - 230) < 0.005 && floatval($row['fare_final']) == 230 && $bj['quote_estimate'] == 200 && $bj['quote_capped'] == 0 && $bj['quote_over'] == 1);

    check('apply: an open trip fare is never changed', abs(rides_quote_cap_apply($db, 374, 800) - 800) < 0.005);
    $open = $db->query("SELECT fare_breakdown_json FROM rides WHERE id=374")->fetch(PDO::FETCH_ASSOC);
    $ob = json_decode($open['fare_breakdown_json'], true);
    check('open alert: the level (default 500) and the result are saved in the breakdown', $ob['open_alert_level'] == 500 && $ob['open_alert_over'] == 1, $open['fare_breakdown_json']);
    $openIssues = array_filter($issues, function ($i) { return $i[0] == 374; });
    check('open alert: the office gets one review item for the open trip', count($openIssues) === 1 && strpos(array_values($openIssues)[0][2], 'Open trip fare ETB 800.00 reached the alert level ETB 500') === 0, json_encode($openIssues));
    $db->exec("INSERT INTO app_hub_settings VALUES ('ride_open_alert_etb', '1000')");
    $db->exec("INSERT INTO rides VALUES (376, 0, 800, NULL, 1, 5, '{}')");
    rides_quote_cap_apply($db, 376, 800);
    $b376 = json_decode($db->query("SELECT fare_breakdown_json FROM rides WHERE id=376")->fetchColumn(), true);
    check('open alert: with the owner level 1000, a fare of 800 is saved as not over', $b376['open_alert_level'] == 1000 && $b376['open_alert_over'] == 0);
    $live = rides_open_alert_live($db, array('open_trip' => 1, 'fare_estimate' => 0, 'agreed_fare' => null), 1200);
    check('open alert: live answer says over at 1200 with level 1000', $live['open_alert_level'] === 1000 && $live['open_alert_over'] === 1, json_encode($live));
    $live = rides_open_alert_live($db, array('open_trip' => 1, 'fare_estimate' => 0, 'agreed_fare' => null), 300);
    check('open alert: live answer says not over at 300', $live['open_alert_over'] === 0);
    check('open alert: a quoted trip gets the quote fields, not the open ones', !isset(rides_quote_cap_live($db, array('open_trip' => 0, 'fare_estimate' => 200, 'agreed_fare' => null), 230)['open_alert_level']));
    check('open alert: live answer for an open trip carries no quote fields', !isset(rides_quote_cap_live($db, array('open_trip' => 1, 'fare_estimate' => 0, 'agreed_fare' => null), 1200)['quote_estimate']) && rides_quote_cap_live($db, array('open_trip' => 1, 'fare_estimate' => 0, 'agreed_fare' => null), 1200)['open_alert_over'] === 1);
    $db->exec("DELETE FROM app_hub_settings");
    check('apply: an agreed price is left alone', abs(rides_quote_cap_apply($db, 375, 250) - 250) < 0.005);
    check('apply: an unknown ride returns the fare it was given', abs(rides_quote_cap_apply($db, 999, 123) - 123) < 0.005);
} else {
    echo "  SKIP  database part (no pdo_sqlite)\n";
}

echo $fails ? "\n$fails FAILED\n" : "\nall passed\n";
exit($fails ? 1 : 0);
