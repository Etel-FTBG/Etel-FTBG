<?php
declare(strict_types=1);
namespace App\Models;

/**
 * E3: one product list for Search and Category, with the same filters.
 * Also the "Tell me when it comes" requests. ASCII only.
 */
final class Listing
{
    private const HAWASSA = ['hawass%', 'awass%', 'hawasa%', "\u{1200}\u{12CB}\u{1233}%"];

    /** $f: q, category (id), min, max, rating, today (bool), shop (id), sort. */
    private static function where(array $f): array
    {
        $sql = ["status IN ('published','publish','active')"];
        $p = [];
        if (($f['q'] ?? '') !== '') {
            $like = '%' . $f['q'] . '%';
            $sql[] = '(name_en LIKE ? OR name_am LIKE ? OR description_en LIKE ? OR description_am LIKE ?)';
            array_push($p, $like, $like, $like, $like);
        }
        if (!empty($f['category'])) { $sql[] = 'category_id = ?'; $p[] = (int)$f['category']; }
        if (isset($f['min']))    { $sql[] = 'price >= ?';      $p[] = $f['min']; }
        if (isset($f['max']))    { $sql[] = 'price <= ?';      $p[] = $f['max']; }
        if (isset($f['rating'])) { $sql[] = 'avg_rating >= ?'; $p[] = $f['rating']; }
        if (!empty($f['shop']))  { $sql[] = 'seller_id = ?';   $p[] = (int)$f['shop']; }
        if (!empty($f['today'])) {
            $sql[] = '(is_dropship IS NULL OR is_dropship = 0) AND stock_qty > 0 AND seller_id IN (SELECT id FROM sellers WHERE '
                . implode(' OR ', array_fill(0, count(self::HAWASSA), 'LOWER(city) LIKE ?')) . ')';
            $p = array_merge($p, self::HAWASSA);
        }
        return [implode(' AND ', $sql), $p];
    }

    public static function products(array $f, int $limit, int $offset): array
    {
        [$where, $p] = self::where($f);
        $orders = [
            'newest' => 'created_at DESC', 'price_asc' => 'price ASC', 'price_desc' => 'price DESC',
            'rating' => 'avg_rating DESC', 'popular' => 'sales_count DESC',
        ];
        $sort = (string)($f['sort'] ?? '');
        $order = $orders[$sort] ?? 'created_at DESC';
        // "Most relevant": products whose name has the words come first.
        if (!isset($orders[$sort]) && ($f['q'] ?? '') !== '') {
            $order = 'CASE WHEN name_en LIKE ? OR name_am LIKE ? THEN 0 ELSE 1 END, sales_count DESC, created_at DESC';
            array_push($p, '%' . $f['q'] . '%', '%' . $f['q'] . '%');
        }
        try {
            $rows = $GLOBALS['__db']->fetchAll(
                "SELECT * FROM products WHERE $where ORDER BY $order, id LIMIT " . max(1, $limit) . ' OFFSET ' . max(0, $offset), $p
            );
        } catch (\Throwable $_) { $rows = []; }
        $out = [];
        foreach ($rows as $r) $out[] = Product::fromData((array)$r);
        return $out;
    }

    /** [products, shops] that match. */
    public static function counts(array $f): array
    {
        [$where, $p] = self::where($f);
        try {
            $r = (array)$GLOBALS['__db']->fetch("SELECT COUNT(*) AS n, COUNT(DISTINCT seller_id) AS s FROM products WHERE $where", $p);
            return [(int)($r['n'] ?? 0), (int)($r['s'] ?? 0)];
        } catch (\Throwable $_) { return [0, 0]; }
    }

