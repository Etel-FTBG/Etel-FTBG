/* Etel-ID: the user-facing words of the sign-in, apply, verify and portal pages are in the Amharic dictionary.
   Reads each template, takes the text that a person sees, and checks the main ones are translated. */
var fs = require('fs'), path = require('path');
var dict = {};
global.EtelLangs = { add: function (c, d) { if (c === 'am') dict = d; } };
eval(fs.readFileSync(path.join(__dirname, '../public/i18n/am.js'), 'utf8'));
var T = path.join(__dirname, '../templates/');
var need = {
  'auth-page.php': ['About you', 'Photo and ID', 'Secure Etel-ID', 'Latin name', '[ ] At least 8 characters', '— Select a region first —'],
  'apply-form.php': ['Confirm & Register', 'Photo & ID', 'Review & Submit', 'Take Photo', 'Take Selfie (Front Camera)', 'e.g. Bole'],
  'nfc-profile.php': ['Card Services', 'Confirm Pickup', 'Verified Member', 'Connect & Pay' ],
  'verify.php': ['Verified Etel-ID', 'Not valid', 'Private details are never shown here.'],
  'portal.php': ['🔐 Change Password', '🔐 Two-step sign-in', 'My NFC Card', 'Add to Home Screen', 'Pending Review']
};
var fail = 0, n = 0;
Object.keys(need).forEach(function (f) {
  var src = fs.readFileSync(T + f, 'utf8');
  if (f === 'auth-page.php') fs.readdirSync(T + 'auth').forEach(function (p) { src += fs.readFileSync(T + 'auth/' + p, 'utf8'); });   // the sign-in page is split into partials
  src = src.replace(/&middot;/g, '\u00b7').replace(/&mdash;/g, '\u2014');
  need[f].forEach(function (t) {
    n++;
    var inPage = src.indexOf(t.replace(/&/g, '&amp;')) >= 0 || src.indexOf(t) >= 0;
    var ok = !!dict[t] && dict[t] !== t;
    if (!inPage) { console.log('FAIL not on page ' + f + ': ' + t); fail++; }
    else if (!ok) { console.log('FAIL no Amharic for ' + f + ': ' + t); fail++; }
  });
});
console.log(fail ? fail + ' FAILED' : 'ALL PASS\n' + n + ' checks passed');
process.exit(fail ? 1 : 0);
