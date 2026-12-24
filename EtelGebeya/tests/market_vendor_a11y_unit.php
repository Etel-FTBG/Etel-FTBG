<?php
/**
 * Market phase 4: seller sign-up form and accessibility.
 *
 * Runs the real app (tests/lib/harness.php) and checks:
 *  - /sell: every box has a label tied to it, autofill hints, a required
 *    rules checkbox, a "what you need to know" box and a security token;
 *  - the server refuses a post without the token or without the rules
 *    box (no account is made) and keeps what the person typed; a full
 *    post makes a PENDING shop and opens the vendor panel;
 *  - home and product pages have no button without a name; the quantity
 *    buttons, the search button and the heart buttons are named; the
 *    Description / Reviews tabs are real tabs.
 *
 * Run: php EtelGebeya/tests/market_vendor_a11y_unit.php
 */
require __DIR__ . '/lib/harness.php';

list($proc, $port) = eg_start(eg_seed_live_like());

/** Buttons with no text and no aria-label (icon-only buttons nobody can name). */
function eg_unnamed_buttons($html) {
    $bad = array();
    preg_match_all('#<button\b([^>]*)>(.*?)</button>#is', $html, $m, PREG_SET_ORDER);
    foreach ($m as $b) {
        $attrs = $b[1];
        $text = trim(html_entity_decode(strip_tags($b[2]), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        if ($text === '' && !preg_match('/\saria-label="[^"]+"/', $attrs) && !preg_match('/\saria-labelledby="[^"]+"/', $attrs)) {
            $bad[] = substr(trim($b[0]), 0, 90);
        }
    }
    return $bad;
}

echo "Seller sign-up form\n";
list($st, $html, $h) = eg_get($port, '/sell');
$cookie = eg_cookie($h);
eg_ok($st === 200, '/sell opens (200)');
preg_match('#<form method="POST"[^>]*class="sell-form".*?</form>#s', $html, $fm);
$form = $fm ? $fm[0] : '';
eg_ok($form !== '', 'the form is there');
preg_match_all('#<input\b[^>]*>#', $form, $inputs);
$visible = 0; $labelled = 0;
foreach ($inputs[0] as $in) {
    if (strpos($in, 'type="hidden"') !== false) continue;
    $visible++;
    if (preg_match('/\sid="([^"]+)"/', $in, $idm) && strpos($form, 'for="' . $idm[1] . '"') !== false) $labelled++;
}
eg_ok($visible === 6 && $labelled === 6, "every box has its own label ($labelled of $visible)");
foreach (array('name' => 'name', 'email' => 'email', 'phone' => 'tel', 'store_name' => 'organization', 'password' => 'new-password') as $field => $ac) {
    eg_ok(preg_match('#name="' . $field . '"[^>]*autocomplete="' . $ac . '"#', $form) === 1, "$field has autocomplete=\"$ac\"");
}
eg_ok(preg_match('#type="checkbox"[^>]*name="accept_terms"[^>]*required#', $form) === 1, 'rules checkbox is required');
eg_ok(strpos($form, '/seller-rules"') !== false && strpos($form, '/terms"') !== false && strpos($form, '/privacy"') !== false, 'checkbox links Seller rules, Market terms and Privacy');
eg_ok(preg_match('#name="_token" value="([a-f0-9]{64})"#', $form, $tm) === 1, 'form carries a security token');
$token = $tm ? $tm[1] : '';
$text = eg_text($html);
eg_ok(strpos($text, 'What you need to know') !== false && strpos($text, 'Our team checks every new shop') !== false, 'explains review before selling');
eg_ok(strpos($text, 'sales fee (commission)') !== false && strpos($text, '5 days after delivery') !== false, 'explains the fee and the payout');
eg_ok(strpos($text, 'Get paid fast') === false, 'no vague "Get paid fast" promise');

echo "Server checks\n";
$good = array('name' => 'Abebe Test', 'email' => 'abebe@example.test', 'phone' => '0911000001', 'store_name' => 'Abebe Shop', 'password' => 'longpassword1', 'accept_terms' => '1');
list($st, $b, $h) = eg_post($port, '/sell', $good, $cookie);
eg_ok($st === 302 && substr(eg_location($h), -5) === '/sell', 'no token: sent back to the form');
list($st, $html) = eg_get($port, '/sell', $cookie);
eg_ok(strpos(eg_text($html), 'The form expired') !== false, 'no token: says the form expired');
preg_match('#name="_token" value="([a-f0-9]{64})"#', $html, $tm); $token = $tm ? $tm[1] : $token;

$noTerms = $good; unset($noTerms['accept_terms']); $noTerms['_token'] = $token;
list($st, $b, $h) = eg_post($port, '/sell', $noTerms, $cookie);
list($st, $html) = eg_get($port, '/sell', $cookie);
eg_ok(strpos(eg_text($html), 'Please tick the box') !== false, 'no rules tick: clear message');
eg_ok(strpos($html, 'role="alert"') !== false, 'the message is announced (role="alert")');
eg_ok(strpos($html, 'value="Abebe Shop"') !== false && strpos($html, 'value="abebe@example.test"') !== false, 'what was typed is kept');
eg_ok(strpos($html, 'longpassword1') === false, 'the password is never sent back');
$n = (int)eg_db()->query("SELECT COUNT(*) FROM users WHERE email='abebe@example.test'")->fetchColumn();
eg_ok($n === 0, 'no account is made without the rules tick');

preg_match('#name="_token" value="([a-f0-9]{64})"#', $html, $tm); $token = $tm ? $tm[1] : $token;
$full = $good; $full['_token'] = $token;
list($st, $b, $h) = eg_post($port, '/sell', $full, $cookie);
eg_ok($st === 302 && substr(eg_location($h), -13) === '/vendor-panel', 'full form: opens the vendor panel');
$row = eg_db()->query("SELECT s.status FROM sellers s JOIN users u ON u.id = s.user_id WHERE u.email='abebe@example.test'")->fetch(PDO::FETCH_ASSOC);
eg_ok($row && $row['status'] === 'pending', 'the new shop waits for review (pending)');

echo "Buttons and tabs\n";
foreach (array('/', '/product/iphone-x') as $p) {
    list($st, $html) = eg_get($port, $p);
    $bad = eg_unnamed_buttons($html);
    eg_ok(count($bad) === 0, "$p has no button without a name" . ($bad ? ': ' . $bad[0] : ''));
}
list($st, $html) = eg_get($port, '/product/iphone-x');
eg_ok(preg_match('#aria-label="Decrease quantity"#', $html) && preg_match('#aria-label="Increase quantity"#', $html), 'quantity buttons are named');
eg_ok(preg_match('#class="qty-input"[^>]*aria-label="Quantity"#', $html) === 1, 'quantity box is named');
eg_ok(preg_match('#role="tablist"#', $html) && substr_count($html, 'role="tab"') === 2 && substr_count($html, 'role="tabpanel"') === 2, 'Description / Reviews are real tabs');
eg_ok(preg_match('#id="tabbtn-desc" aria-selected="true" aria-controls="tab-desc"#', $html) === 1, 'the open tab says it is selected');
// E4 (approved look): the product page script is in its own file.
eg_ok(strpos($html, 'js/market-e4.js') !== false && strpos((string)file_get_contents(eg_root() . '/public/assets/js/market-e4.js'), 'function tabKey(') !== false, 'arrow keys move between tabs');
eg_ok(preg_match('#class="eg-search-btn" aria-label="Search products"#', $html) === 1, 'search button is named');

eg_done();
