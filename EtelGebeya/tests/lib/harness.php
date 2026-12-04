<?php
/**
 * Test harness for Etel Gebeya (Market).
 *
 * Runs the REAL app (public/index.php) with PHP's built-in server on a
 * throw-away SQLite database whose tables copy the live column names
 * (read from the live database on 4 Dec 2026). Tests then fetch real
 * pages over HTTP and check the HTML.
 *
 * The app reads SQLite from storage/database.sqlite (fixed path). The
 * harness refuses to run if that file already exists, and deletes it
 * at the end, so it never touches a real local database.
 */

$GLOBALS['EG_FAILS'] = 0;
$GLOBALS['EG_PASSES'] = 0;

function eg_root() { return dirname(__DIR__, 2); }

function eg_schema_sql() {
    return "
CREATE TABLE categories (id INTEGER PRIMARY KEY, name_en TEXT, name_am TEXT, slug TEXT, icon TEXT, commission_pct REAL DEFAULT 0, is_active INTEGER DEFAULT 1, sort_order INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP, parent_id INTEGER);
CREATE TABLE products (id INTEGER PRIMARY KEY, seller_id INTEGER, category_id INTEGER, name_en TEXT, name_am TEXT, slug TEXT, description_en TEXT, description_am TEXT, price REAL, compare_price REAL, cost_price REAL, sku TEXT, barcode TEXT, weight_grams INTEGER, images TEXT, variants TEXT, specs TEXT, stock_qty INTEGER DEFAULT 0, low_stock_alert INTEGER DEFAULT 5, avg_rating REAL DEFAULT 0, review_count INTEGER DEFAULT 0, sales_count INTEGER DEFAULT 0, view_count INTEGER DEFAULT 0, badge TEXT, is_featured INTEGER DEFAULT 0, status TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, sold_count INTEGER DEFAULT 0, is_dropship INTEGER DEFAULT 0, supplier_id INTEGER, supplier_sku TEXT, supplier_product_url TEXT, dropship_lead_days_min INTEGER, dropship_lead_days_max INTEGER);
CREATE TABLE product_images (id INTEGER PRIMARY KEY, product_id INTEGER, path TEXT, sort_order INTEGER, created_at TEXT);
CREATE TABLE reviews (id INTEGER PRIMARY KEY, product_id INTEGER, user_id INTEGER, order_item_id INTEGER, rating INTEGER, title TEXT, body TEXT, is_verified INTEGER, helpful_count INTEGER, seller_reply TEXT, replied_at TEXT, status TEXT, created_at TEXT);
CREATE TABLE sellers (id INTEGER PRIMARY KEY, user_id INTEGER, store_name TEXT, store_name_am TEXT, store_slug TEXT, description_en TEXT, description_am TEXT, logo_url TEXT, banner_url TEXT, phone TEXT, email TEXT, city TEXT, address TEXT, tin_number TEXT, payout_method TEXT, payout_account TEXT, payout_bank_name TEXT, total_sales INTEGER DEFAULT 0, total_revenue REAL DEFAULT 0, avg_rating REAL DEFAULT 0, review_count INTEGER DEFAULT 0, tier TEXT, status TEXT, verified_at TEXT, created_at TEXT, updated_at TEXT, pickup_lat REAL, pickup_lng REAL, pickup_address TEXT);
CREATE TABLE settings (key_name TEXT PRIMARY KEY, value TEXT, updated_at TEXT);
CREATE TABLE users (id INTEGER PRIMARY KEY, full_name TEXT, email TEXT, phone TEXT, password_hash TEXT, locale TEXT, avatar TEXT, status TEXT, email_verified_at TEXT, last_login_at TEXT, created_at TEXT, updated_at TEXT);
";
}

/** Live-like data: one product with status 'active' (the live value). */
function eg_seed_live_like() {
    return "
INSERT INTO categories (id,name_en,slug,sort_order) VALUES (1,'Electronics','electronics',1),(2,'Fashion','fashion',2);
INSERT INTO users (id,full_name,email,status) VALUES (1,'Shop Owner','owner@example.test','active');
INSERT INTO sellers (id,user_id,store_name,store_slug,phone,city,status,verified_at) VALUES (1,1,'EtelGebeya','etelgebeya','0911000000','Hawassa','active','2026-01-01');
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status,is_featured) VALUES (1,1,1,'iphone x','iphone-x',20000,3,'active',1);
";
}

