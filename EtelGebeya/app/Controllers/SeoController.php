<?php
declare(strict_types=1);
namespace App\Controllers;

use App\Core\View;

/**
 * SeoController -- the Market's own sitemap (Market phase 3, 4 Dec 2026).
 * GET /sitemap.xml lists only pages worth finding: the home page, the
 * rules and help pages, categories that have products, products that are
 * on sale, and active shops that have products. Addresses come from
 * APP_URL (View::url), so they follow the Market to a new name.
 */
final class SeoController
{
    private const STATUS = "('published','publish','active')";

    public function sitemap(): void
    {
        header('Content-Type: application/xml; charset=utf-8');
        header('Cache-Control: public, max-age=3600');
        header('X-Robots-Tag: noindex');
        echo self::xml(self::urls());
    }

    /** [[path, lastmod|null], ...] */
    public static function urls(): array
    {
        $out = [['/', null]];
        foreach (array_keys(PolicyController::pages()) as $slug) {
            $out[] = ['/' . $slug, null];
        }
        $db = $GLOBALS['__db'] ?? null;
        if (!$db || !$db->isConnected()) return $out;

        try {
            foreach ($db->fetchAll(
                "SELECT c.slug, MAX(p.updated_at) AS m FROM categories c
                   JOIN products p ON p.category_id = c.id AND p.status IN " . self::STATUS . "
                  WHERE c.slug IS NOT NULL AND c.slug <> '' AND (c.is_active IS NULL OR c.is_active = 1)
                  GROUP BY c.slug ORDER BY c.slug"
            ) as $r) {
                $out[] = ['/category/' . $r['slug'], $r['m'] ?? null];
            }
        } catch (\Throwable $_) {}

        try {
            foreach ($db->fetchAll(
                "SELECT slug, updated_at FROM products
                  WHERE status IN " . self::STATUS . " AND slug IS NOT NULL AND slug <> ''
                  ORDER BY id LIMIT 45000"
            ) as $r) {
                $out[] = ['/product/' . $r['slug'], $r['updated_at'] ?? null];
            }
        } catch (\Throwable $_) {}

        try {
            foreach ($db->fetchAll(
                "SELECT s.store_slug, MAX(p.updated_at) AS m FROM sellers s
                   JOIN products p ON p.seller_id = s.id AND p.status IN " . self::STATUS . "
                  WHERE s.status = 'active' AND s.store_slug IS NOT NULL AND s.store_slug <> ''
                  GROUP BY s.store_slug ORDER BY s.store_slug"
            ) as $r) {
                $out[] = ['/vendor/' . $r['store_slug'], $r['m'] ?? null];
            }
        } catch (\Throwable $_) {}

        return $out;
    }

    public static function xml(array $urls): string
    {
        $x = '<?xml version="1.0" encoding="UTF-8"?>' . "\n"
           . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        foreach ($urls as $u) {
            $x .= '  <url><loc>' . htmlspecialchars(View::url($u[0]), ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</loc>';
            if (!empty($u[1]) && ($t = strtotime((string)$u[1])) !== false) {
                $x .= '<lastmod>' . gmdate('Y-m-d', $t) . '</lastmod>';
            }
            $x .= "</url>\n";
        }
        return $x . "</urlset>\n";
    }
}
