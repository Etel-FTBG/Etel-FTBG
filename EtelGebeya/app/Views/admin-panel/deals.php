<?php
/** E8: every deal; ETEL can stop one. Variables: $rows. ASCII only. */
use App\Core\View;
require __DIR__ . '/_layout.php';
$pageTitle = t('admin.nav.deals');
ob_start();
?>
<h1 style="font-size:20px;margin:0 0 6px"><?= e(t('admin.nav.deals')) ?></h1>
<p style="font-size:14px;margin:0 0 16px">Verified shops make deals without approval. Stop one that looks unfair, for example when the shop raised its price just before.</p>
<?php if (!$rows): ?><p style="font-size:14px">No deals.</p><?php endif; ?>
<?php foreach ((array)$rows as $r): $on = empty($r['ended_at']) && $r['ends_at'] > \App\Models\Deal::now(); ?>
  <div style="border:1px solid var(--dark-border);border-radius:14px;padding:12px;margin-bottom:12px;font-size:14px;max-width:640px">
    <b><?= e((string)$r['store_name']) ?></b> &middot; <?= e(html_entity_decode((string)$r['name_en'], ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?><br>
    ETB <?= number_format((float)$r['price'], 2) ?> (was ETB <?= number_format((float)$r['old_price'], 2) ?>) &middot; until <?= e(substr((string)$r['ends_at'], 0, 16)) ?> &middot; <?= $on ? 'running' : 'ended' ?>
    <?php if ($on): ?><form method="post" action="<?= View::url('/admin/deals/stop') ?>" style="margin-top:6px"><?= csrf() ?><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><button type="submit" style="min-height:44px;padding:0 16px;border-radius:12px;cursor:pointer">Stop deal</button></form><?php endif; ?>
  </div>
<?php endforeach; ?>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/dark', array_merge(get_defined_vars(), ['__content' => $__content, 'navItems' => $navItems, 'role' => 'admin', 'pageTitle' => $pageTitle]));
