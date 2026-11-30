<?php
/* Coming Soon status for the web pages (read by EtelGroup/js/etel-soon.js).
 * Answers: is the gate ON, may THIS visitor pass, and the message. Never cached. Fails open (on = false). ASCII only. */
header( 'Content-Type: application/json; charset=utf-8' );
header( 'Cache-Control: no-store, no-cache, must-revalidate' );
header( 'Pragma: no-cache' );
header( 'X-LiteSpeed-Cache-Control: no-cache' );
header( 'X-Content-Type-Options: nosniff' );

$out = array( 'on' => false, 'allowed' => true );
try {
    require_once __DIR__ . '/../php/coming_soon.php';
    $cfg = etel_soon_load();
    if ( etel_soon_active( $cfg ) ) {
        $out['on']         = true;
        $out['allowed']    = etel_soon_request_allowed();
        if ( ! $out['allowed'] ) {
            $out['message_en'] = etel_soon_message( $cfg, 'en' );
            $out['message_am'] = etel_soon_message( $cfg, 'am' );
        }
    }
} catch ( Exception $e ) { /* fail open */ } catch ( Throwable $e ) { /* fail open */ }
echo json_encode( $out );
