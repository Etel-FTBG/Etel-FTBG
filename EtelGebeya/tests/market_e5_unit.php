<?php
/**
 * E5 of the approved look: the shop page (G5) and shop logo, cover, phone, map and hours.
 *  - cover, logo, name with the Verified badge, rating, area, open or closed;
 *  - Call and Map only when the shop chose to show them; the payout phone stays private;
 *  - tabs Products / About / Reviews, category buttons, the new product cards;
 *  - "Save settings" works with the live columns (it wrote a column that does not exist).
 *
 * Run: php EtelGebeya/tests/market_e5_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE shop_profile (seller_id INTEGER PRIMARY KEY, public_phone TEXT, show_map INTEGER, opens TEXT, closes TEXT);
INSERT INTO user_roles (user_id,role) VALUES (1,'vendor');
UPDATE sellers SET phone='0911999888', pickup_lat=7.05, pickup_lng=38.47, description_en='Phones in Piassa.' WHERE id=1;
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status) VALUES (2,1,2,'cap','cap',200,3,'active');
";
list($proc, $port) = eg_start($seed);
function ids($html) { preg_match_all('#<article class="pc" data-id="(\d+)"#', $html, $m); sort($m[1]); return implode(',', $m[1]); }

echo "Shop page\n";
list($st, $html) = eg_get($port, '/vendor/etelgebeya');
eg_ok($st === 200 && preg_match('#css/market-e5\.css\?v=\d#', $html) === 1, 'opens with market-e5.css');
eg_ok(strpos($html, 'class="s-cover"') !== false && strpos($html, 'class="h-logo s-logo"') !== false, 'cover and logo places');
eg_ok(preg_match('#role="tab"[^>]*>\s*Products \(2\)#', $html) === 1 && preg_match('#role="tab"[^>]*>\s*About#', $html) === 1 && preg_match('#role="tab"[^>]*>\s*Reviews#', $html) === 1, 'tabs Products (2), About, Reviews');
eg_ok(ids($html) === '1,2', 'the new product cards');
eg_ok(strpos($html, '?cat=2"') !== false, 'category buttons');
list(, $h2) = eg_get($port, '/vendor/etelgebeya?cat=2');
eg_ok(ids($h2) === '2', 'a category button filters');
eg_ok(strpos($html, '0911999888') === false, 'the payout phone is not shown');
eg_ok(strpos($html, 'href="tel:') === false && strpos($html, 'maps') === false && strpos($html, 'Open until') === false, 'no Call, Map or hours until the shop sets them');

echo "The shop sets them\n";
$shop = eg_login_as($port, 1);
list($st, $html) = eg_get($port, '/vendor-panel/settings', $shop);
eg_ok($st === 200 && strpos($html, 'vendor-panel/shop-look') !== false && strpos($html, 'name="logo"') !== false && strpos($html, 'name="cover"') !== false, 'settings has logo, cover, phone, map and hours');
$tok = preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '';
eg_post($port, '/vendor-panel/shop-look', array('_token' => $tok, 'public_phone' => '0916 22 33 44', 'show_map' => '1', 'opens' => '00:00', 'closes' => '23:59'), $shop);
list(, $html) = eg_get($port, '/vendor/etelgebeya');
eg_ok(strpos($html, 'href="tel:0916223344"') !== false, 'Call uses the public number');
eg_ok(strpos($html, 'query=7.05') !== false && strpos($html, '38.47') !== false, 'Map opens the pickup pin');
eg_ok(strpos(eg_text($html), 'Open until 23:59') !== false, 'opening hours');
eg_post($port, '/vendor-panel/shop-look', array('_token' => $tok, 'public_phone' => '<script>', 'opens' => 'xx', 'closes' => ''), $shop);
list(, $html) = eg_get($port, '/vendor/etelgebeya');
eg_ok(strpos($html, 'href="tel:') === false && strpos($html, 'query=7.05') === false && strpos($html, 'Open until') === false, 'bad or empty values show nothing');

if (function_exists('imagecreatetruecolor')) {
    echo "Logo upload\n";
    $im = imagecreatetruecolor(900, 900);
    ob_start(); imagepng($im); $png = ob_get_clean();
    $send = function ($bytes) use ($port, $tok, $shop) {
        $b = 'egtest';
        $body = "--$b\r\nContent-Disposition: form-data; name=\"_token\"\r\n\r\n$tok\r\n"
              . "--$b\r\nContent-Disposition: form-data; name=\"logo\"; filename=\"x.php.png\"\r\nContent-Type: image/png\r\n\r\n$bytes\r\n--$b--\r\n";
        file_get_contents('http://127.0.0.1:' . $port . '/vendor-panel/shop-look', false, stream_context_create(array('http' => array(
            'method' => 'POST', 'ignore_errors' => true, 'follow_location' => 0, 'content' => $body,
            'header' => "Content-Type: multipart/form-data; boundary=$b\r\nCookie: $shop\r\n"))));
    };
    $logo = function () { $db = new PDO('sqlite:' . eg_root() . '/storage/database.sqlite'); return (string)$db->query('SELECT logo_url FROM sellers WHERE id=1')->fetchColumn(); };
    $send('<?php echo 1; ?>');
    eg_ok($logo() === '', 'a file that is not a picture is refused');
    $send($png);
    $url = $logo();
    $file = eg_root() . str_replace('/EtelGebeya', '', $url);
    $info = $url !== '' && is_file($file) ? getimagesize($file) : false;
    eg_ok(preg_match('#^/EtelGebeya/public/uploads/shops/logo1_[0-9a-f]{12}\.jpg$#', $url) === 1 && $info && $info[0] === 400 && $info[2] === IMAGETYPE_JPEG, 'a picture is saved again as a small JPEG with a new name');
    if ($info) @unlink($file);
    @rmdir(dirname($file));
}

echo "Save settings\n";
list($st) = eg_post($port, '/vendor-panel/settings', array('_token' => $tok, 'store_name' => 'Piassa Phones', 'description' => 'New words', 'phone' => '0911999888'), $shop);
$db = new PDO('sqlite:' . eg_root() . '/storage/database.sqlite');
$row = $db->query('SELECT store_name, description_en FROM sellers WHERE id=1')->fetch(PDO::FETCH_ASSOC);
eg_ok($st === 302 && $row['store_name'] === 'Piassa Phones' && $row['description_en'] === 'New words', 'saved with the live columns');

echo "Install and Amharic\n";
$sql = file_get_contents(eg_root() . '/database/deploy_schema.sql');
$mig = (string)@file_get_contents(eg_root() . '/database/migrations/shop_profile.sql');
eg_ok(strpos($sql, 'CREATE TABLE IF NOT EXISTS `shop_profile`') !== false && strpos($mig, 'CREATE TABLE IF NOT EXISTS `shop_profile`') !== false, 'shop_profile in the install file and the migration');
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
foreach (array('shop.call', 'shop.map', 'shop.open_until', 'shop.closed', 'shop.products', 'shop.about', 'shop.reviews', 'shop.all', 'shop.look', 'shop.logo', 'shop.cover', 'shop.public_phone', 'shop.show_map', 'shop.opens', 'shop.closes', 'shop.save') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "text $k in English and Amharic");
}

eg_done();
