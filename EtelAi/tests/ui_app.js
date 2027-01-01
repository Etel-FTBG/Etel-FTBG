// Screen test of the ETEL AI app and its small admin page. Run by hand:
//   node EtelAi/tests/ui_app.js [folder for screenshots]
// The server answers are pretend. Nothing real is called. The names are samples.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const measure = require('./ui_measure.js');
const root = path.resolve(__dirname, '../..');
const shots = process.argv[2] || '';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
let fails = 0;
const check = (name, ok, detail) => { if (!ok) { fails++; console.log('  FAIL  ' + name + (detail !== undefined ? '  -> ' + JSON.stringify(detail).slice(0, 300) : '')); } };

async function screen(page, where) {
  await page.waitForTimeout(250);
  const m = await page.evaluate(measure);
  check(where + ': nothing wider than the screen', m.wide <= 0, m.wide);
  check(where + ': no text under 13px', !m.small.length, m.small);
  check(where + ': contrast 4.5 or more', !m.low.length, m.low);
  check(where + ': controls 44px or more', !m.touch.length, m.touch);
  check(where + ': no emoji', !m.emoji.length, m.emoji);
  check(where + ': nothing on top of something else or cut', !m.over.length, m.over);
}

const member = { first_name: 'Sample', full_name: 'Sample Person', etel_id: 'EG-0', companies: [], is_admin: true };
async function open(browser, base, o) {
  const page = await browser.newPage({ viewport: { width: o.width, height: o.height || 760 }, serviceWorkers: 'block' });
  page.errors = []; page.sent = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.addInitScript(([l, c]) => {
    if (!sessionStorage.getItem('set')) { localStorage.setItem('etel_lang', l); localStorage.setItem('etelai_theme', c); localStorage.setItem('etel_cfg2', '{"geminiKey":"OLD"}'); sessionStorage.setItem('set', '1'); }
    window.SpeechRecognition = window.webkitSpeechRecognition = function () {
      this.start = () => setTimeout(() => { this.onresult({ results: [[{ transcript: 'spoken words' }]] }); this.onend(); }, 50);
      this.abort = () => {};
    };
  }, [o.lang, o.theme]);
  await page.route(u => !u.href.startsWith(base), r => r.abort());
  await page.route('**/EtelGroup/js/**', r => r.abort());
  await page.route('**/EtelAi/api/**', async r => {
    const req = r.request(), url = req.url(), body = req.postData() ? JSON.parse(req.postData()) : null;
    if (body) page.sent.push({ url: url.split('/api/')[1], body, csrf: req.headers()['x-csrf'] || null });
    const ok = data => r.fulfill({ json: { ok: true, data } });
    if (url.includes('auth.php')) return ok(o.signedIn ? { signed_in: true, csrf: 'CHECK', member } : { signed_in: false });
    if (url.includes('providers.php')) {
      if (o.admin === 'no') return r.fulfill({ status: 403, json: { ok: false, error: 'This is for admins only.' } });
      return ok({ providers: [{ id: 'gemini', name: 'Google Gemini', enabled: true, keys: [{ id: 'g1', label: 'key one', masked_key: 'AIza...xyz', model: 'sample-model', enabled: true, status: 'active', last_error: null }] }, { id: 'kimi', name: 'Kimi', enabled: false, keys: [] }] });
    }
    if (url.includes('list_conversations')) return ok({ conversations: [{ id: 5, title: '<img src=x onerror=alert(1)> a very long chat name that must be cut short on a small phone', updated_at: new Date().toISOString().slice(0, 10) + ' 10:00:00' }, { id: -1, title: '', updated_at: null }] });
    if (url.includes('action=history')) return ok({ messages: [{ role: 'user', content: 'an older question' }, { role: 'assistant', content: 'an older **answer**' }] });
    if (body && body.action === 'delete_conversation') return ok({ deleted: true });
    if (o.chat === 'limit') return r.fulfill({ status: 429, json: { ok: false, error: 'You have used the free questions for today. Sign in with EtelID, or come back tomorrow.' } });
    if (o.chat === 'offline') return r.abort();
    await new Promise(x => setTimeout(x, 600));
    return ok({ reply: 'A pretend answer with **bold** and <b>no html</b>.', conversation_id: 7 });
  });
  await page.goto(base + '/EtelAi/' + (o.page || 'index.html'));
  return page;
}

