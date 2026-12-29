<?php
/**
 * Etel-ID Admin tools (Premium v2, A1): one page for the admin and for staff, replacing the old "More tools" tile grid.
 * Partial of templates/portal.php, shown with #admin. Drawn only for the site admin and for staff with a console role.
 * Every row calls the SAME opener the old tile called (openMembersModal and so on) or opens the SAME address.
 * Staff who are not admin only get the Etel-ID Console row. Nothing here reads or shows member data.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
if ( ! ( $is_admin || EtelID_Staff::console_access( $member ) ) ) return;
$ad_links = array(
    array( home_url( '/console/' ),                                           'shield-check', 'Etel-ID Console',  'Staff console for ID cards and members' ),
);
if ( $is_admin ) {
    $ad_links[] = array( admin_url( 'admin.php?page=etel-id' ),                                  'grid',  'WordPress Admin', 'Plugin settings in WordPress' );
    $ad_links[] = array( '/admin',                                                              'store', 'Group Admin',     'Etel Group admin' );
    $ad_links[] = array( etelid_sites_root() . '/delivery/admin.html',                           'bolt',  'Delivery Admin',  'Delivery and Ride admin' );
    $ad_links[] = array( etelid_sites_root() . '/EtelGroup/investors/admin.html',                'users', 'Investor Admin',  'Investor relations admin' );
}
$ad_tools = $is_admin ? array(
    array( 'openFaydaModal', '',            'idcard',      'Fayda register',   'Register a member from a Fayda ID' ),
    array( 'openMembersModal', '', 'users',       'Members',          'Directory across Etel-ID, Pay and Delivery' ),
    array( 'openNfcModal', '', 'phone',       'Write NFC card',   'Put a verify link on a member\'s tag' ),
    array( 'openResetPwModal', '', 'lock',        'Reset password',   'New login password or two-step reset' ),
    array( 'openCompanyRolesModal', '', 'store',       'Company roles',    'Who is admin or owner of each project' ),
    array( 'openBiometricCenterModal', '', 'fingerprint', 'Biometric center', 'Registered devices and NFC cards' ),
    array( 'openUpdaterModal', '', 'refresh',     'Updater',          'Upload plugin files' ),
    array( 'openBrandingModal', '', 'sliders',     'Theme',            'Site name, logo and accent' ),
    array( 'openPagesModal', 'list', 'file',        'Pages',            'Edit WordPress pages' ),
    array( 'openPagesModal', 'new', 'plus',        'New page',         'Write a new page' ),
    array( 'openMenusModal', '', 'menu',        'Menus',            'Navigation menu items' ),
    array( 'openMediaModal', '', 'camera',      'Media',            'Images and files' ),
    array( 'openAmharicModal', '', 'globe', 'Amharic words', 'Fix any Amharic word, no developer needed' ),
    array( 'openAppsSoonModal', '', 'grid',      'Apps coming soon', 'Choose which apps show as coming soon' ),
    array( 'openEidDiag', '', 'alert',       'Diagnostics',      'Check that Etel-ID works' ),
) : array();
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-adminkit.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-adminkit.css' ) ); ?>">
<section class="eid-admin-view" id="eid-admin-view">

  <header class="eid-mc-hd">
    <button type="button" class="eid-mc-back" onclick="return eidView('home')" aria-label="Back"><?php echo EtelID_UI::icon( 'left' ); ?></button>
    <div><b>Admin tools</b><span><?php echo $is_admin ? 'For the site admin' : 'For staff'; ?></span></div>
  </header>

  <div class="eid-sec-h"><b>Consoles</b></div>
  <div class="eid-ad-card">
    <?php foreach ( $ad_links as $l ) : ?>
    <a class="eid-ad-row" href="<?php echo esc_url( $l[0] ); ?>">
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( $l[1] ); ?></span>
      <span class="eid-sec-tx"><b><?php echo esc_html( $l[2] ); ?></b><span><?php echo esc_html( $l[3] ); ?></span></span>
      <?php echo EtelID_UI::icon( 'right' ); ?>
    </a>
    <?php endforeach; ?>
  </div>

  <?php if ( $ad_tools ) : ?>
  <div class="eid-sec-h"><b>Tools</b></div>
  <div class="eid-ad-card">
    <?php foreach ( $ad_tools as $tl ) : ?>
    <button type="button" class="eid-ad-row" data-fn="<?php echo esc_attr( $tl[0] ); ?>" data-arg="<?php echo esc_attr( $tl[1] ); ?>">
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( $tl[2] ); ?></span>
      <span class="eid-sec-tx"><b><?php echo esc_html( $tl[3] ); ?></b><span><?php echo esc_html( $tl[4] ); ?></span></span>
      <?php echo EtelID_UI::icon( 'right' ); ?>
    </button>
    <?php endforeach; ?>
  </div>
  <?php endif; ?>

</section>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-admin.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-admin.js' ) ); ?>" defer></script>
