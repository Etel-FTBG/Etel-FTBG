<?php
/** E3: what buyers asked for with "Tell me when it comes". Variables: $rows. ASCII only. */
use App\Core\View;
require __DIR__ . '/_layout.php';
$pageTitle = t('admin.nav.requests');
ob_start();
?>
<h1 style="font-size:20px;margin:0 0 6px"><?= e(t('admin.nav.requests')) ?></h1>
<p style="font-size:14px;margin:0 0 16px">Buyers asked to be told when a shop adds these. Call them when it arrives. Nothing is sent automatically.</p>
<?php if (empty($rows)): ?>
  <p style="font-size:14px">No requests yet.</p>
<?php else: ?>
  <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:14px">
    <tr><th style="text-align:left;padding:8px">Wanted</th><th style="text-align:left;padding:8px">Buyer</th><th style="text-align:left;padding:8px">Phone</th><th style="text-align:left;padding:8px">Date</th></tr>
    <?php foreach ($rows as $r): $r = (array)$r; ?>
    <tr>
      <td style="padding:8px"><?= e((string)$r['query']) ?></td>
      <td style="padding:8px"><?= e((string)($r['full_name'] ?? '')) ?></td>
      <td style="padding:8px"><?= e((string)($r['phone'] ?? '')) ?></td>
      <td style="padding:8px;white-space:nowrap"><?= e(substr((string)$r['created_at'], 0, 10)) ?></td>
    </tr>
    <?php endforeach; ?>
  </table></div>
<?php endif; ?>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/dark', array_merge(get_defined_vars(), [
    '__content' => $__content, 'navItems' => $navItems, 'role' => 'admin', 'pageTitle' => $pageTitle,
]));
