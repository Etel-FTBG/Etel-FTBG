<?php
/** E12: bottom tabs of the admin panel on phones. Sets $sellerMore (links for the "More" sheet). ASCII only. */
use App\Core\View;

$here = (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$tabs = [
    ['', 'home', 'admin.nav.dashboard'],
    ['/vendors', 'store', 'admin.nav.sellers'],
    ['/orders', 'receipt', 'admin.nav.orders'],
    ['/products', 'package', 'admin.nav.products'],
];
echo '<nav class="v-tabs" aria-label="' . e(t('menu.more')) . '">';
foreach ($tabs as [$path, $icon, $key]) {
    $url = View::url('/admin' . $path);
    $full = (string)parse_url($url, PHP_URL_PATH);
    $on = $path === '' ? rtrim($here, '/') === rtrim($full, '/') : strpos($here, $full) === 0;
    echo '<a class="v-tab' . ($on ? ' on' : '') . '"' . ($on ? ' aria-current="page"' : '') . ' href="' . e($url) . '">' . eg_more_icon($icon) . '<span>' . e(t($key)) . '</span></a>';
}
echo eg_more_button('v-tab', true) . '</nav>';

$link = function (string $path, string $icon, string $key): string {
    return '<a class="eg-more-item" href="' . e(View::url($path)) . '">' . eg_more_icon($icon) . '<span>' . e(t($key)) . '</span></a>';
};
$sellerMore = $link('/admin/payments', 'wallet', 'admin.nav.payments')
    . $link('/admin/users', 'help', 'admin.nav.users')
    . $link('/admin/disputes', 'shield', 'admin.nav.disputes')
    . $link('/admin/requests', 'bell', 'admin.nav.requests')
    . $link('/admin/deals', 'gift', 'admin.nav.deals')
    . $link('/admin/categories', 'grid', 'admin.nav.categories')
    . $link('/admin/catalog', 'globe', 'admin.nav.supplier_catalog')
    . $link('/admin/settings', 'sliders', 'admin.nav.settings')
    . $link('/', 'store', 'admin.nav.view_store')
    . '<form method="post" action="' . e(View::url('/logout')) . '">' . csrf()
    . '<button type="submit" class="eg-more-item">' . eg_more_icon('logout') . '<span>' . e(t('nav.logout')) . '</span></button></form>';
