<?php
declare(strict_types=1);
namespace App\Controllers;

use App\Core\View;

/**
 * PolicyController -- the Market's own rules and help pages
 * (Market phase 2, 4 Dec 2026):
 *   /help  /terms  /privacy  /delivery  /returns  /seller-rules
 * plus the older /protection-policy (buyer protection), which keeps its
 * own controller action and view.
 *
 * The words live in the i18n files as numbered keys
 * (policy.<page>.s<N>.h for a heading, policy.<page>.s<N>.p<M> for a
 * paragraph), so a page can grow without touching this file. Support
 * email and phone come from the admin settings (mail.support,
 * site.contact_phone), the same values the admin panel edits.
 */
final class PolicyController
{
    /** slug => [title key, icon]. Order = order in the side menu and footer. */
    public static function pages(): array
    {
        return [
            'help'              => ['policy.nav.help', 'bi-life-preserver'],
            'terms'             => ['policy.nav.terms', 'bi-file-earmark-text'],
            'protection-policy' => ['policy.nav.protection', 'bi-shield-check'],
            'delivery'          => ['policy.nav.delivery', 'bi-truck'],
            'returns'           => ['policy.nav.returns', 'bi-arrow-counterclockwise'],
            'seller-rules'      => ['policy.nav.seller_rules', 'bi-shop'],
            'privacy'           => ['policy.nav.privacy', 'bi-lock'],
        ];
    }

    public function help(): void       { $this->show('help'); }
    public function terms(): void      { $this->show('terms'); }
    public function privacy(): void    { $this->show('privacy'); }
    public function delivery(): void   { $this->show('delivery'); }
    public function returns(): void    { $this->show('returns'); }
    public function sellerRules(): void { $this->show('seller-rules'); }

    /** Support contact from the admin settings, with safe fallbacks. */
    public static function support(): array
    {
        $out = ['email' => 'support@ethelmarket.com', 'phone' => ''];
        $db = $GLOBALS['__db'] ?? null;
        if ($db && $db->isConnected()) {
            foreach (['email' => ['mail.support', 'mail_support'], 'phone' => ['site.contact_phone', 'site_contact_phone']] as $field => $keys) {
                foreach ($keys as $k) {
                    try {
                        $v = $db->fetchColumn('SELECT value FROM settings WHERE key_name = ?', [$k]);
                    } catch (\Throwable $_) { $v = null; }
                    if (is_string($v) && trim($v) !== '') { $out[$field] = trim($v); break; }
                }
            }
        }
        return $out;
    }

    private function show(string $slug): void
    {
        $locale = $GLOBALS['__i18n']->locale();
        $pages  = self::pages();
        View::render('storefront/policy', [
            'locale'    => $locale,
            'slug'      => $slug,
            'pages'     => $pages,
            'support'   => self::support(),
            'pageTitle' => t($pages[$slug][0]) . ' -- Etel Gebeya',
        ]);
    }
}
