<?php
/** Gebeya: the words on the shop must not promise payment methods that the settings may have switched off.
 *  php EtelGebeya/tests/payment_wording_unit.php */
$f = 0; function t($ok, $n) { global $f; echo ($ok ? '  PASS  ' : '  FAIL  ') . $n . "\n"; if (!$ok) $f++; }
$dir = __DIR__ . '/../app/Views/i18n/';
$names = ['Telebirr', 'CBE Birr', "\u{1274}\u{120C}\u{1265}\u{122D}", "\u{1232}\u{1262}\u{12A2}"];
foreach (['en', 'am'] as $l) {
    $raw = file_get_contents($dir . $l . '.json'); $j = json_decode($raw, true);
    t(is_array($j), "$l.json is valid");
    foreach (['storefront.checkout.chapa_sub', 'storefront.cart.pay_online_chapa'] as $k) {
        $v = $j[$k] ?? ''; $hit = false; foreach ($names as $n) if (strpos($v, $n) !== false) $hit = true;
        t($v !== '' && !$hit, "$l: $k talks about Chapa only, it does not name Telebirr or CBE Birr as if they were part of it");
    }
    t(!isset($j['storefront.topbar.pay_line']), "$l: the old fixed 'Pay with Telebirr, CBE Birr or Cards' line is gone");
}
$en = json_decode(file_get_contents($dir . 'en.json'), true);
$bad = [];
foreach ($en as $k => $v) {
    if (!is_string($v) || strpos($k, 'policy.') === 0 || strpos($k, 'storefront.policy.') === 0 || strpos($k, 'success') !== false || strpos($k, 'checkout') !== false) continue;
    if (preg_match('/\b(pay(ment)?s?|buy)\b[^.]{0,40}(Telebirr|CBE Birr)/i', $v)) $bad[] = $k;
}
t(!$bad, 'no other fixed line says "pay with Telebirr/CBE Birr": ' . implode(',', $bad));
exit($f ? 1 : 0);
