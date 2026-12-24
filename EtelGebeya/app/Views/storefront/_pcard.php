<?php
/** E2: the product card of the approved look (Home now; Category and Search in E3). ASCII only. */
use App\Core\View;

require_once __DIR__ . '/_product_card.php';   // eg_save_etb
require_once __DIR__ . '/../_layouts/_etel_more.php';   // eg_more_icon

if (!function_exists('eg_pcard')) {
    function eg_etb(float $v): string
    {
        return number_format($v, floor($v) == $v ? 0 : 2);
    }

    function eg_is_hawassa(string $city): bool
    {
        return preg_match('/^\s*(h?awassa|hawasa|\x{1200}\x{12CB}\x{1233})/iu', $city) === 1;
    }

    /** $seller: the row from sellers (store_name, city), or [] when unknown. */
    function eg_pcard($p, array $seller, string $locale): string
    {
        $name = e($p->name($locale));
        $img  = $p->primaryImage();
        $pic  = substr($img, -12) === 'no-image.svg'
            ? '<span class="pc-ph">' . eg_more_icon('package') . '</span>'
            : '<img src="' . e($img) . '" alt="" width="180" height="150" loading="lazy">';
        $isNew = $p->createdAt && (time() - strtotime($p->createdAt)) < 7 * 86400;
        $deal = \App\Models\Deal::for((int)$p->id);
        $now  = $deal ? $deal['price'] : (float)$p->price;
        $was  = $deal ? $deal['normal'] : ($p->hasDiscount() ? (float)$p->comparePrice : 0.0);
        $price = '<b>ETB ' . eg_etb($now) . '</b>' . ($was > $now ? ' <s>' . eg_etb($was) . '</s>' : '');
        $save = $was > $now ? t('storefront.product.save_etb', ['amount' => eg_etb($was - $now)]) : '';
        $meta = '';
        if ($p->ratingCount > 0) $meta .= '<span class="pc-star">' . eg_more_icon('star') . number_format($p->ratingAvg, 1) . '</span>';
        $shop = trim((string)($seller['store_name'] ?? ''));
        if ($shop !== '') $meta .= '<span class="pc-shop">' . e($shop) . '</span>';

        if ($p->isDropship) {
            $note = '<span class="pc-note sup">' . e(t('home.supplier'));
            $min = (int)$p->dropshipLeadDaysMin;
            $max = (int)$p->dropshipLeadDaysMax;
            if ($min > 0) $note .= '<br>' . e(t('home.arrives', ['days' => $max > $min ? $min . '-' . $max : (string)$min]));
            $note .= '</span>';
        } elseif (!$p->inStock()) {
            $note = '<span class="pc-note out">' . e(t('product.out_of_stock')) . '</span>';
        } elseif (eg_is_hawassa((string)($seller['city'] ?? ''))) {
            $note = '<span class="pc-note ok">' . eg_more_icon('bike') . e(t('home.today')) . '</span>';
        } else {
            $note = '';
        }

        return '<article class="pc" data-id="' . (int)$p->id . '">'
            . '<a class="pc-link" href="' . e(View::url('/product/' . $p->slug)) . '">'
            . '<span class="pc-img">' . $pic . ($isNew ? '<span class="pc-new">' . e(t('storefront.product_card.new')) . '</span>' : '') . '</span>'
            . '<span class="pc-body"><span class="pc-name">' . $name . '</span>'
            . '<span class="pc-price">' . $price . '</span>'
            . ($save !== '' ? '<span class="pc-save">' . e($save) . '</span>' : '')
            . '<span class="pc-meta">' . $meta . '</span>' . $note . '</span></a>'
            . '<button type="button" class="pc-fav" aria-label="' . e(t('home.save_item')) . '" onclick="egToggleWishlist(' . (int)$p->id . ',this)">'
            . eg_more_icon('star') . '</button></article>';
    }
}
