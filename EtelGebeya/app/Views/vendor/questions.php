<?php
/** E4: buyers' questions about this shop's products. Variables: $rows, $seller, $flash. ASCII only. */
use App\Core\View;
require __DIR__ . '/_layout.php';
$pageTitle = t('vendor.nav.questions');
ob_start();
?>
<?php if (!empty($flash)): ?><p role="status"><?= e($flash['msg'] ?? '') ?></p><?php endif; ?>
<h1 style="font-size:20px;margin:0 0 6px"><?= e(t('vendor.nav.questions')) ?></h1>
<p style="font-size:14px;margin:0 0 16px"><?= e(t('p.seller_hint')) ?></p>
<?php if (empty($rows)): ?><p style="font-size:14px"><?= e(t('p.no_questions')) ?></p><?php endif; ?>
<?php foreach ($rows as $r): ?>
  <div style="border:1px solid var(--dark-border);border-radius:14px;padding:12px;margin-bottom:12px;font-size:14px;max-width:640px">
    <a href="<?= View::url('/product/' . $r['slug']) ?>"><?= e((string)$r['name_en']) ?></a>
    <p style="margin:6px 0;font-weight:700"><?= e((string)$r['question']) ?></p>
    <form method="post" action="<?= View::url('/vendor-panel/questions') ?>">
      <?= csrf() ?>
      <input type="hidden" name="question_id" value="<?= (int)$r['id'] ?>">
      <textarea name="answer" rows="2" maxlength="500" required aria-label="<?= e(t('p.answer')) ?>" style="width:100%;font:inherit;padding:8px;border-radius:10px"><?= e((string)($r['answer'] ?? '')) ?></textarea>
      <button type="submit" style="min-height:44px;padding:0 18px;margin-top:6px;border:0;border-radius:12px;background:#F6C22B;color:#061230;font-weight:700;cursor:pointer"><?= e(t('p.answer')) ?></button>
    </form>
  </div>
<?php endforeach; ?>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/dark', array_merge(get_defined_vars(), [
    '__content' => $__content, 'navItems' => $navItems, 'role' => 'vendor', 'pageTitle' => $pageTitle,
]));
