<?php
/**
 * One short line of links to the Market rules pages (Market phase 2).
 * eg_policy_links('policy.links.checkout_lead', ['terms','delivery','returns'])
 */
use App\Core\View;

if (!function_exists('eg_policy_links')) {
    function eg_policy_links(string $leadKey, array $slugs): string {
        $pages = \App\Controllers\PolicyController::pages();
        $links = [];
        foreach ($slugs as $s) {
            if (!isset($pages[$s])) continue;
            $links[] = '<a href="' . View::url('/' . $s) . '">' . e(t($pages[$s][0])) . '</a>';
        }
        return '<p class="eg-policy-links" style="font-size:12px;line-height:1.6;color:var(--text3);margin:10px 0 0">'
             . e(t($leadKey)) . ' ' . implode(' &middot; ', $links) . '</p>';
    }
}

if (!function_exists('eg_payment_methods')) {
    /**
     * Payment methods shoppers can really choose, from the SAME rules
     * checkout uses (App\Core\PaymentMethods); the wallet is always
     * listed. Returns [[label, icon], ...].
     */
    function eg_payment_methods(): array {
        $pm  = '\\App\\Core\\PaymentMethods';
        $out = [[$pm::walletOpen() ? t('policy.pay.etel_pay') : t('pay.wallet_soon'), 'bi-wallet2']];
        if ($pm::enabled('chapa'))    $out[] = [t('policy.pay.cards'), 'bi-credit-card'];
        if ($pm::enabled('telebirr')) $out[] = ['Telebirr', 'bi-phone'];
        if ($pm::enabled('cbe'))      $out[] = ['CBE Birr', 'bi-bank'];
        if ($pm::enabled('cod'))      $out[] = [t('storefront.footer.cash_on_delivery'), 'bi-cash-coin'];
        return $out;
    }
}
