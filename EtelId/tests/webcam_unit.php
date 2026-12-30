<?php
/* Unit test: "Open Camera" works on a computer (js/etel-webcam.js) and phones keep the native camera.   php EtelId/tests/webcam_unit.php */
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname(__FILE__) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$js = rd("$root/public/js/etel-webcam.js"); $css = rd("$root/public/css/etelid-webcam.css");
$s3 = rd("$root/templates/auth/signup-3.php"); $ap = rd("$root/templates/apply-form.php"); $auth = rd("$root/templates/auth-page.php");
t($js !== '' && $css !== '', 'the camera script and its style exist');
t(strlen($js) < 30000 && strlen($css) < 30000, 'both files are under 30 KB');
t(!preg_match('/[^\x00-\x7F]/', $js . $css), 'both files are ASCII only');
t(preg_match('/if \(phone \|\| !fine\) return;/', $js) === 1 && strpos($js, 'Android|iPhone|iPad|iPod|Mobile') !== false, 'phones and tablets return at once: their native camera (capture) is never touched');
t(strpos($js, "hasAttribute('data-webcam')") !== false && strpos($js, "t.type !== 'file'") !== false, 'only file inputs marked data-webcam are taken over');
t(strpos($js, 'getUserMedia') !== false && strpos($js, 'audio: false') !== false, 'it asks for the camera only, never the microphone');
t(strpos($js, 'stream.getTracks().forEach') !== false && strpos($js, 'function stop()') !== false, 'the camera is switched off when the window closes');
t(strpos($js, "dispatchEvent(new Event('change'") !== false && strpos($js, 'dt.items.add(file)') !== false, 'the photo goes into the same input and fires its normal change event (the page code is unchanged)');
t(strpos($js, '__etelWcSkip') !== false && strpos($js, 'Choose a photo') !== false, 'no camera / refused: "Choose a photo" opens the normal file picker');
t(strpos($js, 'document.permissionsPolicy || document.featurePolicy') !== false && strpos($js, 'allowsFeature') !== false && substr_count($js, 'policyBlocks()') >= 3 && strpos($js, 'turned off for this page by the website settings') !== false, 'a server Permissions-Policy that switches the camera off is detected and explained (not "allow the camera in your browser")');
t(strpos($js, 'XMLHttpRequest') === false && strpos($js, 'fetch(') === false && strpos($js, 'sendBeacon') === false, 'no image is sent anywhere by this file');
t(strpos($js, "'Escape'") !== false && strpos($js, "'aria-modal'") !== false && strpos($js, "'role', 'dialog'") !== false, 'the window is a dialog: Escape closes it');
t(strpos($css, 'min-height:44px') !== false && !preg_match('/gradient/', $css) && !preg_match('/font-size:\s*(1[0-2]|[0-9])px/', $css), 'buttons are 44px, no gradient, no text under 13px');
t(substr_count($s3, 'data-webcam=') === 3 && strpos($s3, 'capture="user" data-webcam="user"') !== false && substr_count($s3, 'capture="environment" data-webcam="environment"') === 2, 'create account step 3: the 3 "Open Camera" inputs are marked; capture is still there for phones');
t(substr_count($ap, 'data-webcam=') === 4 && substr_count($ap, ' capture=') === 4, 'application form: the 4 camera inputs are marked; capture is still there for phones');
t(strpos($auth, "'etel-webcam'") !== false && strpos($auth, 'etelid-webcam.css') !== false, 'the create account page loads the script and style');
t(strpos($ap, "js( 'etel-webcam' )") !== false && strpos($ap, "css( 'etelid-webcam' )") !== false, 'the application form loads the script and style');
t(strpos($s3, 'Or upload a photo') !== false && substr_count($s3, 'accept="image/*" style="display:none" onchange') === 3, 'uploading a photo from the gallery still works as before');
exit($bad ? 1 : 0);
