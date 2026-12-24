<?php
/**
 * ETEL Pay Y1: the style base and the new Sign in page (markup and files only, no database).
 *   php Etel.Pay/tests/pay_y1_unit.php
 */
$W = __DIR__ . '/../wallet';
$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file($W . '/' . $f) ? (string)file_get_contents($W . '/' . $f) : ''; }

$page = src('login.html');
$base = src('css/ep-base.css');
$css = src('css/ep-signin.css');
$js = src('js/signin.js');

check('the new files are there', $base !== '' && $css !== '' && $js !== '' && src('img/etel-icons.svg') !== '' && src('img/coin.webp') !== '');
foreach (array('outfit-400', 'outfit-700', 'noto-sans-ethiopic-400', 'noto-sans-ethiopic-700') as $f) {
    check("font $f is in the wallet and used", is_file("$W/fonts/$f.woff2") && strpos($base, "fonts/$f.woff2") !== false);
}
$all = $page . $base . $css;
check('no Google Fonts and no other fonts', $page !== '' && !preg_match('/fonts\.googleapis|fonts\.gstatic|Syne|Cormorant|JetBrains|SF Mono|SFMono/i', $all));
check('colours: navy, carbon dark, one gold', stripos($base, '#061230') !== false && stripos($base, '#0D0F14') !== false && stripos($base, '#F6C22B') !== false);
preg_match_all('/font-size:\s*([\d.]+)px/', $base . $css, $m);
$sizes = array_map('floatval', $m[1]);
check('text sizes are only 13, 14, 16, 20, 24, 32', $sizes && !array_diff($sizes, array(13, 14, 16, 20, 24, 32)));
check('gradients only for the soft gold light behind the coin', substr_count($base . $css, 'gradient(') === 1 && strpos($css, 'radial-gradient(') !== false);
check('touch targets are at least 44px', strpos($base . $css, '--tap: 44px') !== false || preg_match('/min-height:\s*(4[4-9]|5\d)px/', $css));

/* the page */
check('one gold button: Continue with Etel-ID', preg_match_all('/class="[^"]*\bbtn-gold\b/', $page) === 1 && preg_match('/<button[^>]*class="[^"]*btn-gold[^"]*"[^>]*id="ep-sso-btn"|<button[^>]*id="ep-sso-btn"[^>]*class="[^"]*btn-gold/', $page));
check('phone or Etel code + password, as before', strpos($page, 'id="l-phone"') !== false && strpos($page, 'id="l-pin"') !== false && strpos($page, 'id="etelid-btn-hero"') !== false);
check('the eye and language buttons have names', preg_match('/<button[^>]*id="l-eye"[^>]*aria-label=/', $page) && preg_match('/<button[^>]*id="ep-lang-btn"[^>]*aria-label=/', $page));
check('a way to create an account and to get help', strpos($page, 'id="create-btn"') !== false && strpos($page, '/delivery/help/?app=pay') !== false);
check('one h1 that says ETEL Pay', preg_match_all('/<h1[ >]/', $page) === 1 && preg_match('#<h1 data-no-i18n="1">ETEL <span>Pay</span></h1>#', $page));
check('no emoji, no old mark', !preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]/u', $page . $js) && strpos($page . $js, "\xe1\x8a\xa2E") === false);
check('no floating buttons: help is a link, the apps button has its place in the top bar', !preg_match('#etel-ai-widget|etel-help-fab#', $page) && strpos($page, 'etel-apps.js') !== false && strpos($page, 'id="si-apps"') !== false);
check('no script written inside the page', $page !== '' && !preg_match('#<script(?![^>]*\ssrc=)[^>]*>|\son(click|load|change)=#i', $page));
check('the sign-in still calls the same server actions', strpos($js, "'ep_login_etelid'") !== false && strpos($js, 'totp_code') !== false && strpos(src('js/pay-sso.js'), "'ep_login_etelid_sso'") !== false);
check('the password is never logged or saved', $js !== '' && !preg_match('/console\.|localStorage|sessionStorage/', $js));
check('page is smaller than before (under 10KB)', $page !== '' && strlen($page) < 10000);

$sw = src('sw.js');
$pre = true; foreach (array('css/ep-base.css', 'css/ep-signin.css', 'js/signin.js', 'img/coin.webp', 'fonts/outfit-400.woff2') as $f) if (strpos($sw, "./$f") === false) $pre = false;
check('service worker keeps the new files, newer than v33', $pre && preg_match('/etelpay-v(\d+)/', $sw, $m2) && (int)$m2[1] > 33);

echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
