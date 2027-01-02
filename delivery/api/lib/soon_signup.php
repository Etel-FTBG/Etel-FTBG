<?php
// While the Coming Soon gate is ON, a new Driver, Courier or Service Giver can still sign in with Etel-ID and send the registration form
// (web apply.html and the ETEL app). Only these actions pass the gate for the public; everything else stays closed. ASCII only.

function etel_soon_signup_actions() {
    return array(
        'etelid_login', 'work_apply_sso',                                     // sign in with Etel-ID, or come back signed in from a new one
        'work_apply_status', 'work_apply_courier', 'work_apply_business',      // courier and service giver (each checks the sign-in itself)
        'work_apply_driver_info', 'work_apply_driver',                        // driver
        'get_config', 'get_language_config', 'app_status',                    // the map key for the shop pin, languages, the app's version check
    );
}
