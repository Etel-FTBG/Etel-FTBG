<?php
declare(strict_types=1);
namespace App\Controllers;

use App\Core\View;
use App\Models\Category;
use App\Models\Listing;
use App\Models\Product;

/**
 * StorefrontController -- all public-facing pages.
 */
final class StorefrontController
{
    public function home(): void
    {
        $locale = $GLOBALS['__i18n']->locale();
        $db = $GLOBALS['__db'] ?? null;

        // If DB isn't connected yet, show a minimal "coming soon" page
        if ($db === null || !$db->isConnected()) {
            View::render('storefront/coming-soon', ['locale' => $locale]);
            return;
        }

        $popular = Product::popular(8);
        $cats    = Category::topLevel();

        // A real product photo for each category circle.
        $catPhotos = [];
        try {
            foreach ($db->fetchAll(
                "SELECT p.category_id, pi.path FROM products p JOIN product_images pi ON pi.product_id = p.id
                  WHERE p.status = 'active' AND p.category_id IS NOT NULL ORDER BY p.sales_count, p.id, pi.sort_order DESC"
            ) as $r) {
                $r = (array)$r;
                $catPhotos[(int)$r['category_id']] = (string)$r['path'];
            }
        } catch (\Throwable $_) {}

        // Trusted shops: ETEL has verified them and they have something to sell.
        $shops = [];
        try {
            foreach ($db->fetchAll(
                "SELECT s.* FROM sellers s WHERE s.status = 'active' AND s.verified_at IS NOT NULL
                    AND EXISTS (SELECT 1 FROM products p WHERE p.seller_id = s.id AND p.status = 'active')
                  ORDER BY s.avg_rating DESC, s.total_sales DESC, s.id LIMIT 10"
            ) as $r) $shops[] = (array)$r;
        } catch (\Throwable $_) {}

        $sellers = [];
        foreach ($popular as $p) {
            if (isset($sellers[$p->vendorId])) continue;
            try { $sellers[$p->vendorId] = (array)($db->fetch('SELECT store_name, city FROM sellers WHERE id = ?', [$p->vendorId]) ?: []); }
            catch (\Throwable $_) { $sellers[$p->vendorId] = []; }
        }

        View::render('storefront/home', [
            'locale'     => $locale,
            'popular'    => $popular,
            'categories' => $cats,
            'catPhotos'  => $catPhotos,
            'shops'      => $shops,
            'sellers'    => $sellers,
        ]);
    }

    public function protectionPolicy(): void
    {
        $locale = $GLOBALS['__i18n']->locale();
        View::render('storefront/protection-policy', [
            'pageTitle' => 'Buyer & Seller Protection Policy -- Etel Gebeya',
            'locale'    => $locale,
        ]);
    }

    public function search(): void
    {
        $f = self::listFilters('relevant');
        $f['q'] = Listing::words(is_string($_GET['q'] ?? null) ? $_GET['q'] : '');
        View::render('storefront/search', ['q' => $f['q']] + $this->listData($f));
    }

    public function category(string $slug): void
    {
        $cat = Category::bySlug($slug);
        if (!$cat) { http_response_code(404); View::render('errors/404', ['path' => $slug]); return; }
        $f = self::listFilters('newest');
        $f['category'] = $cat->id;
        View::render('storefront/category', ['category' => $cat] + $this->listData($f));
    }

    /** Suggestions while typing in the search box. */
    public function suggest(): void
    {
        $q = Listing::words(is_string($_GET['q'] ?? null) ? $_GET['q'] : '');
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode(mb_strlen($q, 'UTF-8') < 2 ? ['products' => [], 'categories' => [], 'shops' => []]
            : Listing::suggest($q, $GLOBALS['__i18n']->locale()), JSON_UNESCAPED_UNICODE);
    }

    /** "Tell me when it comes": saves what a signed-in buyer looked for. */
    public function tellMe(): void
    {
        $auth = $GLOBALS['__auth'];
        $user = $auth->user();
        if (empty($user['id'])) { redirect('/login'); }
        $q = Listing::words(is_string($_POST['q'] ?? null) ? $_POST['q'] : '');
        if ($auth->csrfCheck(is_string($_POST['_token'] ?? null) ? $_POST['_token'] : null)) {
            Listing::ask((int)$user['id'], $q);
        }
        redirect('/search?q=' . rawurlencode($q));
    }

    private function listData(array $f): array
    {
        $per  = 20;
        $page = max(1, (int)($_GET['page'] ?? 1));
        [$total, $shopCount] = Listing::counts($f);
        $products = Listing::products($f, $per, ($page - 1) * $per);
        return [
            'locale'    => $GLOBALS['__i18n']->locale(),
            'f'         => $f,
            'products'  => $products,
            'sellers'   => Listing::sellersOf($products),
            'shops'     => Listing::shops($f),
            'total'     => $total,
            'shopCount' => $shopCount,
            'page'      => $page,
            'pages'     => max(1, (int)ceil($total / $per)),
        ];
    }

