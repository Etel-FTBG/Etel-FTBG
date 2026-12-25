<?php
declare(strict_types=1);
namespace App\Models;

use App\Core\Database;

/** E10: the seller's "Today" screen. ASCII only. */
final class SellerToday
{
    /** E10: sales for 7 days, what needs action, and the money ready to request. */
    public static function numbers(Database $db, int $sid): array
    {
        $week = [];
        for ($d = 6; $d >= 0; $d--) $week[date('Y-m-d', strtotime("-$d day"))] = ['total' => 0.0, 'orders' => 0];
        $out = ['toPack' => 0, 'lowStock' => 0, 'ready' => 0.0];
        try {
            foreach ($db->fetchAll(
                "SELECT DATE(o.created_at) AS d, SUM(oi.total_price) AS total, COUNT(DISTINCT o.id) AS n
                   FROM order_items oi JOIN orders o ON o.id = oi.order_id
                  WHERE oi.seller_id = ? AND o.created_at >= ? AND oi.status <> 'cancelled' AND o.status NOT IN ('cancelled','returned')
                  GROUP BY DATE(o.created_at)", [$sid, array_keys($week)[0] . ' 00:00:00']
            ) as $r) {
                $r = (array)$r;
                if (isset($week[$r['d']])) $week[$r['d']] = ['total' => (float)$r['total'], 'orders' => (int)$r['n']];
            }
            $out['toPack'] = (int)$db->fetchColumn(
                "SELECT COUNT(*) FROM order_items oi JOIN orders o ON o.id = oi.order_id
                  WHERE oi.seller_id = ? AND oi.status IN ('pending','confirmed') AND o.status <> 'cancelled'", [$sid]);
        } catch (\Throwable $_) {}
        try {
            $out['lowStock'] = (int)$db->fetchColumn(
                "SELECT COUNT(*) FROM products WHERE seller_id = ? AND status = 'active'
                    AND stock_qty <= (CASE WHEN COALESCE(low_stock_alert,0) > 0 THEN low_stock_alert ELSE 5 END)", [$sid]);
        } catch (\Throwable $_) {
            try { $out['lowStock'] = (int)$db->fetchColumn("SELECT COUNT(*) FROM products WHERE seller_id = ? AND status = 'active' AND stock_qty <= 5", [$sid]); }
            catch (\Throwable $_) {}
        }
        try {
            // Same sum as the Payouts page: delivered items minus what was paid or asked for.
            $earned = (float)$db->fetchColumn("SELECT COALESCE(SUM(seller_payout),0) FROM order_items WHERE seller_id = ? AND status = 'delivered'", [$sid]);
            $taken  = (float)$db->fetchColumn("SELECT COALESCE(SUM(amount),0) FROM seller_payouts WHERE seller_id = ? AND status IN ('pending','approved','processing','completed')", [$sid]);
            $out['ready'] = max(0, $earned - $taken);
        } catch (\Throwable $_) {}
        return $out + ['week' => $week];
    }
}
