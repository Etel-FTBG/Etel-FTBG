<?php
declare(strict_types=1);
namespace App\Core;

/**
 * Market -> Delivery link, step 4b: a seller asks Etel Delivery to send a
 * courier for an order the buyer already paid.
 *
 * OFF unless EG_DELIVERY_JOBS_ENABLED is 1 (and the shared service key is
 * real). Only simple, safe orders go automatically: paid online (not cash on
 * delivery), one seller, every active item confirmed, both map pins known.
 * Anything else stays manual and the seller is told why. Delivery refuses
 * when its price differs from what the buyer was charged, and never makes a
 * second job for the same order code.
 *
 * It does not change item statuses. Step 5 (Delivery reporting back) moves
 * them to shipped and delivered.
 */
final class DeliveryJob
{
    public static function enabled(): bool
    {
        $on = strtolower(trim((string)(getenv('EG_DELIVERY_JOBS_ENABLED') ?: '0')));
        return in_array($on, ['1', 'true', 'on', 'yes'], true) && DeliveryQuote::configured();
    }

    /**
     * Pure. Can this seller ask for a courier for this order?
     * $order: payment_status, payment_method, delivery_lat, delivery_lng, delivery_job_code, delivery_status.
     * $items: this seller's items in the order (status, is_dropship). $otherSellers: other sellers with active items in it.
     * Returns 'ok' or a reason: already, not_paid, cod, several_sellers, no_items, not_ready, dropship, no_pickup_pin, no_drop_pin.
     */
    public static function check(array $order, array $items, int $otherSellers, array $seller): string
    {
        if (!empty($order['delivery_job_code']) && ($order['delivery_status'] ?? '') !== 'cancelled') return 'already';   // a cancelled job may be asked for again
        if (($order['payment_status'] ?? '') !== 'paid') return 'not_paid';
        if (($order['payment_method'] ?? '') === 'cash') return 'cod';
        if ($otherSellers > 0) return 'several_sellers';
        $active = array_values(array_filter($items, static fn($i) => !in_array($i['status'] ?? '', ['cancelled', 'returned'], true)));
        if (!$active) return 'no_items';
        foreach ($active as $i) {
            if (!empty($i['is_dropship'])) return 'dropship';
            if (($i['status'] ?? '') !== 'confirmed') return 'not_ready';
        }
        if (!self::pin($seller['pickup_lat'] ?? null, $seller['pickup_lng'] ?? null)) return 'no_pickup_pin';
        if (!self::pin($order['delivery_lat'] ?? null, $order['delivery_lng'] ?? null)) return 'no_drop_pin';
        return 'ok';
    }

    /** Pure. What Delivery needs to make the job. The price is what the buyer was charged (Delivery checks it again). */
    public static function payload(array $order, array $seller, array $items): array
    {
        $n = count($items);
        $first = trim((string)($items[0]['product_name'] ?? 'Market order'));
        $desc = $n . ' item' . ($n === 1 ? '' : 's') . ': ' . $first;
        $addr = trim((string)($order['delivery_address'] ?? '') . ' ' . (string)($order['delivery_city'] ?? ''));
        return [
            'market_ref'      => (string)$order['order_ref'],
            'expected_fee'    => (int)round((float)($order['delivery_fee'] ?? 0)),
            'pickup'          => ['lat' => (float)$seller['pickup_lat'], 'lng' => (float)$seller['pickup_lng'], 'address' => (string)(($seller['pickup_address'] ?? '') !== '' ? $seller['pickup_address'] : 'Market shop pickup')],
            'drop'            => ['lat' => (float)$order['delivery_lat'], 'lng' => (float)$order['delivery_lng'], 'address' => $addr !== '' ? $addr : 'Market buyer address'],
            'weight_kg'       => 1,
            'size'            => 'small',
            'description'     => substr($desc, 0, 200),
            'recipient_name'  => (string)($order['delivery_name'] ?? ''),
            'recipient_phone' => (string)($order['delivery_phone'] ?? ''),
            'sender_name'     => (string)($seller['store_name'] ?? 'Etel Market'),
            'sender_phone'    => (string)($seller['phone'] ?? ''),
            'notes'           => 'Etel Market order ' . $order['order_ref'],
        ];
    }

