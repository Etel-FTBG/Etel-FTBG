<?php
declare(strict_types=1);
namespace App\Models;

/** E5: what a shop chose to show (phone, map, opening hours). ASCII only. */
final class ShopProfile
{
    /** null = the table is not installed yet. */
    public static function get(int $sellerId): ?array
    {
        try {
            $r = $GLOBALS['__db']->fetch('SELECT * FROM shop_profile WHERE seller_id = ?', [$sellerId]);
        } catch (\Throwable $_) { return null; }
        return $r ? (array)$r : [];
    }

    public static function save(int $sellerId, string $phone, bool $map, string $opens, string $closes): bool
    {
        $phone = trim($phone);
        if (preg_match('/^\+?[0-9][0-9 ]{6,18}$/', $phone) !== 1) $phone = '';
        $time = function (string $t): string { return preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $t) === 1 ? $t : ''; };
        $opens = $time($opens);
        $closes = $time($closes);
        if ($opens === '' || $closes === '') $opens = $closes = '';
        $db = $GLOBALS['__db'];
        try {
            $db->query('DELETE FROM shop_profile WHERE seller_id = ?', [$sellerId]);
            $db->query('INSERT INTO shop_profile (seller_id, public_phone, show_map, opens, closes) VALUES (?, ?, ?, ?, ?)', [$sellerId, $phone, $map ? 1 : 0, $opens, $closes]);
            return true;
        } catch (\Throwable $_) { return false; }
    }

    /** ['open' => bool, 'time' => 'HH:MM'] in Ethiopian local time, or null. $now is 'HH:MM'. */
    public static function hours(array $profile, ?string $now = null): ?array
    {
        $o = (string)($profile['opens'] ?? '');
        $c = (string)($profile['closes'] ?? '');
        if ($o === '' || $c === '') return null;
        $now = $now ?? (new \DateTime('now', new \DateTimeZone('Africa/Addis_Ababa')))->format('H:i');
        $open = $o <= $c ? ($now >= $o && $now < $c) : ($now >= $o || $now < $c);
        return ['open' => $open, 'time' => $open ? $c : $o];
    }
}
