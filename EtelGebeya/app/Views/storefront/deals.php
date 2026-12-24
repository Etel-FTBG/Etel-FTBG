<?php
/** Deals (E8, G11). Variables: $deals (running rows), $products, $sellers, $cats, $cat, $locale. ASCII only. */
use App\Core\View;

require_once __DIR__ . '/_pcard.php';
$plain = function ($v): string { return html_entity_decode((string)$v, ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
$soon = '';
foreach ($deals as $d) if ($soon === '' || $d['ends_at'] < $soon) $soon = (string)$d['ends_at'];
$iso = function (string $local): string { return str_replace(' ', 'T', $local) . '+03:00'; };
ob_start();
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e2.css') ?>?v=1">
<link rel="stylesheet" href="<?= View::asset('css/market-e8.css') ?>?v=1">
<div class="v-page h-page">
  <h1><?= e(t('d.deals')) ?></h1>
  <p class="v-sub"><?= e(t('d.from_shops')) ?></p>
  <?php if ($soon !== ''): ?>
    <div class="v-hero"><span><?= e(t('d.ends', ['time' => date('D H:i', strtotime($soon))])) ?></span>
      <span class="v-count" data-ends="<?= e($iso($soon)) ?>" aria-hidden="true"></span></div>
  <?php endif; ?>
  <?php if (count($cats) > 1): ?>
    <nav class="v-chips">
      <a class="<?= $cat ? '' : 'on' ?>" href="<?= View::url('/deals') ?>"><?= e(t('d.all')) ?></a>
      <?php foreach ($cats as $c): ?><a class="<?= $cat === (int)$c['id'] ? 'on' : '' ?>" href="<?= View::url('/deals') . '?cat=' . (int)$c['id'] ?>"><?= e($plain($locale === 'am' && !empty($c['name_am']) ? $c['name_am'] : $c['name_en'])) ?></a><?php endforeach; ?>
    </nav>
  <?php endif; ?>
  <?php if (!$products): ?>
    <p class="v-none"><?= e(t('d.none')) ?></p>
  <?php else: ?>
    <div class="h-grid">
      <?php foreach ($products as $p): $d = $deals[$p->id]; ?>
        <div class="v-deal">
          <?= eg_pcard($p, $sellers[$p->vendorId] ?? [], $locale) ?>
          <div class="v-bar" data-ends="<?= e($iso((string)$d['ends_at'])) ?>"><span><?= e(t('d.sold', ['n' => $d['sold'], 'm' => (int)$d['qty']])) ?></span><i><em style="width:<?= (int)round(100 * $d['sold'] / max(1, (int)$d['qty'])) ?>%"></em></i></div>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</div>
<script>
(function () {
  var box = document.querySelector('.v-count');
  if (!box) return;
  var end = Date.parse(box.getAttribute('data-ends'));
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    var s = Math.max(0, Math.floor((end - Date.now()) / 1000));
    box.textContent = two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60);
    if (s > 0) setTimeout(tick, 1000);
  }
  tick();
})();
</script>
<?php
echo View::capture('_layouts/public', ['__content' => ob_get_clean(), 'pageTitle' => t('d.deals'), 'locale' => $locale]);
