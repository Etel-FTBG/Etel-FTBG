// Builds the Etel Madeya (fuel queue) decision deck for one city at a time (English).
//   CITY=mojo node build_madeya_city.js     (mojo | hawassa | shashemene | adama | addis)
// Only features that exist in EtelMadeya/ are described. Pilot numbers, prices and dates are [bracketed] for Etel to fill.
// Setup: npm install pptxgenjs sharp react react-dom react-icons ; run with NODE_PATH=$PWD/node_modules
const pptxgen = require('pptxgenjs');
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const sharp = require('sharp');
const fa = require('react-icons/fa');

const CITIES = {
  mojo: { name: 'Mojo', admin: 'Mojo City Administration', stations: '3 to 5', scope: '3 to 5 representative stations',
    why: [['FaTruck', 'A freight crossroads', 'Mojo sits on the Addis Ababa to Djibouti corridor, so trucks, buses and long-haul vehicles all fuel here.'],
          ['FaCompress', 'A compact city', 'A pilot at 3 to 5 stations can cover a large share of daily demand and show results fast.'],
          ['FaBalanceScale', 'Fairness is visible', 'Many different vehicle types share the same stations, so clear queue rules matter.']],
    start: 'Start at 3 to 5 stations on the main road, with one city sponsor and one focal team.' },
  hawassa: { name: 'Hawassa', admin: 'Hawassa City Administration', stations: '5 to 8', scope: 'the existing pilot stations plus 3 to 5 more',
    why: [['FaHome', 'Built here', 'Madeya was built in Hawassa and piloted with the city\'s own technical staff at several stations.'],
          ['FaCity', 'A growing regional capital', 'Capital of Sidama Region, with an industrial park, a busy lake-side centre and a growing fleet of vehicles.'],
          ['FaRoute', 'A model for the region', 'A proven Hawassa rollout gives other cities of the region a ready example.']],
    start: 'Confirm the pilot results, then extend from the pilot stations to 5 to 8 stations the office selects.' },
  shashemene: { name: 'Shashemene', admin: 'Shashemene City Administration', stations: '3 to 5', scope: '3 to 5 representative stations',
    why: [['FaRoad', 'A major crossroads', 'Routes to the south and west meet here, so through-traffic and local traffic share the same stations.'],
          ['FaBus', 'Many vehicle types', 'Bajaj, minibuses, trucks and private cars all need fair, visible queues.'],
          ['FaStore', 'A busy trading town', 'Long queues disturb trade and traffic; a clear system helps both drivers and shopkeepers.']],
    start: 'Start at 3 to 5 stations near the main junction, with trained controllers and one city sponsor.' },
  adama: { name: 'Adama', admin: 'Adama City Administration', stations: '5 to 8', scope: '5 to 8 representative stations',
    why: [['FaIndustry', 'A trade and industry hub', 'Adama is a major city on the Addis Ababa to Djibouti corridor with heavy truck and bus traffic.'],
          ['FaTruck', 'Large vehicle fleets', 'Vehicle-type queues and clear priority rules help fleets and private drivers share fuel fairly.'],
          ['FaProjectDiagram', 'A strong second step', 'A working Adama pilot links Mojo and Addis Ababa on the same corridor.']],
    start: 'Start at 5 to 8 stations across two or three busy areas, with a city sponsor and a focal team.' },
  addis: { name: 'Addis Ababa', admin: 'Addis Ababa City Administration', stations: '5', scope: '5 stations in one sub-city',
    why: [['FaCity', 'The largest demand', 'The capital has the heaviest fuel demand and the most visible queues in the country.'],
          ['FaThLarge', 'Start with one sub-city', 'A first pilot in one sub-city keeps the test small and the learning clear before the city scales.'],
          ['FaChartBar', 'One comparable picture', 'A dashboard that compares stations helps the city govern with evidence, not complaints.']],
    start: 'Start at 5 stations in one sub-city chosen by the city, then review before extending to other sub-cities.' },
};
const key = (process.env.CITY || 'mojo').toLowerCase();
const CITY = CITIES[key]; if (!CITY) throw new Error('Unknown CITY ' + key);
const IS_HAWASSA = key === 'hawassa';

