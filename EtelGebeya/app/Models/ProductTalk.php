<?php
declare(strict_types=1);
namespace App\Models;

/** E4: reviews, review photos and questions about a product. ASCII only. */
final class ProductTalk
{
    private static function rows(string $sql, array $p): array
    {
        try { $r = $GLOBALS['__db']->fetchAll($sql, $p); }
        catch (\Throwable $_) { return []; }
        return array_map(function ($x) { return (array)$x; }, $r);
    }

    /** "Selam Tesfaye" -> "Selam T." */
    public static function shortName(string $full): string
    {
        $w = preg_split('/\s+/u', trim($full)) ?: [];
        if (!$w || $w[0] === '') return 'ETEL';
        return $w[0] . (isset($w[1]) ? ' ' . mb_substr($w[1], 0, 1, 'UTF-8') . '.' : '');
    }

    /** ['list' => newest 30 approved reviews with photos, 'stars' => [5=>n..1=>n], 'count', 'average']. */
    public static function reviews(int $productId): array
    {
        $stars = [5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0];
        foreach (self::rows("SELECT rating, COUNT(*) AS n FROM reviews WHERE product_id = ? AND status = 'approved' GROUP BY rating", [$productId]) as $r) {
            if (isset($stars[(int)$r['rating']])) $stars[(int)$r['rating']] = (int)$r['n'];
        }
        $count = array_sum($stars);
        $sum = 0;
        foreach ($stars as $s => $n) $sum += $s * $n;
        $list = self::rows(
            "SELECT r.*, u.full_name AS reviewer FROM reviews r JOIN users u ON u.id = r.user_id
              WHERE r.product_id = ? AND r.status = 'approved' ORDER BY r.created_at DESC, r.id DESC LIMIT 30", [$productId]
        );
        foreach ($list as &$r) {
            $r['photos'] = array_column(self::rows('SELECT path FROM review_photos WHERE review_id = ? ORDER BY sort_order', [(int)$r['id']]), 'path');
        }
        unset($r);
        return ['list' => $list, 'stars' => $stars, 'count' => $count, 'average' => $count ? $sum / $count : 0.0];
    }

    /** Saves up to 3 photos of a review. Every picture is drawn again, which drops the place and camera data. */
    public static function savePhotos(int $reviewId, array $files): void
    {
        if ($reviewId < 1 || !function_exists('imagejpeg') || empty($files['tmp_name']) || !is_array($files['tmp_name'])) return;
        $dir = dirname(__DIR__, 2) . '/public/uploads/reviews/';
        $n = 0;
        foreach ($files['tmp_name'] as $i => $tmp) {
            if ($n >= 3) break;
            if ((int)($files['error'][$i] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file($tmp) || (int)$files['size'][$i] > 5 * 1024 * 1024) continue;
            $info = @getimagesize($tmp);
            if (!$info || $info[0] < 1 || $info[1] < 1 || $info[0] * $info[1] > 30000000) continue;
            $load = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp'][$info[2]] ?? null;
            if (!$load || !function_exists($load)) continue;
            $src = @$load($tmp);
            if (!$src) continue;
            $scale = min(1, 1280 / max($info[0], $info[1]));
            $w = max(1, (int)round($info[0] * $scale));
            $h = max(1, (int)round($info[1] * $scale));
            $img = imagecreatetruecolor($w, $h);
            imagefill($img, 0, 0, imagecolorallocate($img, 255, 255, 255));
            imagecopyresampled($img, $src, 0, 0, 0, 0, $w, $h, $info[0], $info[1]);
            if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
                $turn = [3 => 180, 6 => -90, 8 => 90][(int)((@exif_read_data($tmp))['Orientation'] ?? 1)] ?? 0;
                if ($turn) $img = imagerotate($img, $turn, 0);
            }
            if (!is_dir($dir)) @mkdir($dir, 0755, true);
            $name = 'r' . $reviewId . '_' . bin2hex(random_bytes(6)) . '.jpg';
            if (!@imagejpeg($img, $dir . $name, 82)) continue;
            try {
                $GLOBALS['__db']->query('INSERT INTO review_photos (review_id, path, sort_order) VALUES (?, ?, ?)', [$reviewId, '/EtelGebeya/public/uploads/reviews/' . $name, $n]);
                $n++;
            } catch (\Throwable $_) { @unlink($dir . $name); }
        }
    }

    /** null = questions are not installed yet. Answered ones for everyone, plus the asker's own. */
    public static function questions(int $productId, int $userId): ?array
    {
        try {
            $r = $GLOBALS['__db']->fetchAll(
                "SELECT question, answer FROM product_questions WHERE product_id = ? AND (answer IS NOT NULL OR user_id = ?)
                  ORDER BY answered_at IS NULL, answered_at DESC, id DESC LIMIT 20", [$productId, $userId]
            );
        } catch (\Throwable $_) { return null; }
        return array_map(function ($x) { return (array)$x; }, $r);
    }

    public static function ask(int $productId, int $userId, string $question): bool
    {
        $question = mb_substr(trim(preg_replace('/\s+/u', ' ', $question) ?? ''), 0, 300, 'UTF-8');
        if ($question === '') return false;
        try {
            // At most 3 questions waiting for an answer from one buyer on one product.
            $open = (int)$GLOBALS['__db']->fetchColumn('SELECT COUNT(*) FROM product_questions WHERE product_id = ? AND user_id = ? AND answer IS NULL', [$productId, $userId]);
            if ($open >= 3) return false;
            $GLOBALS['__db']->query('INSERT INTO product_questions (product_id, user_id, question, created_at) VALUES (?, ?, ?, ?)', [$productId, $userId, $question, date('Y-m-d H:i:s')]);
            return true;
        } catch (\Throwable $_) { return false; }
    }

    public static function forSeller(int $sellerId): array
    {
        return self::rows(
            'SELECT q.id, q.question, q.answer, q.created_at, p.name_en, p.slug FROM product_questions q JOIN products p ON p.id = q.product_id
              WHERE p.seller_id = ? ORDER BY q.answer IS NOT NULL, q.id DESC LIMIT 100', [$sellerId]
        );
    }

    /** Only for a question about one of this seller's own products. */
    public static function answer(int $questionId, int $sellerId, string $answer): bool
    {
        $answer = mb_substr(trim($answer), 0, 500, 'UTF-8');
        if ($answer === '') return false;
        try {
            $GLOBALS['__db']->query(
                'UPDATE product_questions SET answer = ?, answered_at = ? WHERE id = ? AND product_id IN (SELECT id FROM products WHERE seller_id = ?)',
                [$answer, date('Y-m-d H:i:s'), $questionId, $sellerId]
            );
            return true;
        } catch (\Throwable $_) { return false; }
    }
}
