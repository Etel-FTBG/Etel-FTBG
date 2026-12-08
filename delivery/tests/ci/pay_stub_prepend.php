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
