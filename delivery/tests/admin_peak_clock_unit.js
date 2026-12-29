// node delivery/tests/admin_peak_clock_unit.js
// Admin > Pricing > Peak hours shows each window in Ethiopian time too, so a schedule typed on the wrong clock is seen at once.
const fs = require('fs'); const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'admin-pricing-studio.js'), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const cut = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) return ''; let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); } return ''; };
const code = cut('ethClock') + cut('ethRange');
const R = code ? new Function(code + 'return ethRange;')() : () => '';
t('6 pm to 10 pm is 12 to 4 in the Ethiopian evening', R('18:00', '22:00') === 'Ethiopian time: 12:00 evening to 4:00 night', R('18:00', '22:00'));
t('the live "Night" window is really the middle of the day', R('12:00', '15:55') === 'Ethiopian time: 6:00 daytime to 9:55 daytime', R('12:00', '15:55'));
t('6 am is 12 in the morning', R('06:00', '09:00') === 'Ethiopian time: 12:00 morning to 3:00 morning', R('06:00', '09:00'));
t('after midnight is night', R('00:30', '05:00') === 'Ethiopian time: 6:30 night to 11:00 night', R('00:30', '05:00'));
t('until midnight', R('22:00', '24:00') === 'Ethiopian time: 4:00 night to 6:00 night', R('22:00', '24:00'));
t('every window shows the line, and it follows what is typed', /data-eth>' \+ esc\(ethRange\(w\.start, w\.end\)\)/.test(src) && /\[data-eth\]/.test(cut('readWindows')));
if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('admin_peak_clock: ' + pass + ' checks passed');
