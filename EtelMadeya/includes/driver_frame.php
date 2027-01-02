<?php
/* Etel-Madeya driver page: the header, the Account page and the bottom tabs. Plain ASCII: Amharic is written as HTML entities
   (draft, needs a native reader). Uses $SC, $MEM, $IS_ADMIN, $E and $T of index.php. */

function madeyaDriverHeader() {
    echo '<header class="m-top"><img src="assets/img/etel-madeya-badge.webp" width="640" height="640" alt="Etel-Madeya" class="logo-img">'
       . '<div><b class="m-name">Etel-Madeya</b><small><span data-t="Your fuel queue, live|&#x12E8;&#x1290;&#x12F3;&#x1305; &#x12C8;&#x1228;&#x134B;&#x12CE; &#x1260;&#x1240;&#x1325;&#x1273;">Your fuel queue, live</span></small></div></header>';
}

function madeyaDriverTabs() { ?>
<nav class="m-tabs"><a href="#" class="nav-link active" data-page="home" onclick="navigate('home');return false;"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg><span data-t="Home|&#x1218;&#x1290;&#x123B;">Home</span></a><a href="#" class="nav-link" data-page="stations" onclick="navigate('stations');return false;"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg><span data-t="Stations|&#x121B;&#x12F0;&#x12EB;&#x12CE;&#x127D;">Stations</span></a><a href="#" class="nav-link" data-page="mine" onclick="navigate('mine');return false;"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17H3v-5l2-6h14l2 6v5h-2M9 17h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg><span data-t="My cars|&#x1218;&#x12AA;&#x1296;&#x127C;">My cars</span></a><a href="#" class="nav-link" data-page="account" onclick="navigate('account');return false;"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span data-t="Account|&#x1218;&#x1208;&#x12EB;">Account</span></a></nav>
<?php }

