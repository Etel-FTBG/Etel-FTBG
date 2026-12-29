<?php
/**
 * ETEL Pay Y8: desktop wallet. Page and file checks.
 *   php Etel.Pay/tests/pay_y8_unit.php
 */
$W = __DIR__ . '/../wallet';
$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file("$W/$f") ? (string)file_get_contents("$W/$f") : ''; }
foreach (array('wallet', 'send', 'topup', 'qr', 'pay-links', 'history', 'safety') as $p) {
    $h = src("$p.html");
    check("$p: loads the computer layout", strpos($h, 'css/ep-desktop.css') !== false && strpos($h, 'js/ep-desktop.js') !== false);
}
foreach (array('login', 'pay') as $p) check("$p: stays as it is (also used signed out)", strpos(src("$p.html"), 'ep-desktop') === false);
$css = src('css/ep-desktop.css'); $js = src('js/ep-desktop.js'); $sw = src('sw.js');
$outside = preg_replace('#/\*.*?\*/#s', '', (string)strstr($css, '@media', true));
check('every computer rule is inside the 1024px block (phones are not changed)', $css !== '' && preg_match('/@media \(min-width: 1024px\)/', $css) && preg_match_all('/\{/', $outside) <= 1);
check('the menu calls no server and moves no money', $js !== '' && !preg_match('/EP_API|fetch\(|XMLHttpRequest|innerHTML|\.click\(\)/', $js));
check('nothing under 13px', $css !== '' && !preg_match('/font-size:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px/', $css));
check('files stay small', $js !== '' && strlen($js) < 30000 && strlen($css) < 30000);
check('service worker knows the new files', preg_match('/etelpay-v(\d+)/', $sw, $m) && (int)$m[1] >= 43 && strpos($sw, 'ep-desktop.js') !== false && strpos($sw, 'ep-desktop.css') !== false);
echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
