<?php
/** EtelID portal: quick-launch buttons for the group's other systems (read from the template source). php EtelId/tests/portal_apps_unit.php */
$f = 0; function check( $n, $c ) { global $f; echo ( $c ? '  PASS  ' : '  FAIL  ' ) . $n . "\n"; if ( ! $c ) $f++; }
$s = file_get_contents( __DIR__ . '/../templates/portal.php' );
check( 'Pay, Gebeya and Madeya have a button', strpos( $s, "'etelid_pay_app_url'" ) !== false && strpos( $s, "'etelid_gebeya_app_url'" ) !== false && strpos( $s, "'etelid_madeya_app_url'" ) !== false );
check( 'default addresses are the real public ones', strpos( $s, "'https://pay.etel.et/'" ) !== false && strpos( $s, "'https://shop.etel.et/'" ) !== false && strpos( $s, "'https://gas.etel.et/'" ) !== false );
check( 'the Delivery and Ride buttons are still there', substr_count( $s, 'class="p-action"' ) >= 4 && strpos( $s, 'Driver App' ) !== false && strpos( $s, 'Rider App' ) !== false && strpos( $s, 'Customer App' ) !== false );
check( 'new buttons open in a new tab with noopener and an escaped address', strpos( $s, 'rel="noopener" class="p-action"' ) !== false && strpos( $s, 'esc_url($ma_url)' ) !== false );
check( 'no secret or key in the template additions', ! preg_match( '/service[_-]?key|password\s*=/i', substr( $s, strpos( $s, '$more_apps' ), 600 ) ) );
foreach ( array( 'etel-pay-badge.webp', 'etel-gebeya-badge.webp', 'etel-madeya-badge.webp' ) as $img ) {
    check( "own logo used and the file exists: $img", strpos( $s, $img ) !== false && is_file( __DIR__ . '/../public/images/' . $img ) );
}
check( 'no two-letter placeholder icons left', strpos( $s, 'strtoupper( substr( $ma[1]' ) === false );
exit( $f ? 1 : 0 );
