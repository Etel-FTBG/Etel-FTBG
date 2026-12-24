<?php
/** E5: logo, cover, public phone, map and opening hours. Uses $seller. ASCII only. */
use App\Core\View;

$look = \App\Models\ShopProfile::get((int)$seller['id']);
if ($look === null) return;   // the table is not installed yet
$field = 'width:100%;min-height:44px;font:inherit;font-size:16px;padding:8px;border-radius:10px;margin:4px 0 12px';
?>
<form method="POST" action="<?= View::url('/vendor-panel/shop-look') ?>" enctype="multipart/form-data" id="shop-look" style="max-width:560px;margin:24px 0;padding:16px;border:1px solid var(--dark-border);border-radius:16px;font-size:14px">
  <?= csrf() ?>
  <h2 style="font-size:16px;margin:0 0 12px"><?= e(t('shop.look')) ?></h2>
  <?php foreach (['logo' => 'logo_url', 'cover' => 'banner_url'] as $name => $col): ?>
    <label style="display:block"><?= e(t('shop.' . $name)) ?>
      <?php if (!empty($seller[$col])): ?><img src="<?= e((string)$seller[$col]) ?>" alt="" style="display:block;max-height:80px;border-radius:10px;margin:4px 0"><?php endif; ?>
      <input type="file" name="<?= $name ?>" accept="image/jpeg,image/png,image/webp" style="<?= $field ?>"></label>
  <?php endforeach; ?>
  <label style="display:block"><?= e(t('shop.public_phone')) ?>
    <input type="tel" name="public_phone" value="<?= e((string)($look['public_phone'] ?? '')) ?>" style="<?= $field ?>"></label>
  <label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" name="show_map" value="1"<?= !empty($look['show_map']) ? ' checked' : '' ?> style="width:22px;height:22px"> <?= e(t('shop.show_map')) ?></label>
  <div style="display:flex;gap:12px">
    <label style="flex:1"><?= e(t('shop.opens')) ?><input type="time" name="opens" value="<?= e((string)($look['opens'] ?? '')) ?>" style="<?= $field ?>"></label>
    <label style="flex:1"><?= e(t('shop.closes')) ?><input type="time" name="closes" value="<?= e((string)($look['closes'] ?? '')) ?>" style="<?= $field ?>"></label>
  </div>
  <button type="submit" style="min-height:48px;padding:0 22px;border:0;border-radius:12px;background:#F6C22B;color:#061230;font-weight:700;cursor:pointer"><?= e(t('shop.save')) ?></button>
</form>
