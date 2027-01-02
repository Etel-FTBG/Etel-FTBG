<?php if (isset($_GET['route']) && $_GET['route'] === 'api') { include __DIR__ . '/api/index.php'; exit; } ?>
<?php /* Coming Soon gate (EtelGroup/php/coming_soon.php): strangers get a Coming Soon page while it is ON. Fails open. */ try { $___s = __DIR__ . '/../EtelGroup/php/coming_soon.php'; if (is_file($___s)) { require_once $___s; etel_soon_guard_page(); } } catch (Exception $e) {} catch (Throwable $e) {} ?>
<?php require_once __DIR__ . '/includes/config.php'; require_once __DIR__ . '/includes/site_content.php'; require_once __DIR__ . '/includes/driver_frame.php';
$SC = madeyaSite(); $MEM = madeyaDriverMember(); $IS_ADMIN = isset($_SESSION['admin_id']);
$E = function ($v) { return htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8'); };
$T = function ($pair) use ($E) { return '<span' . ($pair['am'] !== '' ? ' data-t="' . $E($pair['en'] . '|' . $pair['am']) . '"' : '') . '>' . $E($pair['en']) . '</span>'; }; ?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Etel-Madeya - የኢትል ማደያ የነዳጅ ወረፋ</title>
    <meta name="theme-color" content="#061230">
    <meta name="description" content="Etel Madeya Gas Station Queue Management System">
    <meta name="keywords" content="gas station, queue, fuel, Ethiopia, Etel Madeya">
    <link rel="stylesheet" href="assets/css/driver-style.css">
    <link rel="stylesheet" href="assets/css/etel-premium.css">
    <link rel="stylesheet" href="assets/css/madeya-pro-r2.css">
    <link rel="stylesheet" href="assets/css/madeya-vehicles.css">
    <link rel="stylesheet" href="assets/css/madeya-plates-r3.css">
    <link rel="stylesheet" href="assets/css/madeya-stations-r4.css">
    <link rel="stylesheet" href="assets/css/madeya-access.css">
    <link rel="stylesheet" href="assets/css/madeya-mine-r2.css?v=1">
    <link rel="stylesheet" href="assets/css/madeya-check-r1.css?v=3">
    <link rel="stylesheet" href="assets/css/madeya-base-r1.css?v=1">
    <link rel="stylesheet" href="assets/css/madeya-frame-r1.css?v=2">
    <link rel="stylesheet" href="assets/css/madeya-turn-r1.css?v=1">
    <link rel="stylesheet" href="assets/css/madeya-alert-r1.css?v=1">
    <link rel="stylesheet" href="assets/css/madeya-stations-r5.css?v=1">
    <script src="assets/js/madeya-pro-r2.js?v=3"></script>
    <link rel="icon" type="image/png" href="/EtelGroup/icons/tab-icon-96.png?v=1">
    <link rel="apple-touch-icon" href="assets/images/madeya-apple-touch-icon.png?v=2">
    <link rel="manifest" href="app.webmanifest">
</head>
<body class="m-app">
    <div id="app">
        <?php madeyaDriverHeader(); ?>

        <!-- Notification -->
        <div id="notification" class="notification" style="display:none"></div>

        <!-- Pages -->
        <main id="mainContent"></main>
        <?php madeyaAccountPage($SC, $MEM, $IS_ADMIN, $E, $T); ?>
        <?php madeyaDriverTabs(); ?>
    </div>

    <script>
    const API = 'index.php?route=api';
    const SITE_NAME = '<?= SITE_NAME ?>';
    window.MAD = { requireLogin: <?= $SC['require_login'] ? 'true' : 'false' ?>, member: <?= $MEM ? json_encode($MEM['name']) : 'null' ?>, privileged: <?= (isset($_SESSION['controller_id']) || $IS_ADMIN) ? 'true' : 'false' ?> };
    </script>
    <script src="assets/js/madeya-vehicles-r4.js"></script>
    <script src="assets/js/madeya-access.js?v=3"></script>
    <script src="assets/js/madeya-plates-r2.js?v=3"></script>
    <script src="assets/js/icons.js"></script>
    <script src="assets/js/driver-map-r1.js?v=1"></script>
    <script src="assets/js/driver-stations-r9.js?v=1"></script>
    <script src="assets/js/driver-mine-r2.js?v=1"></script>
    <script>window.MADEYA_SITE=<?= json_encode(array('phone' => (string)$SC['phone'], 'email' => (string)$SC['email'], 'address' => (string)$SC['address']), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;</script>
    <script src="assets/js/driver-turn-r1.js?v=2"></script>
    <script src="assets/js/driver-alert-r1.js?v=1"></script>
    <script src="assets/js/driver-home-r1.js?v=2"></script>
    <script src="assets/js/driver-app-r8.js?v=8"></script>
<script>window.ETEL_NO_HELP_FAB = true; window.ETEL_NO_APPS = true;   /* both are rows in Account, nothing floats over the page */</script>
<script src="/delivery/js/etel-help-fab.js" data-app="madeya" defer></script>
<script src="/delivery/js/etel-apps.js?v=3" data-app="madeya" defer></script>
<script src="/EtelAi/etel-ai-widget.js?v=3" data-project="madeya" data-fab="off" defer></script>
<script src="/delivery/js/etel-langs.js?v=13" data-old="#langBtn"></script><script>document.addEventListener("DOMContentLoaded",function(){try{if(localStorage.getItem("etel_lang")==="am"&&typeof currentLang!=="undefined"&&currentLang==="en"&&document.getElementById("langBtn"))toggleLang();}catch(e){}});</script>
</body>
</html>
