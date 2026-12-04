<?php
/**
 * One Market rules / help page (Market phase 2). See PolicyController.
 * Variables: $slug, $pages, $support, $locale, $pageTitle
 */
use App\Core\View;

$i18n    = $GLOBALS['__i18n'];
$locale  = $locale ?? 'en';
$base    = 'policy.' . str_replace('-', '_', $slug);
$repl    = [
    'email' => e($support['email'] ?? ''),
    'phone' => e(($support['phone'] ?? '') !== '' ? $support['phone'] : t('policy.common.phone_soon')),
    'days'  => '5',
    'privacy_url' => '/privacy.html',
    'base'  => rtrim(View::url('/'), '/'),
];
$fill = function ($s) use ($repl) {
    foreach ($repl as $k => $v) { $s = str_replace(':' . $k, $v, $s); }
    return $s;
};
// Paragraph text may hold <strong>, <a> and <em> from our own i18n files only.
$allowTags = '<strong><em><a><br>';

ob_start();
?>
<style>
.pol-wrap{max-width:1080px;margin:0 auto;padding:1.5rem 1rem 3rem;display:grid;grid-template-columns:230px 1fr;gap:1.4rem}
.pol-nav{align-self:start;position:sticky;top:1rem;border:1.5px solid var(--border);border-radius:16px;padding:.6rem;background:var(--card,transparent)}
.pol-nav a{display:flex;gap:.55rem;align-items:center;padding:.55rem .7rem;border-radius:10px;font-size:.86rem;color:var(--text2);text-decoration:none}
.pol-nav a:hover{background:rgba(212,175,55,.1)}
.pol-nav a[aria-current="page"]{background:rgba(212,175,55,.18);color:var(--text);font-weight:700}
.pol-main h1{font-size:1.6rem;margin:0 0 .3rem}
.pol-updated{font-size:.78rem;color:var(--text3);margin-bottom:1.1rem}
.pol-note{font-size:.8rem;border:1px dashed var(--border);border-radius:10px;padding:.5rem .8rem;margin-bottom:1rem;color:var(--text2)}
.pol-sec{border:1.5px solid var(--border);border-radius:16px;padding:1.1rem 1.3rem;margin-bottom:1rem;background:var(--card,transparent)}
.pol-sec h2{font-size:1.02rem;margin:0 0 .5rem;color:var(--g2)}
.pol-sec p{font-size:.9rem;line-height:1.75;color:var(--text2);margin:.35rem 0}
.pol-sec a{color:var(--g2);text-decoration:underline}
@media (max-width:760px){.pol-wrap{grid-template-columns:1fr}.pol-nav{position:static;order:2}}
</style>

<div class="pol-wrap">
  <nav class="pol-nav" aria-label="<?= e(t('policy.nav.label')) ?>">
    <?php foreach ($pages as $s => $info): ?>
      <a href="<?= View::url('/' . $s) ?>"<?= $s === $slug ? ' aria-current="page"' : '' ?>>
        <i class="bi <?= e($info[1]) ?>" aria-hidden="true"></i> <?= e(t($info[0])) ?>
      </a>
    <?php endforeach; ?>
  </nav>

  <article class="pol-main" id="policy-<?= e($slug) ?>">
    <h1><?= e(t($pages[$slug][0])) ?></h1>
    <div class="pol-updated"><?= e(t('policy.common.updated')) ?></div>
    <?php if ($locale !== 'en' && !$i18n->has($base . '.s1.p1', $locale)): ?>
      <div class="pol-note" lang="am"><?= e(t('policy.common.english_only')) ?></div>
    <?php endif; ?>
    <?php if ($i18n->has($base . '.intro', 'en')): ?>
      <p style="color:var(--text2);line-height:1.7"><?= strip_tags($fill(t($base . '.intro')), $allowTags) ?></p>
    <?php endif; ?>

    <?php for ($s = 1; $s <= 20; $s++):
      $hk = $base . '.s' . $s . '.h';
      if (!$i18n->has($hk, 'en')) break; ?>
      <?php $sid = $i18n->has($base . '.s' . $s . '.id', 'en') ? t($base . '.s' . $s . '.id') : $slug . '-' . $s; ?>
      <section class="pol-sec" id="<?= e($sid) ?>">
        <h2><?= e(t($hk)) ?></h2>
        <?php for ($p = 1; $p <= 12; $p++):
          $pk = $base . '.s' . $s . '.p' . $p;
          if (!$i18n->has($pk, 'en')) break; ?>
          <p><?= strip_tags($fill(t($pk)), $allowTags) ?></p>
        <?php endfor; ?>
      </section>
    <?php endfor; ?>
  </article>
</div>

<?php
$__content = ob_get_clean();
echo View::capture('_layouts/public', [
    '__content' => $__content,
    'pageTitle' => t($pages[$slug][0]),
    'locale'    => $locale,
    'seo'       => ['description' => strip_tags($fill(t($i18n->has($base . '.intro', 'en') ? $base . '.intro' : $base . '.s1.p1')))],
]);
