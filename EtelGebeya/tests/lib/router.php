<?php
// Router for PHP's built-in server in tests: real files under public/
// (CSS, JS, pictures; the pages ask for /public/assets/...) are served as
// files; everything else goes to the app.
$f = realpath(__DIR__ . '/../..' . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
$pub = realpath(__DIR__ . '/../../public');
if ($f !== false && strpos($f, $pub . DIRECTORY_SEPARATOR) !== 0) { $f = false; }
if ($f !== false && is_file($f) && substr($f, -4) !== '.php') { return false; }
$_SERVER['SCRIPT_NAME'] = '/index.php';
require __DIR__ . '/../../public/index.php';
