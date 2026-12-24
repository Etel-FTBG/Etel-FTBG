<?php
/**
 * EtelID_UI - small helpers for the Premium v2 look (icons from the ETEL sprite).
 * Display only. PHP 5.6 compatible, ASCII only.
 *
 * @package EtelID
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_UI {

    /** The sprite address (same site, so <use> works). The ?v= is the file time. */
    public static function sprite_url() {
        $f = ETELID_PATH . 'public/images/etel-icons.svg';
        return ETELID_URL . 'public/images/etel-icons.svg?v=' . (int) @filemtime( $f );
    }

    /** An inline icon: <svg><use href=".../etel-icons.svg#i-NAME"/></svg>. NAME is letters, digits and dashes only. */
    public static function icon( $name, $class = '' ) {
        $name  = preg_replace( '/[^a-z0-9-]/', '', strtolower( (string) $name ) );
        $class = trim( 'eid-ic ' . preg_replace( '/[^a-zA-Z0-9 _-]/', '', (string) $class ) );
        return '<svg class="' . $class . '" aria-hidden="true" focusable="false"><use href="' . esc_url( self::sprite_url() ) . '#i-' . $name . '"/></svg>';
    }
}
