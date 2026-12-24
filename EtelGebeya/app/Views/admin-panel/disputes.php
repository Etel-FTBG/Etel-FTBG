<?php
/** E7: buyers' problem reports, in full. Variables: $rows, $flash. ASCII only. */
use App\Core\View;
require __DIR__ . '/_layout.php';
$pageTitle = t('admin.nav.disputes');
ob_start();
?>
<h1 style="font-size:20px;margin:0 0 6px"><?= e(t('admin.nav.disputes')) ?></h1>
<p style="font-size:14px;margin:0 0 16px">ETEL Pay reports are decided in the main admin panel (they move held money). Cash, telebirr and CBE reports: refund by hand, then close here. Closing moves no money.</p>
<?php if (!empty($flash)): ?><p role="status"><?= e($flash['msg'] ?? '') ?></p><?php endif; ?>
<?php if (!$rows): ?><p style="font-size:14px">No reports.</p><?php endif; ?>
<?php foreach ($rows as $r): $r = (array)$r; $open = in_array($r['status'], ['open', 'under_review'], true); ?>
  <div style="border:1px solid var(--dark-border);border-radius:14px;padding:12px;margin-bottom:12px;font-size:14px;max-width:720px">
    <p style="margin:0 0 6px"><b><?= e((string)$r['order_ref']) ?></b> &middot; <?= e(str_replace('_', ' ', (string)$r['issue_type'])) ?> &middot; <?= e((string)$r['status']) ?> &middot; <?= e((string)$r['payment_method']) ?> &middot; ETB <?= number_format((float)$r['amount'], 2) ?></p>
    <p style="margin:0 0 6px"><?= e((string)$r['full_name']) ?> &middot; <?= e((string)$r['phone']) ?> &middot; <?= e(substr((string)$r['opened_at'], 0, 16)) ?></p>
    <p style="white-space:pre-wrap;margin:0 0 6px"><?= e((string)$r['description']) ?></p>
    <?php foreach ((array)json_decode((string)($r['evidence_urls'] ?? ''), true) as $u): if (is_string($u) && strpos($u, '/EtelGebeya/public/uploads/reports/') === 0): ?>
      <a href="<?= e($u) ?>" target="_blank" rel="noopener"><img src="<?= e($u) ?>" alt="photo" style="width:96px;height:96px;object-fit:cover;border-radius:10px"></a>
    <?php endif; endforeach; ?>
    <?php if ($open && $r['payment_method'] !== 'etel_pay'): ?>
      <form method="post" action="<?= View::url('/admin/disputes/close') ?>" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
        <?= csrf() ?><input type="hidden" name="id" value="<?= (int)$r['id'] ?>">
        <input type="text" name="note" maxlength="300" placeholder="What was done" aria-label="What was done" style="flex:1;min-width:180px;min-height:44px;padding:8px;border-radius:10px">
        <button type="submit" style="min-height:44px;padding:0 18px;border:0;border-radius:12px;background:#F6C22B;color:#061230;font-weight:700;cursor:pointer">Close report</button>
      </form>
    <?php elseif (!$open): ?><p style="margin:6px 0 0"><?= e((string)($r['resolution_note'] ?? '')) ?></p><?php endif; ?>
  </div>
<?php endforeach; ?>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/dark', array_merge(get_defined_vars(), [
    '__content' => $__content, 'navItems' => $navItems, 'role' => 'admin', 'pageTitle' => $pageTitle,
]));
