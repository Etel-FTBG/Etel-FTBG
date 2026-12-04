<?php
/**
 * Search-engine and share-card tags for every public Market page
 * (Market phase 3, 4 Dec 2026). Called from _layouts/public.php.
 *
 * A page may pass $seo = [
 *   'description' => '...',      // meta description (default: site text)
 *   'canonical'   => '/product/x', // path inside the Market (default: this path)
 *   'robots'      => 'noindex,follow', // default: see eg_seo_robots()
 *   'type'        => 'product',  // og:type (default website)
 *   'image'       => '/path.png',// og:image; a placeholder picture is never used
 *   'jsonld'      => [ [...], ... ], // structured data blocks
 * ]
 * Addresses come from APP_URL, so they follow the Market when it moves
 * to its own name (shop.etel.et).
 */
use App\Core\View;

if (!function_exists('eg_abs_url')) {
    /** Full address (https://host/...) for a Market path or a site path. */
    function eg_abs_url(string $path): string {
        if (preg_match('#^https?://#i', $path)) return $path;
        $base = View::url('/');
        $p = parse_url($base);
        $origin = ($p['scheme'] ?? 'https') . '://' . ($p['host'] ?? '') . (isset($p['port']) ? ':' . $p['port'] : '');
        $basePath = rtrim($p['path'] ?? '', '/');
        if ($basePath !== '' && strpos($path, $basePath . '/') === 0) return $origin . $path;
        if (strpos($path, '/EtelGroup/') === 0 || strpos($path, '/EtelGebeya/') === 0) return $origin . $path;
        return rtrim($base, '/') . '/' . ltrim($path, '/');
    }
}

if (!function_exists('eg_seo_path')) {
    /** This request's path inside the Market (no base folder, no query). */
    function eg_seo_path(): string {
        $uri  = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $base = rtrim(parse_url(View::url('/'), PHP_URL_PATH) ?: '', '/');
        if ($base !== '' && strpos($uri, $base) === 0) $uri = substr($uri, strlen($base)) ?: '/';
        return $uri;
    }
}

if (!function_exists('eg_seo_robots')) {
    /**
     * Private or thin pages stay out of search results; links on them are
     * still followed. Search results are indexed only as the plain
     * "all products" list (no words, no filters, first page).
     */
    function eg_seo_robots(string $path): string {
        $private = ['/cart', '/checkout', '/account', '/vendor-panel', '/login', '/register',
                    '/logout', '/lang', '/admin', '/customer', '/courier', '/install', '/payments', '/forgot', '/reset'];
        foreach ($private as $p) {
            if ($path === $p || strpos($path, $p . '/') === 0) return 'noindex,follow';
        }
        if ($path === '/search' && !empty($_GET)) return 'noindex,follow';
        return 'index,follow';
    }
}

if (!function_exists('eg_seo_head')) {
    function eg_seo_head(array $seo, string $title): string {
        $path  = eg_seo_path();
        $desc  = trim((string)($seo['description'] ?? '')) ?: t('storefront.meta_description');
        $desc  = mb_substr(preg_replace('/\s+/u', ' ', strip_tags($desc)), 0, 160);
        $robots = $seo['robots'] ?? eg_seo_robots($path);

        $canon = $seo['canonical'] ?? $path;
        // Keep only a real page number in the canonical address.
        if (!isset($seo['canonical']) && isset($_GET['page']) && (int)$_GET['page'] > 1 && $path !== '/search') {
            $canon .= '?page=' . (int)$_GET['page'];
        }
        $canonUrl = eg_abs_url($canon === '/' ? '/' : $canon);

        $img = (string)($seo['image'] ?? '');
        if ($img === '' || stripos($img, 'no-image') !== false) {
            $img = View::url('/public/icon-512.png');
        }
        $imgUrl = eg_abs_url($img);

        $o  = '<meta name="description" content="' . e($desc) . '">' . "\n";
        $o .= '  <meta name="robots" content="' . e($robots) . '">' . "\n";
        if (strpos($robots, 'noindex') === false) {
            $o .= '  <link rel="canonical" href="' . e($canonUrl) . '">' . "\n";
        }
        $o .= '  <meta property="og:site_name" content="Etel Gebeya">' . "\n";
        $o .= '  <meta property="og:type" content="' . e($seo['type'] ?? 'website') . '">' . "\n";
        $o .= '  <meta property="og:title" content="' . e($title) . '">' . "\n";
        $o .= '  <meta property="og:description" content="' . e($desc) . '">' . "\n";
        $o .= '  <meta property="og:url" content="' . e($canonUrl) . '">' . "\n";
        $o .= '  <meta property="og:image" content="' . e($imgUrl) . '">' . "\n";
        $o .= '  <meta property="og:locale" content="' . ($GLOBALS['__i18n']->locale() === 'am' ? 'am_ET' : 'en_US') . '">' . "\n";
        $o .= '  <meta name="twitter:card" content="summary">' . "\n";
        $o .= '  <meta name="twitter:title" content="' . e($title) . '">' . "\n";
        $o .= '  <meta name="twitter:description" content="' . e($desc) . '">' . "\n";
        $o .= '  <meta name="twitter:image" content="' . e($imgUrl) . '">' . "\n";
        foreach (($seo['jsonld'] ?? []) as $block) {
            $json = json_encode($block, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
            if ($json) $o .= '  <script type="application/ld+json">' . $json . '</script>' . "\n";
        }
        return $o;
    }
}

if (!function_exists('eg_seo_breadcrumb')) {
    /** BreadcrumbList from [[name, path], ...]. */
    function eg_seo_breadcrumb(array $items): array {
        $list = [];
        foreach (array_values($items) as $i => $it) {
            $list[] = ['@type' => 'ListItem', 'position' => $i + 1, 'name' => (string)$it[0], 'item' => eg_abs_url((string)$it[1])];
        }
        return ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => $list];
    }
}
