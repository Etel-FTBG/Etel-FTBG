<?php
// Registration stays open while Coming Soon is ON, everything else stays closed. Runs the real api/boot.php behind PHP's built-in web server,
// as a stranger from outside (no pass). A temporary copy with an empty in-memory database: only the gate's answer is looked at.   php delivery/tests/soon_signup_unit.php
$root = dirname(__DIR__, 2);
if (getenv('ETEL_ROOT')) $root = getenv('ETEL_ROOT');
$tmp = sys_get_temp_dir() . '/soon_signup_' . getmypid(); @mkdir($tmp);
$cfg = $tmp . '/coming_soon.data.php';
$site = $tmp . '/site';   // a copy of the API and the gate; db() answers with an empty database
foreach (array('delivery/api', 'EtelGroup/php') as $d) {
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root . '/' . $d, FilesystemIterator::SKIP_DOTS)) as $f) {
        $rel = substr($f->getPathname(), strlen($root) + 1);
        if (preg_match('#(^|/)(config\.php|\.env|data/coming_soon[^/]*)$#', $rel)) continue;
        @mkdir(dirname($site . '/' . $rel), 0755, true); copy($f->getPathname(), $site . '/' . $rel);
    }
}
$boot = $site . '/delivery/api/boot.php';
file_put_contents($boot, str_replace('function db() {', "function db() { static \$t; if (!\$t) \$t = new PDO('sqlite::memory:'); return \$t;", file_get_contents($boot)));
file_put_contents($cfg, "<?php http_response_code(404); exit; ?>\n" . json_encode(array('on' => true, 'message_en' => 'Soon', 'secret' => str_repeat('d', 64))));
file_put_contents($tmp . '/pre.php', "<?php define('ETEL_SOON_FILE', " . var_export($cfg, true) . "); \$_SERVER['REMOTE_ADDR'] = '41.0.0.9'; \$_SERVER['SERVER_ADDR'] = '91.0.0.1'; putenv('DB_PASS=not-a-real-password'); putenv('TOKEN_SECRET=' . hash('sha256', 'test only')); putenv('DB_HOST=127.0.0.1'); putenv('DB_NAME=none'); putenv('DB_USER=none');");
$port = 8700 + getmypid() % 200;
$srv = proc_open(array(PHP_BINARY, '-d', 'auto_prepend_file=' . $tmp . '/pre.php', '-S', '127.0.0.1:' . $port, '-t', $site), array(1 => array('file', $tmp . '/out', 'w'), 2 => array('file', $tmp . '/err', 'w')), $pipes);
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $port); $i++) usleep(100000);
function call($port, $action) {
    $c = stream_context_create(array('http' => array('method' => 'POST', 'header' => "Content-Type: application/json\r\n", 'content' => json_encode(array('action' => $action)), 'ignore_errors' => true, 'timeout' => 10)));
    return (string) @file_get_contents('http://127.0.0.1:' . $port . '/delivery/api/boot.php', false, $c);
}
$fail = 0;
function check($n, $c) { global $fail; echo ($c ? '  PASS  ' : '  FAIL  ') . $n . "\n"; if (!$c) $fail++; }
$closed = function ($a) use ($port) { return strpos(call($port, $a), '"code":"coming_soon"') !== false; };
foreach (array('etelid_login', 'work_apply_sso', 'work_apply_status', 'work_apply_courier', 'work_apply_business', 'work_apply_driver_info', 'work_apply_driver', 'get_config', 'app_status', 'ping') as $a) {
    check('open for registration: ' . $a, !$closed($a));
}
foreach (array('register', 'login', 'sg_login', 'admin_etelid_login', 'customer_get_orders', 'courier_go_online', 'courier_get_profile', 'driver_go_online', 'driver_get_profile', 'ride_request', 'sg_update_profile', 'sg_doc_submit', 'driver_courier_apply', 'admin_register_driver', 'place_order', '') as $a) {
    check('still closed: ' . ($a === '' ? '(no action)' : $a), $closed($a));
}
proc_terminate($srv); proc_close($srv);
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) { $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname()); }
@rmdir($tmp);
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n";
exit($fail ? 1 : 0);
