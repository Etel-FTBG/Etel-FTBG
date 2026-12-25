<?php
/**
 * E9 of the approved look: "Sell on ETEL Gebeya" (G8).
 *  - why join in three cards and three steps, one clear "Open my shop";
 *  - the fee line in the agreed words, never a percent;
 *  - ETEL Pay is not promised: it is "coming soon";
 *  - the sign-up form keeps every field.
 *
 * Run: php EtelGebeya/tests/market_e9_unit.php
 */
require __DIR__ . '/lib/harness.php';

list($proc, $port) = eg_start(eg_seed_live_like());
list($st, $html) = eg_get($port, '/sell');
$main = substr($html, (int)strpos($html, '<main'), (int)strpos($html, '<footer') - (int)strpos($html, '<main'));
$text = eg_text($main);

eg_ok($st === 200 && preg_match('#css/market-e9\.css\?v=\d#', $html) === 1, 'opens with market-e9.css');
eg_ok(preg_match('#<h1>\s*Sell to all of Hawassa on ETEL Gebeya\s*</h1>#', $main) === 1, 'heading');
foreach (array('Free to join', 'We deliver', 'Paid to telebirr or bank') as $t) eg_ok(strpos($text, $t) !== false, "card: $t");
eg_ok(substr_count($main, '<li class="w-step"') === 3, 'three steps');
eg_ok(strpos($text, 'The sales fee is agreed with you when your shop is approved.') !== false, 'the fee line, in the agreed words');
eg_ok(!preg_match('/\d\s*%/', $text), 'no percent');
eg_ok(preg_match('#class="w-open"[^>]*href="\#open-shop"#', $main) === 1 && strpos($main, 'id="open-shop"') !== false, '"Open my shop" goes to the form');
eg_ok(strpos($text, 'Already selling?') !== false && strpos($main, '/login"') !== false, 'seller sign-in');
eg_ok(strpos($text, 'coming soon') !== false, 'ETEL Pay is not promised');
eg_ok(strpos($main, 'linear-gradient') === false, 'no gradient');
foreach (array('_token', 'name', 'email', 'phone', 'store_name', 'password', 'accept_terms') as $f) {
    eg_ok(strpos($main, 'name="' . $f . '"') !== false, "form field $f");
}
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
foreach (array('w.kicker', 'w.title', 'w.lead', 'w.free', 'w.deliver', 'w.paid', 'w.s1', 'w.s1_text', 'w.s2', 'w.s2_text', 'w.s3', 'w.s3_text', 'w.fee', 'w.open', 'w.already', 'w.signin') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "text $k in English and Amharic");
}

eg_done();
