<?php
/**
 * Etel Gebeya v2 -- Product card (Alibaba-style, object-safe)
 * Product properties: id, slug, nameEn, nameAm, price, comparePrice,
 *   stockQty, soldCount, ratingAvg, ratingCount, createdAt, isFeatured
 * Product methods: name($locale), primaryImage(), hasDiscount(), discountPct()
 */
use App\Core\View;

if (!function_exists('eg_save_etb')) {
    /** "Save ETB 500": the real difference to the compare price, never a percent. */
    function eg_save_etb($p): string
    {
        $diff = round((float)$p->comparePrice - (float)$p->price, 2);
        $amount = number_format($diff, floor($diff) == $diff ? 0 : 2);
        return t('storefront.product.save_etb', ['amount' => $amount]);
    }
}

if (!function_exists('eg_product_card')) {
    function eg_product_card($p, string $locale = 'en'): string
    {
        // All property access uses object notation -- Product is always an object here
        $pid   = (int)$p->id;
        $url   = View::url('/product/' . e($p->slug));
        $img   = $p->primaryImage();
        $name  = e($p->name($locale));
        $price = number_format($p->price, 2) . ' Br';
        $sold  = (int)$p->soldCount;

        $hasDisc  = $p->hasDiscount();
        $save     = $hasDisc ? eg_save_etb($p) : '';
        $compare  = $hasDisc ? (number_format((float)$p->comparePrice, 2) . ' Br') : '';

        $rAvg   = (float)$p->ratingAvg;
        $rCount = (int)$p->ratingCount;
        $isNew  = $p->createdAt && (time() - strtotime($p->createdAt)) < 7 * 86400;

        // Real selling-vendor identity + trust signal instead of always
        // showing the platform's own name twice on every card.
        $vendor     = $p->vendorInfo();
        $vendorName = $vendor['name'] ? e($vendor['name']) : 'Etel Gebeya';
        $vendorRatingHtml = $vendor['rating'] > 0
            ? ' <span class="eg-card-vendor-rating"><i class="bi bi-star-fill"></i> ' . number_format($vendor['rating'], 1) . '</span>'
            : '';

        // Stars HTML
        $stars = '';
        $full = (int)round($rAvg);
        for ($i = 0; $i < 5; $i++) {
            $stars .= $i < $full ? '&#9733;' : '&#9734;';
        }

        // Badges
        $badges = '';
        if ($isNew)   $badges .= '<span class="eg-badge-new">' . e(t('storefront.product_card.new')) . '</span>';
        if ($hasDisc) $badges .= '<span class="eg-badge-disc">' . e($save) . '</span>';

        // Image -- falls back to a neutral placeholder if the source 404s
        // (several products still reference a since-removed image host)
        $imgHtml = $img
            ? '<img src="' . e($img) . '" alt="' . $name . '" loading="lazy" onerror="egImgFallback(this)">'
            : '<div class="eg-card-img-placeholder"><i class="bi bi-image"></i></div>';

        // Compare price
        $compareHtml = $hasDisc
            ? '<span class="eg-card-compare">ETB&nbsp;' . $compare . '</span>'
            : '';

        // Stars row
        $starHtml = $rCount > 0
            ? '<div class="eg-card-stars">' . $stars . ' <span>(' . $rCount . ')</span></div>'
            : '';

        // Add to cart button (disabled once out of stock, when the vendor tracks stock)
        $inStock = $p->inStock();
        $addBtn = $pid > 0
            ? ($inStock
                ? '<div class="eg-card-add-wrap">'
                  . '<button class="eg-card-add" type="button"'
                  . ' onclick="event.preventDefault();egAddToCart(' . $pid . ',1,this)">'
                  . '<i class="bi bi-cart-plus"></i> ' . e(t('product.add_to_cart')) . '</button></div>'
                : '<div class="eg-card-add-wrap">'
                  . '<button class="eg-card-add" type="button" disabled style="opacity:.5;cursor:not-allowed">'
                  . '<i class="bi bi-slash-circle"></i> ' . e(t('product.out_of_stock')) . '</button></div>')
            : '';

        return '<a href="' . $url . '" class="eg-card">'
             . '<div class="eg-card-img">'
             .   $imgHtml
             .   ($badges ? '<div class="eg-card-badges">' . $badges . '</div>' : '')
             .   '<button class="eg-card-wish" type="button" aria-label="' . e(t('storefront.product.add_to_wishlist')) . '"'
             .     ' onclick="event.preventDefault();egToggleWishlist(' . $pid . ',this)">'
             .     '<i class="bi bi-heart"></i></button>'
             . '</div>'
             . '<div class="eg-card-body">'
             .   '<div class="eg-card-cat">' . $vendorName . $vendorRatingHtml . '</div>'
             .   '<div class="eg-card-name">' . $name . '</div>'
             .   $starHtml
             .   '<div class="eg-card-price-row">'
             .     '<span class="eg-card-price">ETB&nbsp;' . $price . '</span>'
             .     $compareHtml
             .   '</div>'
             . '</div>'
             . '<div class="eg-card-footer">'
             .   '<span>' . $vendorName . '</span>'
             .   '<span>' . ($sold > 0 ? e(t('storefront.product.n_sold', ['n' => $sold])) : e(t('product.in_stock'))) . '</span>'
             . '</div>'
             . $addBtn
             . '</a>';
    }
}

// Backwards compat alias used by old views
if (!function_exists('product_card')) {
    function product_card($p, string $locale = 'en'): string {
        return eg_product_card($p, $locale);
    }
}
