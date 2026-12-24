<?php
declare(strict_types=1);
namespace App\Core;

/** Saves an uploaded photo as a new JPEG, which drops the place and camera data. ASCII only. */
final class Picture
{
    /** Returns the file name, or null when the upload is not a usable picture. */
    public static function save(string $tmp, int $size, string $dir, string $prefix, int $max = 1280): ?string
    {
        if (!function_exists('imagejpeg') || !is_uploaded_file($tmp) || $size > 5 * 1024 * 1024) return null;
        $info = @getimagesize($tmp);
        if (!$info || $info[0] < 1 || $info[1] < 1 || $info[0] * $info[1] > 30000000) return null;
        $load = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp'][$info[2]] ?? null;
        if (!$load || !function_exists($load)) return null;
        $src = @$load($tmp);
        if (!$src) return null;
        $scale = min(1, $max / max($info[0], $info[1]));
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
        $name = $prefix . '_' . bin2hex(random_bytes(6)) . '.jpg';
        return @imagejpeg($img, rtrim($dir, '/') . '/' . $name, 82) ? $name : null;
    }
}
