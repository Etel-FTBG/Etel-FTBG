const pptxgen = require('pptxgenjs');
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const sharp = require('sharp');
const fa = require('react-icons/fa');
const SKILL = require('fs').readdirSync('/root/.claude/skills/synced').map(d => '/root/.claude/skills/synced/' + d + '/pptx').find(p => require('fs').existsSync(p + '/scripts/apply_theme.js'));
const { applyTheme } = require(SKILL + '/scripts/apply_theme.js');

const THEME = {
  name: 'Etel Navy Gold', headFontFace: process.env.DECK_LANG === 'am' ? 'Noto Sans Ethiopic' : 'Cambria', bodyFontFace: process.env.DECK_LANG === 'am' ? 'Noto Sans Ethiopic' : 'Calibri',
  colors: { dk1: '0B1B3F', lt1: 'FFFFFF', dk2: '0A1D4D', lt2: 'EEF2FB', accent1: '1368E8', accent2: 'F6C22B', accent3: '12337A', accent4: '2E9E6B', accent5: 'C9D8FF', accent6: 'D99A06', hlink: '1368E8', folHlink: '12337A' }
};
const NAVY = '12337A', DEEP = '061230', GOLD = 'F6C22B', BLUE = '2F7DF0', ICE = 'C9D8FF', MUTED = '9FB3E6', GREEN = '22C27A', GRID = '23407F';
const TXT = 'DCE6FF', HEAD = 'FFFFFF', BLUEL = '5AA2FF', GLASS = '12337A', EMPH = '071A45';
const RING = [GOLD, '5AA2FF', GREEN]; let ringN = 0;

const LANG = process.env.DECK_LANG || 'en';
const TR = LANG === 'am' ? Object.assign({}, require('./am_bank.js'), require('./am_meeting.js')) : {};
const BANKS = {
  boa: { BF: 'Bank of Abyssinia', BS: 'Abyssinia', BFA: 'አቢሲንያ ባንክ', BSA: 'አቢሲንያ ባንክ', logo: 'boa_logo_dark.png', lw: 1.856, lh: 1.25, file: 'Abyssinia' },
  cbe: { BF: 'Commercial Bank of Ethiopia', BS: 'CBE', BFA: 'ኢትዮጵያ ንግድ ባንክ', BSA: 'ኢትዮጵያ ንግድ ባንክ', logo: 'cbe_logo_t.png', lw: 1.88, lh: 1.25, file: 'CBE' },
  dashen: { BF: 'Dashen Bank', BS: 'Dashen', BFA: 'ዳሸን ባንክ', BSA: 'ዳሸን ባንክ', logo: 'dashen_logo_dark.png', lw: 1.561, lh: 1.25, file: 'Dashen' }
};
const BK = BANKS[process.env.BANK || 'boa'];
const BF = BK.BF, BS = BK.BS, BFA = BK.BFA, BSA = BK.BSA;
const MISS = new Set();
const ETH = /[\u1200-\u137F]/, PLAIN = /^[\d\s,.%|x\u00d7ETB+=>\/()\-]*$/;
function tr(s) {
  if (LANG !== 'am' || typeof s !== 'string' || ETH.test(s) || PLAIN.test(s)) return s;
  const key = s.split(BF).join('{BF}').split(BS).join('{B}');
  if (TR[key] !== undefined) return TR[key].split('{BF}').join(BFA).split('{B}').join(BSA);
  MISS.add(key); return s;
}
const AM = LANG === 'am';
const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5
const _addSlide = pres.addSlide.bind(pres);
pres.addSlide = function (o) {
  const s = _addSlide(o);
  const at = s.addText.bind(s); s.addText = (t, op) => { const r = tr(t); if (AM && typeof r === 'string' && !ETH.test(r) && op && !op.fontFace && !op.placeholder) op = Object.assign({}, op, { fontFace: 'Calibri' }); return at(r, op); };
  const an = s.addNotes.bind(s); s.addNotes = t => an(tr(t));
  const ac = s.addChart.bind(s);
  s.addChart = (type, data, op) => { data.forEach(d => { d.name = tr(d.name); d.labels = d.labels.map(tr); }); if (op.title) op.title = tr(op.title); if (op.catAxisTitle) op.catAxisTitle = tr(op.catAxisTitle); return ac(type, data, op); };
  return s;
};
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'Etel - Meeting presentation for ' + BS;
pres.author = 'Etel Family Technology and Business Group';
pres.company = 'Etel Family Technology and Business Group';
const C = pres.SchemeColor;
const W = 13.33, H = 7.5;
const LOGO = 'logo-etel_hd.png', SEAL = 'logo-master_hd.png';