function madeyaAccountPage($SC, $MEM, $IS_ADMIN, $E, $T) { ?>
<section id="accountPage" class="m-page" hidden>
    <div class="m-card">
    <?php if ($MEM): ?>
        <p class="m-who"><?= $E($MEM['name'] ?: 'EtelID') ?></p>
        <button type="button" class="m-row" data-go="mine" onclick="navigate('mine')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17H3v-5l2-6h14l2 6v5h-2M9 17h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg><span class="m-grow"><span data-t="My cars|&#x1218;&#x12AA;&#x1296;&#x127C;">My cars</span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
        <button type="button" class="m-btn soft" onclick="madLogout()"><span data-t="Sign out|&#x12CD;&#x1323;">Sign out</span></button>
    <?php else: ?>
        <p><span data-t="Sign in to save your cars|&#x1218;&#x12AA;&#x1293;&#x12CE;&#x127D;&#x12CE;&#x1295; &#x1208;&#x121B;&#x1235;&#x1240;&#x1218;&#x1325; &#x12ED;&#x130D;&#x1261;">Sign in to save your cars</span></p>
        <button type="button" class="m-btn navy" onclick="madLogin()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.500 8 8 9 4.500-1 8-4 8-9V6z"/></svg><span data-t="Sign in with EtelID|&#x1260;&#x12A2;&#x1275;&#x120D;&#x12A0;&#x12ED;&#x12F2; &#x12ED;&#x130D;&#x1261;">Sign in with EtelID</span></button>
    <?php endif; ?>
    </div>
    <h2><span data-t="Settings|&#x121B;&#x1235;&#x1270;&#x12AB;&#x12A8;&#x12EB;">Settings</span></h2>
    <div class="m-card m-rows">
        <div class="m-row"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg><span class="m-grow"><span data-t="Language|&#x124B;&#x1295;&#x124B;">Language</span></span><span class="m-lang"><button type="button" onclick="toggleLang()" class="lang-btn" id="langBtn">&#x12A0;&#x121B;</button></span></div>
        <button type="button" class="m-row" id="accInstall" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg><span class="m-grow"><span data-t="Install the app|&#x1218;&#x1270;&#x130D;&#x1260;&#x122A;&#x12EB;&#x12CD;&#x1295; &#x12ED;&#x132B;&#x1291;">Install the app</span></span></button>
        <p class="m-row" id="accInstallIos" hidden><span class="m-grow"><span data-t="On iPhone: tap Share, then Add to Home Screen.|&#x1260;&#x12A0;&#x12ED;&#x134E;&#x1295;&#x1361; Share &#x12ED;&#x1295;&#x12A9;&#x1363; &#x12A8;&#x12DA;&#x12EB; Add to Home Screen&#x1362;">On iPhone: tap Share, then Add to Home Screen.</span></span></p>
        <button type="button" class="m-row mp-theme" data-keep id="accTheme"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/></svg><span class="m-grow"><span data-t="Dark mode|&#x1328;&#x1208;&#x121B; &#x1308;&#x133D;&#x1273;">Dark mode</span></span><span class="m-switch" aria-hidden="true"><i></i></span></button>
    </div>
    <div class="m-card m-rows">
        <button type="button" class="m-row" data-etelai-open hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.500a8.400 8.400 0 0 1-12.600 7.300L3 21l2.200-5.400A8.400 8.400 0 1 1 21 11.500Z"/></svg><span class="m-grow">ETEL AI</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
        <a class="m-row" href="/delivery/help/?app=madeya"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.500 2-2.500 4M12 17h.01"/></svg><span class="m-grow"><span data-t="Help and support|&#x12A5;&#x1308;&#x12DB; &#x12A5;&#x1293; &#x12F5;&#x130B;&#x134D;">Help and support</span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></a>
        <button type="button" class="m-row" data-go="about" onclick="navigate('about')"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg><span class="m-grow"><span data-t="About Etel-Madeya|&#x1235;&#x1208; &#x12A2;&#x1275;&#x120D;-&#x121B;&#x12F0;&#x12EB;">About Etel-Madeya</span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
        <a class="m-row" href="controller.php"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.500 8 8 9 4.500-1 8-4 8-9V6z"/></svg><span class="m-grow"><span data-t="Station staff sign in|&#x12E8;&#x1323;&#x1262;&#x12EB; &#x1220;&#x122B;&#x1270;&#x129E;&#x127D; &#x1218;&#x130D;&#x1262;&#x12EB;">Station staff sign in</span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></a>
        <?php if ($IS_ADMIN): ?><a class="m-row" href="admin/index.php"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span class="m-grow">Admin</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></a><?php endif; ?>
    </div>
    <h2><span data-t="Other Etel apps|&#x120C;&#x120E;&#x127D; &#x12E8;&#x12A2;&#x1275;&#x120D; &#x1218;&#x1270;&#x130D;&#x1260;&#x122A;&#x12EB;&#x12CE;&#x127D;">Other Etel apps</span></h2>
    <div class="m-card m-apps"><a href="https://pay.etel.et/" target="_blank" rel="noopener">EtelPay</a><a href="https://shop.etel.et/" target="_blank" rel="noopener">EtelGebeya</a><a href="https://delivery.etel.et/delivery/customer.html" target="_blank" rel="noopener">Etel Delivery</a><a href="https://ride.etel.et/" target="_blank" rel="noopener">Etel Ride</a><a href="https://driver.etel.et/" target="_blank" rel="noopener">Etel Driver</a></div>
    <h2><span data-t="Contact|&#x12EB;&#x130D;&#x1299;&#x1295;">Contact</span></h2>
    <div class="m-card">
        <p><?= $E($SC['phone']) ?></p><p><?= $E($SC['email']) ?></p><p><?= $E($SC['address']) ?></p><p><?= $E($SC['hours']) ?></p>
    </div>
    <?php if ($SC['links']): ?><h2><span data-t="Quick links|&#x1348;&#x1323;&#x1295; &#x121B;&#x1308;&#x1293;&#x129B;&#x12CE;&#x127D;">Quick links</span></h2>
    <div class="m-card m-rows">
        <?php foreach ($SC['links'] as $lk): $u = $lk['url']; ?>
        <?php if ($u[0] === '#'): ?><a class="m-row" href="#" onclick="navigate('<?= $E(substr($u, 1)) ?>');return false;"><span class="m-grow"><?= $E($lk['label']) ?></span></a>
        <?php else: ?><a class="m-row" href="<?= $E($u) ?>"<?= preg_match('~^https?://~i', $u) ? ' target="_blank" rel="noopener"' : '' ?>><span class="m-grow"><?= $E($lk['label']) ?></span></a>
        <?php endif; endforeach; ?>
    </div><?php endif; ?>
    <h2><span data-t="Station info|&#x12E8;&#x1323;&#x1262;&#x12EB; &#x1218;&#x1228;&#x1303;">Station info</span></h2>
    <div class="m-card"><p><?= $T($SC['tagline']) ?></p><?php foreach ($SC['info'] as $ln): ?><p><?= $T($ln) ?></p><?php endforeach; ?></div>
    <p class="m-foot">&copy; <?= date('Y') ?> <?= $E($SC['copyright']) ?><br><?= $T($SC['powered']) ?></p>
</section>
<?php }
