<?php
/**
 * Etel-ID Amharic corrections.
 *
 * The built Amharic dictionary (public/i18n/am.js) is made from the word tables in the repository. A native speaker can now fix any
 * word in Admin tools > Amharic words, with no developer and no upload:
 *   - the corrections are one setting (etelid_am_edits: English text => corrected Amharic), never autoloaded;
 *   - every page loads them AFTER the built dictionary (etel-langs.js data-fix), so a correction wins;
 *   - the editor is for the Super Admin only (its actions are not in the staff capability map);
 *   - only words that really exist in the dictionary can be corrected, text only (no tags), and the {n} / {t} placeholders must stay.
 * public/js/etel-langs.js and public/i18n/*.js stay generated files: corrections never touch them.
 * data/am-base.json (made by tools/i18n/build_etelid_langs.py) lists every word the editor can show.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Am_Fix {

    const OPT      = 'etelid_am_edits';
    const OPT_VER  = 'etelid_am_edits_v';
    const PER_PAGE = 25;
    const MAX_LEN  = 600;

    private static $base_cache = null;

    public static function init() {
        add_action( 'wp_ajax_etelid_am_fix',        array( __CLASS__, 'serve' ) );
        add_action( 'wp_ajax_nopriv_etelid_am_fix', array( __CLASS__, 'serve' ) );
        add_action( 'wp_ajax_etelid_panel_am_list',   array( __CLASS__, 'ajax_list' ) );
        add_action( 'wp_ajax_etelid_panel_am_save',   array( __CLASS__, 'ajax_save' ) );
        add_action( 'wp_ajax_etelid_panel_am_export', array( __CLASS__, 'ajax_export' ) );
    }

    /* ---- the corrections ---- */
    public static function edits() {
        $a = json_decode( (string) get_option( self::OPT, '' ), true );
        return is_array( $a ) ? $a : array();
    }

    public static function version() { return (int) get_option( self::OPT_VER, 0 ); }

    private static function store( $edits ) {
        $json = json_encode( $edits );
        if ( null === get_option( self::OPT, null ) ) add_option( self::OPT, $json, '', 'no' );   /* 'no' = not loaded on every request */
        else update_option( self::OPT, $json );
        update_option( self::OPT_VER, time() );
    }

    /* The address every page loads after the built dictionary. The number changes on each save, so a fix shows at once. */
    public static function fix_url() {
        return admin_url( 'admin-ajax.php' ) . '?action=etelid_am_fix&v=' . self::version();
    }

    /* The script every page loads. Plain text in a JSON object: nothing here can run as code. */
    public static function build_js() {
        $e = self::edits();
        if ( ! $e ) return "/* no Amharic corrections */\n";
        return 'EtelLangs.fix("am",' . json_encode( $e, JSON_HEX_TAG | JSON_HEX_AMP ) . ");\n";
    }

    public static function serve() {
        header( 'Content-Type: application/javascript; charset=utf-8' );
        header( 'Cache-Control: public, max-age=86400' );
        header( 'X-Content-Type-Options: nosniff' );
        echo self::build_js();
        exit;
    }

    /* ---- the words the editor can show ---- */
    public static function base() {
        if ( null !== self::$base_cache ) return self::$base_cache;
        $f = dirname( dirname( __FILE__ ) ) . '/data/am-base.json';
        $a = is_file( $f ) ? json_decode( (string) file_get_contents( $f ), true ) : null;
        if ( ! is_array( $a ) ) $a = array();
        self::$base_cache = array(
            'etelid' => isset( $a['etelid'] ) && is_array( $a['etelid'] ) ? $a['etelid'] : array(),
            'shared' => isset( $a['shared'] ) && is_array( $a['shared'] ) ? $a['shared'] : array(),
        );
        return self::$base_cache;
    }

    public static function reset_cache() { self::$base_cache = null; }

    private static function base_of( $en ) {
        $b = self::base();
        if ( isset( $b['etelid'][ $en ] ) ) return $b['etelid'][ $en ];
        if ( isset( $b['shared'][ $en ] ) ) return $b['shared'][ $en ];
        return null;
    }

    /* {n}, {t}, {n2} ... : the changing numbers and names of a text. A correction must keep every one. */
    private static function placeholders( $s ) {
        preg_match_all( '/\{[nt]\d*\}/', (string) $s, $m );
        $p = $m[0]; sort( $p ); return $p;
    }

    /* Clean a typed correction: one line of text, no tags. */
    public static function clean( $s ) {
        $s = trim( preg_replace( '/\s+/u', ' ', strip_tags( (string) $s ) ) );
        return $s;
    }

    /* ---- the editor's server side (Super Admin only) ---- */
    private static function guard() {
        if ( ! check_ajax_referer( 'etelid_auth', 'nonce', false ) ) {
            wp_send_json_error( array( 'message' => 'Your session has expired. Please refresh the page and try again.' ) );
        }
        $member = EtelID_Auth::get_current_member();
        $action = isset( $_REQUEST['action'] ) ? sanitize_key( wp_unslash( $_REQUEST['action'] ) ) : '';
        if ( ! $member || ! EtelID_Staff::can( $member, $action ) ) {
            wp_send_json_error( array( 'message' => 'Not authorized.' ) );
        }
        return $member;
    }

    /* A page of words. Filters: group (etelid = Etel-ID words, all = also the Delivery words), show (all | edited), q (search in English and Amharic). */
    public static function page( $q, $group, $show, $page ) {
        $b = self::base(); $e = self::edits();
        $words = $b['etelid'];
        if ( 'all' === $group ) $words = array_merge( $b['shared'], $b['etelid'] );
        $q = self::clean( $q ); $rows = array();
        foreach ( $words as $en => $am ) {
            $en = (string) $en;
            $edit = isset( $e[ $en ] ) ? $e[ $en ] : '';
            if ( 'edited' === $show && '' === $edit ) continue;
            $final = '' !== $edit ? $edit : $am;
            if ( '' !== $q && false === stripos( $en, $q ) && false === stripos( $final, $q ) ) continue;
            $rows[] = array( 'en' => $en, 'base' => $am, 'edit' => $edit );
        }
        $total = count( $rows ); $pages = max( 1, (int) ceil( $total / self::PER_PAGE ) );
        $page = max( 1, min( $pages, (int) $page ) );
        return array( 'rows' => array_slice( $rows, ( $page - 1 ) * self::PER_PAGE, self::PER_PAGE ), 'total' => $total, 'page' => $page, 'pages' => $pages,
            'edited_total' => count( $e ), 'etelid_total' => count( $b['etelid'] ) );
    }

    public static function ajax_list() {
        self::guard();
        $q     = isset( $_POST['q'] ) ? wp_unslash( $_POST['q'] ) : '';
        $group = isset( $_POST['group'] ) && 'all' === $_POST['group'] ? 'all' : 'etelid';
        $show  = isset( $_POST['show'] ) && 'edited' === $_POST['show'] ? 'edited' : 'all';
        $page  = isset( $_POST['page'] ) ? (int) $_POST['page'] : 1;
        wp_send_json_success( self::page( $q, $group, $show, $page ) );
    }

    /* Save one correction. An empty text, or the same as the built word, removes the correction (the built word shows again). */
    public static function ajax_save() {
        $actor = self::guard();
        $en = isset( $_POST['en'] ) ? (string) wp_unslash( $_POST['en'] ) : '';
        $am = self::clean( isset( $_POST['am'] ) ? wp_unslash( $_POST['am'] ) : '' );
        $base = self::base_of( $en );
        if ( null === $base ) wp_send_json_error( array( 'message' => 'That word is not in the dictionary.' ) );
        if ( function_exists( 'mb_strlen' ) ? mb_strlen( $am, 'UTF-8' ) > self::MAX_LEN : strlen( $am ) > self::MAX_LEN * 3 ) {
            wp_send_json_error( array( 'message' => 'That is too long.' ) );
        }
        if ( '' !== $am && self::placeholders( $en ) !== self::placeholders( $am ) ) {
            wp_send_json_error( array( 'message' => 'Keep the same marks as the English, like {n} or {t}, exactly as they are.' ) );
        }
        $e = self::edits();
        if ( '' === $am || $am === $base ) unset( $e[ $en ] ); else $e[ $en ] = $am;
        self::store( $e );
        EtelID_DB::log( $actor->id, $actor->etel_id, 'updated', 'Amharic word corrected: ' . substr( $en, 0, 80 ) );
        wp_send_json_success( array( 'en' => $en, 'base' => $base, 'edit' => isset( $e[ $en ] ) ? $e[ $en ] : '', 'edited_total' => count( $e ), 'message' => 'Saved.' ) );
    }

    /* All corrections as "English TAB Amharic" lines: a developer can paste them into tools/i18n/etelid_strings.tsv. */
    public static function export_tsv() {
        $out = array();
        foreach ( self::edits() as $en => $am ) $out[] = str_replace( array( "\t", "\r", "\n" ), ' ', $en ) . "\t" . str_replace( array( "\t", "\r", "\n" ), ' ', $am );
        return implode( "\n", $out );
    }

    public static function ajax_export() {
        self::guard();
        wp_send_json_success( array( 'tsv' => self::export_tsv(), 'count' => count( self::edits() ) ) );
    }
}
