<?php
/**
 * Dark Dashboard Layout -- Admin / Vendor / Courier panels
 * Dark: #0A0A1A * Gold #D4AF37 * Glassmorphism
 *
 * Usage: View::render('admin/dashboard', $data, 'dark');
 *   or: View::render('vendor/products', $data, 'dark');
 *
 * Available data:
 *   $pageTitle   -- string
 *   $user        -- array (from auth)
 *   $navItems    -- array of ['icon', 'label', 'url', 'active', 'badge']
 *   $content     -- passed via $__content (layout closure)
 */
use App\Core\View;
use App\Core\Auth;
$locale    = $GLOBALS['__i18n']->locale();
$user      = Auth::getInstance()->user() ?? [];
$pageTitle = $pageTitle ?? 'Dashboard';
$navItems  = $navItems ?? [];
$roleLabel = $role ?? ($user['roles'][0] ?? 'user');
?>
<!DOCTYPE html>
<html lang="<?= $locale ?>">
<head>
  <link rel="icon" type="image/png" href="/EtelGroup/icons/tab-icon-96.png?v=1">
  <link rel="apple-touch-icon" href="<?= View::url('/public/apple-touch-icon.png') ?>?v=3">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= e($pageTitle) ?> -- Etel Gebeya</title>
  <meta name="theme-color" content="#0A0A1A" data-dark="#0A0A1A" data-light="#FFFFFF">
  <link rel="stylesheet" href="<?= View::asset('css/admin.css') ?>">
  <style>.sidebar-logo.sidebar-logo-badge{background:none;box-shadow:none;padding:0;overflow:visible}.sidebar-logo-badge img{width:44px;height:44px;display:block;filter:drop-shadow(0 4px 10px rgba(0,0,0,.35))}</style>
  <link rel="stylesheet" href="<?= View::asset('vendor/bootstrap-icons/bootstrap-icons.min.css') ?>">
  <!-- Light theme (only active under html[data-theme="light"]) + the switch; loaded sync so the saved theme applies before first paint -->
  <link rel="stylesheet" href="<?= View::asset('css/etel-theme-light.css') ?>?v=1.4">
  <link rel="stylesheet" href="<?= View::asset('css/vendor-polish.css') ?>?v=1">
  <script src="<?= View::asset('js/etel-theme.js') ?>?v=1.2"></script>
  <!-- Display size controller: the panels have a "Display size" row in the sidebar, so no floating button -->
  <script>window.ETEL_DISPLAY_USER = <?= json_encode((string)($user['id'] ?? '')) ?>;</script>
  <?php if (!empty($user['id'])): ?>
  <script>window.ETEL_DISPLAY_SYNC = <?= json_encode(['url' => View::url('/display-prefs'), 'csrf' => \App\Core\Auth::getInstance()->csrfToken()]) ?>;</script>
  <?php endif; ?>
  <script src="<?= View::asset('js/etel-display-settings.js') ?>?v=1.4" data-ns="gebeya" data-fab="off" defer></script>
  <link rel="stylesheet" href="<?= View::asset('css/market-e0.css') ?>?v=1">
  <link rel="stylesheet" href="<?= View::asset('css/market-e1-fonts.css') ?>?v=1">
<?php $isPanel = $roleLabel === 'vendor' || $roleLabel === 'admin'; ?>
<?php if ($isPanel): ?>  <link rel="stylesheet" href="<?= View::asset('css/market-e10.css') ?>?v=1">
  <link rel="stylesheet" href="<?= View::asset('css/market-e11.css') ?>?v=1">
<?php endif; ?><?php if ($roleLabel === 'admin'): ?>  <link rel="stylesheet" href="<?= View::asset('css/market-e12.css') ?>?v=1">
<?php endif; ?></head>
<body<?= $isPanel ? ' class="eg-seller' . ($roleLabel === 'admin' ? ' eg-admin' : '') . '"' : '' ?>>