    /**
     * Does it all for one seller and one order. Returns ['ok' => true, 'code' => Delivery job code]
     * or ['ok' => false, 'reason' => key (see check(), plus off, refused, error), 'message' => text from Delivery when it refused].
     */
    public static function request(Database $db, int $orderId, array $seller): array
    {
        if (!self::enabled()) return ['ok' => false, 'reason' => 'off'];
        self::ensureColumns($db);
        $order = $db->fetch("SELECT * FROM orders WHERE id = ? LIMIT 1", [$orderId]);
        if (!$order) return ['ok' => false, 'reason' => 'no_items'];
        $mine = $db->fetchAll("SELECT status, is_dropship, product_name FROM order_items WHERE order_id = ? AND seller_id = ?", [$orderId, (int)$seller['id']]);
        if (!$mine) return ['ok' => false, 'reason' => 'no_items'];
        $others = (int)$db->fetchColumn("SELECT COUNT(*) FROM order_items WHERE order_id = ? AND seller_id <> ? AND status NOT IN ('cancelled','returned')", [$orderId, (int)$seller['id']]);
        $why = self::check($order, $mine, $others, $seller);
        if ($why !== 'ok') return ['ok' => false, 'reason' => $why];
        $active = array_values(array_filter($mine, static fn($i) => !in_array($i['status'], ['cancelled', 'returned'], true)));
        $r = DeliveryQuote::createJob(self::payload($order, $seller, $active));
        if (empty($r['ok'])) return ['ok' => false, 'reason' => ($r['status'] ?? 0) > 0 ? 'refused' : 'error', 'message' => (string)($r['message'] ?? '')];
        // The PINs are saved with the job: the seller sees the pickup PIN, the buyer the delivery PIN (never the other one).
        $db->query("UPDATE orders SET delivery_job_code = ?, delivery_pickup_pin = ?, delivery_drop_pin = ?, delivery_status = 'pending', delivery_synced_at = NULL WHERE id = ? AND (delivery_job_code IS NULL OR delivery_status = 'cancelled')",
            [$r['order_code'], (string)($r['pickup_pin'] ?? ''), (string)($r['delivery_pin'] ?? ''), $orderId]);
        return ['ok' => true, 'code' => $r['order_code']];
    }

    /** Adds the columns this feature keeps on orders (safe to call many times; MySQL only, like the other self-heals). */
    public static function ensureColumns(Database $db): void
    {
        SchemaGuard::ensureColumns($db, 'orders', [
            'delivery_job_code'   => 'delivery_job_code VARCHAR(40) DEFAULT NULL',
            'delivery_pickup_pin' => 'delivery_pickup_pin VARCHAR(8) DEFAULT NULL',
            'delivery_drop_pin'   => 'delivery_drop_pin VARCHAR(8) DEFAULT NULL',
            'delivery_status'     => 'delivery_status VARCHAR(16) DEFAULT NULL',
            'delivery_synced_at'  => 'delivery_synced_at DATETIME DEFAULT NULL',
        ]);
    }

    /**
     * Pure. What should change when Delivery says the job is $answer. $items: this order's items (id, status).
     * Returns ['set' => [item id => new status], 'delivery_status' => text to keep]. Rules, nothing else:
     * picked_up moves confirmed items to shipped; delivered moves confirmed or shipped items to delivered;
     * cancelled, returned and already delivered items are never touched; nothing ever moves backward.
     * Money is not touched here: the release is EscrowRule's job, and only for trusted sellers and buyers.
     */
    public static function plan(string $current, string $answer, array $items): array
    {
        $rank = ['pending' => 0, 'assigned' => 1, 'picked_up' => 2, 'delivered' => 3];
        if ($current === 'delivered' || $current === 'cancelled') return ['set' => [], 'delivery_status' => $current];
        if (!isset($rank[$answer])) return ['set' => [], 'delivery_status' => $answer === 'cancelled' ? 'cancelled' : $current];
        if (isset($rank[$current]) && $rank[$answer] <= $rank[$current]) return ['set' => [], 'delivery_status' => $current];   // never backward, and nothing to redo
        $set = [];
        foreach ($items as $i) {
            $st = $i['status'] ?? '';
            if ($answer === 'picked_up' && $st === 'confirmed') $set[(int)$i['id']] = 'shipped';
            if ($answer === 'delivered' && ($st === 'confirmed' || $st === 'shipped')) $set[(int)$i['id']] = 'delivered';
        }
        return ['set' => $set, 'delivery_status' => $answer];
    }