pres.defineSlideMaster({
  title: 'COVER', background: { path: 'bg_cover.jpg' },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.9, y: 2.35, w: 6.9, h: 1.7, fontSize: 44, bold: true, color: HEAD, align: 'left', valign: 'bottom', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.9, y: 4.25, w: 6.2, h: 1.3, fontSize: 20, color: ICE, align: 'left', valign: 'top', margin: 0 }, text: '' } }
  ]
});
pres.defineSlideMaster({
  title: 'CONTENT', background: { path: 'bg_content.jpg' },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.4, w: 12.13, h: 0.9, fontSize: 32, bold: true, color: HEAD, align: 'left', valign: 'middle', margin: 0 }, text: '' } },
    { rect: { x: 0.6, y: 1.27, w: 0.9, h: 0.04, fill: { color: GOLD } } },
    { rect: { x: 1.55, y: 1.27, w: 0.4, h: 0.04, fill: { color: BLUEL } } },
    { rect: { x: 2.0, y: 1.27, w: 0.2, h: 0.04, fill: { color: GREEN } } },
    { image: { path: LOGO, x: 0.6, y: 6.95, w: 0.34, h: 0.34 } },
    { text: { text: tr('Etel Family Technology and Business Group  |  Meeting presentation for ' + BS), options: { x: 1.05, y: 6.95, w: 6, h: 0.34, fontSize: 10, color: MUTED, valign: 'middle', margin: 0 } } }
  ],
  slideNumber: { x: 12.0, y: 6.95, w: 0.73, h: 0.34, fontSize: 10, color: MUTED, align: 'right' }
});
pres.defineSlideMaster({
  title: 'DARK', background: { path: 'bg_close.jpg' },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.4, w: 12.13, h: 0.9, fontSize: 32, bold: true, color: HEAD, align: 'left', valign: 'middle', margin: 0 }, text: '' } },
    { rect: { x: 0.6, y: 1.27, w: 0.9, h: 0.04, fill: { color: GOLD } } },
    { rect: { x: 1.55, y: 1.27, w: 0.4, h: 0.04, fill: { color: BLUEL } } },
    { rect: { x: 2.0, y: 1.27, w: 0.2, h: 0.04, fill: { color: GREEN } } },
    { image: { path: LOGO, x: 0.6, y: 6.95, w: 0.34, h: 0.34 } },
    { text: { text: tr('Etel Family Technology and Business Group  |  Meeting presentation for ' + BS), options: { x: 1.05, y: 6.95, w: 6, h: 0.34, fontSize: 10, color: ICE, valign: 'middle', margin: 0 } } }
  ],
  slideNumber: { x: 12.0, y: 6.95, w: 0.73, h: 0.34, fontSize: 10, color: ICE, align: 'right' }
});

async function icon(name, hex, size = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(fa[name], { color: '#' + hex, size: String(size) }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return 'image/png;base64,' + buf.toString('base64');
}
const shadow = () => ({ type: 'outer', color: '000000', blur: 14, offset: 4, angle: 90, opacity: 0.35 });

function card(s, x, y, w, h, name, fill) {
  const emph = fill === EMPH;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12,
    fill: emph ? { color: EMPH } : { color: GLASS, transparency: 62 },
    line: emph ? { color: GOLD, width: 1.75 } : { color: ICE, width: 0.75, transparency: 78 }, shadow: shadow(), objectName: name });
  if (!emph) s.addShape(pres.shapes.RECTANGLE, { x: x + 0.2, y, w: 0.7, h: 0.045, fill: { color: RING[(ringN++) % 3] }, line: { width: 0, color: GOLD }, objectName: name + ' accent' });
}
async function iconCircle(s, name, x, y, d, circleHex, iconHex) {
  const rc = RING[(ringN++) % 3];
  s.addShape(pres.shapes.OVAL, { x: x - 0.06, y: y - 0.06, w: d + 0.12, h: d + 0.12, fill: { color: rc, transparency: 100 }, line: { color: rc, width: 1.25, transparency: 30 }, objectName: name + ' halo' });
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: circleHex }, line: { color: circleHex, width: 0 }, objectName: name + ' circle' });
  const p = d * 0.5;
  s.addImage({ data: await icon(name, iconHex), x: x + (d - p) / 2, y: y + (d - p) / 2, w: p, h: p, altText: name.replace('Fa', '') + ' icon' });
}
function rings(s, cx, cy, radii, hex, transp) {
  radii.forEach((r, i) => s.addShape(pres.shapes.OVAL, { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r, fill: { color: hex, transparency: 100 }, line: { color: hex, width: 1.25, transparency: transp + i * 6 }, objectName: 'ring ' + (i + 1) }));
}
function T(s, text, o) { s.addText(text, Object.assign({ isTextBox: true, margin: 0, valign: 'top' }, o)); }
const lead = (s, text, y = 1.3) => T(s, text, { x: 0.6, y, w: 12.13, h: 0.6, fontSize: 18, color: TXT });




