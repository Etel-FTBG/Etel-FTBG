<?php
/** E3: header, filter chips, sort, cards, pages and the empty state. Used by search.php and category.php. ASCII only. */
use App\Core\View;
use App\Models\Listing;

require_once __DIR__ . '/_pcard.php';

if (!function_exists('eg_listing')) {
    /**
     * $d: path ('/search' or '/category/x'), title, f (filters), locale,
     *     products, total, shopCount, shops, sellers, page, pages, chips (links under the title).
     */
    function eg_listing(array $d): string
    {
        $q = (string)($d['f']['q'] ?? '');
        $keep = [];
        foreach (['q', 'price', 'rating', 'today', 'shop', 'sort'] as $k) {
            if (isset($_GET[$k]) && is_string($_GET[$k]) && $_GET[$k] !== '') $keep[$k] = $_GET[$k];
        }
        $url = function (array $change) use ($d, $keep): string {
            $q = array_filter(array_merge($keep, $change), function ($v) { return $v !== null && $v !== ''; });
            return e(View::url($d['path']) . ($q ? '?' . http_build_query($q) : ''));
        };
        $chip = function (string $key, string $value, string $label, string $icon = '') use ($url, $keep): string {
            $on = ($keep[$key] ?? '') === $value;
            return '<a class="l-chip' . ($on ? ' on' : '') . '" href="' . $url([$key => $on ? null : $value]) . '"' . ($on ? ' aria-current="true"' : '') . '>'
                . ($icon !== '' ? eg_more_icon($icon) : '') . e($label) . '</a>';
        };

        $h  = '<link rel="stylesheet" href="' . View::asset('css/market-e2.css') . '?v=1">';
        $h .= '<div class="l-page h-page">';
        $h .= '<div class="l-head"><a class="l-back" href="' . e(View::url('/')) . '" aria-label="' . e(t('storefront.catnav.home')) . '">' . eg_more_icon('left') . '</a><div>';
        $h .= '<h1>' . e($d['title']) . '</h1><p>' . e(t('list.count', ['n' => number_format($d['total']), 'm' => (string)$d['shopCount']])) . '</p></div></div>';
        if (!empty($d['chips'])) {
            $h .= '<div class="l-chips">';
            foreach ($d['chips'] as [$label, $href]) $h .= '<a class="l-chip" href="' . e($href) . '">' . e($label) . '</a>';
            $h .= '</div>';
        }

        $h .= '<div class="l-chips l-filters">';
        $h .= $chip('today', '1', t('home.shop_today'), 'bike');
        $h .= $chip('price', '0-500', t('list.under', ['n' => '500']));
        $h .= $chip('price', '500-2000', 'ETB 500-2,000');
        $h .= $chip('price', '2000-10000', 'ETB 2,000-10,000');
        $h .= $chip('price', '10000+', t('list.over', ['n' => '10,000']));
        $h .= $chip('rating', '4', t('list.and_up', ['n' => '4']), 'star');
        foreach ($d['shops'] as $s) $h .= $chip('shop', (string)(int)$s['id'], (string)$s['store_name']);
        $h .= '</div>';

        $sorts = [];
        if ($q !== '') $sorts['relevant'] = t('storefront.search.sort_relevant');
        $sorts += [
            'newest' => t('storefront.search.sort_newest'), 'price_asc' => t('category.sort_price_asc'),
            'price_desc' => t('category.sort_price_desc'), 'rating' => t('category.sort_rating'),
            'popular' => t('storefront.search.sort_most_sold'),
        ];
        $now = (string)($keep['sort'] ?? ($q !== '' ? 'relevant' : 'newest'));
        $h .= '<form class="l-sort" method="GET" action="' . e(View::url($d['path'])) . '">';
        foreach ($keep as $k => $v) if ($k !== 'sort') $h .= '<input type="hidden" name="' . $k . '" value="' . e($v) . '">';
        $h .= '<label>' . e(t('list.sort')) . ' <select name="sort" onchange="this.form.submit()">';
        foreach ($sorts as $k => $label) $h .= '<option value="' . $k . '"' . ($now === $k ? ' selected' : '') . '>' . e($label) . '</option>';
        $h .= '</select></label><noscript><button type="submit">OK</button></noscript></form>';

        if ($d['products']) {
            $h .= '<div class="h-grid">';
            foreach ($d['products'] as $p) $h .= eg_pcard($p, $d['sellers'][$p->vendorId] ?? [], $d['locale']);
            $h .= '</div>';
            if ($d['pages'] > 1) {
                $h .= '<nav class="l-pages">';
                for ($i = max(1, $d['page'] - 2); $i <= min($d['pages'], $d['page'] + 2); $i++) {
                    $h .= '<a href="' . $url(['page' => $i > 1 ? (string)$i : null]) . '"' . ($i === $d['page'] ? ' aria-current="page"' : '') . '>' . $i . '</a>';
                }
                $h .= '</nav>';
            }
        } else {
            $h .= eg_listing_empty($d, $q, count($keep) > ($q !== '' ? 1 : 0));
        }
        return $h . '</div>';
    }

    function eg_listing_empty(array $d, string $q, bool $filtered): string
    {
        $h = '<div class="l-empty"><span class="l-empty-ico">' . eg_more_icon('search') . '</span>';
        $h .= '<h2>' . e($q !== '' ? t('list.none', ['q' => $q]) : t('common.no_results')) . '</h2>';
        $h .= '<p>' . e(t('storefront.search.try_different_keywords')) . '</p>';
        if ($filtered) $h .= '<a class="l-reset" href="' . e(View::url($d['path']) . ($q !== '' ? '?q=' . rawurlencode($q) : '')) . '">' . e(t('list.clear')) . '</a>';
        if ($q !== '' && !$filtered) {
            $auth = $GLOBALS['__auth'];
            $user = $auth->user();
            if (empty($user['id'])) {
                $h .= '<a class="l-tell" href="' . e(View::url('/login')) . '">' . eg_more_icon('bell') . e(t('list.tell')) . '</a>';
            } else {
                $asked = Listing::asked((int)$user['id'], Listing::words($q));
                if ($asked === true) $h .= '<p class="l-saved">' . eg_more_icon('check') . e(t('list.saved')) . '</p>';
                if ($asked === false) {
                    $h .= '<form method="POST" action="' . e(View::url('/search/tell')) . '">' . csrf()
                        . '<input type="hidden" name="q" value="' . e($q) . '">'
                        . '<button type="submit" class="l-tell">' . eg_more_icon('bell') . e(t('list.tell')) . '</button></form>';
                }
            }
        }
        $h .= '</div>';

        $cats = array_slice(\App\Models\Category::topLevel(), 0, 5);
        if ($cats) {
            $h .= '<h3 class="l-sub">' . e(t('list.try')) . '</h3><div class="l-chips">';
            foreach ($cats as $c) {
                $h .= '<a class="l-chip" href="' . e(View::url('/category/' . $c->slug)) . '">' . e(html_entity_decode($c->name($d['locale']), ENT_QUOTES | ENT_HTML5, 'UTF-8')) . '</a>';
            }
            $h .= '</div>';
        }
        $popular = \App\Models\Product::popular(4);
        if ($popular) {
            $sellers = Listing::sellersOf($popular);
            $h .= '<section class="l-popular"><h3 class="l-sub">' . e(t('list.popular')) . '</h3><div class="h-grid">';
            foreach ($popular as $p) $h .= eg_pcard($p, $sellers[$p->vendorId] ?? [], $d['locale']);
            $h .= '</div></section>';
        }
        return $h;
    }
}
