<?php
/**
 * EtelID_Card - the ONE premium Etel-ID card (front and back) used on Home, My card, print and the NFC card.
 * Context 'owner' = the member looking at their own card (birth date, issue date, card number, tier on the back).
 * ANY other context is treated as 'public': name, photo, Etel-ID, status and valid-to only. It can only hide more.
 * PHP 5.6 compatible, ASCII only.
 *
 * @package EtelID
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Card {

    public static function context( $c ) {
        return $c === 'owner' ? 'owner' : 'public';
    }

    public static function initials( $name ) {
        $out = '';
        foreach ( explode( ' ', trim( (string) $name ) ) as $p ) {
            if ( $p !== '' ) $out .= strtoupper( substr( $p, 0, 1 ) );
        }
        return substr( $out, 0, 2 );
    }

    public static function tier_label( $tier ) {
        $map = array( 'standard' => 'Member', 'staff' => 'Staff', 'manager' => 'Manager', 'executive' => 'Executive', 'vip' => 'VIP' );
        $t = strtolower( (string) $tier );
        return isset( $map[ $t ] ) ? $map[ $t ] : 'Member';
    }

    /** What the card may show. Public context: no dob, issued, card_no, tier. */
    public static function data( $m, $context = 'public' ) {
        $ctx = self::context( $context );
        $exp = ! empty( $m->expiry_date ) ? strtotime( $m->expiry_date ) : 0;
        $d = array(
            'context'  => $ctx,
            'name'     => (string) $m->full_name,
            'name_am'  => isset( $m->full_name_am ) ? (string) $m->full_name_am : '',
            'etel_id'  => (string) $m->etel_id,
            'photo'    => ! empty( $m->photo_url ) ? (string) $m->photo_url : '',
            'initials' => self::initials( $m->full_name ),
            'verified' => ( isset( $m->status ) && $m->status === 'active' ),
            'valid_to' => $exp ? date( 'm/Y', $exp ) : '',
            'org'      => (string) get_option( 'etelid_org_name', 'Etel Group' ),
            'qr'       => class_exists( 'EtelID_QR' ) ? EtelID_QR::src( $m->etel_id, 240, '061230', 'ffffff', 1 ) : '',
        );
        if ( $ctx === 'owner' ) {
            $dob = ! empty( $m->dob ) ? strtotime( $m->dob ) : 0;
            $iss = ! empty( $m->issue_date ) ? strtotime( $m->issue_date ) : 0;
            $d['dob']     = $dob ? date( 'd M Y', $dob ) : '';
            $d['issued']  = $iss ? date( 'd M Y', $iss ) : '';
            $d['card_no'] = isset( $m->serial_number ) ? (string) $m->serial_number : '';
            $d['tier']    = self::tier_label( isset( $m->tier ) ? $m->tier : '' );
        }
        return $d;
    }

    /** Both faces for an NFC tap: the OWNER sees their own full card, everyone else only the public card. */
    public static function faces( $m, $is_owner ) {
        $ctx = $is_owner ? 'owner' : 'public';
        return array( 'front' => self::render( $m, 'front', $ctx ), 'back' => self::render( $m, 'back', $ctx ) );
    }

    /** $face: 'front' | 'back'. Returns the HTML of one card face. */
    public static function render( $m, $face = 'front', $context = 'public' ) {
        $d = self::data( $m, $context );
        $coin = ETELID_URL . 'public/images/etel-master-coin-512.webp';
        $h  = '<div class="eid-card eid-card-' . ( $face === 'back' ? 'back' : 'front' ) . '">';
        $h .= '<i class="eid-card-guil"></i>';
        if ( $face === 'back' ) return $h . self::back_inner( $d, $coin );
        $h .= '<img class="eid-card-wm" src="' . esc_url( $coin ) . '" alt="">';
        $h .= '<i class="eid-card-holo"></i><i class="eid-card-shine"></i>';
        $h .= '<div class="eid-card-flag"><i></i><i></i><i></i></div>';
        $h .= '<div class="eid-card-hd"><img src="' . esc_url( $coin ) . '" alt=""><div><b>ETEL-ID</b><span>Digital identity &middot; ' . esc_html( $d['org'] ) . '</span></div></div>';
        $h .= '<div class="eid-card-chip"></div>';
        $h .= '<div class="eid-card-photo">';
        $h .= $d['photo'] !== '' ? '<img src="' . esc_url( $d['photo'] ) . '" alt="">' : '<span class="eid-card-init">' . esc_html( $d['initials'] ) . '</span>';
        $h .= '</div>';
        $h .= '<div class="eid-card-nm"><span class="eid-card-lab">Name</span><b>' . esc_html( $d['name'] ) . '</b>';
        if ( $d['name_am'] !== '' ) $h .= '<span class="eid-card-am" data-no-i18n="1">' . esc_html( $d['name_am'] ) . '</span>';
        $h .= '<div class="eid-card-eid" data-no-i18n="1">' . esc_html( $d['etel_id'] ) . '</div></div>';
        $h .= '<div class="eid-card-ft">';
        if ( $d['verified'] ) $h .= '<span class="eid-card-ok">' . ( class_exists( 'EtelID_UI' ) ? EtelID_UI::icon( 'check' ) : '' ) . 'Verified</span>';
        if ( $d['valid_to'] !== '' ) $h .= '<span>Valid to <span data-no-i18n="1">' . esc_html( $d['valid_to'] ) . '</span></span>';
        $h .= '</div>';
        if ( $d['qr'] !== '' ) $h .= '<div class="eid-card-qr"><img src="' . esc_url( $d['qr'] ) . '" alt="QR"><i class="eid-card-qr-e">E</i></div>';
        return $h . '</div>';
    }

    private static function back_inner( $d, $coin ) {
        $h  = '<div class="eid-card-flag"><i></i><i></i><i></i></div><div class="eid-card-stripe"></div>';
        if ( $d['context'] === 'owner' ) {
            $h .= '<div class="eid-card-grid">';
            $h .= '<div><span>Date of birth</span><b data-no-i18n="1">' . esc_html( $d['dob'] ) . '</b></div>';
            $h .= '<div><span>Issued</span><b data-no-i18n="1">' . esc_html( $d['issued'] ) . '</b></div>';
            $h .= '<div><span>Card no.</span><b data-no-i18n="1">' . esc_html( $d['card_no'] ) . '</b></div>';
            $h .= '<div><span>Tier</span><b>' . esc_html( $d['tier'] ) . '</b></div>';
            $h .= '</div>';
        } else {
            $h .= '<div class="eid-card-grid"><div><span>Etel-ID</span><b data-no-i18n="1">' . esc_html( $d['etel_id'] ) . '</b></div></div>';
        }
        $bar = class_exists( 'EtelID_Barcode' ) ? EtelID_Barcode::img_tag( preg_replace( '/[^A-Za-z0-9\-\.\_]/', '', $d['etel_id'] ), 280, 34, '#061230', 'class="eid-card-bar-img"' ) : '';
        $h .= '<div class="eid-card-bar">' . $bar . '</div>';
        $h .= '<div class="eid-card-back-ft"><span>If found: ' . esc_html( $d['org'] ) . ', Hawassa</span><span>id.etel.et</span></div>';
        return $h . '</div>';
    }
}