// ---------- helpers for the meeting deck ----------
async function cardRow(s, items, y, h, opt) {
  opt = opt || {};
  const n = items.length, gap = 0.2, w = (12.13 - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const x = 0.6 + i * (w + gap);
    card(s, x, y, w, h, 'card ' + (i + 1), opt.emph === i ? EMPH : undefined);
    await iconCircle(s, items[i][0], x + 0.25, y + 0.3, 0.7, NAVY, GOLD);
    T(s, items[i][1], { x: x + 0.25, y: y + 1.1, w: w - 0.5, h: 0.6, fontSize: AM ? 13 : 17, bold: true, color: HEAD });
    T(s, items[i][2], { x: x + 0.25, y: y + 1.75, w: w - 0.5, h: h - 1.9, fontSize: AM ? 12 : 13, color: TXT });
  }
}
async function listCards(s, items, cols, y, h) {
  const rows = Math.ceil(items.length / cols), gap = 0.2, w = (12.13 - gap * (cols - 1)) / cols, ch = (h - gap * (rows - 1)) / rows;
  for (let i = 0; i < items.length; i++) {
    const x = 0.6 + (i % cols) * (w + gap), yy = y + Math.floor(i / cols) * (ch + gap);
    card(s, x, yy, w, ch, 'item ' + (i + 1));
    await iconCircle(s, items[i][0], x + 0.22, yy + 0.22, 0.62, NAVY, GOLD);
    T(s, items[i][1], { x: x + 1.05, y: yy + 0.16, w: w - 1.25, h: 0.4, fontSize: AM ? 14 : 15, bold: true, color: HEAD });
    T(s, items[i][2], { x: x + 1.05, y: yy + 0.56, w: w - 1.25, h: ch - 0.66, fontSize: AM ? 11.5 : 12.5, color: TXT });
  }
}
function box(s, x, y, w, h, title, sub, hex) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: GLASS, transparency: 50 }, line: { color: hex, width: 1.5 }, objectName: 'box ' + title });
  T(s, title, { x: x + 0.1, y: y + 0.08, w: w - 0.2, h: 0.36, fontSize: AM ? 12 : 13, bold: true, color: hex, align: 'center' });
  if (sub) T(s, sub, { x: x + 0.1, y: y + 0.44, w: w - 0.2, h: h - 0.5, fontSize: AM ? 11 : 12, color: TXT, align: 'center' });
}
function arrow(s, x1, y1, x2, y2) {
  s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH: x2 < x1, flipV: y2 < y1, line: { color: GOLD, width: 1.75, endArrowType: 'triangle' }, objectName: 'arrow' });
}
function sectionBar(s, text, hex) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 10.2, y: 0.55, w: 2.53, h: 0.42, rectRadius: 0.2, fill: { color: hex }, line: { color: hex, width: 0 } });
  T(s, text, { x: 10.2, y: 0.55, w: 2.53, h: 0.42, fontSize: 12, bold: true, color: DEEP, align: 'center', valign: 'middle' });
}

