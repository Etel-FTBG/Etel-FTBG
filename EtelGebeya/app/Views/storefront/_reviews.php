<?php
/** E4: description, reviews and questions of one product. Uses $product, $desc, $talk, $questions, $user. ASCII only. */
use App\Core\View;
use App\Models\ProductTalk;

$base = '/product/' . $product->slug;
$stars = function (int $n): string { return str_repeat('&#9733;', $n) . str_repeat('&#9734;', 5 - $n); };
?>
<div class="p-card p-talk" id="reviews">
  <div class="p-tabs" role="tablist" aria-label="<?= e(t('a11y.product_tabs')) ?>">
    <button type="button" class="detail-tab active" role="tab" id="tabbtn-desc" aria-selected="true" aria-controls="tab-desc" tabindex="0" onclick="showTab('desc',this)" onkeydown="tabKey(event)"><?= e(t('product.description')) ?></button>
    <button type="button" class="detail-tab" role="tab" id="tabbtn-reviews" aria-selected="false" aria-controls="tab-reviews" tabindex="-1" onclick="showTab('reviews',this)" onkeydown="tabKey(event)"><?= e(t('storefront.product.reviews_count', ['n' => $talk['count']])) ?></button>
  </div>
  <div id="tab-desc" role="tabpanel" aria-labelledby="tabbtn-desc" tabindex="0">
    <p><?= $desc ? nl2br(e(strip_tags((string)$desc))) : e(t('storefront.product.no_description')) ?></p>
  </div>
  <div id="tab-reviews" role="tabpanel" aria-labelledby="tabbtn-reviews" tabindex="0" style="display:none">
    <?php if ($talk['count'] === 0): ?>
      <p><?= e(t('storefront.product.no_reviews_yet')) ?></p>
    <?php else: ?>
      <div class="p-summary">
        <div class="p-avg"><b><?= number_format($talk['average'], 1) ?></b><span><?= e(t('storefront.product.n_reviews', ['n' => $talk['count']])) ?></span></div>
        <div class="p-bars"><?php foreach ($talk['stars'] as $s => $n): ?><span><?= $s ?><i><em style="width:<?= (int)round(100 * $n / $talk['count']) ?>%"></em></i></span><?php endforeach; ?></div>
      </div>
      <div class="l-chips">
        <button type="button" class="l-chip" data-p-filter="photo" aria-pressed="false"><?= e(t('p.with_photos')) ?></button>
        <button type="button" class="l-chip" data-p-filter="five" aria-pressed="false">5 &#9733;</button>
      </div>
      <?php foreach ($talk['list'] as $r): $who = ProductTalk::shortName((string)$r['reviewer']); ?>
        <article class="p-review" data-photo="<?= $r['photos'] ? 1 : 0 ?>" data-five="<?= (int)$r['rating'] === 5 ? 1 : 0 ?>">
          <header><span class="p-avatar"><?= e(mb_strtoupper(mb_substr($who, 0, 1, 'UTF-8'), 'UTF-8')) ?></span>
            <span><b><?= e($who) ?></b><?php if (!empty($r['is_verified'])): ?><span class="ok"><?= eg_more_icon('check') ?><?= e(t('p.verified_buyer')) ?></span><?php endif; ?></span>
            <span class="p-stars" aria-label="<?= (int)$r['rating'] ?> / 5"><?= $stars(max(0, min(5, (int)$r['rating']))) ?></span></header>
          <?php if (!empty($r['title'])): ?><b><?= e((string)$r['title']) ?></b><?php endif; ?>
          <p><?= e((string)$r['body']) ?></p>
          <?php if ($r['photos']): ?><div class="p-photos"><?php foreach ($r['photos'] as $ph): ?><a href="<?= e($ph) ?>" target="_blank" rel="noopener"><img src="<?= e($ph) ?>" alt="<?= e(t('p.photo_of', ['name' => $who])) ?>" width="64" height="64" loading="lazy"></a><?php endforeach; ?></div><?php endif; ?>
          <?php if (!empty($r['seller_reply'])): ?><p class="p-reply"><?= e((string)$r['seller_reply']) ?></p><?php endif; ?>
          <small><?= e(substr((string)$r['created_at'], 0, 10)) ?></small>
        </article>
      <?php endforeach; ?>
    <?php endif; ?>

    <?php if (!empty($user['id'])): ?>
      <details class="p-write"><summary><?= e(t('storefront.product.write_a_review')) ?></summary>
        <form method="post" enctype="multipart/form-data" action="<?= View::url($base . '/review') ?>">
          <?= csrf() ?>
          <label><?= e(t('category.rating')) ?> <select name="rating" required><?php for ($i = 5; $i >= 1; $i--): ?><option value="<?= $i ?>"><?= $i ?> &#9733;</option><?php endfor; ?></select></label>
          <input type="text" name="title" maxlength="150" placeholder="<?= e(t('storefront.product.title_optional')) ?>" aria-label="<?= e(t('storefront.product.title_optional')) ?>">
          <textarea name="body" rows="3" required placeholder="<?= e(t('storefront.product.share_experience')) ?>" aria-label="<?= e(t('storefront.product.share_experience')) ?>"></textarea>
          <label><?= e(t('p.add_photos')) ?> <input type="file" name="photos[]" accept="image/jpeg,image/png,image/webp" multiple></label>
          <button type="submit"><?= e(t('storefront.product.submit_review')) ?></button>
        </form>
      </details>
    <?php else: ?>
      <p><a href="<?= View::url('/login') ?>"><?= e(t('storefront.product.log_in')) ?></a> <?= e(t('storefront.product.to_write_review')) ?></p>
    <?php endif; ?>
  </div>

  <?php if ($questions !== null): ?>
  <section class="p-questions">
    <h2><?= e(t('p.questions')) ?></h2>
    <?php foreach ($questions as $q): ?>
      <div class="p-q"><b><?= e((string)$q['question']) ?></b>
        <?php if ($q['answer'] !== null): ?><p><span><?= e($shopName) ?>:</span> <?= e((string)$q['answer']) ?></p>
        <?php else: ?><p class="wait"><?= e(t('p.waiting')) ?></p><?php endif; ?></div>
    <?php endforeach; ?>
    <?php if (!empty($user['id'])): ?>
      <form method="post" action="<?= View::url($base . '/question') ?>" class="p-askform">
        <?= csrf() ?>
        <input type="text" name="question" maxlength="300" required placeholder="<?= e(t('p.ask_hint')) ?>" aria-label="<?= e(t('p.ask_hint')) ?>">
        <button type="submit"><?= e(t('p.ask')) ?></button>
      </form>
    <?php else: ?>
      <p><a href="<?= View::url('/login') ?>"><?= e(t('p.ask_login')) ?></a></p>
    <?php endif; ?>
  </section>
  <?php endif; ?>
</div>
