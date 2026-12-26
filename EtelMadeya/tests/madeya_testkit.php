<?php
/* Etel Madeya test kit. It copies the app to a temp folder, gives the copy a throwaway database, a pretend EtelID and a
   sign-in helper, and runs it with "php -S". The repo folder is never changed. Never upload the tests folder.
   Database: MADEYA_TEST_DB_HOST / _PORT / _USER / _PASS (default 127.0.0.1, 3399, root, empty).
   MADEYA_SRC = another copy of the app to test (used to prove that a new test fails on the old code). */
$GLOBALS['kit'] = array('pass' => 0, 'fails' => array());
function t($name, $ok, $extra = '') { if ($ok) $GLOBALS['kit']['pass']++; else $GLOBALS['kit']['fails'][] = $name . ($extra !== '' ? ' -> ' . $extra : ''); }
function kit_finish() {
    $f = $GLOBALS['kit']['fails'];
    echo $f ? implode("\n", $f) . "\n" . count($f) . " FAILED, " . $GLOBALS['kit']['pass'] . " passed\n" : "ALL PASS\n" . $GLOBALS['kit']['pass'] . " checks passed\n";
    exit($f ? 1 : 0);
}
function kit_env($k, $d) { $v = getenv($k); return $v === false ? $d : $v; }
function kit_copy($from, $to) {
    @mkdir($to, 0755, true);
    foreach (scandir($from) as $n) {
        if ($n === '.' || $n === '..' || $n === 'tests' || $n === 'uploads' || $n === 'logs') continue;
        if (is_dir("$from/$n")) kit_copy("$from/$n", "$to/$n"); else copy("$from/$n", "$to/$n");
    }
}
function kit_rm($d) { foreach (scandir($d) as $n) { if ($n === '.' || $n === '..') continue; if (is_dir("$d/$n") && !is_link("$d/$n")) kit_rm("$d/$n"); else unlink("$d/$n"); } rmdir($d); }
function kit_sql_file($pdo, $file, $db) {
    $s = str_replace('`Etel-Madeya`', "`$db`", preg_replace('/^--.*$/m', '', file_get_contents($file)));
    foreach (preg_split('/;\s*(\n|$)/', $s) as $q) if (trim($q) !== '') $pdo->exec($q);
}
/** Starts everything. Returns array(base url, pdo, folder of the copy). */
function kit_start($dbName) {
    $src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
    $host = kit_env('MADEYA_TEST_DB_HOST', '127.0.0.1'); $port = kit_env('MADEYA_TEST_DB_PORT', '3399');
    $user = kit_env('MADEYA_TEST_DB_USER', 'root'); $pw = kit_env('MADEYA_TEST_DB_PASS', '');
    try { $pdo = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pw, array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC)); }
    catch (Exception $e) { echo "No test database: " . $e->getMessage() . "\n"; exit(1); }
    $pdo->exec("DROP DATABASE IF EXISTS `$dbName`");
    kit_sql_file($pdo, "$src/database.sql", $dbName);
    kit_sql_file($pdo, "$src/migration_add_etelid_sso.sql", $dbName);
    kit_sql_file($pdo, "$src/migration_add_driver_vehicles.sql", $dbName);

    $top = sys_get_temp_dir() . '/madeya_' . bin2hex(random_bytes(5)); $app = "$top/Etel-Madeya";
    kit_copy($src, $app); @mkdir("$top/sess");
    $c = file_get_contents("$app/includes/config.php");
    foreach (array('DB_HOST' => "$host;port=$port", 'DB_NAME' => $dbName, 'DB_USER' => $user, 'DB_PASS' => $pw, 'ETELID_SERVICE_KEY' => 'test-key') as $k => $v)
        $c = preg_replace("/^define\('$k', '[^']*'\)/m", "define('$k', " . var_export($v, true) . ")", $c);
    file_put_contents("$app/includes/config.php", $c);
    /* Pretend EtelID: the password "right" is good for every account. */
    file_put_contents("$app/includes/etelid_bridge.php", '<?php
function etelid_bridge_authenticate($i, $p, $c = "") { return $p === "right" ? array("member" => array("phone" => $i, "full_name" => "Test Person", "etel_id" => "T1")) : array("error" => "Wrong password"); }
function etelid_bridge_sso_redeem($c, $s, $a = "") { return array("error" => "Wrong code"); }
function etelid_bridge_normalize_phone($p) { return substr(preg_replace("/\D+/", "", (string)$p), -9); }
function etelid_bridge_check_role($s, $p) { return null; }');
    /* Test sign-in: exists only in this temp copy. */
    file_put_contents("$app/test_as.php", '<?php session_start(); foreach ($_GET as $k => $v) $_SESSION[$k] = $v; echo "ok";');
    file_put_contents("$app/test_conf.php", '<?php require __DIR__ . "/includes/config.php"; echo ini_get("display_errors");');

    $s = stream_socket_server('tcp://127.0.0.1:0'); $p = (int) substr(strrchr(stream_socket_get_name($s, false), ':'), 1); fclose($s);
    $proc = proc_open(array(PHP_BINARY, '-d', "session.save_path=$top/sess", '-S', "127.0.0.1:$p", '-t', $top), array(1 => array('file', "$top/out.log", 'a'), 2 => array('file', "$top/out.log", 'a')), $pipes);
    register_shutdown_function(function () use ($proc, $top, $pdo, $dbName) {
        proc_terminate($proc); if (!getenv('MADEYA_KEEP')) { kit_rm($top); $pdo->exec("DROP DATABASE IF EXISTS `$dbName`"); }
    });
    for ($i = 0; $i < 100 && !@fsockopen('127.0.0.1', $p); $i++) usleep(50000);
    return array("http://127.0.0.1:$p/Etel-Madeya", $pdo, $app);
}
/** One visitor with an own cookie jar. */
class Visitor {
    public $base; public $jar = ''; public $code = 0; public $raw = '';
    function __construct($base, $session = array()) { $this->base = $base; if ($session) $this->get('/test_as.php?' . http_build_query($session)); }
    function send($path, $body = null, $headers = array()) {
        $h = curl_init($this->base . $path); $set = '';
        curl_setopt_array($h, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_COOKIE => $this->jar, CURLOPT_TIMEOUT => 30, CURLOPT_PROXY => '',
            CURLOPT_HEADERFUNCTION => function ($c, $l) use (&$set) { if (preg_match('/^Set-Cookie:\s*(PHPSESSID=[^;]+)/i', $l, $m)) $set = $m[1]; return strlen($l); }));
        if ($body !== null) curl_setopt($h, CURLOPT_POSTFIELDS, is_array($body) ? http_build_query($body) : $body);
        $this->raw = (string) curl_exec($h); $this->code = curl_getinfo($h, CURLINFO_HTTP_CODE); curl_close($h);
        if ($set) $this->jar = $set;
        $j = json_decode($this->raw, true); return is_array($j) ? $j : array();
    }
    function get($path) { return $this->send($path); }
    function api($action, $fields = array(), $headers = array()) { return $this->send('/api/index.php', array('action' => $action) + $fields, $headers); }
    function admin($action, $fields = array(), $headers = array()) { return $this->send('/admin/api.php', array('action' => $action) + $fields, $headers); }
}
