<?php
declare(strict_types=1);
namespace App\Models;

/**
 * E8: deals. Any verified shop may make one (24 Dec 2026). A deal price is
 * lower than the shop's normal price, has an end time and a number of items.
 * Times are Ethiopian local time. ASCII only.
 */
final class Deal
{
    public const MAX_DAYS = 14;
    private static ?array $cache = null;

    public static function now(int $plus = 0): string
    {
        return (new \DateTime('now', new \DateTimeZone('Africa/Addis_Ababa')))->modify(($plus >= 0 ? '+' : '') . $plus . ' seconds')->format('Y-m-d H:i:s');
    }

    public static function reset(): void { self::$cache = null; }

    private static function sold(int $productId, float $price, string $since): int
    {
        try {
            return (int)$GLOBALS['__db']->fetchColumn(
                "SELECT COALESCE(SUM(i.quantity),0) FROM order_items i JOIN orders o ON o.id = i.order_id
                  WHERE i.product_id = ? AND i.unit_price = ? AND o.created_at >= ? AND o.status <> 'cancelled'", [$productId, $price, $since]
            );
        } catch (\Throwable $_) { return 0; }
    }

    /** Running deals by product id: price, old (the normal price now), qty, sold, ends_at. */
    public static function running(): array
    {
        if (self::$cache !== null) return self::$cache;
        try {
            $rows = $GLOBALS['__db']->fetchAll(
                "SELECT d.*, p.price AS normal, p.category_id FROM deals d
                   JOIN products p ON p.id = d.product_id AND p.status IN ('published','publish','active') AND p.stock_qty > 0
                   JOIN sellers s ON s.id = d.seller_id AND s.status = 'active' AND s.verified_at IS NOT NULL
                  WHERE d.ended_at IS NULL AND d.starts_at <= ? AND d.ends_at > ? ORDER BY d.ends_at", [self::now(), self::now()]
            );
        } catch (\Throwable $_) { return self::$cache = []; }
        $out = [];
        foreach ($rows as $r) {
            $r = (array)$r;
            $r['price'] = (float)$r['price'];
            $r['normal'] = (float)$r['normal'];
            if ($r['price'] >= $r['normal']) continue;   // the shop lowered its price since: nothing to save
            $r['sold'] = self::sold((int)$r['product_id'], $r['price'], (string)$r['starts_at']);
            if ($r['sold'] >= (int)$r['qty']) continue;
            $out[(int)$r['product_id']] = $r;
        }
        return self::$cache = $out;
    }

    public static function for(int $productId): ?array
    {
        return self::running()[$productId] ?? null;
    }

    /** Puts the right price on every cart line. Returns true when a deal price had to be taken away. */
    public static function reprice(array &$cart): bool
    {
        $lost = false;
        foreach ($cart as &$item) {
            $d = self::for((int)$item['id']);
            if ($d && (int)$item['qty'] <= (int)$d['qty'] - $d['sold']) {
                $item['price'] = $d['price'];
                $item['deal'] = (int)$d['id'];
            } elseif (isset($item['deal'])) {
                try { $p = $GLOBALS['__db']->fetchColumn('SELECT price FROM products WHERE id = ?', [(int)$item['id']]); } catch (\Throwable $_) { $p = false; }
                if ($p !== false) { $item['price'] = (float)$p; unset($item['deal']); $lost = true; }
            }
        }
        unset($item);
        return $lost;
    }

    /** '' when saved, else the reason as a text key. */
    public static function create(array $seller, int $productId, float $price, int $qty, string $endsLocal): string
    {
        if (empty($seller['verified_at']) || ($seller['status'] ?? '') !== 'active') return 'd.err_verified';
        $db = $GLOBALS['__db'];
        $p = $db->fetch("SELECT id, price, stock_qty FROM products WHERE id = ? AND seller_id = ? AND status IN ('published','publish','active')", [$productId, (int)$seller['id']]);
        if (!$p) return 'd.err_product';
        $price = round($price, 2);
        if ($price < 1 || $price >= (float)$p['price']) return 'd.err_price';
        if ($qty < 1 || $qty > (int)$p['stock_qty']) return 'd.err_qty';
        $t = \DateTime::createFromFormat('Y-m-d\TH:i', $endsLocal, new \DateTimeZone('Africa/Addis_Ababa'));
        if (!$t) return 'd.err_time';
        $ends = $t->format('Y-m-d H:i:00');
        if ($ends < self::now(3600) || $ends > self::now(self::MAX_DAYS * 86400)) return 'd.err_time';
        if ((int)$db->fetchColumn('SELECT COUNT(*) FROM deals WHERE product_id = ? AND ended_at IS NULL AND ends_at > ?', [$productId, self::now()]) > 0) return 'd.err_running';
        $db->query('INSERT INTO deals (product_id, seller_id, price, old_price, qty, starts_at, ends_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$productId, (int)$seller['id'], $price, (float)$p['price'], $qty, self::now(), $ends]);
        self::reset();
        return '';
    }

    public static function stop(int $id, int $sellerId = 0): void
    {
        $sql = 'UPDATE deals SET ended_at = ? WHERE id = ? AND ended_at IS NULL';
        $p = [self::now(), $id];
        if ($sellerId > 0) { $sql .= ' AND seller_id = ?'; $p[] = $sellerId; }
        $GLOBALS['__db']->query($sql, $p);
        self::reset();
    }

    /** For the seller (one shop) or the admin (all). null = not installed. */
    public static function listAll(int $sellerId = 0): ?array
    {
        try {
            $rows = $GLOBALS['__db']->fetchAll(
                'SELECT d.*, p.name_en, p.slug, s.store_name FROM deals d JOIN products p ON p.id = d.product_id JOIN sellers s ON s.id = d.seller_id'
                . ($sellerId ? ' WHERE d.seller_id = ?' : '') . ' ORDER BY d.id DESC LIMIT 100', $sellerId ? [$sellerId] : []
            );
        } catch (\Throwable $_) { return null; }
        return array_map(function ($r) { return (array)$r; }, $rows);
    }
}