const NAVY = '12337A', DEEP = '061230', GOLD = 'F6C22B', BLUE = '2F7DF0', ICE = 'C9D8FF', MUTED = '9FB3E6', GREEN = '22C27A';
const TXT = 'DCE6FF', HEAD = 'FFFFFF', BLUEL = '5AA2FF', GLASS = '12337A', EMPH = '071A45';
const RING = [GOLD, '5AA2FF', GREEN]; let ringN = 0;
const HF = 'Cambria', BFNT = 'Calibri';
const pres = new pptxgen(); pres.layout = 'LAYOUT_WIDE';
pres.title = 'Etel Madeya - ' + CITY.name; pres.author = 'Etel Family Technology and Business Group'; pres.company = pres.author;
const FOOT = 'Etel Family Technology and Business Group  |  Madeya for ' + CITY.name;
pres.defineSlideMaster({ title: 'COVER', background: { path: 'bg_cover.jpg' }, objects: [] });
['CONTENT', 'DARK'].forEach(n => pres.defineSlideMaster({ title: n, background: { path: n === 'CONTENT' ? 'bg_content.jpg' : 'bg_close.jpg' },
  objects: [
    { rect: { x: 0.6, y: 1.27, w: 0.9, h: 0.04, fill: { color: GOLD } } }, { rect: { x: 1.55, y: 1.27, w: 0.4, h: 0.04, fill: { color: BLUEL } } }, { rect: { x: 2.0, y: 1.27, w: 0.2, h: 0.04, fill: { color: GREEN } } },
    { image: { path: 'logo-etel_hd.png', x: 0.6, y: 6.95, w: 0.34, h: 0.34 } },
    { text: { text: FOOT, options: { x: 1.05, y: 6.95, w: 7, h: 0.34, fontSize: 10, color: MUTED, valign: 'middle', fontFace: BFNT } } }],
  slideNumber: { x: 12.0, y: 6.95, w: 0.73, h: 0.34, fontSize: 10, color: MUTED, align: 'right' } }));

async function icon(name, hex, size = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(fa[name] || fa.FaCircle, { color: '#' + hex, size: String(size) }));
  return 'image/png;base64,' + (await sharp(Buffer.from(svg)).png().toBuffer()).toString('base64');
}
const shadow = () => ({ type: 'outer', color: '000000', blur: 14, offset: 4, angle: 90, opacity: 0.35 });
function card(s, x, y, w, h, emph) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: emph ? { color: EMPH } : { color: GLASS, transparency: 62 }, line: emph ? { color: GOLD, width: 1.75 } : { color: ICE, width: 0.75, transparency: 78 }, shadow: shadow() });
  if (!emph) s.addShape(pres.shapes.RECTANGLE, { x: x + 0.2, y, w: 0.7, h: 0.045, fill: { color: RING[(ringN++) % 3] }, line: { width: 0, color: GOLD } });
}
async function iconCircle(s, name, x, y, d) {
  const rc = RING[(ringN++) % 3];
  s.addShape(pres.shapes.OVAL, { x: x - 0.06, y: y - 0.06, w: d + 0.12, h: d + 0.12, fill: { color: rc, transparency: 100 }, line: { color: rc, width: 1.25, transparency: 30 } });
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: NAVY }, line: { color: NAVY, width: 0 } });
  const p = d * 0.5; s.addImage({ data: await icon(name, GOLD), x: x + (d - p) / 2, y: y + (d - p) / 2, w: p, h: p, altText: name.replace('Fa', '') + ' icon' });
}
function rings(s, cx, cy, radii, hex, tr) { radii.forEach((r, i) => s.addShape(pres.shapes.OVAL, { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r, fill: { color: hex, transparency: 100 }, line: { color: hex, width: 1.25, transparency: tr + i * 6 } })); }
function T(s, text, o) { s.addText(text, Object.assign({ isTextBox: true, margin: 0, valign: 'top', fontFace: BFNT }, o)); }
function title(s, kicker, text) {
  T(s, kicker, { x: 0.6, y: 0.28, w: 9, h: 0.3, fontSize: 12, bold: true, color: GOLD, charSpacing: 3 });
  T(s, text, { x: 0.6, y: 0.55, w: 12.13, h: 0.7, fontSize: 30, bold: true, color: HEAD, fontFace: HF, valign: 'middle' });
}
const lead = (s, t, y = 1.45) => T(s, t, { x: 0.6, y, w: 12.13, h: 0.6, fontSize: 17, color: TXT });
const notes = (s, t) => s.addNotes(t);

