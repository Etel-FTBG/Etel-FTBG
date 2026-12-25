<?php
/** E1: the storefront header, the phone bottom tabs and the extra menu links. ASCII only. */
use App\Core\View;

if (!function_exists('eg_header')) {
    /** Area of the buyer's default address; Hawassa when there is none. */
    function eg_deliver_place($user): string
    {
        $db = $GLOBALS['__db'] ?? null;
        if ($db && !empty($user['id'])) {
            try {
                $a = $db->fetch('SELECT city, sub_city FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC LIMIT 1', [(int)$user['id']]);
                $a = $a ? (array)$a : [];
                $place = trim((string)($a['sub_city'] ?? '')) ?: trim((string)($a['city'] ?? ''));
                if ($place !== '') return $place;
            } catch (\Throwable $e) {}
        }
        return t('header.hawassa');
    }

    /** True when the current page is $path (or below it). */
    function eg_at(string $path): bool
    {
        $uri = (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        $base = rtrim((string)parse_url(View::url(''), PHP_URL_PATH), '/');
        if ($base !== '' && strpos($uri, $base) === 0) $uri = substr($uri, strlen($base));
        $uri = '/' . trim($uri, '/');
        return $path === '/' ? $uri === '/' : ($uri === $path || strpos($uri, $path . '/') === 0);
    }

    function eg_count_badge(int $n, string $class): string
    {
        return $n > 0 ? '<span class="' . $class . '">' . ($n > 9 ? '9+' : $n) . '</span>' : '';
    }

    function eg_header($user, int $cartCount, string $locale): string
    {
        $u = function (string $p): string { return e(View::url($p)); };
        $round = function (string $href, string $class, string $icon, string $label, string $inner = '') use ($u): string {
            return '<a href="' . $u($href) . '" class="eg-round ' . $class . '" aria-label="' . e($label) . '">' . eg_more_icon($icon) . $inner . '</a>';
        };
        $h  = '<header class="eg-header">';
        $h .= '<div class="eg-brand"><a href="' . $u('/') . '" class="eg-brand-badge"><img src="/EtelGroup/icons/brand/etel-gebeya.webp" width="40" height="40" alt=""></a>';
        $h .= '<div class="eg-brand-text"><a href="' . $u('/') . '" class="eg-logo-name">ETEL Gebeya</a>';
        $h .= '<a href="' . $u('/account/addresses') . '" class="eg-deliver">' . e(t('header.deliver_to', ['place' => eg_deliver_place($user)])) . ' ' . eg_more_icon('down') . '</a></div></div>';
        $h .= '<div class="eg-search"><form action="' . $u('/search') . '" method="GET" role="search">'
            . '<button type="submit" class="eg-search-btn" aria-label="' . e(t('a11y.search')) . '">' . eg_more_icon('search') . '</button>'
            . '<input type="search" name="q" value="' . e((string)($_GET['q'] ?? '')) . '" placeholder="' . e(t('site.search.placeholder')) . '" autocomplete="off" aria-label="' . e(t('a11y.search')) . '"></form></div>';
        $h .= '<div class="eg-header-actions">';
        // Desktop only: on a phone these are in the bottom tabs or the menu.
        $h .= '<a href="' . $u($user ? '/account' : '/login') . '" class="eg-textlink">' . eg_more_icon('user') . '<span>' . e(t($user ? 'tabs.account' : 'storefront.nav.login')) . '</span></a>';
        $h .= '<a href="' . $u('/account/orders') . '" class="eg-textlink">' . eg_more_icon('receipt') . '<span>' . e(t('tabs.orders')) . '</span></a>';
        // The shared language picker takes this place (and hides these links).
        $h .= '<span class="eg-langslot"><span class="eg-lang"><a href="' . $u('/lang/en') . '"' . ($locale === 'en' ? ' class="active"' : '') . '>EN</a>'
            . '<a href="' . $u('/lang/am') . '"' . ($locale === 'am' ? ' class="active"' : '') . '>Am</a></span></span>';
        $h .= '<button type="button" class="eg-round eg-theme" data-etel-theme-toggle aria-label="' . e(t('menu.theme')) . '">' . eg_more_icon('moon') . '</button>';
        $h .= $round('/account/orders', 'eg-bell', 'bell', t('header.updates'));
        $h .= $round('/cart', 'eg-hcart', 'cart', t('tabs.cart'), eg_count_badge($cartCount, 'eg-cart-badge'));
        $h .= eg_more_button('eg-round');
        return $h . '</div></header>';
    }

    function eg_tabs(int $cartCount): string
    {
        $tabs = [['home', 'home', '/'], ['categories', 'grid', '/search'], ['cart', 'cart', '/cart'],
                 ['orders', 'receipt', '/account/orders'], ['account', 'user', '/account']];
        $current = '';
        foreach ($tabs as $t_) if (eg_at($t_[2])) $current = $t_[0];
        if ($current === 'account' && eg_at('/account/orders')) $current = 'orders';
        if (eg_at('/category')) $current = 'categories';
        $h = '<nav class="eg-tabs" aria-label="' . e(t('tabs.label')) . '">';
        foreach ($tabs as [$key, $icon, $path]) {
            $h .= '<a href="' . e(View::url($path)) . '"' . ($current === $key ? ' aria-current="page"' : '') . ' data-tab="' . $key . '">'
                . eg_more_icon($icon) . '<span>' . e(t('tabs.' . $key)) . '</span>'
                . ($key === 'cart' ? eg_count_badge($cartCount, 'eg-tab-badge') : '') . '</a>';
        }
        return $h . '</nav>';
    }

    /** Links that were only in the top strip and the category bar, for the phone menu. */
    function eg_menu_links($user): string
    {
        $link = function (string $path, string $icon, string $key): string {
            return '<a href="' . e(View::url($path)) . '" class="eg-more-item">' . eg_more_icon($icon) . '<span>' . e(t($key)) . '</span></a>';
        };
        $h = $link('/deals', 'gift', 'd.deals') . $link('/account/wishlist', 'star', 'v.saved')
            . $link('/sell', 'store', 'storefront.topbar.sell_link');
        if ($user) {
            if ($GLOBALS['__auth']->isVendor()) $h .= $link('/vendor-panel', 'store', 'storefront.catnav.my_store');
            if ($GLOBALS['__auth']->isAdmin()) $h .= $link('/admin', 'shield', 'storefront.catnav.admin');
            $h .= '<form action="' . e(View::url('/logout')) . '" method="POST">' . csrf()
                . '<button type="submit" class="eg-more-item">' . eg_more_icon('logout') . '<span>' . e(t('storefront.catnav.logout')) . '</span></button></form>';
        }
        return $h;
    }
}
