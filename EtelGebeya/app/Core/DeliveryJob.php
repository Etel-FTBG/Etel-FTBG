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
     * $order: payment_status, payment_method, delivery_lat, delivery_lng, delivery_job_code.
     * $items: this seller's items in the order (status, is_dropship). $otherSellers: other sellers with active items in it.
     * Returns 'ok' or a reason: already, not_paid, cod, several_sellers, no_items, not_ready, dropship, no_pickup_pin, no_drop_pin.
     */
    public static function check(array $order, array $items, int $otherSellers, array $seller): string
    {
        if (!empty($order['delivery_job_code'])) return 'already';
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
        SchemaGuard::ensureColumns($db, 'orders', ['delivery_job_code' => 'delivery_job_code VARCHAR(40) DEFAULT NULL']);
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
        $db->query("UPDATE orders SET delivery_job_code = ? WHERE id = ? AND delivery_job_code IS NULL", [$r['order_code'], $orderId]);
        return ['ok' => true, 'code' => $r['order_code']];
    }

    private static function pin($lat, $lng): bool
    {
        return is_numeric($lat) && is_numeric($lng) && (float)$lat > 3 && (float)$lat < 15 && (float)$lng > 33 && (float)$lng < 48;
    }
}
