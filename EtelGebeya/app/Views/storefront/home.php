<?php
/**
 * Etel Gebeya v2 Homepage -- Alibaba-inspired layout
 * Fixed: Category objects use camelCase properties (nameEn, nameAm, slug)
 */
use App\Core\View;

require_once __DIR__ . '/_pcard.php';
require_once __DIR__ . '/_policy_links.php';

require_once __DIR__ . '/../_layouts/_seo_head.php';
View::render('_layouts/public', [
    'pageTitle' => t('storefront.home.page_title'),
    'seo'       => [
        'canonical' => '/',
        'jsonld'    => [[
            '@context' => 'https://schema.org',
            '@type'    => 'WebSite',
            'name'     => 'Etel Gebeya',
            'url'      => eg_abs_url('/'),
            'potentialAction' => [
                '@type'       => 'SearchAction',
                'target'      => eg_abs_url('/search') . '?q={search_term_string}',
                'query-input' => 'required name=search_term_string',
            ],
        ]],
    ],
], function() use ($popular, $categories, $catPhotos, $shops, $sellers) {
    $locale = $GLOBALS['__i18n']->locale();
    $cod = \App\Core\PaymentMethods::enabled('cod');
    $heroPhoto = '';
    foreach ($shops as $s) if (!empty($s['banner_url'])) { $heroPhoto = (string)$s['banner_url']; break; }
    $name = function (string $v): string { return e(html_entity_decode($v, ENT_QUOTES | ENT_HTML5, 'UTF-8')); };
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e2.css') ?>?v=1">
<div class="h-page">

  <section class="h-hero<?= $heroPhoto !== '' ? ' has-photo' : '' ?>">
    <?php if ($heroPhoto !== ''): ?><img src="<?= e($heroPhoto) ?>" alt="" width="1200" height="300"><?php endif; ?>
    <div class="h-hero-text">
      <span class="h-kicker"><?= e(t('home.kicker')) ?></span>
      <h1><?= e(t('home.title')) ?></h1>
      <p><?= e(t($cod ? 'home.pay_note' : 'home.pay_note_birr')) ?></p>
      <a class="h-cta" href="<?= View::url('/search') ?>"><?= e(t('storefront.home.shop_now')) ?> <?= eg_more_icon('right') ?></a>
    </div>
  </section>

  <?php if (!empty($categories)): ?>
  <nav class="h-cats" aria-label="<?= e(t('home.categories')) ?>">
    <?php foreach ($categories as $cat): $photo = $catPhotos[$cat->id] ?? ''; ?>
      <a class="h-cat" href="<?= View::url('/category/' . e($cat->slug)) ?>"><?php if ($photo !== ''): ?><img src="<?= e($photo[0] === '/' || strpos($photo, 'http') === 0 ? $photo : '/EtelGebeya/public/uploads/products/' . $photo) ?>" alt="" width="58" height="58" loading="lazy"><?php else: ?><span class="h-cat-ph"><?= eg_more_icon('package') ?></span><?php endif; ?><span><?= $name($cat->name($locale)) ?></span></a>
    <?php endforeach; ?>
  </nav>
  <?php endif; ?>

  <?php $running = count(\App\Models\Deal::running()); if ($running): ?>
  <div class="h-sec"><h2><?= e(t('d.deals')) ?></h2><a href="<?= View::url('/deals') ?>"><?= e(t('home.see_all')) ?></a></div>
  <?php endif; ?>

  <?php if (!empty($shops)): ?>
  <section class="h-shops">
    <div class="h-sec"><h2><?= e(t('home.trusted')) ?></h2></div>
    <div class="h-shoprow">
      <?php foreach ($shops as $s):
        $sn = $locale === 'am' && !empty($s['store_name_am']) ? (string)$s['store_name_am'] : (string)$s['store_name']; ?>
      <a class="h-shop" href="<?= View::url('/vendor/' . e((string)$s['store_slug'])) ?>">
        <span class="h-cover"><?php if (!empty($s['banner_url'])): ?><img src="<?= e((string)$s['banner_url']) ?>" alt="" width="220" height="78" loading="lazy"><?php endif; ?>
          <span class="h-logo"><?php if (!empty($s['logo_url'])): ?><img src="<?= e((string)$s['logo_url']) ?>" alt="" width="44" height="44" loading="lazy"><?php else: ?><?= e(mb_strtoupper(mb_substr($sn, 0, 2, 'UTF-8'), 'UTF-8')) ?><?php endif; ?></span></span>
        <span class="h-shopinfo">
          <b><?= $name($sn) ?> <span class="h-tick" title="<?= e(t('home.verified')) ?>"><?= eg_more_icon('check') ?><span class="h-sr"><?= e(t('home.verified')) ?></span></span></b>
          <span><?php if ((int)$s['review_count'] > 0): ?><?= eg_more_icon('star') ?><?= number_format((float)$s['avg_rating'], 1) ?> &middot; <?php endif; ?><?= $name((string)$s['city']) ?></span>
          <?php if (eg_is_hawassa((string)$s['city'])): ?><span class="ok"><?= eg_more_icon('bike') ?><?= e(t('home.shop_today')) ?></span><?php endif; ?>
        </span>
      </a>
      <?php endforeach; ?>
    </div>
    <a class="h-how" href="<?= View::url('/seller-rules#verified') ?>"><?= e(t('home.how_checked')) ?></a>
  </section>
  <?php endif; ?>

  <?php if (!empty($popular)): ?>
  <section class="h-popular">
    <div class="h-sec"><h2><?= e(t('home.popular')) ?></h2><a href="<?= View::url('/search?sort=popular') ?>"><?= e(t('home.see_all')) ?></a></div>
    <div class="h-grid">
      <?php foreach ($popular as $p) echo eg_pcard($p, $sellers[$p->vendorId] ?? [], $locale); ?>
    </div>
  </section>
  <?php else: ?>
  <div class="h-empty">
    <?= eg_more_icon('package') ?>
    <p><?= e(t('storefront.home.no_products_yet')) ?></p>
    <a href="<?= View::url('/sell') ?>"><?= e(t('storefront.home.be_first_vendor')) ?></a>
  </div>
  <?php endif; ?>

</div>
<?php
});
