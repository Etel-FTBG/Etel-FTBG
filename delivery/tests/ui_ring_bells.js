// Request ringtone "Hawassa Lake Bells" for the Driver and Courier apps (js/etel-ring-bells.js). Needs Playwright (node).   node delivery/tests/ui_ring_bells.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ring_bells.js   runs it against another copy of the repo (shows the test fails on old code).
// The REAL ring functions are cut out of js/driver.js (_playRingBurst) and js/courier.js (_playCourierRingBurst) and run in a blank page with a real
// AudioContext whose oscillator starts are recorded. Checks: the old beeps (880/1175 and 660/990 Hz) are never started; ONE bell melody (659 Hz root, Tizita
// notes) is started per burst on the same context; a loop of 3 bursts = 3 melodies; other sounds (not from a ring function) are untouched; "classic" setting
// gives the old beeps back; stopping a muted beep never throws; the bell level is safe (render peak under 1.0). Also: both app pages load the script before the loader.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..');
const D = fs.existsSync(path.join(ROOT, 'delivery')) ? path.join(ROOT, 'delivery') : ROOT;
const rd = p => fs.readFileSync(path.join(D, p), 'utf8');
function cut(src, name) { const i = src.indexOf('function ' + name + '('); if (i < 0) return ''; let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); } } return ''; }
const driverFn = cut(rd('js/driver.js'), '_playRingBurst'), courierFn = cut(rd('js/courier.js'), '_playCourierRingBurst');
t('the real driver ring function was found', driverFn.length > 200); t('the real courier ring function was found', courierFn.length > 200);
const hasScript = fs.existsSync(path.join(D, 'js/etel-ring-bells.js'));
const BELLS = [659, 659 * Math.pow(2, 7 / 12), 659 * Math.pow(2, 4 / 12), 659 * Math.pow(2, 9 / 12)];
(async () => {
  const b0 = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const run = async (classic) => {
    const p = await b0.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('http://etel.test/**', r => r.fulfill({ contentType: 'text/html', body: '<html><body>x</body></html>' })); await p.goto('http://etel.test/x');
    await p.evaluate(() => { window.__starts = []; const rs = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function () { window.__starts.push(Math.round(this.frequency.value * 100) / 100); return rs.apply(this, arguments); }; });
    if (classic) await p.evaluate(() => localStorage.setItem('etel_ring_tone', 'classic'));
    if (hasScript) await p.addScriptTag({ content: rd('js/etel-ring-bells.js') });
    await p.evaluate(([df, cf]) => {
      window.DRV = {}; let _courierAudioCtx = null;
      window.eval(df.replace('function _playRingBurst', 'window._playRingBurst = function _playRingBurst'));
      window.eval('(function(){ var _courierAudioCtx = null; ' + cf.replace('function _playCourierRingBurst', 'window._playCourierRingBurst = function _playCourierRingBurst') + '})()');
    }, [driverFn, courierFn]);
    return { p, errs };
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (const [name, fn, old] of [['driver', '_playRingBurst', [880, 1175]], ['courier', '_playCourierRingBurst', [660, 990]]]) {
    const { p, errs } = await run(false);
    await p.evaluate(f => window[f](), fn); await wait(150);
    let s = await p.evaluate(() => window.__starts);
    t(name + ': the old beeps (' + old.join('/') + ' Hz) are never started', hasScript && s.every(f => !old.includes(f)), JSON.stringify(s));
    t(name + ': the bell melody starts (659 Hz root, 4 notes x 3 partials = 12)', hasScript && s.length === 12 && BELLS.every(b => s.some(f => Math.abs(f - b) < 0.05)), JSON.stringify(s));
    await wait(600); await p.evaluate(f => window[f](), fn); await wait(600); await p.evaluate(f => window[f](), fn); await wait(150);
    s = await p.evaluate(() => window.__starts);
    t(name + ': one melody per burst (3 bursts = 36 oscillators)', hasScript && s.length === 36, String(s.length));
    const other = await p.evaluate(() => { const c = new AudioContext(); const o = c.createOscillator(); o.frequency.value = 777; o.connect(c.destination); const before = window.__starts.length; o.start(); o.stop(c.currentTime + 0.05); return window.__starts.length - before; });
    t(name + ': a sound that is not a ring burst is started as normal', other === 1, String(other));
    t(name + ': no page errors (stopping a muted beep does not throw)', errs.length === 0, errs.join('|'));
    await p.close();
    const c = await run(true);
    await c.p.evaluate(f => window[f](), fn); await wait(150);
    const s2 = await c.p.evaluate(() => window.__starts);
    t(name + ': "classic" setting gives the old beeps back', s2.length === 4 && s2.every(f => old.includes(f)), JSON.stringify(s2));
    await c.p.close();
  }
  // level: render the melody offline, the peak must stay under 1.0 (no clipping)
  if (hasScript) {
    const p = await b0.newPage(); await p.route('http://etel.test/**', r => r.fulfill({ contentType: 'text/html', body: '<html></html>' })); await p.goto('http://etel.test/x');
    const peak = await p.evaluate(async (src) => {
      const oc = new OfflineAudioContext(1, 44100 * 3, 44100);
      window.eval(src); const o = oc.createOscillator(); const fake = { stack: 'at _playRingBurst' };
      // run the real script against the offline context: start an oscillator "from" a ring function
      const ring = new Function('oc', 'function _playRingBurst(){ var o = oc.createOscillator(); o.start(0); } _playRingBurst();'); ring(oc);
      const buf = await oc.startRendering(); const d = buf.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); return m;
    }, rd('js/etel-ring-bells.js'));
    t('the melody is audible and does not clip (peak between 0.05 and 0.95)', peak > 0.05 && peak < 0.95, String(peak));
    await p.close();
  }
  // the pages load the script before the release loader
  for (const pg of ['driver/index.html', 'courier/index.html']) { const h = rd(pg); const a = h.indexOf('etel-ring-bells.js'), l = h.indexOf('release-loader.js'); t(pg + ': loads etel-ring-bells.js before the release loader', a > 0 && l > a); }
  await b0.close();
  if (fails.length) { console.log('ui_ring_bells: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); fails.forEach(f => console.log('  ' + f.slice(0, 300))); process.exit(1); }
  console.log('ui_ring_bells: ' + pass + ' checks passed');
})();