(async () => {
  // 1 COVER
  let s = pres.addSlide({ masterName: 'COVER' });
  rings(s, 10.2, 3.75, [3.0, 2.6], GOLD, 55); rings(s, 10.2, 3.75, [2.2], GREEN, 40);
  s.addShape(pres.shapes.OVAL, { x: 8.2, y: 1.75, w: 4.0, h: 4.0, fill: { color: DEEP }, line: { color: GOLD, width: 2 } });
  s.addImage({ path: 'logo-etel_hd.png', x: 8.45, y: 2.0, w: 3.5, h: 3.5, altText: 'Etel logo' });
  T(s, 'MADEYA GAS QUEUE SYSTEM  |  DECISION BRIEF', { x: 0.9, y: 1.55, w: 7.2, h: 0.4, fontSize: 14, color: GOLD, bold: true, charSpacing: 3 });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.9, y: 1.98, w: 1.1, h: 0.05, fill: { color: GOLD }, line: { width: 0, color: GOLD } });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.05, y: 1.98, w: 0.55, h: 0.05, fill: { color: BLUEL }, line: { width: 0, color: BLUEL } });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.65, y: 1.98, w: 0.28, h: 0.05, fill: { color: GREEN }, line: { width: 0, color: GREEN } });
  T(s, 'A fairer, more visible fuel queue for ' + CITY.name, { x: 0.9, y: 2.25, w: 7.0, h: 2.1, fontSize: 40, bold: true, color: HEAD, fontFace: HF, valign: 'top' });
  T(s, 'A controlled pilot for a service people can see, trust and use.', { x: 0.9, y: 4.45, w: 6.8, h: 0.9, fontSize: 20, color: ICE });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.9, y: 5.75, w: 6.2, h: 0.5, rectRadius: 0.25, fill: { color: GOLD }, line: { color: GOLD, width: 0 } });
  T(s, 'Prepared for: ' + CITY.admin + '   |   [Date]', { x: 0.9, y: 5.75, w: 6.2, h: 0.5, fontSize: 14, bold: true, color: DEEP, align: 'center', valign: 'middle' });
  T(s, 'Prepared by Etel Family Technology and Business Group, Hawassa', { x: 0.9, y: 6.5, w: 7, h: 0.35, fontSize: 12, color: MUTED });
  notes(s, 'Open with the one-line ask: approve a measured pilot, not a citywide leap.');

  // 2 DECISION
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'THE DECISION', 'Approve a measured pilot, then expand on evidence');
  lead(s, 'We ask for five things. None commits ' + CITY.name + ' to a citywide rollout.');
  const asks = [['FaCheckCircle', 'Approve a controlled pilot', 'A defined test, not a commitment to citywide rollout.'], ['FaUserTie', 'Name a city sponsor and focal team', 'One accountable owner across operations, data and stations.'], ['FaGasPump', 'Select ' + CITY.scope, 'Different sizes and demand patterns, with trained controllers.'], ['FaRuler', 'Agree the baseline, KPIs and data rules', 'Measure first; define access, retention and escalation.'], ['FaDoorOpen', 'Set a formal gate before expansion', 'No scale-up without pilot evidence and a signed review.']];
  for (let i = 0; i < 5; i++) { const y = 2.15 + i * 0.9; card(s, 0.6, y, 12.13, 0.78); await iconCircle(s, asks[i][0], 0.85, y + 0.12, 0.54); T(s, asks[i][1], { x: 1.7, y: y + 0.08, w: 5.2, h: 0.62, fontSize: 17, bold: true, color: HEAD, valign: 'middle' }); T(s, asks[i][2], { x: 7.0, y: y + 0.08, w: 5.5, h: 0.62, fontSize: 14, color: TXT, valign: 'middle' }); }

  // 3 PROBLEM
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'THE PUBLIC PROBLEM', 'The queue is a public-service experience');
  lead(s, 'Fuel is subsidised and limited, so how the queue is run matters to every driver and to the city.');
  const pr = [['FaEyeSlash', 'Waiting blind', 'Drivers cannot see their place or when service will come.'], ['FaExchangeAlt', 'Disputed priority', 'Paper rules make queue-jumping hard to resolve fairly.'], ['FaUsers', 'No shared view', 'Drivers, stations and the city lack one current picture.'], ['FaFileAlt', 'Weak records', 'Manual logs limit planning, audit and dispute review.']];
  for (let i = 0; i < 4; i++) { const x = 0.6 + i * 3.06; card(s, x, 2.3, 2.9, 3.4); await iconCircle(s, pr[i][0], x + 0.3, 2.6, 0.8); T(s, pr[i][1], { x: x + 0.3, y: 3.65, w: 2.4, h: 0.5, fontSize: 19, bold: true, color: HEAD }); T(s, pr[i][2], { x: x + 0.3, y: 4.2, w: 2.4, h: 1.3, fontSize: 14, color: TXT }); }
  T(s, 'Repeat refuelling is also hard to spot by eye, which weakens fairness and the subsidy itself.', { x: 0.6, y: 6.0, w: 12.13, h: 0.5, fontSize: 15, italic: true, color: ICE });

  // 4 JOURNEY
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'THE MADEYA SOLUTION', 'One simple journey, from registration to oversight');
  lead(s, 'Controller-led registration stays. The difference is what everyone can see.');
  const st = [['FaKeyboard', 'Register', 'At the station', 'Controller enters the plate and vehicle category.'], ['FaTicketAlt', 'Assign', 'In the system', 'System issues a token and queue position.'], ['FaMobileAlt', 'Check', 'On any phone', 'Driver sees current position without waiting on site.'], ['FaCheckDouble', 'Complete', 'At service', 'Controller closes service or records the exception.'], ['FaChartLine', 'Oversee', 'At city level', 'City reviews comparable station records.']];
  for (let i = 0; i < 5; i++) { const x = 0.6 + i * 2.46; card(s, x, 2.25, 2.3, 3.0); await iconCircle(s, st[i][0], x + 0.25, 2.55, 0.7); T(s, String(i + 1).padStart(2, '0') + '  ' + st[i][1].toUpperCase(), { x: x + 0.25, y: 3.4, w: 1.9, h: 0.35, fontSize: 14, bold: true, color: GOLD }); T(s, st[i][2], { x: x + 0.25, y: 3.75, w: 1.9, h: 0.3, fontSize: 12, color: BLUEL, bold: true }); T(s, st[i][3], { x: x + 0.25, y: 4.1, w: 1.9, h: 1.0, fontSize: 13, color: TXT }); }
  card(s, 0.6, 5.5, 5.95, 1.0, true); T(s, 'Human control. Controllers remain accountable for every queue action.', { x: 0.85, y: 5.6, w: 5.5, h: 0.8, fontSize: 16, bold: true, color: HEAD, valign: 'middle' });
  card(s, 6.78, 5.5, 5.95, 1.0, true); T(s, 'Public clarity. The portal shows position; it does not replace registration.', { x: 7.03, y: 5.6, w: 5.5, h: 0.8, fontSize: 16, bold: true, color: HEAD, valign: 'middle' });

  // 5 WHAT IS BUILT
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'WHAT IS ALREADY BUILT', 'Three portals, one record');
  lead(s, 'The system is working today. These features are in the live code, not on a wish list.');
  const pt = [['FaCar', 'Driver portal', ['Check queue position by plate number', 'See station and fuel status', 'Sign in with EtelID; see fuel history', 'Works on any phone, installs like an app']], ['FaUserCog', 'Station controller', ['Register vehicles one by one or by bulk import', 'Serve, move or remove from the queue', 'Record fuel delivered and fuel available', 'Close the day with one action']], ['FaLandmark', 'City and admin view', ['All stations and queues on one screen', 'Daily and trend reports, litres and deliveries', 'Plate registry with change log and undo', 'Open or close stations; fuel alerts']]];
  for (let i = 0; i < 3; i++) { const x = 0.6 + i * 4.1; card(s, x, 2.25, 3.95, 4.2); await iconCircle(s, pt[i][0], x + 0.3, 2.5, 0.75); T(s, pt[i][1], { x: x + 1.2, y: 2.55, w: 2.6, h: 0.65, fontSize: 19, bold: true, color: HEAD, valign: 'middle' }); T(s, pt[i][2].map(t => ({ text: t, options: { bullet: { code: '2022' }, breakLine: true, paraSpaceAfter: 8 } })), { x: x + 0.3, y: 3.5, w: 3.4, h: 2.8, fontSize: 14, color: TXT }); }

  // 6 VALUE
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'WHO BENEFITS', 'Value for drivers, stations and the city');
  lead(s, 'A better queue is easier to understand, and harder to dispute.');
  const vl = [['FaCar', 'DRIVERS', 'See where you stand', 'Check position remotely, not only at the station.'], ['FaUserCog', 'CONTROLLERS', 'Run one clear queue', 'One record from registration to service.'], ['FaGasPump', 'STATIONS', 'See demand and delays', 'Spot busy hours, delays and staffing needs.'], ['FaLandmark', 'CITY', 'Govern with evidence', 'Compare stations and resolve disputes with records.']];
  for (let i = 0; i < 4; i++) { const x = 0.6 + i * 3.06; card(s, x, 2.3, 2.9, 3.3); await iconCircle(s, vl[i][0], x + 0.3, 2.58, 0.75); T(s, vl[i][1], { x: x + 0.3, y: 3.5, w: 2.4, h: 0.3, fontSize: 12, bold: true, color: GOLD, charSpacing: 2 }); T(s, vl[i][2], { x: x + 0.3, y: 3.85, w: 2.4, h: 0.7, fontSize: 19, bold: true, color: HEAD }); T(s, vl[i][3], { x: x + 0.3, y: 4.6, w: 2.4, h: 0.9, fontSize: 14, color: TXT }); }
  T(s, 'No quantified savings are claimed before a ' + CITY.name + ' baseline is measured.', { x: 0.6, y: 5.95, w: 12.13, h: 0.4, fontSize: 14, italic: true, color: ICE });

  // 7 WHY CITY
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'WHY ' + CITY.name.toUpperCase(), 'Why Madeya fits ' + CITY.name);
  lead(s, 'The system is the same everywhere. These are the reasons a ' + CITY.name + ' pilot makes sense.');
  for (let i = 0; i < 3; i++) { const x = 0.6 + i * 4.1; card(s, x, 2.2, 3.95, 2.9); await iconCircle(s, CITY.why[i][0], x + 0.3, 2.45, 0.7); T(s, CITY.why[i][1], { x: x + 0.3, y: 3.35, w: 3.4, h: 0.45, fontSize: 19, bold: true, color: HEAD }); T(s, CITY.why[i][2], { x: x + 0.3, y: 3.85, w: 3.4, h: 1.2, fontSize: 14, color: TXT }); }
  card(s, 0.6, 5.35, 12.13, 1.15, true); T(s, [{ text: 'Where to start:  ', options: { bold: true, color: GOLD } }, { text: CITY.start, options: { color: HEAD } }], { x: 0.9, y: 5.45, w: 11.5, h: 0.95, fontSize: 17, valign: 'middle' });

  // 8 EVIDENCE
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'EVIDENCE', IS_HAWASSA ? 'What the Hawassa pilot shows' : 'What the Hawassa pilot shows, and what we will measure here');
  lead(s, IS_HAWASSA ? 'Filled only from real pilot data and from station staff confirmation. [Etel to complete before the meeting.]' : 'Madeya was piloted in Hawassa with the city\'s technical staff. [Etel to add the real results.] ' + CITY.name + ' will get its own baseline.');
  const ev = [['Stations and dates', '[number, names, from ... to ...]'], ['Vehicles registered and served', '[number]'], ['Repeat refuelling attempts detected', '[number]'], ['Average wait before and after', '[minutes, and how measured]'], ['Disputes recorded before and after', '[number]'], ['Staff and driver comments', '[short quotes, with permission]']];
  for (let i = 0; i < 6; i++) { const c = i % 2, r = Math.floor(i / 2); const x = 0.6 + c * 6.15, y = 2.3 + r * 1.35; card(s, x, y, 5.95, 1.15); T(s, ev[i][0], { x: x + 0.3, y: y + 0.12, w: 5.3, h: 0.4, fontSize: 15, bold: true, color: GOLD }); T(s, ev[i][1], { x: x + 0.3, y: y + 0.55, w: 5.3, h: 0.5, fontSize: 16, color: HEAD }); }

  // 9 PLAN
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'PILOT-TO-CITY PLAN', 'Start small. Learn fast. Expand on evidence.');
  lead(s, 'A six-month cycle with two decision gates. Station numbers are proposals for ' + CITY.name + ': ' + CITY.stations + ' in the pilot.');
  const ph = [['0', 'MOBILIZE', 'Weeks 1 to 2', 'Charter, baseline and station shortlist.'], ['1', 'PILOT', 'Months 1 to 2', CITY.scope.replace(/^./, c => c.toUpperCase()) + '; train, test and measure.'], ['2', 'EXPAND', 'Months 3 to 4', 'Add stations only after Gate 1.'], ['3', 'OPTIMIZE', 'Months 5 to 6', 'Review demand, disputes and support.'], ['4', 'SCALE', 'Month 7 onward', 'City decides with documented evidence.']];
  s.addShape(pres.shapes.RECTANGLE, { x: 0.9, y: 2.72, w: 11.5, h: 0.04, fill: { color: BLUEL, transparency: 50 }, line: { width: 0, color: BLUEL } });
  for (let i = 0; i < 5; i++) { const x = 0.6 + i * 2.46; s.addShape(pres.shapes.OVAL, { x: x + 0.15, y: 2.45, w: 0.6, h: 0.6, fill: { color: i === 1 ? GOLD : NAVY }, line: { color: GOLD, width: 1.5 } }); T(s, ph[i][0], { x: x + 0.15, y: 2.45, w: 0.6, h: 0.6, fontSize: 18, bold: true, color: i === 1 ? DEEP : GOLD, align: 'center', valign: 'middle' }); card(s, x, 3.3, 2.3, 1.9); T(s, ph[i][1], { x: x + 0.2, y: 3.42, w: 1.9, h: 0.3, fontSize: 14, bold: true, color: GOLD, charSpacing: 2 }); T(s, ph[i][2], { x: x + 0.2, y: 3.75, w: 1.9, h: 0.3, fontSize: 12, bold: true, color: BLUEL }); T(s, ph[i][3], { x: x + 0.2, y: 4.1, w: 1.9, h: 1.0, fontSize: 13, color: TXT }); }
  card(s, 0.6, 5.5, 5.95, 1.1, true); T(s, [{ text: 'GATE 1, before expansion\n', options: { bold: true, color: GOLD } }, { text: 'Pilot evidence, no unresolved high-risk issue, agreed data controls.', options: { color: HEAD } }], { x: 0.85, y: 5.58, w: 5.5, h: 0.95, fontSize: 15, valign: 'middle' });
  card(s, 6.78, 5.5, 5.95, 1.1, true); T(s, [{ text: 'GATE 2, before scale\n', options: { bold: true, color: GOLD } }, { text: 'Coverage, reliability and support capacity meet approved thresholds.', options: { color: HEAD } }], { x: 7.03, y: 5.58, w: 5.5, h: 0.95, fontSize: 15, valign: 'middle' });

  // 10 KPIs
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'MEASUREMENT', 'Measure outcomes before declaring success');
  lead(s, 'Proposed thresholds, not current results. Agree definitions and a two-week baseline first.');
  const kp = [['95%+', 'Service completion', 'of registered vehicles closed with a final status'], ['98%+', 'Data completeness', 'of required pilot reporting fields present'], ['0', 'High-severity incidents', 'confirmed security, privacy or misuse events']];
  for (let i = 0; i < 3; i++) { const x = 0.6 + i * 4.1; card(s, x, 2.3, 3.95, 2.6, true); T(s, kp[i][0], { x: x + 0.3, y: 2.45, w: 3.4, h: 1.1, fontSize: 56, bold: true, color: GOLD, fontFace: HF }); T(s, kp[i][1], { x: x + 0.3, y: 3.6, w: 3.4, h: 0.4, fontSize: 17, bold: true, color: HEAD }); T(s, kp[i][2], { x: x + 0.3, y: 4.05, w: 3.4, h: 0.75, fontSize: 14, color: TXT }); }
  T(s, [{ text: 'Also track:  ', options: { bold: true, color: GOLD } }, { text: 'queue-to-service time, successful position checks, repeat-refuel flags, dispute rate, availability, and driver and controller feedback.', options: { color: HEAD } }], { x: 0.6, y: 5.3, w: 12.13, h: 0.9, fontSize: 16 });

  // 11 GOVERNANCE
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'GOVERNANCE AND TRUST', 'Trust is designed into the operating model');
  lead(s, 'Clear owners, visible rules and evidence for every action.');
  const gv = [['FaLandmark', 'CITY', 'Owns policy and data', 'Approves stations, rules and access.'], ['FaGasPump', 'STATION', 'Owns the queue', 'Registers and closes each vehicle.'], ['FaCogs', 'ETEL', 'Runs the platform', 'Maintains service, security and support.']];
  for (let i = 0; i < 3; i++) { const y = 2.2 + i * 1.4; card(s, 0.6, y, 5.6, 1.2); await iconCircle(s, gv[i][0], 0.85, y + 0.28, 0.64); T(s, gv[i][1], { x: 1.75, y: y + 0.15, w: 4.3, h: 0.3, fontSize: 12, bold: true, color: GOLD, charSpacing: 2 }); T(s, gv[i][2], { x: 1.75, y: y + 0.45, w: 4.3, h: 0.35, fontSize: 18, bold: true, color: HEAD }); T(s, gv[i][3], { x: 1.75, y: y + 0.82, w: 4.3, h: 0.3, fontSize: 13, color: TXT }); }
  card(s, 6.5, 2.2, 6.23, 4.0, true); T(s, 'REQUIRED SAFEGUARDS', { x: 6.8, y: 2.35, w: 5.6, h: 0.35, fontSize: 13, bold: true, color: GOLD, charSpacing: 2 });
  T(s, ['Role-based access on every protected action; a controller sees only their own station', 'Audit logs for queue and priority changes; plate registry changes can be reviewed and undone', 'Minimum data, retention and correction rules agreed in writing', 'Outage fallback and trained controllers at every station', 'Authorized security review before scale [add INSA status and date]'].map(t => ({ text: t, options: { bullet: { code: '2713' }, breakLine: true, paraSpaceAfter: 9 } })), { x: 6.8, y: 2.8, w: 5.7, h: 3.3, fontSize: 14, color: HEAD });
  T(s, 'Every safeguard is a launch condition, not an aspiration.', { x: 0.6, y: 6.4, w: 12.13, h: 0.4, fontSize: 14, italic: true, color: ICE });

  // 12 RECOMMENDATIONS
  s = pres.addSlide({ masterName: 'DARK' }); title(s, 'RECOMMENDATIONS', 'Five moves that make Madeya loved, not merely launched');
  const rc = [['FaHandPointer', 'Make it effortless', 'Plain signs in Amharic and English at every pump, one screen to check status. Add Afan Oromo signs where the city wants them [planned].'], ['FaBalanceScale', 'Make it fair', 'Publish the priority tiers and the odd and even plate rules before Day 1; the administrator can change them as a setting.'], ['FaLifeRing', 'Make it reliable', 'Name a support contact, test the paper fallback, and hold a short daily check-in. Close the day in the system every evening.'], ['FaUserShield', 'Make it trusted', 'Collect minimum data, give drivers a correction path and a visible complaint route.'], ['FaClipboardCheck', 'Make it accountable', 'Review one dashboard weekly, use fuel alerts for low stock, and publish what changed.']];
  for (let i = 0; i < 5; i++) { const y = 1.55 + i * 1.04; card(s, 0.6, y, 12.13, 0.92); await iconCircle(s, rc[i][0], 0.85, y + 0.17, 0.58); T(s, String(i + 1).padStart(2, '0') + '  ' + rc[i][1], { x: 1.75, y: y + 0.1, w: 3.2, h: 0.72, fontSize: 17, bold: true, color: GOLD, valign: 'middle' }); T(s, rc[i][2], { x: 5.0, y: y + 0.08, w: 7.5, h: 0.76, fontSize: 13.5, color: HEAD, valign: 'middle' }); }

  // 13 COST
  s = pres.addSlide({ masterName: 'CONTENT' }); title(s, 'COST AND MODEL', 'A free supervised pilot, then the city chooses');
  lead(s, 'No price is stated because none has been agreed. Prices are decided with ' + CITY.name + ' after the pilot gate.');
  const co = [['A', 'City licence', 'The city pays one licence for the stations it selects.'], ['B', 'Station subscription', 'Each station pays a small monthly fee.'], ['C', 'Support only', 'Free to stations and the city; Etel earns from support and training.']];
  for (let i = 0; i < 3; i++) { const x = 0.6 + i * 4.1; card(s, x, 2.3, 3.95, 3.0, i === 0); T(s, co[i][0], { x: x + 0.3, y: 2.45, w: 1, h: 0.9, fontSize: 44, bold: true, color: GOLD, fontFace: HF }); T(s, co[i][1], { x: x + 0.3, y: 3.4, w: 3.4, h: 0.45, fontSize: 19, bold: true, color: HEAD }); T(s, co[i][2], { x: x + 0.3, y: 3.9, w: 3.4, h: 0.8, fontSize: 14, color: TXT }); T(s, 'Price: [to be agreed]', { x: x + 0.3, y: 4.75, w: 3.4, h: 0.35, fontSize: 13, bold: true, color: BLUEL }); }
  T(s, 'Itemised pilot budget (training, support, hosting, signage) to be set out in the charter: [Etel to complete].', { x: 0.6, y: 5.65, w: 12.13, h: 0.6, fontSize: 15, italic: true, color: ICE });

  // 14 RESOLUTION
  s = pres.addSlide({ masterName: 'DARK' }); title(s, 'THE RESOLUTION', 'Approve the pilot. Keep the gate.');
  T(s, 'Authorize a staged ' + CITY.name + ' pilot at ' + CITY.scope + ', with a two-week baseline, agreed data controls and a formal review before wider rollout.', { x: 0.6, y: 1.5, w: 12.13, h: 1.0, fontSize: 22, color: HEAD, fontFace: HF });
  const ac = [['FaUserTie', 'Name a city sponsor and focal team'], ['FaGasPump', 'Select ' + CITY.scope], ['FaRuler', 'Agree baseline, KPIs and data rules'], ['FaFileSignature', 'Sign the charter and itemised budget']];
  for (let i = 0; i < 4; i++) { const x = 0.6 + i * 3.06; card(s, x, 2.9, 2.9, 1.9); await iconCircle(s, ac[i][0], x + 0.3, 3.15, 0.65); T(s, ac[i][1], { x: x + 0.3, y: 3.95, w: 2.4, h: 0.8, fontSize: 15, bold: true, color: HEAD }); }
  card(s, 0.6, 5.1, 12.13, 0.7, true); T(s, 'Gate: pilot evidence + no unresolved high-risk issue.', { x: 0.9, y: 5.1, w: 11.5, h: 0.7, fontSize: 17, bold: true, color: GOLD, valign: 'middle' });
  T(s, 'Contact: Dagmawi Dikasso Aydiko   |   0924445206 / 0966734664   |   Dagmawidikasso16@gmail.com', { x: 0.6, y: 6.1, w: 12.13, h: 0.4, fontSize: 15, color: ICE });

  await pres.writeFile({ fileName: process.env.OUT || ('ETEL_Madeya_' + CITY.name.replace(/ /g, '_') + '_Proposal.pptx') });
})();
