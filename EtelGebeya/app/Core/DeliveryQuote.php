<?php
declare(strict_types=1);
namespace App\Core;

/**
 * Asks Etel Delivery what a parcel from a shop to a buyer costs, so the
 * Market can charge the buyer the same price a courier is paid for
 * (Market -> Delivery link, step 3).
 *
 * Off unless EG_DELIVERY_LINK_ENABLED is 1 and the shared service key is
 * set. Any problem (switch off, no key, no answer, a bad answer) returns
 * null and the caller keeps the Market's own fee, so checkout never breaks.
 * It only reads a price; it creates nothing in Delivery.
 */
final class DeliveryQuote
{
    /** A fee above this is treated as a bad answer, not a price. */
    private const MAX_FEE_ETB = 5000;

    /** @var array<string, ?int> One answer per trip per request. */
    private static array $cache = [];

    public static function enabled(): bool
    {
        $on = strtolower(trim((string)(getenv('EG_DELIVERY_LINK_ENABLED') ?: '0')));
        if (!in_array($on, ['1', 'true', 'on', 'yes'], true)) return false;
        return self::configured();
    }

    /** True when the shared service key is a real one and the Delivery address is set (does not look at any switch). */
    public static function configured(): bool
    {
        $key = self::key();
        return $key !== '' && $key !== 'CHANGE_ME' && self::url() !== '';
    }

    /**
     * Step 4: asks Delivery to make the job for a paid order (action market_delivery_create).
     * Returns ['ok' => true, 'order_code' => ..., 'repeat' => bool] or ['ok' => false, 'status' => HTTP code, 'message' => text].
     * Never throws. The caller checks its own switch first; this only needs a real key.
     */
    public static function createJob(array $job): array
    {
        if (!self::configured()) return ['ok' => false, 'status' => 0, 'message' => 'The link to Delivery is not set up.'];
        $r = self::post(['action' => 'market_delivery_create'] + $job);
        $j = json_decode($r['body'], true);
        if ($r['code'] === 200 && is_array($j) && !empty($j['success']) && is_array($j['data'] ?? null) && !empty($j['data']['order_code'])) {
            $pin = static fn($v) => (is_string($v) && preg_match('/^[0-9]{4,6}$/', $v)) ? $v : '';
            return ['ok' => true, 'order_code' => substr((string)$j['data']['order_code'], 0, 40), 'repeat' => !empty($j['data']['repeat']),
                    'pickup_pin' => $pin($j['data']['pickup_pin'] ?? null), 'delivery_pin' => $pin($j['data']['delivery_pin'] ?? null)];
        }
        $msg = (is_array($j) && !empty($j['message']) && is_string($j['message'])) ? substr($j['message'], 0, 200) : 'Delivery did not make the job.';
        return ['ok' => false, 'status' => $r['code'], 'message' => $msg];
    }

    /**
     * Delivery's fee in whole ETB for the trip, or null to keep the Market fee.
     */
    public static function fee(float $pickupLat, float $pickupLng, float $dropLat, float $dropLng): ?int
    {
        if (!self::enabled()) return null;
        $ck = round($pickupLat, 5) . ',' . round($pickupLng, 5) . '>' . round($dropLat, 5) . ',' . round($dropLng, 5);
        if (array_key_exists($ck, self::$cache)) return self::$cache[$ck];
        return self::$cache[$ck] = self::parse(self::call([
            'action'    => 'market_delivery_quote',
            'pickup'    => ['lat' => $pickupLat, 'lng' => $pickupLng, 'address' => 'Market shop pickup'],
            'drop'      => ['lat' => $dropLat, 'lng' => $dropLng, 'address' => 'Market buyer address'],
            'weight_kg' => 1,
            'size'      => 'small',
        ]));
    }

    /**
     * Step 5: how is the job for this Market order going (action market_delivery_status)?
     * Returns ['ok' => true, 'status' => pending|assigned|picked_up|delivered|cancelled] or ['ok' => false]. Never throws.
     */
    public static function jobStatus(string $ref): array
    {
        if (!self::configured()) return ['ok' => false];
        $r = self::post(['action' => 'market_delivery_status', 'market_ref' => $ref]);
        $j = json_decode($r['body'], true);
        $st = (is_array($j) && is_array($j['data'] ?? null)) ? ($j['data']['status'] ?? '') : '';
        if ($r['code'] === 200 && !empty($j['success']) && in_array($st, ['pending', 'assigned', 'picked_up', 'delivered', 'cancelled'], true)) {
            return ['ok' => true, 'status' => $st];
        }
        return ['ok' => false];
    }

    /** Pure: Delivery's JSON answer to a fee in whole ETB, or null when it is not a good price. */
    public static function parse(?string $raw): ?int
    {
        if ($raw === null || $raw === '') return null;
        $j = json_decode($raw, true);
        if (!is_array($j) || empty($j['success']) || !is_array($j['data'] ?? null)) return null;
        $d = $j['data'];
        if (($d['currency'] ?? '') !== 'ETB') return null;
        $fee = $d['fee'] ?? null;
        if (!is_int($fee) && !is_float($fee)) return null;
        $fee = (int)round((float)$fee);
        return ($fee > 0 && $fee <= self::MAX_FEE_ETB) ? $fee : null;
    }

    /** POSTs to Delivery with the service key. Returns the body, or null on any failure (never throws). */
    private static function call(array $payload): ?string
    {
        $r = self::post($payload);
        return $r['code'] === 200 ? $r['body'] : null;
    }

    /** @return array{code:int, body:string} code 0 when Delivery could not be reached. */
    private static function post(array $payload): array
    {
        try {
            $ch = curl_init(self::url());
            curl_setopt_array($ch, [
                CURLOPT_POST           => true,
                CURLOPT_POSTFIELDS     => json_encode($payload),
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 3,
                CURLOPT_TIMEOUT        => 6,
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_HTTPHEADER     => [
                    'Content-Type: application/json',
                    'X-Etel-Service-Key: ' . self::key(),
                    'X-Etel-App: EtelGebeya/1.0',
                ],
            ]);
            $resp = curl_exec($ch);
            $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if ($resp === false) {
                error_log('[EtelGebeya] Delivery not reachable');
                return ['code' => 0, 'body' => ''];
            }
            if ($code !== 200) error_log('[EtelGebeya] Delivery answered HTTP ' . $code);
            return ['code' => $code, 'body' => (string)$resp];
        } catch (\Throwable $e) {
            error_log('[EtelGebeya] Delivery call failed: ' . $e->getMessage());
            return ['code' => 0, 'body' => ''];
        }
    }

    private static function key(): string
    {
        return trim((string)($GLOBALS['__config']['etelid']['key'] ?? ''));
    }

    private static function url(): string
    {
        return trim((string)($GLOBALS['__config']['delivery']['url'] ?? ''));
    }
}