<?php require_once __DIR__ . '/_etel_more.php'; ?>
<div class="dash-wrapper">

  <!-- SIDEBAR -->
  <aside class="dash-sidebar">

    <div class="sidebar-brand">
      <div class="sidebar-logo sidebar-logo-badge"><img src="<?= View::url('/public/assets/img/etel-gebeya-badge.webp') ?>?v=1" width="44" height="44" alt=""></div>
      <div class="sidebar-brand-text">
        <div class="sidebar-brand-name">Etel Gebeya</div>
        <div class="sidebar-brand-role"><?= e(ucfirst($roleLabel)) ?> Panel</div>
      </div>
    </div>

    <?php if (!empty($seller) && ($roleLabel==='vendor')): ?>
    <div style="margin:0 .75rem .75rem;padding:.85rem 1rem;background:linear-gradient(135deg,rgba(212,175,55,.1),rgba(212,175,55,.03));border:1.5px solid rgba(212,175,55,.2);border-radius:14px">
      <div style="display:flex;align-items:center;gap:.65rem">
        <div style="width:38px;height:38px;border-radius:10px;background:linear-gradient(135deg,#D4AF37,#E8C76B);display:flex;align-items:center;justify-content:center;font-weight:900;font-size:1.1rem;color:#1A1A2E;flex-shrink:0">
          <?= e(mb_substr($seller['store_name']??'S',0,1,'UTF-8')) ?>
        </div>
        <div style="overflow:hidden;flex:1">
          <div class="sidebar-store-name" style="font-weight:800;font-size:.82rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><?= e($seller['store_name']??'') ?></div>
          <?php $sellerStatusColor = ($seller['status'] ?? 'active') === 'active' ? '#2ecc71' : (($seller['status'] ?? '') === 'suspended' ? '#e74c3c' : '#D4AF37'); ?>
          <div style="font-size:.68rem;color:<?= $sellerStatusColor ?>;font-weight:700;display:flex;align-items:center;gap:.3rem">
            <span style="width:5px;height:5px;background:<?= $sellerStatusColor ?>;border-radius:50%;display:inline-block;flex-shrink:0"></span>
            Store <?= e(ucfirst($seller['status']??'active')) ?>
          </div>
        </div>
      </div>
    </div>
    <?php endif; ?>
    <nav class="sidebar-nav">
      <div class="nav-section-label">Main</div>

      <?php foreach ($navItems as $item): ?>
        <?php
        $isActive = ($item['active'] ?? false);
        $url = $item['url'] ?? '#';
        $icon = $item['icon'] ?? 'bi-circle';
        $label = $item['label'] ?? '';
        $badge = $item['badge'] ?? null;
        ?>
        <a href="<?= e($url) ?>" class="nav-item<?= $isActive ? ' active' : '' ?>">
          <i class="bi <?= e($icon) ?> nav-icon"></i>
          <span><?= e($label) ?></span>
          <?php if ($badge): ?>
            <span class="nav-badge"><?= e($badge) ?></span>
          <?php endif; ?>
        </a>
      <?php endforeach; ?>

      <div class="nav-section-label" style="margin-top:1rem;">Account</div>


      <form action="<?= View::url('/logout') ?>" method="post" style="margin-top:.5rem;">
        <?= csrf() ?>
        <button type="submit" class="nav-item" style="width:100%;background:none;border:none;text-align:left;cursor:pointer;font:inherit;">
          <i class="bi bi-box-arrow-right nav-icon"></i>
          <span>Logout</span>
        </button>
      </form>
    </nav>
  </aside>

  <!-- MAIN -->
  <main class="dash-main">

    <header class="dash-topbar">
      <div class="topbar-left">
        <span class="page-title"><?= e($pageTitle) ?></span>
      </div>
      <div class="topbar-right">
        <div class="topbar-stat">
          <div class="topbar-stat-dot"></div>
          Systems Online
        </div>
        <div class="topbar-btn">
          <i class="bi bi-bell"></i>
          <?php if (!empty($notifCount)): ?>
            <span class="nav-badge" style="margin-left:.25rem;"><?= $notifCount ?></span>
          <?php endif; ?>
        </div>
        <button type="button" class="topbar-btn" data-etel-theme-toggle title="Light mode" aria-label="Switch to light mode" style="border:none;font:inherit">
          <i class="bi bi-sun"></i>
        </button>
        <a href="<?= View::url('/') ?>" class="topbar-btn" title="View storefront">
          <i class="bi bi-globe2"></i>
        </a>
        <a href="<?= View::url('/lang/' . ($locale === 'am' ? 'en' : 'am')) ?>" class="topbar-btn" title="Toggle language">
          <?= $locale === 'am' ? 'EN' : 'AM' ?>
        </a>
        <?= eg_more_button('topbar-btn') ?>
        <div class="user-avatar" title="<?= e($user['full_name'] ?? 'User') ?>">
          <?= e(mb_substr($user['full_name'] ?? 'U', 0, 1, 'UTF-8')) ?>
        </div>
      </div>
    </header>

    <!-- Page content injected here -->
    <div class="dash-content">
      <?= $__content ?? '' ?>
    </div>

  </main>
</div>

<script>
document.querySelectorAll('.nav-item').forEach(el => {
  el.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    el.classList.add('active');
  });
});
</script>
<?php $sellerMore = '';
if ($roleLabel === 'vendor') {
    require __DIR__ . '/../vendor/_tabs.php';
}
if ($roleLabel === 'admin') {
    require __DIR__ . '/../admin-panel/_tabs.php';
}
?>
<?= eg_more_sheet($sellerMore) ?>
<script src="/delivery/js/etel-apps.js?v=3" data-app="gebeya" defer></script>
<script src="/delivery/js/etel-langs.js?v=16" data-lang-url="<?= View::url('/lang/') ?>" data-old="a.topbar-btn[title='Toggle language']"></script>
</body>
</html>