(async () => {
  const server = http.createServer((req, res) => {
    let file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  const snap = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };

  for (const width of [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${width} ${theme} ${lang}`, key = `${width}-${theme}-${lang}`;
    const o = { width, theme, lang, height: width > 1000 ? 860 : 760 };
    let page = await open(browser, base, { ...o, signedIn: true });
    await page.waitForSelector('.home');
    await page.waitForSelector('.bar #etel-lang-btn:not(.fl)');
    check(tag + ': the language button is in the top bar', await page.isVisible('#etel-lang-btn'));
    await screen(page, tag + ' home');
    await snap(page, key + '-home');
    check(tag + ': the chosen theme', await page.evaluate(() => document.documentElement.dataset.theme) === theme);
    const txt = await page.innerText('.home');
    check(tag + ': the chosen language', /[\u1200-\u137F]{3}/.test(txt) === (lang === 'am'), txt.slice(0, 80));
    check(tag + ': greets by first name', txt.includes('Sample'));
    check(tag + ': old saved AI keys are removed', await page.evaluate(() => localStorage.getItem('etel_cfg2')) === null);
    check(tag + ': no Help button over the typing box', await page.locator('#etel-help-fab').count() === 0);
    check(tag + ': the typing box is on the screen', await page.evaluate(() => { const r = document.querySelector('.cin').getBoundingClientRect(); const hit = document.elementFromPoint(r.left + 40, r.top + r.height / 2); return r.bottom <= innerHeight && !!hit.closest('.cin'); }));

    await page.fill('#msg', 'hello there');
    await page.click('#send');
    await page.waitForSelector('.thinking');
    await screen(page, tag + ' thinking');
    await page.waitForSelector('#thread .ai:not(.thinking)');
    await screen(page, tag + ' chat');
    await snap(page, key + '-chat');
    const chat = page.sent.find(s => s.url === 'chat.php');
    check(tag + ': sends with the check value', chat && chat.csrf === 'CHECK' && chat.body.message === 'hello there', chat);
    check(tag + ': bold is shown, html is not run', await page.evaluate(() => { const a = document.querySelector('#thread .ai'); return a.querySelectorAll('b').length === 1 && a.textContent.includes('<b>no html</b>'); }));

    if (width < 1000) await page.click('#history');
    await page.waitForSelector('.chat-name');
    await screen(page, tag + ' history');
    await snap(page, key + '-history');
    check(tag + ': a chat name is only text', await page.locator('.chats img').count() === 0);
    await page.locator('.chat-name').first().click();
    await page.waitForFunction(() => document.querySelector('#thread').innerText.includes('an older question'));
    if (width < 1000) await page.click('#history');
    await page.locator('.chat-del').first().click();
    await page.waitForSelector('.ask');
    await screen(page, tag + ' delete question');
    await page.locator('.ask .btn.danger').click();
    await page.waitForTimeout(300);
    check(tag + ': delete is asked first, then sent', page.sent.some(s => s.body.action === 'delete_conversation' && s.body.conversation_id === 5));
    if (width < 1000) { check(tag + ': deleting the open chat goes back home', await page.locator('.sheet').count() === 0 && await page.locator('.home').count() === 1); await page.click('#menu'); } else await page.locator('.side .item').last().click();
    await page.waitForSelector('.sheet');
    await screen(page, tag + ' menu');
    await snap(page, key + '-menu');
    check(tag + ': admin link for the admin', await page.locator('.sheet a[href="admin.html"]').count() === 1);
    await page.locator('.sheet-head .round').click();

    await page.click('#mic');
    await page.waitForFunction(() => !document.querySelector('#voice-send').disabled);
    await screen(page, tag + ' voice');
    await snap(page, key + '-voice');
    const before = page.sent.length;
    check(tag + ': spoken words are not sent by themselves', !page.sent.some(s => s.body.message === 'spoken words'), before);
    await page.click('#voice-send');
    await page.waitForTimeout(900);
    check(tag + ': Send sends the words', page.sent.some(s => s.body.message === 'spoken words'));
    check(tag + ': no script errors', !page.errors.length, page.errors);
    await page.close();

    page = await open(browser, base, { ...o, signedIn: false });
    await page.waitForSelector('.welcome');
    await page.waitForSelector('.bar #etel-lang-btn:not(.fl)');
    await screen(page, tag + ' signed out');
    await snap(page, key + '-out');
    check(tag + ': sign-in button and no typing box yet', await page.locator('.welcome a[href="login.html"]').count() === 1 && !(await page.isVisible('#msg')));
    await page.locator('.welcome button.btn').click();
    check(tag + ': a question can be asked first', await page.isVisible('#msg'));
    await page.close();

    page = await open(browser, base, { ...o, signedIn: false, chat: 'limit' });
    await page.waitForSelector('.welcome');
    await page.locator('.welcome button.btn').click();
    await page.fill('#msg', 'one more');
    await page.click('#send');
    await page.waitForSelector('.problem');
    await screen(page, tag + ' limit');
    await snap(page, key + '-limit');
    check(tag + ': the words stay in the box', await page.inputValue('#msg') === 'one more');
    await page.close();

    page = await open(browser, base, { ...o, signedIn: true, chat: 'offline' });
    await page.waitForSelector('.home');
    await page.fill('#msg', 'no signal');
    await page.click('#send');
    await page.waitForSelector('.problem .btn');
    await screen(page, tag + ' no signal');
    await page.close();

    for (const admin of ['yes', 'no']) {
      page = await open(browser, base, { ...o, signedIn: true, page: 'admin.html', admin });
      await page.waitForSelector(admin === 'yes' ? '#admin section' : '#admin [role=alert]');
      if (admin === 'yes') await page.locator('#admin summary').first().click();
      await screen(page, tag + ' admin ' + admin);
      if (admin === 'yes') await snap(page, key + '-admin');
      check(tag + ': admin page has no script errors', !page.errors.length, page.errors);
      await page.close();
    }
  }
  const page = await open(browser, base, { width: 390, theme: 'light', lang: 'en', signedIn: true, page: 'customer.html' });
  await page.waitForSelector('.home');
  check('the old customer address opens the app', page.url().endsWith('/EtelAi/index.html'));
  await browser.close();
  server.close();
  console.log(fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