    /** Asks Delivery how one order's job is going and applies plan(). At most once a minute per order. Never throws; returns the delivery status kept. */
    public static function syncOrder(Database $db, int $orderId): string
    {
        try {
            if (!self::enabled()) return '';
            $o = $db->fetch("SELECT id, order_ref, delivery_job_code, delivery_status, delivery_synced_at FROM orders WHERE id = ? LIMIT 1", [$orderId]);
            if (!$o || empty($o['delivery_job_code'])) return '';
            $cur = (string)($o['delivery_status'] ?? 'pending');
            if ($cur === 'delivered' || $cur === 'cancelled') return $cur;
            if (!empty($o['delivery_synced_at']) && (time() - (int)strtotime((string)$o['delivery_synced_at'])) < 60) return $cur;
            $now = date('Y-m-d H:i:s');
            $r = DeliveryQuote::jobStatus((string)$o['order_ref']);
            if (empty($r['ok'])) {
                $db->query("UPDATE orders SET delivery_synced_at = ? WHERE id = ?", [$now, $orderId]);
                return $cur;
            }
            $items = $db->fetchAll("SELECT id, status FROM order_items WHERE order_id = ?", [$orderId]);
            $p = self::plan($cur, (string)$r['status'], $items);
            foreach ($p['set'] as $itemId => $to) {
                if ($to === 'delivered') $db->query("UPDATE order_items SET status = 'delivered', delivered_at = ? WHERE id = ?", [$now, $itemId]);
                else $db->query("UPDATE order_items SET status = ? WHERE id = ?", [$to, $itemId]);
            }
            if ($p['set']) {
                try { OrderFulfillment::bubbleOrderStatus($db, $orderId); }
                catch (\Throwable $e) { error_log('[EtelGebeya] order status not updated: ' . $e->getMessage()); }   // the items are already right; keep the PIN and job status saved below
            }
            $db->query("UPDATE orders SET delivery_status = ?, delivery_synced_at = ? WHERE id = ?", [$p['delivery_status'], $now, $orderId]);
            if ($p['delivery_status'] === 'delivered' && $p['set']) EscrowRule::maybeRelease($db, $orderId);   // step 6: only for verified sellers and trusted buyers, switch off by default
            return $p['delivery_status'];
        } catch (\Throwable $e) {
            error_log('[EtelGebeya] Delivery sync failed: ' . $e->getMessage());
            return '';
        }
    }

    /** The seller opens My Orders: refresh up to 10 of their open Delivery jobs. */
    public static function syncSeller(Database $db, int $sellerId): void
    {
        try {
            if (!self::enabled()) return;
            self::ensureColumns($db);
            $ids = $db->fetchAll("SELECT DISTINCT o.id FROM orders o JOIN order_items oi ON oi.order_id = o.id
                                   WHERE oi.seller_id = ? AND o.delivery_job_code IS NOT NULL
                                     AND (o.delivery_status IS NULL OR o.delivery_status NOT IN ('delivered','cancelled')) LIMIT 10", [$sellerId]);
            foreach ($ids as $r) self::syncOrder($db, (int)$r['id']);
        } catch (\Throwable $e) {
            error_log('[EtelGebeya] Delivery sync (seller) failed: ' . $e->getMessage());
        }
    }

    /** The buyer opens an order: refresh its job if it has one. */
    public static function syncBuyer(Database $db, string $orderRef, int $userId): void
    {
        try {
            if (!self::enabled()) return;
            self::ensureColumns($db);
            $id = $db->fetchColumn("SELECT id FROM orders WHERE order_ref = ? AND user_id = ? LIMIT 1", [$orderRef, $userId]);
            if ($id) self::syncOrder($db, (int)$id);
        } catch (\Throwable $e) {
            error_log('[EtelGebeya] Delivery sync (buyer) failed: ' . $e->getMessage());
        }
    }

    private static function pin($lat, $lng): bool
    {
        return is_numeric($lat) && is_numeric($lng) && (float)$lat > 3 && (float)$lat < 15 && (float)$lng > 33 && (float)$lng < 48;
    }
}
