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
const TR = LANG === 'am' ? Object.assign({}, require('./am_bank.js')) : {};
const BF = 'Bank of Abyssinia', BS = 'Abyssinia', BFA = 'አቢሲንያ ባንክ', BSA = 'አቢሲንያ ባንክ';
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
pres.title = 'Etel - Business proposal for Abyssinia';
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
    { text: { text: tr('Etel Family Technology and Business Group  |  Business proposal for Abyssinia'), options: { x: 1.05, y: 6.95, w: 6, h: 0.34, fontSize: 10, color: MUTED, valign: 'middle', margin: 0 } } }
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
    { text: { text: tr('Etel Family Technology and Business Group  |  Business proposal for Abyssinia'), options: { x: 1.05, y: 6.95, w: 6, h: 0.34, fontSize: 10, color: ICE, valign: 'middle', margin: 0 } } }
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



(async () => {
  // 1 COVER
  let s = pres.addSlide({ masterName: 'COVER' });
  rings(s, 10.2, 3.75, [3.0, 2.6], GOLD, 55); rings(s, 10.2, 3.75, [2.2], GREEN, 40);
  s.addShape(pres.shapes.OVAL, { x: 8.2, y: 1.75, w: 4.0, h: 4.0, fill: { color: DEEP }, line: { color: GOLD, width: 2 }, objectName: 'logo disc' });
  s.addImage({ path: LOGO, x: 8.45, y: 2.0, w: 3.5, h: 3.5, altText: 'Etel logo' });
  T(s, 'BUSINESS PROPOSAL  |  2026', { x: 0.9, y: 1.7, w: 7, h: 0.4, fontSize: 14, color: GOLD, bold: true, charSpacing: AM ? 0 : 3 });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.9, y: 2.12, w: 1.1, h: 0.05, fill: { color: GOLD }, line: { width: 0, color: GOLD } });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.05, y: 2.12, w: 0.55, h: 0.05, fill: { color: BLUEL }, line: { width: 0, color: BLUEL } });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.65, y: 2.12, w: 0.28, h: 0.05, fill: { color: GREEN }, line: { width: 0, color: GREEN } });
  s.addText('Payment integration with Abyssinia', { placeholder: 'title' });
  s.addText('A business proposal to the Bank of Abyssinia, from Etel Family Technology and Business Group, Hawassa, Ethiopia.', { placeholder: 'body' });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.9, y: 5.75, w: 4.3, h: 0.5, rectRadius: 0.25, fill: { color: GOLD }, line: { color: GOLD, width: 0 } });
  T(s, 'Prepared for: Abyssinia   |   [Date]', { x: 0.9, y: 5.75, w: 4.3, h: 0.5, fontSize: 14, bold: true, color: DEEP, align: 'center', valign: 'middle' });

  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 5.5, y: 5.55, w: 2.4, h: 1.45, rectRadius: 0.12, fill: { color: DEEP, transparency: 30 }, line: { color: GOLD, width: 1 } });
  s.addImage({ path: 'boa_logo_dark.png', x: 5.772, y: 5.65, w: 1.856, h: 1.25, altText: 'Bank of Abyssinia logo' });

  // 2 PROFILE
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Company profile', { placeholder: 'title' });
  lead(s, 'Etel Family Technology and Business Group is an Ethiopian technology group based in Hawassa. Our own team builds and runs every system.');
  const pf = [['FaCar', 'ETEL Ride and Delivery', 'Ride-hailing, courier and parcel delivery, with rider, driver, courier, service-giver and admin apps.'], ['FaWallet', 'EtelPay', 'Digital wallet: send money, QR payments, payment links and top-ups.'], ['FaIdCard', 'EtelID', 'One secure sign-in and one account for every Etel service.'], ['FaStore', 'EtelGebeya and EtelTaxi', 'Marketplace and taxi services on the same platform.']];
  for (let i = 0; i < 4; i++) {
    const x = 0.6 + i * 3.06;
    card(s, x, 2.3, 2.9, 2.75, 'profile ' + (i + 1));
    await iconCircle(s, pf[i][0], x + 0.3, 2.55, 0.75, NAVY, GOLD);
    T(s, pf[i][1], { x: x + 0.3, y: 3.5, w: 2.4, h: 0.55, fontSize: 17, bold: true, color: HEAD });
    T(s, pf[i][2], { x: x + 0.3, y: 4.05, w: 2.4, h: 0.95, fontSize: 13, color: TXT });
  }
  const fc = [['Registered', 'Ethiopia, trade name registered'], ['Licensed', 'Software development; land transport and related services'], ['TIN', '0073428763'], ['Security', 'INSA audit passed (etelride.com)'], ['Stage', 'Pilot phase in Hawassa']];
  fc.forEach((f, i) => {
    const x = 0.6 + i * 2.46;
    T(s, f[0], { x, y: 5.3, w: 2.3, h: 0.35, fontSize: 13, bold: true, color: i % 2 ? BLUEL : GOLD });
    T(s, f[1], { x, y: 5.65, w: 2.3, h: 0.9, fontSize: 13, color: TXT });
  });

  // 3 ORG STRUCTURE
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Organizational structure', { placeholder: 'title' });
  lead(s, 'A small leadership team with clear roles. [Add the names and any other roles before sending.]');
  card(s, 4.67, 1.95, 4.0, 1.2, 'ceo', EMPH);
  T(s, 'Founder and Group CEO', { x: 4.67, y: 2.1, w: 4.0, h: 0.5, fontSize: 20, bold: true, color: GOLD, align: 'center' });
  T(s, '[Name]  |  Strategy, capital, direction', { x: 4.67, y: 2.6, w: 4.0, h: 0.4, fontSize: 13, color: ICE, align: 'center' });
  s.addShape(pres.shapes.LINE, { x: 6.67, y: 3.15, w: 0, h: 0.45, line: { color: GOLD, width: 1.5 } });
  s.addShape(pres.shapes.LINE, { x: 3.1, y: 3.6, w: 7.15, h: 0, line: { color: GOLD, width: 1.5 } });
  const og = [['Chief Operating Officer', 'Operations', 'Logistics, staffing, customer service, driver and courier support.', 3.1], ['Chief Technology Officer', 'Engineering and platform', 'EtelID, internal APIs, payments, security and the apps.', 6.67], ['Finance and compliance', '[Add if you have it]', 'Accounting, tax, reconciliation with the bank.', 10.25]];
  for (let i = 0; i < 3; i++) {
    const cx = og[i][3];
    s.addShape(pres.shapes.LINE, { x: cx, y: 3.6, w: 0, h: 0.35, line: { color: GOLD, width: 1.5 } });
    card(s, cx - 1.7, 3.95, 3.4, 2.3, 'org ' + (i + 1));
    T(s, og[i][0], { x: cx - 1.5, y: 4.15, w: 3.0, h: 0.45, fontSize: 18, bold: true, color: HEAD });
    T(s, og[i][1], { x: cx - 1.5, y: 4.6, w: 3.0, h: 0.35, fontSize: 13, bold: true, color: i === 2 ? MUTED : BLUEL });
    T(s, og[i][2], { x: cx - 1.5, y: 5.0, w: 3.0, h: 1.1, fontSize: 13, color: TXT });
  }

  // 4 VISION MISSION
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Vision and mission', { placeholder: 'title' });
  card(s, 0.6, 1.6, 5.98, 3.3, 'vision', EMPH);
  T(s, 'Vision', { x: 0.95, y: 1.85, w: 5.3, h: 0.5, fontSize: 24, bold: true, color: GOLD });
  T(s, 'To be the digital group Ethiopians trust to move people, goods and money, with one account for every service.', { x: 0.95, y: 2.5, w: 5.3, h: 2.2, fontSize: 20, color: HEAD });
  card(s, 6.75, 1.6, 5.98, 3.3, 'mission');
  T(s, 'Mission', { x: 7.1, y: 1.85, w: 5.3, h: 0.5, fontSize: 24, bold: true, color: GREEN });
  T(s, 'To build simple, safe, local digital services from Hawassa outward, run by an Ethiopian team, and to make cashless payment normal for everyday life.', { x: 7.1, y: 2.5, w: 5.3, h: 2.2, fontSize: 20, color: HEAD });
  const vv = [['Trust', GOLD], ['Heritage', BLUEL], ['Modern execution', GREEN]];
  vv.forEach((v, i) => {
    const x = 0.6 + i * 4.1;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 5.3, w: 3.93, h: 0.95, rectRadius: 0.12, fill: { color: EMPH }, line: { color: v[1], width: 1.5 } });
    T(s, v[0], { x, y: 5.3, w: 3.93, h: 0.95, fontSize: 22, bold: true, color: v[1], align: 'center', valign: 'middle' });
  });

  // 5 OBJECTIVE + INTEGRATION TYPE
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Objective of the integration', { placeholder: 'title' });
  lead(s, 'Let customers pay and let drivers, couriers and partners be paid through Abyssinia, safely and in real time.');
  const ob = [['FaPlug', 'Integration type', 'API integration: server to server, with payment request, verify and callback services.'], ['FaMobileAlt', 'Channels', 'Mobile banking and mobile money for the customer to approve. QR payment if the bank offers it. [Bank to confirm available channels]'], ['FaExchangeAlt', 'Flows', 'Collection for rides, deliveries, orders and wallet top-ups. Payout to drivers, couriers and service providers.']];
  for (let i = 0; i < 3; i++) {
    const x = 0.6 + i * 4.1;
    card(s, x, 2.2, 3.93, 3.1, 'obj ' + (i + 1), i === 0 ? EMPH : C.background2);
    await iconCircle(s, ob[i][0], x + 0.35, 2.45, 0.8, NAVY, GOLD);
    T(s, ob[i][1], { x: x + 0.35, y: 3.4, w: 3.2, h: 0.5, fontSize: 22, bold: true, color: i === 0 ? GOLD : HEAD });
    T(s, ob[i][2], { x: x + 0.35, y: 3.95, w: 3.3, h: 1.3, fontSize: 14.5, color: TXT });
  }
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 5.6, w: 12.13, h: 0.85, rectRadius: 0.12, fill: { color: GOLD }, line: { color: GOLD, width: 0 } });
  T(s, 'We credit a payment only after Abyssinia confirms its status, the amount and the currency (ETB). Every payment has a unique reference.', { x: 0.9, y: 5.6, w: 11.5, h: 0.85, fontSize: 16, bold: true, color: DEEP, valign: 'middle' });

  // 6 VALUE FOR ETEL
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Value proposition for Etel', { placeholder: 'title' });
  const ve = [['FaShieldAlt', 'Trusted payments', 'Customers and drivers trust a payment that goes through a bank they know.'], ['FaBolt', 'Faster, safer money', 'Less cash handling. Money confirmed before it is counted. Daily reconciliation against the bank statement.'], ['FaChartLine', 'Growth', 'More customers can pay on their own phone. Drivers and couriers get paid directly to their accounts.'], ['FaClipboardCheck', 'Clean records', 'Every payment and payout has a reference, so our accounts and tax records are clear.']];
  for (let i = 0; i < 4; i++) {
    const col = i % 2, row = Math.floor(i / 2), x = 0.6 + col * 6.15, y = 1.6 + row * 2.6;
    card(s, x, y, 5.98, 2.35, 've ' + (i + 1));
    await iconCircle(s, ve[i][0], x + 0.35, y + 0.35, 0.8, NAVY, GOLD);
    T(s, ve[i][1], { x: x + 1.45, y: y + 0.35, w: 4.3, h: 0.8, fontSize: 22, bold: true, color: HEAD, valign: 'middle' });
    T(s, ve[i][2], { x: x + 0.4, y: y + 1.3, w: 5.2, h: 0.95, fontSize: 15, color: TXT });
  }

  // 7 VALUE FOR Abyssinia AND OTHERS
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Value for Abyssinia and other stakeholders', { placeholder: 'title' });
  const vs = [['FaUniversity', 'Abyssinia', 'New digital payment volume from a growing platform. More customers, drivers and merchants using Abyssinia accounts and channels. A modern use case for cashless payment in Hawassa.', EMPH], ['FaUsers', 'Customers and riders', 'Pay safely from the phone, no cash needed, and get a receipt for every payment.', null], ['FaMotorcycle', 'Drivers and couriers', 'Get paid to their own account with a clear record of earnings.', null], ['FaStore', 'Shops and service givers', 'Receive payment for orders and a clear statement.', null], ['FaLandmark', 'Government and economy', 'More traceable payments, tax records and a step toward a cashless economy.', null]];
  card(s, 0.6, 1.6, 5.98, 4.85, 'cbe', EMPH);
  await iconCircle(s, vs[0][0], 0.95, 1.95, 0.9, NAVY, GOLD);
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 4.0, y: 1.8, w: 2.35, h: 1.3, rectRadius: 0.1, fill: { color: DEEP, transparency: 30 }, line: { color: GOLD, width: 1 } });
  s.addImage({ path: 'boa_logo_dark.png', x: 4.358, y: 1.9, w: 1.634, h: 1.1, altText: 'Bank of Abyssinia logo' });
  T(s, 'Abyssinia', { x: 2.05, y: 1.95, w: 1.9, h: 0.9, fontSize: 32, bold: true, color: GOLD, valign: 'middle' });
  T(s, vs[0][2], { x: 0.95, y: 3.15, w: 5.3, h: 3.0, fontSize: 18, color: HEAD });
  for (let i = 1; i < 5; i++) {
    const y = 1.6 + (i - 1) * 1.23;
    card(s, 6.75, y, 5.98, 1.1, 'sh ' + i);
    await iconCircle(s, vs[i][0], 6.98, y + 0.18, 0.74, NAVY, GOLD);
    T(s, vs[i][1], { x: 7.95, y: y + 0.08, w: 4.6, h: 0.4, fontSize: 17, bold: true, color: HEAD });
    T(s, vs[i][2], { x: 7.95, y: y + 0.48, w: 4.6, h: 0.6, fontSize: 12.5, color: TXT });
  }

  // 8 HOW + SECURITY
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('How it works and how we protect it', { placeholder: 'title' });
  const fl = [['1', 'Customer pays', 'Starts a payment in the Etel app.'], ['2', 'Etel asks Abyssinia', 'Our server calls the Abyssinia API. The customer approves.'], ['3', 'Abyssinia confirms', 'We verify status, ETB and exact amount.'], ['4', 'Etel credits', 'Only after confirmation. No double credit.'], ['5', 'Reconcile', 'Daily match with the Abyssinia statement.']];
  for (let i = 0; i < 5; i++) {
    const x = 0.6 + i * 2.46, on = i === 3;
    card(s, x, 1.6, 2.3, 2.75, 'f ' + (i + 1), on ? EMPH : C.background2);
    s.addShape(pres.shapes.OVAL, { x: x + 0.25, y: 1.85, w: 0.6, h: 0.6, fill: { color: on ? GREEN : GOLD }, line: { width: 0, color: GOLD } });
    T(s, fl[i][0], { x: x + 0.25, y: 1.85, w: 0.6, h: 0.6, fontSize: 20, bold: true, color: DEEP, align: 'center', valign: 'middle' });
    T(s, fl[i][1], { x: x + 0.25, y: 2.55, w: 1.9, h: AM ? 0.85 : 0.45, fontSize: AM ? 13 : 17, bold: true, color: HEAD });
    T(s, fl[i][2], { x: x + 0.25, y: AM ? 3.45 : 3.05, w: 1.9, h: AM ? 0.8 : 1.0, fontSize: AM ? 11.5 : 13, color: TXT });
  }
  const sc = ['Prepared statements and escaped output', 'Random server-side sessions with idle time-out', 'Atomic money updates, unique reference per payment', 'Abyssinia keys on the server only, never in the app or the code', 'INSA security audit passed (etelride.com)'];
  sc.forEach((t, i) => {
    const y = 4.4 + i * 0.44;
    s.addShape(pres.shapes.OVAL, { x: 0.75, y: y + 0.09, w: 0.2, h: 0.2, fill: { color: GREEN }, line: { width: 0, color: GREEN } });
    T(s, t, { x: 1.15, y, w: 11, h: 0.4, fontSize: 15, color: HEAD, valign: 'middle' });
  });

  // 9 DOCUMENTS
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Mandatory documents attached', { placeholder: 'title' });
  lead(s, 'Standard documents. We will add any item on your own checklist.');
  const dc = ['INSA certificate (security audit letter)', 'TIN number certificate (0073428763)', 'Business licence: software development', 'Business licence: land transport and related services', 'Business registration (registered trade name)', 'Renewed ID of the signatory', 'Memorandum and Articles of Association', 'This business proposal'];
  for (let i = 0; i < dc.length; i++) { const t = dc[i];
    const col = i % 2, row = Math.floor(i / 2), x = 0.6 + col * 6.15, y = 2.0 + row * 1.12;
    card(s, x, y, 5.98, 0.95, 'doc ' + (i + 1), i === 7 ? EMPH : C.background2);
    s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: y + 0.22, w: 0.5, h: 0.5, fill: { color: GREEN }, line: { width: 0, color: GREEN } });
    s.addImage({ data: await icon('FaCheck', DEEP), x: x + 0.42, y: y + 0.34, w: 0.26, h: 0.26, altText: 'check' });
    T(s, t, { x: x + 1.0, y, w: 4.85, h: 0.95, fontSize: 16, color: HEAD, valign: 'middle' });
  }

  // 10 REQUEST
  s = pres.addSlide({ masterName: 'DARK' });
  s.addText('Our request and next steps', { placeholder: 'title' });
  rings(s, 10.6, 3.9, [2.55, 2.15], GOLD, 60); rings(s, 10.6, 3.9, [1.75], GREEN, 45);
  s.addImage({ path: SEAL, x: 9.1, y: 2.5, w: 3.0, h: 3.0, altText: 'Etel Group master seal' });
  const ns = ['Review our documents and proposal', 'Share the API documents, fees and test access', 'Meet us or see a live demo', 'Sign the agreement and go live'];
  ns.forEach((n, i) => {
    const y = 1.6 + i * 1.12;
    s.addShape(pres.shapes.OVAL, { x: 0.6, y, w: 0.8, h: 0.8, fill: { color: GOLD }, line: { color: GOLD, width: 0 } });
    T(s, String(i + 1), { x: 0.6, y, w: 0.8, h: 0.8, fontSize: 26, bold: true, color: DEEP, align: 'center', valign: 'middle' });
    T(s, n, { x: 1.7, y, w: 6.8, h: 0.8, fontSize: AM ? 20 : 24, color: HEAD, valign: 'middle' });
  });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 6.1, w: 7.6, h: 0.6, rectRadius: 0.3, fill: { color: GOLD }, line: { color: GOLD, width: 0 } });
  T(s, 'Contact: [Name]   |   [Phone]   |   [Email]', { x: 0.6, y: 6.1, w: 7.6, h: 0.6, fontSize: 15, bold: true, color: DEEP, align: 'center', valign: 'middle' });

  const OUT = LANG === 'am' ? 'ETEL_Abyssinia_Business_Proposal_AM.pptx' : 'ETEL_Abyssinia_Business_Proposal.pptx';
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  if (MISS.size) { console.log('MISSING:' + JSON.stringify([...MISS])); }
  console.log('built');
})().catch(e => { console.error(e); process.exit(1); });