(async () => {
  let s;
  // 1 COVER
  s = pres.addSlide({ masterName: 'COVER' });
  rings(s, 10.2, 3.75, [3.0, 2.6], GOLD, 55); rings(s, 10.2, 3.75, [2.2], GREEN, 40);
  s.addShape(pres.shapes.OVAL, { x: 8.2, y: 1.75, w: 4.0, h: 4.0, fill: { color: DEEP }, line: { color: GOLD, width: 2 }, objectName: 'logo disc' });
  s.addImage({ path: LOGO, x: 8.45, y: 2.0, w: 3.5, h: 3.5, altText: 'Etel logo' });
  T(s, 'PARTNERSHIP MEETING  |  2026', { x: 0.9, y: 1.7, w: 7, h: 0.4, fontSize: 14, color: GOLD, bold: true, charSpacing: AM ? 0 : 3 });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.9, y: 2.12, w: 1.1, h: 0.05, fill: { color: GOLD }, line: { width: 0, color: GOLD } });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.05, y: 2.12, w: 0.55, h: 0.05, fill: { color: BLUEL }, line: { width: 0, color: BLUEL } });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.65, y: 2.12, w: 0.28, h: 0.05, fill: { color: GREEN }, line: { width: 0, color: GREEN } });
  s.addText('Digital payments for our community', { placeholder: 'title' });
  s.addText('Etel and ' + BS + ': who we are, how it works, what ' + BS + ' gains, and the technology behind it.', { placeholder: 'body' });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.9, y: 5.75, w: 4.3, h: 0.5, rectRadius: 0.25, fill: { color: GOLD }, line: { color: GOLD, width: 0 } });
  T(s, 'Prepared for: ' + BS + '   |   [Date]', { x: 0.9, y: 5.75, w: 4.3, h: 0.5, fontSize: 14, bold: true, color: DEEP, align: 'center', valign: 'middle' });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 5.5, y: 5.55, w: 2.4, h: 1.45, rectRadius: 0.12, fill: { color: DEEP, transparency: 30 }, line: { color: GOLD, width: 1 } });
  const bx = 5.5 + (2.4 - BK.lw) / 2;
  s.addImage({ path: BK.logo, x: bx, y: 5.65, w: BK.lw, h: BK.lh, altText: BF + ' logo' });

  // 2 AGENDA
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Meeting plan', { placeholder: 'title' });
  lead(s, 'Two short parts: the business first, then the technology.');
  card(s, 0.6, 2.3, 5.95, 4.3, 'part A'); card(s, 6.78, 2.3, 5.95, 4.3, 'part B');
  T(s, 'PART A', { x: 0.9, y: 2.5, w: 3, h: 0.35, fontSize: 13, bold: true, color: GOLD, charSpacing: AM ? 0 : 3 });
  T(s, 'The business', { x: 0.9, y: 2.9, w: 5.3, h: 0.5, fontSize: 24, bold: true, color: HEAD });
  T(s, ['Who we are', 'The problem we solve', 'How the workflow runs', 'What ' + BS + ' gains', 'What the community and government gain', 'Next steps'].map((t, i) => (i + 1) + '.  ' + tr(t)).join('\n'), { x: 0.9, y: 3.6, w: 5.3, h: 2.8, fontSize: 17, color: TXT, paraSpaceAfter: 9 });
  T(s, 'PART B', { x: 7.08, y: 2.5, w: 3, h: 0.35, fontSize: 13, bold: true, color: BLUEL, charSpacing: AM ? 0 : 3 });
  T(s, 'The technology', { x: 7.08, y: 2.9, w: 5.3, h: 0.5, fontSize: 24, bold: true, color: HEAD });
  T(s, ['System architecture', 'How we connect to ' + BS, 'Security and audit', 'Reliability and deployment', 'What your technical team will see'].map((t, i) => (i + 7) + '.  ' + tr(t)).join('\n'), { x: 7.08, y: 3.6, w: 5.3, h: 2.8, fontSize: 17, color: TXT, paraSpaceAfter: 9 });

  // 3 WHO WE ARE
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Who we are', { placeholder: 'title' }); sectionBar(s, 'PART A  |  BUSINESS', GOLD);
  lead(s, 'Etel Family Technology and Business Group is an Ethiopian technology company in Hawassa. We design, build and run every system ourselves.');
  await cardRow(s, [
    ['FaCar', 'ETEL Ride and Delivery', 'Ride-hailing, courier and parcel delivery with rider, driver, courier, shop and admin apps.'],
    ['FaWallet', 'EtelPay', 'Digital wallet with send money, QR payments, payment links and top-ups.'],
    ['FaIdCard', 'EtelID', 'One secure sign-in and one account for every Etel service.'],
    ['FaStore', 'EtelGebeya and EtelTaxi', 'Marketplace and taxi services on the same platform.']
  ], 2.35, 2.9);
  card(s, 0.6, 5.5, 12.13, 1.1, 'legal strip', EMPH);
  T(s, ['Registered company with TIN', 'Software development licence', 'Land transport licence', 'INSA security audit passed'].join('   |   ').split('   |   ').map(tr).join('   |   '), { x: 0.9, y: 5.5, w: 11.5, h: 1.1, fontSize: AM ? 14 : 16, bold: true, color: GOLD, valign: 'middle', align: 'center' });

  // 4 PROBLEM
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('The problem we solve', { placeholder: 'title' }); sectionBar(s, 'PART A  |  BUSINESS', GOLD);
  lead(s, 'Daily life in our cities still runs on cash and informal services. This hurts people, businesses and the state.');
  await listCards(s, [
    ['FaMoneyBillWave', 'Cash everywhere', 'Fares, orders and wages are paid in cash. It is slow, risky to carry and leaves no record.'],
    ['FaUserSlash', 'People outside the system', 'Drivers, couriers and small shops earn money but have no digital history or savings path.'],
    ['FaShieldAlt', 'Safety and trust gaps', 'Passengers and drivers have no easy proof of the trip, the price or the person.'],
    ['FaChartLine', 'Little data for government', 'Informal transport and trade are hard to register, license, tax or plan around.'],
    ['FaStore', 'Small businesses sell slowly', 'Local shops cannot reach customers online or take safe digital payments.'],
    ['FaUniversity', 'Banks cannot reach everyone', 'Customers have accounts, but few daily reasons and easy ways to use them.']
  ], 3, 2.0, 4.65);

  // 5 SOLUTION
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Our solution: one connected platform', { placeholder: 'title' }); sectionBar(s, 'PART A  |  BUSINESS', GOLD);
  lead(s, 'One identity, many services, one wallet, and your bank at the centre of the money flow.');
  box(s, 0.6, 2.3, 2.7, 1.5, 'People', 'Customers, riders, drivers, couriers, shops', GOLD);
  box(s, 3.9, 2.3, 2.7, 1.5, 'EtelID', 'One sign-in and verified account', BLUEL);
  box(s, 7.2, 2.3, 2.7, 1.5, 'Etel services', 'Ride, Delivery, Gebeya, Taxi', GREEN);
  box(s, 10.5, 2.3, 2.23, 1.5, 'EtelPay', 'Wallet, QR, payment links', GOLD);
  arrow(s, 3.3, 3.05, 3.9, 3.05); arrow(s, 6.6, 3.05, 7.2, 3.05); arrow(s, 9.9, 3.05, 10.5, 3.05);
  box(s, 7.2, 4.55, 5.53, 1.3, BF, 'Accounts, mobile banking, QR and settlement', GOLD);
  arrow(s, 11.6, 3.8, 11.6, 4.55);
  card(s, 0.6, 4.4, 6.2, 1.6, 'flows');
  T(s, ['Pay in: customers pay for rides and orders', 'Pay out: drivers, couriers and shops get paid', 'Top-up: customers and drivers fill their wallets'].map(x => '+  ' + tr(x)).join('\n'), { x: 0.9, y: 4.55, w: 5.7, h: 1.4, fontSize: AM ? 13 : 14, color: TXT, paraSpaceAfter: 6, valign: 'middle' });
  T(s, 'Every payment, payout and top-up is recorded once and can be checked by both sides.', { x: 0.6, y: 6.0, w: 12.13, h: 0.6, fontSize: 16, color: ICE, align: 'center' });

  // 6 WORKFLOW
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('How the workflow runs', { placeholder: 'title' }); sectionBar(s, 'PART A  |  BUSINESS', GOLD);
  lead(s, 'From a customer request to money in the right account, in five steps.');
  const steps = [['FaMobileAlt', '1  Request', 'The customer signs in with EtelID and books a ride or orders delivery.'], ['FaCreditCard', '2  Pay', 'The customer chooses ' + BS + ' mobile banking, wallet or QR to pay.'], ['FaCheckCircle', '3  Confirm', 'The bank confirms the payment to Etel. Etel marks the order paid.'], ['FaTruck', '4  Serve', 'The driver, courier or shop delivers. A trip PIN or QR scan proves it.'], ['FaCoins', '5  Settle', 'Earnings go to the partner wallet or account. Both sides reconcile.']];
  for (let i = 0; i < 5; i++) {
    const w = 2.3, x = 0.6 + i * (w + 0.157);
    card(s, x, 2.3, w, 3.6, 'step ' + (i + 1), i === 2 ? EMPH : undefined);
    await iconCircle(s, steps[i][0], x + 0.8, 2.6, 0.7, NAVY, GOLD);
    T(s, steps[i][1], { x: x + 0.2, y: 3.5, w: w - 0.4, h: 0.5, fontSize: 17, bold: true, color: GOLD, align: 'center' });
    T(s, steps[i][2], { x: x + 0.2, y: 4.1, w: w - 0.4, h: 1.7, fontSize: AM ? 12 : 13, color: TXT, align: 'center' });
  }
  T(s, 'Failed or cancelled payments are reversed or refunded automatically and logged.', { x: 0.6, y: 6.15, w: 12.13, h: 0.5, fontSize: 15, color: ICE, align: 'center' });

  // 7 BENEFITS BANK
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('What ' + BS + ' gains', { placeholder: 'title' }); sectionBar(s, 'PART A  |  BUSINESS', GOLD);
  lead(s, 'New daily use of your accounts and channels, at low cost and low risk.');
  await listCards(s, [
    ['FaChartBar', 'More transactions', 'Every ride, order and top-up is a new digital payment through your channels.'],
    ['FaUserPlus', 'New customers', 'Drivers, couriers and shops onboarded by Etel can open and use accounts with you.'],
    ['FaPercent', 'New fee income', 'Transaction and settlement fees on a growing, repeat, daily volume.'],
    ['FaBalanceScale', 'Clean reconciliation', 'One reference per payment, matched automatically on both systems.'],
    ['FaMobileAlt', 'Mobile banking in daily life', 'Customers use your app to pay for real services, not only to transfer.'],
    ['FaHandshake', 'A local technology partner', 'A Hawassa team that builds fast, listens, and supports your integration directly.']
  ], 3, 2.0, 4.65);

  // 8 BENEFITS COMMUNITY + GOV
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('What the community and the government gain', { placeholder: 'title' }); sectionBar(s, 'PART A  |  BUSINESS', GOLD);
  card(s, 0.6, 1.6, 5.95, 5.0, 'community'); card(s, 6.78, 1.6, 5.95, 5.0, 'government');
  await iconCircle(s, 'FaUsers', 0.9, 1.85, 0.7, NAVY, GOLD);
  T(s, 'For the community', { x: 1.8, y: 1.9, w: 4.5, h: 0.6, fontSize: 22, bold: true, color: HEAD, valign: 'middle' });
  T(s, ['Safe digital payment instead of cash', 'Fair, visible prices and receipts', 'Trip PIN, SOS button and live trip tracking', 'Drivers and couriers earn digitally and can save with Equb', 'Local shops sell to more customers', 'Local jobs and skills in Hawassa', 'App in Amharic and English'].map(t => '+  ' + tr(t)).join('\n'), { x: 0.9, y: 2.8, w: 5.4, h: 3.7, fontSize: AM ? 14 : 16, color: TXT, paraSpaceAfter: 10 });
  await iconCircle(s, 'FaLandmark', 7.08, 1.85, 0.7, NAVY, GOLD);
  T(s, 'For the government', { x: 7.98, y: 1.9, w: 4.5, h: 0.6, fontSize: 22, bold: true, color: HEAD, valign: 'middle' });
  T(s, ['Transport and trade move from informal to recorded', 'Licensed and verified drivers and vehicles', 'Traceable payments that support tax and compliance', 'Safety data to plan roads, zones and services', 'Progress towards a cashless, digital economy', 'Home-grown technology that keeps value in Ethiopia'].map(t => '+  ' + tr(t)).join('\n'), { x: 7.08, y: 2.8, w: 5.4, h: 3.7, fontSize: AM ? 14 : 16, color: TXT, paraSpaceAfter: 10 });

  // 9 NEXT STEPS
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Proposed plan and next steps', { placeholder: 'title' }); sectionBar(s, 'PART A  |  BUSINESS', GOLD);
  lead(s, 'We start small, prove it with real users, then scale together.');
  const ph = [['1', 'Technical review', 'Your team reviews our system and documents.'], ['2', 'Sandbox and test', 'We connect to your test environment and run test cases together.'], ['3', 'Pilot in Hawassa', 'A small group of real riders, drivers and shops.'], ['4', 'Go live and grow', 'Full launch, monitoring, and more services and cities.']];
  for (let i = 0; i < 4; i++) {
    const w = 2.85, x = 0.6 + i * (w + 0.243);
    card(s, x, 2.2, w, 2.3, 'phase ' + (i + 1), i === 1 ? EMPH : undefined);
    T(s, ph[i][0], { x: x + 0.25, y: 2.3, w: 0.8, h: 0.8, fontSize: 40, bold: true, color: GOLD });
    T(s, ph[i][1], { x: x + 0.25, y: 3.1, w: w - 0.5, h: 0.4, fontSize: 16, bold: true, color: HEAD });
    T(s, ph[i][2], { x: x + 0.25, y: 3.55, w: w - 0.5, h: 0.9, fontSize: AM ? 12 : 13, color: TXT });
  }
  card(s, 0.6, 4.75, 12.13, 1.85, 'ask', EMPH);
  T(s, 'What we ask from ' + BS, { x: 0.9, y: 4.9, w: 11, h: 0.4, fontSize: 17, bold: true, color: GOLD });
  T(s, ['API documentation and a test (sandbox) environment', 'A named technical contact and a merchant account', 'The list of channels you offer: mobile banking, wallet, QR', 'Timeline, fees and guidance on National Bank of Ethiopia rules'].map(t => '+  ' + tr(t)).join('\n'), { x: 0.9, y: 5.35, w: 11.4, h: 1.2, fontSize: AM ? 13 : 14, color: TXT, paraSpaceAfter: 4 });

  // 10 ARCHITECTURE
  s = pres.addSlide({ masterName: 'DARK' });
  s.addText('System architecture at a glance', { placeholder: 'title' }); sectionBar(s, 'PART B  |  TECHNOLOGY', BLUEL);
  lead(s, 'Six web apps on one secure API, with separate services for identity and payments.');
  box(s, 0.6, 2.0, 3.0, 2.1, 'Client apps (PWA)', 'Customer, Rider, Driver, Courier, Shop, Admin. Installable, offline cache, Amharic and English.', GOLD);
  box(s, 4.2, 2.0, 3.2, 2.1, 'API gateway', 'One entry point. Token or service-key check, rate limits, then routes each action to its controller.', BLUEL);
  box(s, 8.0, 2.0, 2.2, 2.1, 'Controllers', '17 modules: Auth, Order, Ride, Shop, Admin, Equb and more.', GREEN);
  box(s, 10.6, 2.0, 2.13, 2.1, 'MySQL', 'Orders, rides, users, roles, audit logs. Versioned migrations.', GOLD);
  arrow(s, 3.6, 3.05, 4.2, 3.05); arrow(s, 7.4, 3.05, 8.0, 3.05); arrow(s, 10.2, 3.05, 10.6, 3.05);
  box(s, 0.6, 4.7, 3.0, 1.7, 'EtelID', 'Single sign-in, KYC cross-check, member lookup.', BLUEL);
  box(s, 4.2, 4.7, 3.2, 1.7, 'EtelPay', 'Own API and database: wallet, escrow, QR, payment links, disputes.', GOLD);
  box(s, 8.0, 4.7, 2.2, 1.7, BS + ' API', 'Proposed server-to-server payment link.', GOLD);
  box(s, 10.6, 4.7, 2.13, 1.7, 'Live updates', 'Server-Sent Events for trip status and driver location.', GREEN);
  arrow(s, 5.8, 4.1, 5.8, 4.7); arrow(s, 2.1, 4.1, 2.1, 4.7); arrow(s, 7.4, 5.55, 8.0, 5.55);
  T(s, 'EtelPay and Delivery and Ride have separate backends and databases. They talk only through signed service calls.', { x: 0.6, y: 6.5, w: 12.13, h: 0.4, fontSize: 13, color: ICE, align: 'center' });

  // 11 BANK INTEGRATION
  s = pres.addSlide({ masterName: 'DARK' });
  s.addText('How we connect to ' + BS, { placeholder: 'title' }); sectionBar(s, 'PART B  |  TECHNOLOGY', BLUEL);
  lead(s, 'Server-to-server, over HTTPS. Your API rules decide the final protocol; this is our proposed design.');
  const sq = [['Etel server', 'Creates a payment request with a unique reference (tx_ref) and amount.', GOLD], [BS + ' API', 'Returns a payment instruction. The customer approves in mobile banking or by QR.', BLUEL], [BS + ' callback', 'Sends a signed result to our callback address. We verify it, then also query the status.', GREEN], [BS + ' reconcile', 'A daily statement or report matched against our ledger by reference.', GOLD]];
  for (let i = 0; i < 4; i++) {
    const w = 2.85, x = 0.6 + i * (w + 0.243);
    box(s, x, 2.1, w, 1.9, sq[i][0], sq[i][1], sq[i][2]);
    if (i < 3) arrow(s, x + w, 3.05, x + w + 0.243, 3.05);
  }
  card(s, 0.6, 4.3, 12.13, 2.3, 'rules', EMPH);
  T(s, 'Built-in safeguards', { x: 0.9, y: 4.4, w: 11, h: 0.4, fontSize: 16, bold: true, color: GOLD });
  T(s, ['One payment reference per order. A repeat call cannot pay twice (idempotent).', 'Status changes are guarded: a paid, reversed or refunded payment cannot flip twice.', 'Callbacks are verified before money moves. We can add IP allow-listing and signed requests.', 'Every request and result is logged with time, reference and result for audit.', 'Timeouts trigger a status query, never a guess.'].map(t => '+  ' + tr(t)).join('\n'), { x: 0.9, y: 4.85, w: 11.4, h: 1.7, fontSize: AM ? 12.5 : 13.5, color: TXT, paraSpaceAfter: 3 });

  // 12 SECURITY
  s = pres.addSlide({ masterName: 'DARK' });
  s.addText('Security and audit', { placeholder: 'title' }); sectionBar(s, 'PART B  |  TECHNOLOGY', BLUEL);
  lead(s, 'We passed the INSA security audit. These controls are in our code and documented.');
  await listCards(s, [
    ['FaKey', 'Safe sessions', 'HMAC-SHA256 signed tokens. Logout or a password change revokes them at once.'],
    ['FaServer', 'Service keys', 'Server-to-server calls use shared keys checked in constant time.'],
    ['FaUserLock', 'Roles and capabilities', 'Each admin action checks a named capability, not just "admin".'],
    ['FaBan', 'Brute-force limits', 'Login and OTP rate limits. Sessions end after 8 idle hours.'],
    ['FaDatabase', 'Safe data access', 'Prepared statements only. File uploads checked by content, not name.'],
    ['FaBalanceScale', 'Money safety', 'Atomic balance checks, escrow holds, idempotent reversals, dispute flow.']
  ], 3, 2.0, 4.15);
  card(s, 0.6, 6.3, 12.13, 0.5, 'docs strip', EMPH);
  T(s, 'Available to your team: SRS, SDD, TDD, Security documentation and the INSA audit package', { x: 0.9, y: 6.3, w: 11.5, h: 0.5, fontSize: AM ? 12 : 13, bold: true, color: GOLD, valign: 'middle', align: 'center' });

  // 13 RELIABILITY
  s = pres.addSlide({ masterName: 'DARK' });
  s.addText('Reliability and deployment', { placeholder: 'title' }); sectionBar(s, 'PART B  |  TECHNOLOGY', BLUEL);
  lead(s, 'Where we are today, and what we will upgrade with you for bank-grade volume.');
  card(s, 0.6, 2.0, 5.95, 4.6, 'today'); card(s, 6.78, 2.0, 5.95, 4.6, 'next');
  T(s, 'Today', { x: 0.9, y: 2.15, w: 5.3, h: 0.5, fontSize: 22, bold: true, color: GOLD });
  T(s, ['Web hosting with a backup of every deployed file', 'Deploy tool with audit log and rollback', 'Stable and canary release channels for each app', 'Versioned database migrations', 'Offline-capable PWA and live updates over SSE', 'Admin system health and error logging'].map(t => '+  ' + tr(t)).join('\n'), { x: 0.9, y: 2.75, w: 5.4, h: 3.7, fontSize: AM ? 14 : 16, color: TXT, paraSpaceAfter: 12 });
  T(s, 'Planned with ' + BS, { x: 7.08, y: 2.15, w: 5.3, h: 0.5, fontSize: 22, bold: true, color: BLUEL });
  T(s, ['Move payment services to dedicated, scalable hosting before go-live', 'Signed callbacks and IP allow-listing with your gateway', 'Monitoring and alerts on payment failures', 'Daily automatic reconciliation report', 'Load and security test together before the pilot', 'Clear support contacts and incident process'].map(t => '+  ' + tr(t)).join('\n'), { x: 7.08, y: 2.75, w: 5.4, h: 3.7, fontSize: AM ? 14 : 16, color: TXT, paraSpaceAfter: 12 });

  // 14 TECH DEMO
  s = pres.addSlide({ masterName: 'DARK' });
  s.addText('What your technical team will see', { placeholder: 'title' }); sectionBar(s, 'PART B  |  TECHNOLOGY', BLUEL);
  lead(s, 'A short live walk-through, then open questions and a document review.');
  await listCards(s, [
    ['FaIdCard', '1  Sign in with EtelID', 'One account across apps. Login, roles and session rules.'],
    ['FaCar', '2  Book and pay', 'A live ride or order, the payment step and the receipt.'],
    ['FaTachometerAlt', '3  Admin console', 'Orders, payouts, roles, fare rules, health and audit logs.'],
    ['FaWallet', '4  EtelPay', 'Wallet, QR, payment links, escrow and disputes.'],
    ['FaFileAlt', '5  Documents', 'Architecture, API contracts, security findings and fixes.'],
    ['FaQuestionCircle', '6  Questions', 'Your team asks anything. We answer or follow up in writing.']
  ], 3, 2.0, 4.65);

  // 15 CLOSE
  s = pres.addSlide({ masterName: 'COVER' });
  rings(s, 10.2, 3.75, [3.0, 2.6], GOLD, 55); rings(s, 10.2, 3.75, [2.2], GREEN, 40);
  s.addShape(pres.shapes.OVAL, { x: 8.2, y: 1.75, w: 4.0, h: 4.0, fill: { color: DEEP }, line: { color: GOLD, width: 2 }, objectName: 'logo disc' });
  s.addImage({ path: SEAL, x: 8.5, y: 2.05, w: 3.4, h: 3.4, altText: 'Etel Group master seal' });
  s.addText('Thank you. Let us build this together.', { placeholder: 'title' });
  s.addText('Etel Family Technology and Business Group, Hawassa, Ethiopia.', { placeholder: 'body' });
  T(s, '[Name]   |   [Phone]   |   [Email]', { x: 0.9, y: 5.75, w: 7, h: 0.5, fontSize: 16, color: GOLD, bold: true });

  const OUT = 'ETEL_' + BK.file + '_Meeting_Presentation' + (AM ? '_AM' : '') + '.pptx';
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  if (MISS.size) { console.log('MISSING TRANSLATIONS (' + MISS.size + '):'); MISS.forEach(k => console.log(JSON.stringify(k))); }
  console.log('wrote', OUT);
})().catch(e => { console.error(e); process.exit(1); });