    /** Shops that have matching products (the shop filter itself is ignored). */
    public static function shops(array $f, int $limit = 4): array
    {
        unset($f['shop']);
        [$where, $p] = self::where($f);
        try {
            $rows = $GLOBALS['__db']->fetchAll(
                "SELECT s.id, s.store_name, s.city, x.n FROM (SELECT seller_id, COUNT(*) AS n FROM products WHERE $where GROUP BY seller_id) x
                   JOIN sellers s ON s.id = x.seller_id ORDER BY x.n DESC, s.id LIMIT " . (int)$limit, $p
            );
        } catch (\Throwable $_) { $rows = []; }
        return array_map(function ($r) { return (array)$r; }, $rows);
    }

    /** seller id => [store_name, city] for the cards. */
    public static function sellersOf(array $products): array
    {
        $out = [];
        foreach ($products as $p) {
            if (isset($out[$p->vendorId])) continue;
            try { $out[$p->vendorId] = (array)($GLOBALS['__db']->fetch('SELECT store_name, city FROM sellers WHERE id = ?', [$p->vendorId]) ?: []); }
            catch (\Throwable $_) { $out[$p->vendorId] = []; }
        }
        return $out;
    }

    /** Suggestions while typing. */
    public static function suggest(string $q, string $locale): array
    {
        $db = $GLOBALS['__db'];
        $like = '%' . $q . '%';
        $out = ['products' => [], 'categories' => [], 'shops' => []];
        $text = function ($v) { return html_entity_decode((string)$v, ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
        try {
            foreach ($db->fetchAll("SELECT name_en, name_am, slug FROM products WHERE status IN ('published','publish','active') AND (name_en LIKE ? OR name_am LIKE ?) ORDER BY sales_count DESC, id LIMIT 5", [$like, $like]) as $r) {
                $r = (array)$r;
                $name = $locale === 'am' && !empty($r['name_am']) ? $r['name_am'] : $r['name_en'];
                $out['products'][] = ['name' => $text($name), 'url' => \App\Core\View::url('/product/' . $r['slug'])];
            }
            foreach ($db->fetchAll("SELECT name_en, name_am, slug FROM categories WHERE is_active = 1 AND (name_en LIKE ? OR name_am LIKE ?) ORDER BY sort_order LIMIT 3", [$like, $like]) as $r) {
                $r = (array)$r;
                $name = $locale === 'am' && !empty($r['name_am']) ? $r['name_am'] : $r['name_en'];
                $out['categories'][] = ['name' => $text($name), 'url' => \App\Core\View::url('/category/' . $r['slug'])];
            }
            foreach ($db->fetchAll("SELECT store_name, store_slug FROM sellers WHERE status = 'active' AND store_name LIKE ? ORDER BY id LIMIT 3", [$like]) as $r) {
                $r = (array)$r;
                $out['shops'][] = ['name' => $text($r['store_name']), 'url' => \App\Core\View::url('/vendor/' . $r['store_slug'])];
            }
        } catch (\Throwable $_) {}
        return $out;
    }

    /** null = the table is not installed yet (the button is hidden). */
    public static function asked(int $userId, string $q): ?bool
    {
        try {
            return (int)$GLOBALS['__db']->fetchColumn('SELECT COUNT(*) FROM product_requests WHERE user_id = ? AND query = ?', [$userId, $q]) > 0;
        } catch (\Throwable $_) { return null; }
    }

    public static function ask(int $userId, string $q): void
    {
        if ($q === '' || self::asked($userId, $q) !== false) return;
        try {
            // At most 20 open requests for one buyer.
            if ((int)$GLOBALS['__db']->fetchColumn('SELECT COUNT(*) FROM product_requests WHERE user_id = ?', [$userId]) >= 20) return;
            $GLOBALS['__db']->query('INSERT INTO product_requests (user_id, query, created_at) VALUES (?, ?, ?)', [$userId, $q, date('Y-m-d H:i:s')]);
        } catch (\Throwable $_) {}
    }

    public static function words(string $q): string
    {
        return mb_substr(trim(preg_replace('/\s+/u', ' ', $q) ?? ''), 0, 80, 'UTF-8');
    }
}
