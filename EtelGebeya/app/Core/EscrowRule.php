<?php
declare(strict_types=1);
namespace App\Core;

/**
 * When may the courier's delivery PIN release the seller's money
 * (Market -> Delivery link, step 6)?
 *
 * Default and always the fallback: the buyer confirms receipt.
 * Only when the admin switch EG_ESCROW_PIN_RELEASE is on AND the seller is
 * verified by the admin AND the buyer has a clean history does the PIN
 * delivery release the money at once. Anything unknown means: wait for the buyer.
 */
final class EscrowRule
{
    /** Past paid orders a buyer needs, with no dispute ever, to count as trusted. */
    public const BUYER_MIN_ORDERS = 3;

    public static function enabled(): bool
    {
        $on = strtolower(trim((string)(getenv('EG_ESCROW_PIN_RELEASE') ?: '0')));
        return in_array($on, ['1', 'true', 'on', 'yes'], true);
    }

    /** Pure. True only when every condition holds. */
    public static function decide(bool $switchOn, bool $deliveredByPin, bool $sellerVerified, int $buyerReleasedOrders, int $buyerDisputes): bool
    {
        if (!$switchOn || !$deliveredByPin || !$sellerVerified) return false;
        return $buyerDisputes === 0 && $buyerReleasedOrders >= self::BUYER_MIN_ORDERS;
    }

    /**
     * Looks up the facts for one order and, if the rule says yes, releases the held money.
     * Returns the number of holds released. Never throws. The escrow service keeps its own
     * safety checks (open dispute, undelivered items), so this can only release what the
     * buyer's own confirmation could release.
     */
    public static function maybeRelease(Database $db, int $orderId): int
    {
        try {
            if (!self::enabled()) return 0;
            $o = $db->fetch("SELECT user_id FROM orders WHERE id = ? LIMIT 1", [$orderId]);
            if (!$o) return 0;
            $buyer = (int)$o['user_id'];
            $sellers = $db->fetchAll("SELECT DISTINCT seller_id FROM order_items WHERE order_id = ? AND status <> 'cancelled'", [$orderId]);
            if (!$sellers) return 0;
            foreach ($sellers as $s) {   // every seller on the order must be verified
                $v = $db->fetchColumn("SELECT verified_at FROM sellers WHERE id = ? LIMIT 1", [(int)$s['seller_id']]);
                if (empty($v)) return 0;
            }
            $paid = (int)($db->fetchColumn("SELECT COUNT(DISTINCT oi.order_id) FROM order_items oi JOIN orders o ON o.id = oi.order_id
                                             WHERE o.user_id = ? AND o.id <> ? AND oi.escrow_status = 'released'", [$buyer, $orderId]) ?: 0);
            $disp = (int)($db->fetchColumn("SELECT COUNT(*) FROM disputes d JOIN orders o ON o.id = d.order_id WHERE o.user_id = ?", [$buyer]) ?: 0);
            if (!self::decide(true, true, true, $paid, $disp)) return 0;
            return (new EscrowService())->releaseOrder($orderId, 'courier_pin_delivered');
        } catch (\Throwable $e) {
            error_log('[EtelGebeya] PIN release skipped: ' . $e->getMessage());
            return 0;
        }
    }
}
