// Run: node tests/styleBase.test.js (needs `npm ci`). E1: the new light and dark colours, light on a new phone, Outfit,
// and the splash, update card, update bar and offline bar in the new look.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel) {
  if (!fs.existsSync(path.join(root, rel))) return {};
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); m._compile(js, path.join(root, rel)); return m.exports;
}

// 1. Colours of the approved pictures (docs/phase2-mockups/etelapp/index.html)
const P = load('src/theme/palette.ts');
const L = P.LIGHT || {}, D = P.DARK || {};
const KEYS = ['bg', 'surface', 'surfaceAlt', 'text', 'textSecondary', 'textMuted', 'border', 'gold', 'goldStrong', 'tint', 'ok', 'okBg', 'navy', 'goldFill', 'onGold'];
const WANT_L = ['#F4F6FA', '#FFFFFF', '#F0F3F8', '#061230', '#4A5573', '#6B7591', '#E3E7EF', '#B8860B', '#8A6100', '#FDF3D3', '#0F7552', '#E5F5EE', '#061230', '#F6C22B', '#061230'];
const WANT_D = ['#0D0F14', '#161A23', '#1C212C', '#EEF1F7', '#A9B1C3', '#8F99AD', '#272D39', '#F6C22B', '#F6C22B', '#2C2715', '#4CC796', '#18302A', '#061230', '#F6C22B', '#061230'];
KEYS.forEach((k, i) => { t('light ' + k, L[k] === WANT_L[i], L[k]); t('dark ' + k, D[k] === WANT_D[i], D[k]); });
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
for (const p of [L, D]) for (const fg of ['text', 'textSecondary', 'textMuted', 'goldStrong']) for (const bg of ['bg', 'surface'])
  t(p.mode + ' ' + fg + ' can be read on ' + bg, ratio(p[fg], p[bg]) >= 4, String(ratio(p[fg], p[bg])));

// 2. A new phone starts light; a person who chose keeps their choice
const start = P.startMode || (() => undefined);
t('nothing saved: light', start(null) === 'light');
t('saved dark stays dark', start('dark') === 'dark');
t('saved light stays light', start('light') === 'light');
const theme = rd('src/theme/ThemeContext.tsx');
t('the theme provider uses that rule', /useState<ThemeMode>\(startMode\(null\)\)/.test(theme) && /setMode\(startMode\(v\)\)/.test(theme));

// 3. Outfit, only the two weights the look uses (each update is downloaded on mobile data)
const app = rd('App.tsx'); const fonts = load('src/theme/fonts.ts').font || {};
t('font names', fonts.regular === 'Outfit_400Regular' && fonts.bold === 'Outfit_700Bold');
for (const w of ['400Regular', '700Bold']) t('App.tsx loads Outfit ' + w, app.includes("from '@expo-google-fonts/outfit/" + w + "'"));
t('not the whole font family', !/from '@expo-google-fonts\/outfit'/.test(app));

// 4. The four pieces of E1
for (const f of ['IntroSplash', 'AppUpdateCard', 'UpdateBanner', 'OfflineBanner']) {
  const s = rd('src/components/' + f + '.tsx');
  t(f + ': no gradient', !/LinearGradient/.test(s));
  t(f + ': no old colours or old fonts', !/theme\/colors/.test(s));
  if (f !== 'IntroSplash') t(f + ': uses Outfit', /font\.(bold|regular)/.test(s));
  const small = (s.match(/fontSize: (\d+(\.\d+)?)/g) || []).filter((x) => Number(x.split(' ')[1]) < 13);
  t(f + ': no text under 13', small.length === 0, small.join(','));
  t(f + ': no fontWeight (a bold custom font is its own family)', !/fontWeight/.test(s));
}
const splash = rd('src/components/IntroSplash.tsx');
t('the splash is navy', /backgroundColor: p\.navy/.test(splash));
t('light status icons while the navy splash shows', /useSplashOn\(\)/.test(app) && /export function useSplashOn/.test(splash));

if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('styleBase: ' + pass + ' checks passed');
