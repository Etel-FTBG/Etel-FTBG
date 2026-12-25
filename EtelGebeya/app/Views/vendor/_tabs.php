<?php
/** E10: bottom tabs of the seller panel on phones. Sets $sellerMore (links for the "More" sheet). ASCII only. */
use App\Core\View;

$here = (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$tabs = [
    ['', 'home', 'k.home'],
    ['/orders', 'receipt', 'vendor.nav.orders'],
    ['/products', 'package', 'vendor.nav.products'],
    ['/payouts', 'wallet', 'vendor.nav.payouts'],
];
echo '<nav class="v-tabs" aria-label="' . e(t('menu.more')) . '">';
foreach ($tabs as [$path, $icon, $key]) {
    $url = View::url('/vendor-panel' . $path);
    $full = (string)parse_url($url, PHP_URL_PATH);
    $on = $path === '' ? rtrim($here, '/') === rtrim($full, '/') : strpos($here, $full) === 0;
    echo '<a class="v-tab' . ($on ? ' on' : '') . '"' . ($on ? ' aria-current="page"' : '') . ' href="' . e($url) . '">' . eg_more_icon($icon) . '<span>' . e(t($key)) . '</span></a>';
}
echo eg_more_button('v-tab', true) . '</nav>';

$link = function (string $path, string $icon, string $key): string {
    return '<a class="eg-more-item" href="' . e(View::url($path)) . '">' . eg_more_icon($icon) . '<span>' . e(t($key)) . '</span></a>';
};
$sellerMore = $link('/vendor-panel/deals', 'gift', 'vendor.nav.deals')
    . $link('/vendor-panel/questions', 'help', 'vendor.nav.questions')
    . $link('/vendor-panel/suppliers', 'bike', 'vendor.nav.suppliers')
    . $link('/vendor-panel/catalog', 'globe', 'vendor.nav.supplier_catalog')
    . $link('/vendor-panel/settings', 'sliders', 'vendor.nav.settings')
    . $link('/', 'store', 'vendor.nav.back_to_store')
    . '<form method="post" action="' . e(View::url('/logout')) . '">' . csrf()
    . '<button type="submit" class="eg-more-item">' . eg_more_icon('logout') . '<span>' . e(t('nav.logout')) . '</span></button></form>';
