<?php
/**
 * E11: the rest of the seller panel in the new look (products, add product,
 * payouts, settings, suppliers, catalog, deals, questions). Look only.
 *
 * Run: php EtelGebeya/tests/market_e11_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE seller_payouts (id INTEGER PRIMARY KEY, seller_id INTEGER, amount REAL, status TEXT, method TEXT, txn_ref TEXT, requested_at TEXT);
CREATE TABLE suppliers (id INTEGER PRIMARY KEY, seller_id INTEGER, name TEXT, contact_email TEXT, contact_phone TEXT, website TEXT, notes TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, seller_id INTEGER, seller_payout REAL, total_price REAL, quantity INTEGER, status TEXT);
INSERT INTO user_roles (user_id,role) VALUES (1,'vendor');
INSERT INTO seller_payouts (id,seller_id,amount,status,requested_at) VALUES (1,1,1500,'completed','2026-12-01 10:00:00');
INSERT INTO suppliers (id,seller_id,name,contact_phone,created_at) VALUES (1,1,'Wholesale One','0911223344','2026-12-01');
";
list($proc, $port) = eg_start($seed);
$c = eg_login_as($port, 1);

echo "Pages\n";
foreach (array('products', 'products/new', 'payouts', 'settings', 'suppliers', 'catalog', 'deals', 'questions') as $p) {
    list($st, $html) = eg_get($port, '/vendor-panel/' . $p, $c);
    eg_ok($st === 200 && preg_match('#css/market-e11\.css\?v=\d#', $html) === 1, "$p opens with market-e11.css");
}
list(, $html) = eg_get($port, '/vendor-panel/products', $c);
eg_ok(strpos($html, 'data-label="Price"') !== false && strpos($html, 'data-label="Stock"') !== false, 'product rows name their values (cards on a phone)');
eg_ok(preg_match('#class="act-btn act-del" aria-label="Delete#', $html) === 1, 'the bin button has a name');
list(, $html) = eg_get($port, '/vendor-panel/suppliers', $c);
eg_ok(strpos($html, 'data-label="Contact"') !== false, 'supplier rows too');
list(, $html) = eg_get($port, '/vendor-panel/payouts', $c);
$main = substr($html, (int)strpos($html, 'class="dash-content"'));
eg_ok(strpos($main, 'class="y-money') !== false && strpos($main, '#F7EFD9') === false && strpos($main, 'linear-gradient') === false, 'payouts: no cream text on white, no gradient');
eg_ok(strpos($main, 'name="amount"') !== false && strpos($main, '/vendor-panel/payouts/request"') !== false && strpos($main, 'ETB 1,500.00') !== false, 'the payout form and history are unchanged');

echo "Source\n";
$bad = array();
foreach (glob(eg_root() . '/app/Views/vendor/*.php') as $f) {
    if (preg_match('/linear-gradient|radial-gradient/', file_get_contents($f))) $bad[] = basename($f);
}
eg_ok(!$bad, 'no gradient in the seller pages ' . implode(',', $bad));
$dark = file_get_contents(eg_root() . '/app/Views/_layouts/dark.php');
eg_ok(preg_match("#roleLabel === 'vendor'\s*\)[^\n]*\n?[^\n]*market-e11\.css|market-e10\.css[^\n]*\n[^\n]*market-e11\.css#", $dark) === 1, 'only the seller loads the new style');
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
eg_ok(strpos($en['vendor.catalog.cost'], 'ETB') !== false && strpos($en['vendor.catalog.cost'], 'Br ') === false, 'cost is written in ETB');

eg_done();
