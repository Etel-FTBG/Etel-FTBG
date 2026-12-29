<?php
// Test router for "php -S". Lets a test pick the visitor address, and can switch Coming Soon on. ASCII only.
if (getenv('ETEL_TEST_SOON_FILE')) {
    define('ETEL_SOON_FILE', getenv('ETEL_TEST_SOON_FILE'));
}
if (!empty($_SERVER['HTTP_X_TEST_IP'])) {
    $_SERVER['REMOTE_ADDR'] = $_SERVER['HTTP_X_TEST_IP'];
}
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$file = $_SERVER['DOCUMENT_ROOT'] . $path;
if (substr($path, -4) === '.php' && is_file($file)) {
    chdir(dirname($file));
    require $file;
    return true;
}
return false;