/** Start the app. Returns [process, port]. $extraSql runs after the schema. */
function eg_start($extraSql, $extraEnv = array()) {
    $root = eg_root();
    $db = $root . '/storage/database.sqlite';
    if (file_exists($db)) {
        fwrite(STDERR, "Refusing to run: $db already exists (move it away first).\n");
        exit(2);
    }
    if (!is_dir(dirname($db))) mkdir(dirname($db), 0755, true);
    $pdo = new PDO('sqlite:' . $db);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->exec(eg_schema_sql());
    $pdo->exec($extraSql);
    $pdo = null;

    $port = 18000 + mt_rand(0, 900);
    $env = array_merge(getenv(), array(
        'APP_DB' => 'sqlite',
        'APP_URL' => 'http://127.0.0.1:' . $port,
        'APP_DEBUG' => 'false',
        'APP_ENV' => 'testing',
    ), $extraEnv);
    $sess = eg_session_dir();
    if (!is_dir($sess)) mkdir($sess, 0700, true);
    $cmd = array(PHP_BINARY, '-d', 'session.save_path=' . $sess, '-S', '127.0.0.1:' . $port, '-t', $root, __DIR__ . '/router.php');
    $proc = proc_open($cmd, array(0 => array('pipe', 'r'), 1 => array('file', '/dev/null', 'w'), 2 => array('file', '/dev/null', 'w')), $pipes, $root, $env);
    for ($i = 0; $i < 50; $i++) {
        $s = @fsockopen('127.0.0.1', $port, $en, $es, 0.2);
        if ($s) { fclose($s); break; }
        usleep(100000);
    }
    register_shutdown_function('eg_stop', $proc);
    return array($proc, $port);
}

function eg_stop($proc) {
    if (is_resource($proc)) { proc_terminate($proc); proc_close($proc); }
    $db = eg_root() . '/storage/database.sqlite';
    if (file_exists($db)) @unlink($db);
    foreach ((array)glob(eg_session_dir() . '/sess_*') as $f) @unlink($f);
    @rmdir(eg_session_dir());
}

/** Session files of the test server (kept apart from the system ones). */
function eg_session_dir() { return eg_root() . '/storage/test-sessions'; }

/**
 * Sign in as a user without the login form (its lockout check uses MySQL
 * date maths that SQLite lacks): open a page to get a session, then put
 * the user id into that session file. Returns the cookie to send.
 */
function eg_login_as($port, $userId) {
    list($st, $b, $h) = eg_get($port, '/');
    $cookie = eg_cookie($h);
    $id = substr($cookie, strpos($cookie, '=') + 1);
    $file = eg_session_dir() . '/sess_' . $id;
    file_put_contents($file, (string)@file_get_contents($file) . 'user_id|i:' . (int)$userId . ';');
    return $cookie;
}

/** GET a page. Returns [status, body, headers]. */
function eg_get($port, $path, $cookie = '') {
    $ctx = stream_context_create(array('http' => array(
        'method' => 'GET', 'ignore_errors' => true, 'follow_location' => 0,
        'header' => $cookie !== '' ? "Cookie: $cookie\r\n" : '',
    )));
    $body = @file_get_contents('http://127.0.0.1:' . $port . $path, false, $ctx);
    $headers = isset($http_response_header) ? $http_response_header : array();
    $status = 0;
    if ($headers && preg_match('/\s(\d{3})\s/', $headers[0], $m)) $status = (int)$m[1];
    return array($status, (string)$body, $headers);
}

/** POST a form. Returns [status, body, headers]. */
function eg_post($port, $path, $fields, $cookie = '') {
    $ctx = stream_context_create(array('http' => array(
        'method' => 'POST', 'ignore_errors' => true, 'follow_location' => 0,
        'header' => "Content-Type: application/x-www-form-urlencoded\r\n" . ($cookie !== '' ? "Cookie: $cookie\r\n" : ''),
        'content' => http_build_query($fields),
    )));
    $body = @file_get_contents('http://127.0.0.1:' . $port . $path, false, $ctx);
    $headers = isset($http_response_header) ? $http_response_header : array();
    $status = 0;
    if ($headers && preg_match('/\s(\d{3})\s/', $headers[0], $m)) $status = (int)$m[1];
    return array($status, (string)$body, $headers);
}

/** The session cookie a response sets ("NAME=value"), or ''. */
function eg_cookie($headers) {
    $c = '';
    foreach ($headers as $h) { if (stripos($h, 'Set-Cookie:') === 0) { $c = trim(explode(';', substr($h, 11))[0]); } }
    return $c;
}

/** The Location header of a response, or ''. */
function eg_location($headers) {
    foreach ($headers as $h) { if (stripos($h, 'Location:') === 0) return trim(substr($h, 9)); }
    return '';
}

/** Test database handle (for checking what the app wrote). */
function eg_db() {
    $pdo = new PDO('sqlite:' . eg_root() . '/storage/database.sqlite');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    return $pdo;
}

/** Visible text of a page (tags removed, spaces squeezed). */
function eg_text($html) {
    $html = preg_replace('#<(script|style)\b.*?</\1>#is', ' ', $html);
    $t = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    return trim(preg_replace('/\s+/u', ' ', $t));
}

function eg_ok($cond, $label) {
    if ($cond) { $GLOBALS['EG_PASSES']++; echo "  ok   $label\n"; }
    else { $GLOBALS['EG_FAILS']++; echo "  FAIL $label\n"; }
}

function eg_done() {
    echo "\n" . $GLOBALS['EG_PASSES'] . " passed, " . $GLOBALS['EG_FAILS'] . " failed\n";
    exit($GLOBALS['EG_FAILS'] > 0 ? 1 : 0);
}
