<?php
/**
 * Etel-ID Premium - Print Page (Premium v2). Same card art as Home and My card (EtelID_Card).
 * CR80 / ISO 7810 ID-1. Only the card owner or an admin reaches this page (see class-etelid-rewrite.php).
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/* Get member - set by the router via $GLOBALS or fallback to query_var */
if ( ! isset( $member ) ) {
    if ( ! empty( $GLOBALS['etelid_print_member'] ) ) {
        $member = $GLOBALS['etelid_print_member'];
    } else {
        $etel_id_raw = get_query_var( 'etelid_print' );
        $member = $etel_id_raw ? EtelID_DB::get_by_etel_id(
            sanitize_text_field( urldecode( $etel_id_raw ) )
        ) : null;
    }
}
if ( ! $member ) {
    wp_redirect( home_url( '/portal/' ) );
    exit;
}

$org_name  = get_option( 'etelid_org_name', 'Etel Group' );
$org_site  = EtelID_Labels::site( get_option( 'etelid_org_website', 'etel.et' ) );
$logo_src  = ETELID_URL . 'public/images/etel-master-coin-128.webp';
$guide = array(
    array( 'file',     'Print settings', 'Margins: None. Scale: 100%. Background graphics: ON.' ),
    array( 'file',     'Paper',          'A4 paper, or PVC card stock (300 gsm).' ),
    array( 'refresh',  'After printing', 'Cut on the dashed line. Round the corners to 3.18 mm.' ),
    array( 'shield',   'Protect it',     'Laminate with a 75 micron film so it lasts.' ),
);
?><!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Print - <?php echo esc_html( $member->etel_id ); ?> - <?php echo esc_html( $org_name ); ?></title>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-fonts.css' ) ); ?>">
<?php echo EtelID_Labels::base_css_tag(); ?>
<?php foreach ( array( 'etelid-card2', 'etelid-print2' ) as $_c ) : ?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/' . $_c . '.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/' . $_c . '.css' ) ); ?>">
<?php endforeach; ?>
</head>
<body class="eid-pr">

<nav class="eid-pr-nav">
  <img src="<?php echo esc_attr( $logo_src ); ?>" alt="" class="eid-pr-logo">
  <div class="eid-pr-title"><b>Print Etel-ID card</b><span data-no-i18n="1"><?php echo esc_html( $member->etel_id ); ?></span></div>
  <div class="eid-pr-btns">
    <button type="button" onclick="window.print()" class="eid-pr-btn eid-pr-gold"><?php echo EtelID_UI::icon( 'file' ); ?><span>Print</span></button>
    <a href="<?php echo esc_url( home_url( '/portal/' ) ); ?>" class="eid-pr-btn"><?php echo EtelID_UI::icon( 'left' ); ?><span>Back</span></a>
  </div>
</nav>

<main class="eid-pr-main">
  <p class="eid-pr-tips"><?php echo EtelID_UI::icon( 'alert' ); ?><span>For best results: Margins = None, Background graphics = ON, Scale = 100%, Paper = A4.</span></p>

  <div class="eid-pr-seg" role="group" aria-label="Side">
    <button type="button" class="active" id="btn-both" onclick="showFace('both')">Both</button>
    <button type="button" id="btn-front" onclick="showFace('front')">Front</button>
    <button type="button" id="btn-back" onclick="showFace('back')">Back</button>
  </div>

  <div class="eid-pr-sheet" id="p-sheet">
    <div class="eid-pr-slot" id="p-slot-front">
      <span class="eid-pr-lbl">Front side &middot; 85.6 x 53.98 mm</span>
      <div class="eid-pr-trim"><?php echo EtelID_Card::render( $member, 'front', 'owner' ); ?></div>
    </div>
    <div class="eid-pr-slot" id="p-slot-back">
      <span class="eid-pr-lbl">Back side</span>
      <div class="eid-pr-trim"><?php echo EtelID_Card::render( $member, 'back', 'owner' ); ?></div>
    </div>
    <p class="eid-pr-foot"><?php echo esc_html( $org_name ); ?> &middot; <?php echo esc_html( $org_site ); ?> &middot; <span data-no-i18n="1"><?php echo esc_html( $member->etel_id ); ?></span></p>
  </div>

  <ul class="eid-pr-guide">
    <?php foreach ( $guide as $g ) : ?>
    <li><span><?php echo EtelID_UI::icon( $g[0] ); ?></span><div><b><?php echo esc_html( $g[1] ); ?></b><span><?php echo esc_html( $g[2] ); ?></span></div></li>
    <?php endforeach; ?>
  </ul>
</main>

<script src="<?php echo esc_url( ETELID_URL . 'public/js/print-card.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/print-card.js' ) ); ?>"></script>
<?php etelid_langs_script(); ?>
</body>
</html>
