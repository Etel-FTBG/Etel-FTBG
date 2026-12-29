<?php
/* Unit test: staff can unfreeze a member's NFC card (Biometric Center), with the right capability, a log and a member-visible note.
 *   php EtelId/tests/staff_unfreeze_unit.php */
define('ABSPATH', '/tmp/x/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname(__FILE__) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$ap = rd("$root/includes/class-etelid-admin-panels.php"); $st = rd("$root/includes/class-etelid-staff.php"); $js = rd("$root/public/js/portal-main.js");
t(strpos($ap, "'etelid_panel_biometric_nfc_unfreeze' => 'biometric_nfc_unfreeze'") !== false, 'the action is registered');
t(strpos($st, "'etelid_panel_biometric_nfc_unfreeze' => 'biometric.manage'") !== false, 'it needs the biometric.manage capability (NFC / Biometric Officer or the site admin); other roles do not hold it');
$i = strpos($ap, 'public static function biometric_nfc_unfreeze()'); $fn = substr($ap, $i, strpos($ap, "\n    }\n", $i) - $i);
t(strpos($fn, '$actor = self::guard();') !== false, 'it runs behind the same guard as every panel action (nonce + capability)');
t(strpos($fn, 'EtelID_NFC_Owner::set_frozen( (int) $m->id, false )') !== false, 'it only moves FROZEN cards to active (set_frozen never touches a revoked card)');
t(strpos($fn, "'nfc_card_unfrozen'") !== false && strpos($fn, '$actor->etel_id') !== false, 'it writes the audit log with who did it');
t(strpos($fn, 'EtelID_NFC_Owner::record(') !== false, 'the card owner sees it in their card activity');
t(strpos($fn, 'no frozen card') !== false, 'a member with no frozen card gets a clear message');
t(strpos($ap, "'nfc_frozen' => self::nfc_is_frozen( \$m->id )") !== false, 'the Biometric Center detail says whether the card is frozen');
t(strpos($js, 'eapBioUnfreeze') !== false && strpos($js, "etelid_panel_biometric_nfc_unfreeze', { member_id: memberId }") !== false, 'the Biometric Center has an Unfreeze button that sends member_id only');
t(strpos($js, 'd.nfc_frozen ?') !== false, 'the button shows only when the card is frozen');
t(strpos($js, 'Do this only after you have checked it is really the member') !== false, 'staff are told to check it is the member first (confirm)');
exit($bad ? 1 : 0);