    private static function listFilters(string $defaultSort): array
    {
        [$minPrice, $maxPrice, $minRating] = self::parsePriceRatingFilters();
        return [
            'q'      => '',
            'min'    => $minPrice,
            'max'    => $maxPrice,
            'rating' => $minRating,
            'today'  => ($_GET['today'] ?? '') === '1',
            'shop'   => is_string($_GET['shop'] ?? null) ? (int)$_GET['shop'] : 0,
            'sort'   => is_string($_GET['sort'] ?? null) ? $_GET['sort'] : $defaultSort,
        ];
    }

    /** Shared "price=0-500|500-2000|10000+" and "rating=4" query-param parsing. */
    private static function parsePriceRatingFilters(): array
    {
        $minPrice = null; $maxPrice = null;
        $priceParam = is_string($_GET['price'] ?? null) ? trim($_GET['price']) : '';
        if ($priceParam !== '') {
            if (str_ends_with($priceParam, '+')) {
                $minPrice = (float)rtrim($priceParam, '+');
            } elseif (str_contains($priceParam, '-')) {
                [$lo, $hi] = explode('-', $priceParam, 2);
                $minPrice = (float)$lo;
                $maxPrice = (float)$hi;
            }
        }
        $minRating = null;
        $ratingParam = is_string($_GET['rating'] ?? null) ? trim($_GET['rating']) : '';
        if ($ratingParam !== '' && is_numeric($ratingParam)) {
            $minRating = (float)$ratingParam;
        }
        return [$minPrice, $maxPrice, $minRating];
    }

    public function product(string $slug): void
    {
        $locale  = $GLOBALS['__i18n']->locale();
        $product = Product::bySlug($slug);
        if (!$product) { http_response_code(404); View::render('errors/404', ['path' => $slug]); return; }

        // Increment view count (fire-and-forget, ignore if column missing)
        try { $GLOBALS['__db']->query("UPDATE products SET view_count = view_count + 1 WHERE id = ?", [$product->id]); } catch (\Throwable $_) {}

        \App\Models\Saved::see((int)$product->id);

        View::render('storefront/product', [
            'locale'  => $locale,
            'product' => $product,
        ]);
    }

    public function vendor(string $slug): void
    {
        $locale = $GLOBALS['__i18n']->locale();
        $db     = $GLOBALS['__db'];

        // Try by store_slug first, then by store_slug-{id} suffix pattern.
        // Sellers are activated to 'active' (see AdminController::approveVendor),
        // not 'approved' -- that status value is never actually written to
        // sellers.status, so matching on it made every approved vendor's
        // storefront 404.
        $seller = $db->fetch(
            "SELECT s.*, u.full_name FROM sellers s JOIN users u ON u.id = s.user_id
              WHERE s.store_slug = ? AND s.status = 'active' LIMIT 1",
            [$slug]
        );
        // Fallback: slug may have a -hex suffix added at registration time
        if (!$seller) {
            $seller = $db->fetch(
                "SELECT s.*, u.full_name FROM sellers s JOIN users u ON u.id = s.user_id
                  WHERE s.status = 'active'
                    AND (s.store_slug = ? OR CONCAT(s.store_slug,'-',LOWER(HEX(s.id))) = ?) LIMIT 1",
                [$slug, $slug]
            );
        }
        if (!$seller) { http_response_code(404); View::render('errors/404', ['path' => $slug]); return; }

        // Alias to 'vendor' keys the view expects
        $vendor = array_merge($seller, [
            'id'        => $seller['id'],
            'shop_name' => $seller['store_name'],
            'shop_slug' => $seller['store_slug'],
            'tagline_en'=> $seller['store_name'],
            'tagline_am'=> $seller['store_name_am'] ?? $seller['store_name'],
        ]);

        $sid      = (int)$seller['id'];
        // product_card() (used by the vendor view) expects Product objects,
        // not raw DB rows -- fetch through the model like every other
        // storefront listing does, instead of querying products directly.
        $products = Product::bySeller($sid);

        View::render('storefront/vendor', [
            'locale'   => $locale,
            'vendor'   => $vendor,
            'seller'   => $seller,
            'products' => $products,
        ]);
    }

    /** E8: running deals of verified shops. */
    public function deals(): void
    {
        $deals = \App\Models\Deal::running();
        $cat = is_string($_GET['cat'] ?? null) ? (int)$_GET['cat'] : 0;
        $cats = [];
        $ids = array_filter(array_map(function ($d) { return (int)$d['category_id']; }, $deals));
        if ($ids) {
            try {
                foreach ($GLOBALS['__db']->fetchAll('SELECT id, name_en, name_am FROM categories WHERE id IN (' . implode(',', array_unique($ids)) . ') ORDER BY sort_order') as $c) $cats[] = (array)$c;
            } catch (\Throwable $_) {}
        }
        $show = array_keys(array_filter($deals, function ($d) use ($cat) { return !$cat || (int)$d['category_id'] === $cat; }));
        $products = \App\Models\Saved::products($show);
        View::render('storefront/deals', [
            'locale' => $GLOBALS['__i18n']->locale(), 'deals' => $deals, 'products' => $products,
            'sellers' => Listing::sellersOf($products), 'cats' => $cats, 'cat' => $cat,
        ]);
    }
}
