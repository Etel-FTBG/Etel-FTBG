// ETEL Pay: "Continue with Etel-ID" must ask to come back to an address Etel-ID knows,
// whatever short form of the Sign in page the browser shows.   node Etel.Pay/tests/pay_sso_return_unit.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', '..');
const js = fs.readFileSync(path.join(root, 'Etel.Pay/wallet/js/pay-sso.js'), 'utf8');
const php = fs.readFileSync(path.join(root, 'EtelId/includes/class-etelid-sso.php'), 'utf8');
const block = php.slice(php.indexOf("'etelpay' => array("));
const known = block.slice(0, block.indexOf(') ),')).match(/https:\/\/[^']+/g) || [];
let fails = 0;
const check = (n, c) => { console.log((c ? '  PASS  ' : '  FAIL  ') + n); if (!c) fails++; };
function asked(url) {
  const u = new URL(url), btn = {};
  const location = { hash: '', search: u.search, pathname: u.pathname, origin: u.origin, hostname: u.hostname, href: url };
  vm.runInNewContext(js, { location, URLSearchParams, Uint8Array, btoa, history: {}, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    crypto: { getRandomValues: a => a.fill(7) }, document: { readyState: 'complete', getElementById: id => id === 'ep-sso-btn' ? btn : null, addEventListener() {} } });
  if (btn.onclick) btn.onclick();
  return new URL(location.href).searchParams.get('return');
}
check('Etel-ID lists addresses for ETEL Pay', known.length >= 2);
for (const url of ['https://pay.etel.et/', 'https://pay.etel.et/login', 'https://pay.etel.et/wallet/', 'https://pay.etel.et/wallet/login', 'https://pay.etel.et/wallet/login.html',
  'https://ethelmarket.com/Etel.Pay/', 'https://ethelmarket.com/Etel.Pay/wallet/', 'https://ethelmarket.com/Etel.Pay/wallet/login', 'https://ethelmarket.com/Etel.Pay/wallet/login.html']) {
  const r = asked(url); check(url + ' asks to come back to a known address (' + r + ')', known.includes(r));
}
console.log(fails ? 'FAILED: ' + fails : 'ALL PASSED');
process.exit(fails ? 1 : 0);
