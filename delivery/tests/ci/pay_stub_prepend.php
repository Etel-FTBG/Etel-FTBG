<?php
// TEST SERVER ONLY (php -S ... -d auto_prepend_file=this file): lets the group-trip wallet tests run without the live Etel Pay.
// A transfer reference "TESTPAY-<amount>-<last 9 digits of the sender's phone>" counts as a real, completed transfer. Nothing else does.
// Production never loads this file, so the real check in lib/ride_group_pay.php is used there.
if (!function_exists('ride_group_verify_payment')) {
    function ride_group_verify_payment($txRef, $phone, $amount) {
        if (preg_match('/^TESTPAY-(\d+)-(\d{9})$/', (string)$txRef, $m)
            && floatval($m[1]) >= round($amount) - 0.01
            && substr(preg_replace('/[^0-9]/', '', (string)$phone), -9) === $m[2]) {
            return array('status' => 'completed', 'type' => 'send', 'amount' => $m[1]);
        }
        return false;
    }
}
// ETEL AI tests: the road distance Google would give (api/lib/ai_places.php). Here: 1.4 times the straight line.
if (!function_exists('etel_ai_road_km')) {
    function etel_ai_road_km($plat, $plng, $dlat, $dlng) {
        return round(1.4 * rides_haversine_km($plat, $plng, $dlat, $dlng), 2);
    }
}
// ETEL AI tests: who EtelID says a member is (api/lib/ai_member.php asks the live EtelID otherwise).
if (!function_exists('etel_ai_resolve')) {
    function etel_ai_resolve($etelId) {
        $all = json_decode((string) @file_get_contents(sys_get_temp_dir() . '/etel_ai_test_members.json'), true);
        return (is_array($all) && isset($all[$etelId])) ? $all[$etelId] : null;
    }
}
// Receipt checks (api/lib/receipt_check.php): no test talks to a bank. The answers come from a file the test writes: { address: [status, body] }.
if (!function_exists('etel_rc_http')) {
    function etel_rc_http($url) {
        $all = json_decode((string) @file_get_contents(sys_get_temp_dir() . '/etel_rc_test_bank.json'), true);
        return (is_array($all) && isset($all[$url])) ? $all[$url] : array(0, '');
    }
}
