<?php
declare(strict_types=1);
namespace App\Models;

/** E7: what a buyer sees about an order. ASCII only. */
final class OrderView
{
    public const RETURN_DAYS = 5;    // the Returns page and the escrow auto-release use the same window
    public const LATE_DAYS = 7;      // supplier items: days after the last promised day

    /** 0 Ordered, 1 Shop packing, 2 On the way, 3 At your door; -1 stopped. */
    public static function step(string $status): int
    {
        if (in_array($status, ['cancelled', 'returned', 'refunded'], true)) return -1;
        return ['new' => 0, 'pending' => 0, 'confirmed' => 1, 'processing' => 1, 'packed' => 1,
                'shipped' => 2, 'out_for_delivery' => 2, 'disputed' => 2, 'delivered' => 3, 'completed' => 3][$status] ?? 0;
    }

    /** delivered | active | stopped */
    public static function group(string $status): string
    {
        $s = self::step($status);
        return $s < 0 ? 'stopped' : ($s === 3 ? 'delivered' : 'active');
    }

    public static function label(string $status): string
    {
        if ($status === 'cancelled') return t('o.cancelled');
        if ($status === 'returned') return t('o.returned');
        return t(['o.step_ordered', 'o.step_packed', 'o.on_way', 'o.delivered'][max(0, self::step($status))]);
    }

    public static function hasReport(int $orderId): bool
    {
        try {
            return (int)$GLOBALS['__db']->fetchColumn("SELECT COUNT(*) FROM disputes WHERE order_id = ? AND status IN ('open','under_review')", [$orderId]) > 0;
        } catch (\Throwable $_) { return false; }
    }

    /** Days left to report after delivery; null when the clock has not started. */
    public static function daysLeft(array $order): ?int
    {
        if (self::group((string)($order['status'] ?? '')) !== 'delivered' || empty($order['delivered_at'])) return null;
        $end = strtotime((string)$order['delivered_at']) + self::RETURN_DAYS * 86400;
        return max(0, (int)ceil(($end - time()) / 86400));
    }

    /** Supplier items on the order: the day from which a refund can be asked, or ''. */
    public static function refundFrom(array $order): string
    {
        if (self::group((string)($order['status'] ?? '')) !== 'active') return '';
        if (($order['payment_method'] ?? '') === 'cash') return '';   // nothing was paid yet
        try {
            $max = (int)$GLOBALS['__db']->fetchColumn(
                'SELECT MAX(CASE WHEN p.dropship_lead_days_max > p.dropship_lead_days_min THEN p.dropship_lead_days_max ELSE p.dropship_lead_days_min END)
                   FROM order_items i JOIN products p ON p.id = i.product_id WHERE i.order_id = ? AND i.is_dropship = 1', [(int)$order['id']]
            );
        } catch (\Throwable $_) { return ''; }
        return $max > 0 ? date('j M Y', strtotime((string)$order['created_at']) + ($max + self::LATE_DAYS) * 86400) : '';
    }

    /** The buyer's orders with their first item, newest first. */
    public static function list(int $userId, string $show, int $page, int $per = 10): array
    {
        $db = $GLOBALS['__db'];
        $where = 'o.user_id = ?';
        $report = "EXISTS (SELECT 1 FROM disputes d WHERE d.order_id = o.id)";
        if ($show === 'active') $where .= " AND o.status NOT IN ('delivered','cancelled','returned')";
        if ($show === 'delivered') $where .= " AND o.status = 'delivered'";
        if ($show === 'returns') $where .= " AND (o.status IN ('returned','disputed') OR $report)";
        try {
            $total = (int)$db->fetchColumn("SELECT COUNT(*) FROM orders o WHERE $where", [$userId]);
            $rows = $db->fetchAll("SELECT o.* FROM orders o WHERE $where ORDER BY o.created_at DESC, o.id DESC LIMIT " . (int)$per . ' OFFSET ' . (int)(($page - 1) * $per), [$userId]);
        } catch (\Throwable $_) { return ['orders' => [], 'total' => 0]; }
        $out = [];
        foreach ($rows as $o) {
            $o = (array)$o;
            $o['items'] = self::items((int)$o['id']);
            $out[] = $o;
        }
        return ['orders' => $out, 'total' => $total];
    }

    public static function items(int $orderId): array
    {
        try {
            $rows = $GLOBALS['__db']->fetchAll(
                'SELECT i.*, p.name_en, p.name_am, p.slug, s.store_name,
                        (SELECT pi.path FROM product_images pi WHERE pi.product_id = i.product_id ORDER BY pi.sort_order LIMIT 1) AS thumb
                   FROM order_items i LEFT JOIN products p ON p.id = i.product_id LEFT JOIN sellers s ON s.id = i.seller_id
                  WHERE i.order_id = ? ORDER BY i.id', [$orderId]
            );
        } catch (\Throwable $_) { return []; }
        return array_map(function ($r) { return (array)$r; }, $rows);
    }

    public static function thumb(string $path): string
    {
        if ($path === '') return '';
        return ($path[0] === '/' || strpos($path, 'http') === 0) ? $path : '/EtelGebeya/public/uploads/products/' . $path;
    }

    /** Saves up to 3 report photos; returns their paths. */
    public static function savePhotos(int $orderId, array $files): array
    {
        $out = [];
        if (empty($files['tmp_name']) || !is_array($files['tmp_name'])) return $out;
        $dir = dirname(__DIR__, 2) . '/public/uploads/reports';
        foreach ($files['tmp_name'] as $i => $tmp) {
            if (count($out) >= 3) break;
            if ((int)($files['error'][$i] ?? 1) !== UPLOAD_ERR_OK) continue;
            $name = \App\Core\Picture::save((string)$tmp, (int)$files['size'][$i], $dir, 'o' . $orderId);
            if ($name !== null) $out[] = '/EtelGebeya/public/uploads/reports/' . $name;
        }
        return $out;
    }
}
