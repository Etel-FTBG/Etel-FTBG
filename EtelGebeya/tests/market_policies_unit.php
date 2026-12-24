<?php
/**
 * Market phase 2: rules and help pages, links to them, honest payment list.
 *
 * Runs the real app (tests/lib/harness.php) with Telebirr, CBE Birr and
 * Chapa switched OFF (the same switches checkout uses) and checks:
 *  - /help /terms /privacy /delivery /returns /seller-rules open (they were
 *    404) and each has its title and real sections; /protection-policy too;
 *  - the help page shows the support email and phone from the admin settings;
 *  - the footer links every rules page, and its "Pay with" list has no
 *    dead "#" links and only methods checkout offers; the top bar agrees;
 *  - product, cart-free pages (sell) link the rules; register's /terms works;
 *  - in Amharic, an English-only page says so.
 *
 * Run: php EtelGebeya/tests/market_policies_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
INSERT INTO settings (key_name,value) VALUES ('mail.support','help@example.test'),('site.contact_phone','0911223344');
";
list($proc, $port) = eg_start($seed, array(
    'EG_TELEBIRR_ENABLED' => 'false',
    'EG_CBE_ENABLED'      => 'false',
    'EG_CHAPA_ENABLED'    => 'false',
));

$pagesWanted = array(
    '/help'         => 'Help and contact',
    '/terms'        => 'Market terms',
    '/privacy'      => 'Privacy',
    '/delivery'     => 'Delivery',
    '/returns'      => 'Returns and refunds',
    '/seller-rules' => 'Seller rules',
);

echo "Rules pages open\n";
foreach ($pagesWanted as $path => $title) {
    list($st, $html) = eg_get($port, $path);
    eg_ok($st === 200, "$path opens (200)");
    eg_ok(preg_match('#<h1>\s*' . preg_quote($title, '#') . '\s*</h1>#', $html) === 1, "$path has the heading \"$title\"");
    eg_ok(substr_count($html, 'class="pol-sec"') >= 2, "$path has its sections");
    eg_ok(strpos($html, 'aria-current="page"') !== false, "$path marks itself in the side menu");
}
list($st, $html) = eg_get($port, '/protection-policy');
eg_ok($st === 200, '/protection-policy still opens');

echo "Help page content\n";
list($st, $html) = eg_get($port, '/help');
$text = eg_text($html);
eg_ok(strpos($html, 'mailto:help@example.test') !== false, 'support email comes from the admin settings');
eg_ok(strpos($text, '0911223344') !== false, 'support phone comes from the admin settings');
eg_ok(strpos($html, 'id="payment"') !== false && strpos($html, 'id="problem"') !== false, 'help has #payment and #problem sections');
eg_ok(strpos($text, 'within 5 days after delivery') !== false, 'problem window matches the 5-day auto-release');
eg_ok(strpos($text, ':days') === false && strpos($text, ':email') === false && strpos($text, ':base') === false, 'no unfilled placeholders');
list($st, $html) = eg_get($port, '/privacy');
eg_ok(strpos($html, 'href="/privacy.html"') !== false, 'privacy summary links the full group privacy policy');

echo "Footer and top bar\n";
list($st, $html) = eg_get($port, '/');
$text = eg_text($html);
foreach (array_merge(array_keys($pagesWanted), array('/protection-policy')) as $path) {
    eg_ok(strpos($html, 'href="http://127.0.0.1:' . $port . $path . '"') !== false, "footer links $path");
}
eg_ok(strpos($html, '</html>') !== false, 'homepage renders to the end (no PHP error mid-page)');
$footer = substr($html, (int)strpos($html, '<footer'));
eg_ok(strpos($footer, 'href="#"') === false, 'footer has no dead "#" links');
$footerText = eg_text($footer);
eg_ok(strpos($footerText, 'Telebirr') === false && strpos($footerText, 'CBE Birr') === false, 'footer does not offer Telebirr / CBE Birr when they are off');
eg_ok(strpos($footerText, 'Cash on Delivery') !== false && strpos($footerText, 'ETEL Pay wallet') !== false, 'footer lists the wallet and Cash on Delivery');
$top = substr($html, (int)strpos($html, 'eg-topbar'), 600);
eg_ok(strpos($top, 'Telebirr') === false && stripos($top, 'Cards') === false, 'top bar does not promise Telebirr or cards when they are off');

$main = substr($html, 0, (int)strpos($html, '<footer'));
eg_ok(strpos(eg_text($main), 'Telebirr & CBE Birr') === false, 'homepage "Pay your way" card does not promise Telebirr / CBE Birr when they are off');
// E2 (approved look): the trust bar is gone; the "verified" claim on Home still links to the rule that explains it.
eg_ok(strpos($html, '/seller-rules#verified"') !== false, 'the trusted shops link to the rule that explains "verified"');

echo "Links on the buying and selling pages\n";
list($st, $html) = eg_get($port, '/product/iphone-x');
eg_ok(strpos($html, 'class="eg-policy-links"') !== false && strpos($html, '/returns"') !== false && strpos($html, '/delivery"') !== false, 'product page links Delivery and Returns');
list($st, $html) = eg_get($port, '/sell');
eg_ok(strpos($html, '/seller-rules"') !== false, 'seller sign-up links the Seller rules');
list($st, $html) = eg_get($port, '/register');
eg_ok(strpos($html, '/terms"') !== false && strpos($html, '/privacy"') !== false, 'register page links /terms and /privacy (now real pages)');
$checkoutView = file_get_contents(eg_root() . '/app/Views/storefront/checkout.php');
eg_ok(strpos($checkoutView, "eg_policy_links('policy.links.checkout_lead'") !== false, 'checkout shows the rules line under Place order');
$cartView = file_get_contents(eg_root() . '/app/Views/storefront/cart.php');
eg_ok(strpos($cartView, 'eg_policy_links(') !== false, 'cart shows the rules line under Checkout');

echo "Amharic\n";
list($st, $body, $headers) = eg_get($port, '/lang/am');
$cookie = '';
foreach ($headers as $h) { if (stripos($h, 'Set-Cookie:') === 0) { $cookie = trim(explode(';', substr($h, 11))[0]); } }
list($st, $html) = eg_get($port, '/returns', $cookie);
eg_ok($cookie !== '' && strpos($html, 'class="pol-note"') !== false, 'an English-only page says so in Amharic mode');

eg_done();
