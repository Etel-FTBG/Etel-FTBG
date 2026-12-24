<?php
declare(strict_types=1);
namespace App\Controllers;

use App\Core\View;
use App\Models\Category;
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
        $q      = trim($_GET['q'] ?? '');
        $locale = $GLOBALS['__i18n']->locale();
        $page   = max(1, (int)($_GET['page'] ?? 1));
        // Matches the sort dropdown's own default (its first/unselected
        // option is "Most Relevant") -- the controller previously defaulted
        // to 'newest' instead, silently disagreeing with what the UI showed.
        $sort   = $_GET['sort'] ?? 'relevant';
        $per    = 20;
        $offset = ($page - 1) * $per;

        $db = $GLOBALS['__db'] ?? null;
        $statusClause = "status IN ('published','publish','active')";

        $orderMap = [
            'newest'     => 'created_at DESC',
            'price_asc'  => 'price ASC',
            'price_desc' => 'price DESC',
            'rating'     => 'avg_rating DESC',
            'popular'    => 'sales_count DESC',
            // Relevance ranking (see Product::search()) -- only meaningful
            // for an actual keyword query; falls back to newest-first when
            // browsing without a search term (nothing to rank against).
            'relevant'   => 'relevance DESC',
        ];
        $orderBy = $orderMap[$sort] ?? 'created_at DESC';

        [$minPrice, $maxPrice, $minRating] = self::parsePriceRatingFilters();

        $filterSqlParts = [];
        $filterParams   = [];
        if ($minPrice !== null) { $filterSqlParts[] = 'price >= ?'; $filterParams[] = $minPrice; }
        if ($maxPrice !== null) { $filterSqlParts[] = 'price <= ?'; $filterParams[] = $maxPrice; }
        if ($minRating !== null) { $filterSqlParts[] = 'avg_rating >= ?'; $filterParams[] = $minRating; }
        $filterSql = $filterSqlParts ? (' AND ' . implode(' AND ', $filterSqlParts)) : '';

        if ($q) {
            $like = '%' . $q . '%';
            $products = Product::search($q, $per, $offset, $orderBy, $minPrice, $maxPrice, $minRating);
            $total = 0;
            if ($db && $db->isConnected()) {
                try {
                    $total = (int)$db->fetchColumn(
                        "SELECT COUNT(*) FROM products WHERE $statusClause AND (name_en LIKE ? OR name_am LIKE ? OR description_en LIKE ? OR description_am LIKE ?)$filterSql",
                        array_merge([$like, $like, $like, $like], $filterParams)
                    );
                } catch (\Throwable $_) { $total = count($products); }
            }
        } else {
            $products = Product::all($per, $offset, $orderBy, $minPrice, $maxPrice, $minRating);
            $total = 0;
            if ($db && $db->isConnected()) {
                try {
                    $total = (int)$db->fetchColumn("SELECT COUNT(*) FROM products WHERE $statusClause$filterSql", $filterParams);
                } catch (\Throwable $_) { $total = 0; }
            }
        }

        View::render('storefront/search', [
            'q'         => $q,
            'locale'    => $locale,
            'products'  => $products,
            'page'      => $page,
            'per'       => $per,
            'total'     => $total,
        ]);
    }

    public function category(string $slug): void
    {
        $locale = $GLOBALS['__i18n']->locale();
        $cat    = Category::bySlug($slug);
        if (!$cat) { http_response_code(404); View::render('errors/404', ['path' => $slug]); return; }

        $page    = max(1, (int)($_GET['page'] ?? 1));
        $per     = 20;
        $offset  = ($page - 1) * $per;

        [$minPrice, $maxPrice, $minRating] = self::parsePriceRatingFilters();
        $sort    = $_GET['sort'] ?? 'newest';
        $orderMap = [
            'newest' => 'created_at DESC', 'price_asc' => 'price ASC', 'price_desc' => 'price DESC',
            'rating' => 'avg_rating DESC', 'popular' => 'sales_count DESC',
        ];
        $orderBy = $orderMap[$sort] ?? 'created_at DESC';

        $products = Product::byCategory($cat->id, $per, $offset, $orderBy, $minPrice, $maxPrice, $minRating);
        $total    = Product::countByCategory($cat->id, $minPrice, $maxPrice, $minRating);
        if ($total < count($products) + $offset) { $total = count($products) + $offset; }

        View::render('storefront/category', [
            'locale'   => $locale,
            'category' => $cat,
            'products' => $products,
            'page'     => $page,
            'per'      => $per,
            'total'    => $total,
        ]);
    }

    /** Shared "price=0-500|500-2000|10000+" and "rating=4" query-param parsing. */
    private static function parsePriceRatingFilters(): array
    {
        $minPrice = null; $maxPrice = null;
        $priceParam = trim($_GET['price'] ?? '');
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
        $ratingParam = trim($_GET['rating'] ?? '');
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
}
