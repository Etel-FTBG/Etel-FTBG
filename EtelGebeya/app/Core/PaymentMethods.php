<?php
declare(strict_types=1);
namespace App\Core;

/**
 * Which payment methods buyers may choose (Market, 4 Dec 2026).
 *
 * One place for checkout, the server-side check, the footer list and the
 * order success page. A method is ON only when ALL of these hold:
 *   1. its server switch is on   (config payments.<m>.enabled, env EG_*_ENABLED);
 *   2. the old admin row does not switch it off (settings site_<m>_enabled = '0');
 *   3. it has real details, not the sandbox placeholders in config/app.php:
 *        chapa    - a real secret key (ChapaClient::isConfigured);
 *        telebirr - a merchant short code (EG_TELEBIRR_SHORT_CODE);
 *        cbe      - a bank account number (EG_CBE_ACCOUNT).
 * Cash on Delivery needs only 2. The ETEL Pay wallet is decided by
 * checkout itself (it needs each seller's wallet phone).
 */
final class PaymentMethods
{
    /** Placeholder values shipped in config/app.php: never shown to buyers. */
    public const PLACEHOLDERS = [
        'telebirr_short_code' => ['', '091'],
        'cbe_account'         => ['', '1000123456789'],
    ];

    private static ?array $cache = null;

    /** ['chapa' => ['on' => bool, 'why' => 'ok|server_off|admin_off|no_details'], ...] */
    public static function status(): array
    {
        if (self::$cache !== null) return self::$cache;
        $cfg = $GLOBALS['__config']['payments'] ?? [];
        $out = [];
        foreach (['chapa', 'telebirr', 'cbe', 'cod'] as $m) {
            $why = 'ok';
            if ($m !== 'cod' && empty($cfg[$m]['enabled'])) {
                $why = 'server_off';
            } elseif (self::adminRow($m) === '0') {
                $why = 'admin_off';
            } elseif (!self::hasRealDetails($m, $cfg)) {
                $why = 'no_details';
            }
            $out[$m] = ['on' => $why === 'ok', 'why' => $why];
        }
        return self::$cache = $out;
    }

    public static function enabled(string $method): bool
    {
        return self::status()[$method]['on'] ?? false;
    }

    /**
     * ETEL Pay with buyer protection at checkout: "Coming soon" (20 Dec 2026,
     * same as the Customer app). Open it with EG_ETELPAY_CHECKOUT=1.
     */
    public static function walletOpen(): bool
    {
        return getenv('EG_ETELPAY_CHECKOUT') === '1';
    }

    /** CBE account to show buyers, or '' when only the placeholder is set. */
    public static function cbeAccount(): string
    {
        $a = trim((string)($GLOBALS['__config']['payments']['cbe']['account'] ?? ''));
        return in_array($a, self::PLACEHOLDERS['cbe_account'], true) ? '' : $a;
    }

    /** Telebirr merchant short code to show buyers, or ''. */
    public static function telebirrCode(): string
    {
        $c = trim((string)($GLOBALS['__config']['payments']['telebirr']['short_code'] ?? ''));
        return in_array($c, self::PLACEHOLDERS['telebirr_short_code'], true) ? '' : $c;
    }

    private static function hasRealDetails(string $m, array $cfg): bool
    {
        switch ($m) {
            case 'chapa':    return (new ChapaClient())->isConfigured();
            case 'telebirr': return self::telebirrCode() !== '';
            case 'cbe':      return self::cbeAccount() !== '';
            default:         return true;
        }
    }

    /** The old admin switch row, if any ('0', '1' or null). */
    private static function adminRow(string $m): ?string
    {
        try {
            $db = Database::getInstance();
            if (!$db->isConnected()) return null;
            $v = $db->fetchColumn('SELECT value FROM settings WHERE key_name = ? LIMIT 1', ['site_' . $m . '_enabled']);
            return ($v === null || $v === false) ? null : trim((string)$v);
        } catch (\Throwable $e) {
            return null;
        }
    }
}
