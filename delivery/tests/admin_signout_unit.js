// Run: node delivery/tests/admin_signout_unit.js. Being signed out of an Admin page leads to Staff sign-in, not the general sign-in page
// with the Customer / Courier tabs (seen in the ETEL app on 1 Jan 2027). Other apps keep their own sign-in page.
const fs = require('fs'); const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../js/core.js'), 'utf8');
const cut = (from, to) => { const i = src.indexOf(from), j = src.indexOf(to, i); if (i < 0 || j < 0) throw new Error('not found: ' + from); return src.slice(i, j); };
const code = cut('const Auth = {', '// ── ROLE VERIFICATION') + cut('function _requireRoleRedirect', 'function requireRole(');
let fails = 0; const check = (n, c, x) => { console.log((c ? '  PASS  ' : '  FAIL  ') + n + (c ? '' : ' -> ' + x)); if (!c) fails++; };
function go(pathname, how, hostname) {
  const window = { location: { href: '', pathname, hostname: hostname || 'ethelmarket.com' } };
  const store = { removeItem() {} };
  new Function('window', 'location', 'localStorage', 'ETEL', code + (how === 'logout' ? 'Auth.logout();' : "_requireRoleRedirect(['" + how + "']);"))(window, window.location, store, { api: '/delivery/api/boot.php' });
  return window.location.href.replace('/delivery/', '');
}
for (const p of ['/delivery/admin', '/delivery/admin.html', '/delivery/admin-shield.html']) check('signed out on ' + p + ' goes to Staff sign-in', go(p, 'logout') === 'admin-login.html', go(p, 'logout'));
check('on admin.etel.et too', go('/', 'logout', 'admin.etel.et') === 'admin-login.html', go('/', 'logout', 'admin.etel.et'));
check('an admin-only page that refuses you goes there as well', go('/delivery/admin-shield.html', 'admin') === 'admin-login.html', go('/delivery/admin-shield.html', 'admin'));
check('customer pages keep the general sign-in', go('/delivery/customer.html', 'logout') === 'login.html', go('/delivery/customer.html', 'logout'));
check('courier keeps its own', go('/delivery/courier/', 'logout') === 'login.html?role=courier&redirect=courier%2F', go('/delivery/courier/', 'logout'));
check('driver keeps its own', go('/delivery/driver/', 'driver') === 'login.html?role=driver', go('/delivery/driver/', 'driver'));
console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
