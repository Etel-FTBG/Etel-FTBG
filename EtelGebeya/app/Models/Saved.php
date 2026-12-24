<?php
declare(strict_types=1);
namespace App\Models;

/** E8: saved items (with the price when saved), recently viewed (a cookie) and For you. ASCII only. */
final class Saved
{
    private const COOKIE = 'eg_seen';

    public static function rememberPrice(int $userId, int $productId): void
    {
        try {
            $price = $GLOBALS['__db']->fetchColumn('SELECT price FROM products WHERE id = ?', [$productId]);
            if ($price === false) return;
            if ((int)$GLOBALS['__db']->fetchColumn('SELECT COUNT(*) FROM saved_prices WHERE user_id = ? AND product_id = ?', [$userId, $productId]) > 0) return;
            $GLOBALS['__db']->query('INSERT INTO saved_prices (user_id, product_id, price) VALUES (?, ?, ?)', [$userId, $productId, (float)$price]);
        } catch (\Throwable $_) {}
    }

    public static function forget(int $userId, int $productId): void
    {
        try { $GLOBALS['__db']->query('DELETE FROM saved_prices WHERE user_id = ? AND product_id = ?', [$userId, $productId]); } catch (\Throwable $_) {}
    }

    /** product id => price when it was saved. */
    public static function prices(int $userId): array
    {
        try { $rows = $GLOBALS['__db']->fetchAll('SELECT product_id, price FROM saved_prices WHERE user_id = ?', [$userId]); }
        catch (\Throwable $_) { return []; }
        $out = [];
        foreach ($rows as $r) { $r = (array)$r; $out[(int)$r['product_id']] = (float)$r['price']; }
        return $out;
    }

    public static function seen(): array
    {
        $ids = array_filter(array_map('intval', explode('.', (string)($_COOKIE[self::COOKIE] ?? ''))));
        return array_slice(array_values(array_unique($ids)), 0, 12);
    }

    public static function see(int $productId): void
    {
        if (headers_sent()) return;
        $ids = array_slice(array_values(array_unique(array_merge([$productId], self::seen()))), 0, 12);
        setcookie(self::COOKIE, implode('.', $ids), ['expires' => time() + 30 * 86400, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS'])]);
    }

    public static function clearSeen(): void
    {
        setcookie(self::COOKIE, '', ['expires' => time() - 3600, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
    }

    /** Products for the given ids, in that order, only those on sale. */
    public static function products(array $ids): array
    {
        if (!$ids) return [];
        $in = implode(',', array_map('intval', $ids));
        try { $rows = $GLOBALS['__db']->fetchAll("SELECT * FROM products WHERE id IN ($in) AND status IN ('published','publish','active')"); }
        catch (\Throwable $_) { return []; }
        $by = [];
        foreach ($rows as $r) { $r = (array)$r; $by[(int)$r['id']] = Product::fromData($r); }
        $out = [];
        foreach ($ids as $id) if (isset($by[$id])) $out[] = $by[$id];
        return $out;
    }

    /** Popular products from the categories the buyer looked at or saved, not those themselves. */
    public static function forYou(array $products, int $limit = 4): array
    {
        $cats = [];
        $skip = [0];
        foreach ($products as $p) { if ($p->categoryId) $cats[] = (int)$p->categoryId; $skip[] = (int)$p->id; }
        $where = "status IN ('published','publish','active') AND id NOT IN (" . implode(',', $skip) . ')';
        if ($cats) $where .= ' AND category_id IN (' . implode(',', array_unique($cats)) . ')';
        try { $rows = $GLOBALS['__db']->fetchAll("SELECT * FROM products WHERE $where ORDER BY sales_count DESC, view_count DESC, id DESC LIMIT " . (int)$limit); }
        catch (\Throwable $_) { return []; }
        return array_map(function ($r) { return Product::fromData((array)$r); }, $rows);
    }
}
