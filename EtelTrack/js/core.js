/* ETEL TRACK - core: API, language, theme, helpers. One global: TRK */
(function () {
  var TRK = window.TRK = { v: 1, user: null, token: null, views: {}, cur: null };
  var API = 'api/boot.php';

  /* ---------- language (Amharic is a FIRST DRAFT: needs a native reader) ---------- */
  var AM = {
    'Live map': 'ቀጥታ ካርታ', 'Alerts': 'ማንቂያዎች', 'Zones': 'ዞኖች', 'Replay': 'የጉዞ ታሪክ', 'Reports': 'ሪፖርቶች',
    'Vehicles': 'ተሽከርካሪዎች', 'Team': 'ቡድን', 'Audit log': 'የእንቅስቃሴ መዝገብ', 'Sign in': 'ግባ', 'Sign out': 'ውጣ',
    'Email': 'ኢሜይል', 'Password': 'የይለፍ ቃል', 'Moving': 'በእንቅስቃሴ ላይ', 'Idle': 'ቆሟል (ሞተር በርቷል)', 'Parked': 'ቆሟል',
    'Offline': 'ግንኙነት የለም', 'Total': 'ጠቅላላ', 'Open alerts': 'ክፍት ማንቂያዎች', 'Search plate or name': 'ሰሌዳ ወይም ስም ፈልግ',
    'Speed': 'ፍጥነት', 'Driver': 'ሹፌር', 'Battery': 'ባትሪ', 'Last update': 'የመጨረሻ ዝማኔ', 'Distance': 'ርቀት',
    'Max speed': 'ከፍተኛ ፍጥነት', 'Acknowledge': 'አይቻለሁ', 'Acknowledge all': 'ሁሉንም አይቻለሁ', 'Save': 'አስቀምጥ',
    'Cancel': 'ተው', 'Delete': 'ሰርዝ', 'Edit': 'አስተካክል', 'Add vehicle': 'ተሽከርካሪ ጨምር', 'Load': 'አሳይ',
    'Export CSV': 'CSV አውጣ', 'Print': 'አትም', 'Today': 'ዛሬ', 'Yesterday': 'ትናንት', 'Last 7 days': 'ያለፉት 7 ቀናት',
    'Fit all': 'ሁሉንም አሳይ', 'Follow': 'ተከተል', 'Plate': 'ሰሌዳ', 'Agency': 'መስሪያ ቤት', 'Role': 'ሚና', 'Name': 'ስም',
    'Stops': 'ማቆሚያዎች', 'Drivers': 'ሹፌሮች', 'Add driver': 'ሹፌር ጨምር', 'Documents': 'ሰነዶች', 'Profile': 'መገለጫ', 'Licence': 'መንጃ ፈቃድ', 'Sign in with EtelID': 'በኢተል መታወቂያ ግባ', 'Sign in with email': 'በኢሜይል ግባ', 'Moving time': 'የእንቅስቃሴ ጊዜ', 'Notifications': 'ማሳወቂያዎች', 'Language': 'ቋንቋ', 'Theme': 'ገጽታ', 'Map': 'ካርታ', 'Satellite': 'ሳተላይት',
    'Fleet': 'መኪኖች', 'Manage': 'አስተዳደር', 'More': 'ተጨማሪ', 'Manage vehicles': 'ተሽከርካሪዎችን አስተዳድር', 'My alerts': 'የእኔ ማንቂያዎች', 'My security': 'የእኔ ደህንነት',
    'Integrations': 'ግንኙነቶች', 'Install app': 'መተግበሪያውን ጫን', 'Light': 'ብርሃን', 'Dark': 'ጨለማ', 'active': 'ንቁ', 'Off': 'ጠፍቷል', 'On': 'በርቷል', 'Two-step login': 'ባለ ሁለት ደረጃ መግቢያ',
    'No signal yet': 'እስካሁን ምልክት የለም', 'Engine on': 'ሞተር በርቷል', 'Emergency': 'ድንገተኛ', 'Emergency button pressed': 'የድንገተኛ ቁልፍ ተጭኗል', 'All': 'ሁሉም', 'limit': 'ገደብ',
    'trips': 'ጉዞዎች', 'score': 'ነጥብ', 'Fastest today': 'ዛሬ ከፍተኛ ፍጥነት', 'No driver': 'ሹፌር የለም', 'Licence OK': 'መንጃ ፈቃድ ደህና', 'Licence ends soon': 'መንጃ ፈቃዱ ሊያበቃ ነው', 'Licence ended': 'መንጃ ፈቃዱ አብቅቷል', 'No licence date': 'የፈቃድ ቀን አልተመዘገበም',
    'Papers OK': 'ሰነዶች ደህና', 'A paper ends soon': 'አንድ ሰነድ ሊያበቃ ነው', 'A paper has ended': 'አንድ ሰነድ አብቅቷል', 'Call driver': 'ለሹፌሩ ደውል', 'Following': 'በመከተል ላይ', 'Share': 'አጋራ', 'Details': 'ዝርዝር',
    'Recent alerts': 'የቅርብ ማንቂያዎች', 'vehicles close together': 'ተሽከርካሪዎች በቅርበት', 'Show list': 'ዝርዝሩን አሳይ', 'Hide list': 'ዝርዝሩን ደብቅ', 'Back': 'ተመለስ', 'Close': 'ዝጋ',
    'Plate, name or driver': 'ሰሌዳ፣ ስም ወይም ሹፌር', 'min': 'ደቂቃ', 'h': 'ሰዓት', 'd': 'ቀን', 'Nothing found.': 'ምንም አልተገኘም።', 'Add a vehicle': 'ተሽከርካሪ ጨምር',
    'now': 'አሁን', 's': 'ሰከንድ', 'Button pressed': 'ቁልፉ የተጫነው ከ', 'ago': 'በፊት', 'I am handling it': 'እኔ እየያዝኩት ነው', 'An officer or administrator must take it.': 'መኮንን ወይም አስተዳዳሪ መያዝ አለበት።', 'Open on map': 'በካርታ ክፈት', 'Near it now': 'አሁን በአቅራቢያው',
    'Sound is off: the browser needs one touch first.': 'ድምፅ ጠፍቷል፦ መጀመሪያ ገጹን አንዴ መንካት ያስፈልጋል።', 'Turn on sound': 'ድምፅ አብራ', 'Sound again': 'ድምፅ እንደገና', 'Stop the sound here': 'እዚህ ድምፁን አጥፋ', 'Make small': 'አሳንስ', 'EMERGENCY': 'ድንገተኛ', 'Open': 'ክፍት', 'emergencies are open': 'ድንገተኛ ጥሪዎች ክፍት ናቸው',
    'You are handling it.': 'እርስዎ እየያዙት ነው።', 'is already handling it.': 'ቀድሞ እየያዘው ነው።', 'is handling the emergency.': 'ድንገተኛውን እየያዘ ነው።', 'Place not known, so we cannot tell who is near.': 'ቦታው ስለማይታወቅ ማን እንደሚቀርብ ማወቅ አይቻልም።', 'No other vehicle is sending its place now.': 'አሁን ሌላ ተሽከርካሪ ቦታውን እየላከ አይደለም።', 'Call': 'ደውል',
    'Kind': 'ዓይነት', 'All kinds': 'ሁሉም ዓይነቶች', 'Mark all as seen': 'ሁሉንም እንደታዩ ምልክት አድርግ', 'Mark as seen': 'ታይቷል በል', 'Mark every open alert as seen? Emergencies stay open.': 'ሁሉም ክፍት ማንቂያዎች እንደታዩ ይደረጉ? ድንገተኛዎች ክፍት ይቆያሉ።', 'alerts marked as seen': 'ማንቂያዎች እንደታዩ ተደርገዋል',
    'waiting for an answer': 'መልስ በመጠበቅ ላይ', 'Older alerts are not shown here.': 'የቆዩ ማንቂያዎች እዚህ አይታዩም።', 'No other open alerts.': 'ሌላ ክፍት ማንቂያ የለም።', 'No alerts.': 'ማንቂያ የለም።', 'times': 'ጊዜ', 'handled by': 'የያዘው', 'seen by': 'ያየው',
    'Speeding': 'ከፍጥነት በላይ', 'Offline': 'ግንኙነት የለም', 'Back online': 'ግንኙነት ተመለሰ', 'Low battery': 'ባትሪ አነስተኛ', 'Entered zone': 'ዞን ገባ', 'Left zone': 'ከዞን ወጣ', 'Service': 'አገልግሎት (ሰርቪስ)', 'Paper': 'ሰነድ', 'Fuel drop': 'ነዳጅ ቀነሰ', 'Power cut': 'ኃይል ተቋረጠ', 'Temperature': 'ሙቀት', 'Door opened': 'በር ተከፈተ',
    'Choose a vehicle': 'ተሽከርካሪ ይምረጡ', 'Choose a vehicle to see its trips.': 'ጉዞዎቹን ለማየት ተሽከርካሪ ይምረጡ።', 'Play': 'አጫውት', 'Pause': 'አቁም', 'Position': 'ቦታ', 'Playing speed': 'የማጫወቻ ፍጥነት', 'Which day': 'የትኛው ቀን', 'Older, or a time of day': 'የቆየ ቀን ወይም ሰዓት', 'From': 'ከ', 'To': 'እስከ', 'to': 'እስከ', 'Show': 'አሳይ', 'Loading...': 'በመጫን ላይ...', 'trip': 'ጉዞ', 'no trips': 'ጉዞ የለም',
    'still driving': 'አሁንም እየነዳ ነው', 'Only the newest 200 trips are listed.': 'የቅርብ 200 ጉዞዎች ብቻ ተዘርዝረዋል።', 'No GPS points in this time.': 'በዚህ ጊዜ የጂፒኤስ ነጥብ የለም።', 'Start': 'መነሻ', 'End': 'መድረሻ', 'Stop': 'ማቆሚያ', 'Alerts in this time': 'በዚህ ጊዜ የነበሩ ማንቂያዎች', 'Vehicle': 'ተሽከርካሪ',
    'Sunday': 'እሑድ', 'Monday': 'ሰኞ', 'Tuesday': 'ማክሰኞ', 'Wednesday': 'ረቡዕ', 'Thursday': 'ሐሙስ', 'Friday': 'ዓርብ', 'Saturday': 'ቅዳሜ',
    'Engine started': 'ሞተር ተነሳ', 'Engine stopped': 'ሞተር ጠፋ', 'Out of its area': 'ከተፈቀደለት ቦታ ውጭ', 'Back in its area': 'ወደ ተፈቀደለት ቦታ ተመለሰ',
    'If it does not come back': 'ካልተመለሰ', 'No more warnings': 'ሌላ ማስጠንቀቂያ የለም', 'Warn again after': 'እንደገና አስጠንቅቅ፦ ከ', 'minutes': 'ደቂቃ በኋላ', 'Then a loud alarm after the same time again.': 'ከዚያም ተመሳሳይ ጊዜ ካለፈ በኋላ ከፍተኛ ማንቂያ።', 'Warns again after': 'እንደገና የሚያስጠነቅቀው ከ',
    'Engine alarm': 'የሞተር ማንቂያ', 'Alarm when the engine starts or stops': 'ሞተር ሲነሳ ወይም ሲጠፋ ማንቂያ', 'Off': 'ጠፍቷል', 'Always': 'ሁልጊዜ', 'Only between two hours': 'በሁለት ሰዓታት መካከል ብቻ', 'From hour': 'ከሰዓት', 'To hour': 'እስከ ሰዓት', 'Only for a tracker connected to the ignition wire. Without the wire no engine alarm comes.': 'ከማስነሻ ሽቦ ጋር ለተገናኘ መከታተያ ብቻ። ያለ ሽቦ የሞተር ማንቂያ አይመጣም።',
    'Outside for longer than allowed': 'ከተፈቀደው በላይ ውጭ ቆይቷል', 'Alarm': 'ማንቂያ', 'OUT OF AREA': 'ከቦታ ውጭ', 'alarms are open': 'ማንቂያዎች ክፍት ናቸው', 'is handling it.': 'እየያዘው ነው።', 'is back in its area.': 'ወደ ቦታው ተመልሷል።',
    '30 days': '30 ቀናት', 'Choose dates': 'ቀን ይምረጡ', 'Download PDF': 'PDF አውርድ', 'Excel (CSV)': 'Excel (CSV)', 'At most 31 days.': 'ቢበዛ 31 ቀናት።', 'The first day must be before the last day.': 'የመጀመሪያው ቀን ከመጨረሻው በፊት መሆን አለበት።', 'Working...': 'በመሥራት ላይ...',
    'today': 'ዛሬ', 'yesterday': 'ትናንት', 'in the last 7 days': 'ባለፉት 7 ቀናት', 'in the last 30 days': 'ባለፉት 30 ቀናት', 'No vehicles yet.': 'እስካሁን ተሽከርካሪ የለም።', 'No GPS data': 'የጂፒኤስ መረጃ የለም', 'of': 'ከ', 'vehicles sent data.': 'ተሽከርካሪዎች መረጃ ልከዋል።', 'About the same as the week before.': 'ከቀደመው ሳምንት ጋር ተመሳሳይ ነው።',
    'vehicle needs attention.': 'ተሽከርካሪ ትኩረት ይፈልጋል።', 'vehicles need attention.': 'ተሽከርካሪዎች ትኩረት ይፈልጋሉ።', 'Nothing is marked for attention.': 'ትኩረት የሚፈልግ ነገር አልተመዘገበም።', 'driving': 'መንዳት', 'too fast': 'ከፍጥነት በላይ', 'Too fast': 'ከፍጥነት በላይ',
    'Kilometres each day': 'በየቀኑ ኪሎ ሜትር', 'no data': 'መረጃ የለም', '– means no GPS data that day.': '– ማለት በዚያ ቀን የጂፒኤስ መረጃ የለም።', 'An empty place: no GPS data that day.': 'ባዶ ቦታ፦ በዚያ ቀን የጂፒኤስ መረጃ የለም።', 'Sun': 'እሑ', 'Mon': 'ሰኞ', 'Tue': 'ማክ', 'Wed': 'ረቡ', 'Thu': 'ሐሙ', 'Fri': 'ዓር', 'Sat': 'ቅዳ',
    'Needs attention': 'ትኩረት የሚፈልግ', 'No ended papers, due service or speeding is recorded.': 'ያበቃ ሰነድ፣ የደረሰ ሰርቪስ ወይም ፍጥነት ጥሰት አልተመዘገበም።', 'Show all': 'ሁሉንም አሳይ', 'ended': 'አብቅቷል ከ', 'days ago': 'ቀናት በፊት', 'ends in': 'የሚያበቃው ከ', 'days': 'ቀናት', 'Driver licence': 'መንጃ ፈቃድ', 'time': 'ጊዜ', 'due': 'ጊዜው ደርሷል', 'in': 'በ',
    'Insurance': 'ኢንሹራንስ', 'Registration': 'ምዝገባ', 'Inspection': 'ምርመራ (ቦሎ)', 'Road tax': 'የመንገድ ግብር', 'Permit': 'ፈቃድ', 'Very good': 'በጣም ጥሩ', 'Good': 'ጥሩ', 'Fair': 'መካከለኛ', 'Take care': 'ጥንቃቄ', 'Not enough driving': 'በቂ መንዳት የለም', 'Driving': 'አነዳድ', 'Fastest': 'ከፍተኛ ፍጥነት',
    'No connection': 'ግንኙነት የለም', 'This page could not be loaded. Check the internet and try again.': 'ይህ ገጽ ሊጫን አልቻለም። ኢንተርኔቱን አይተው እንደገና ይሞክሩ።', 'Try again': 'እንደገና ሞክር',
    'DEMO: these vehicles are simulated.': 'ማሳያ፦ እነዚህ ተሽከርካሪዎች የተመሰሉ ናቸው።', 'No vehicles here yet.': 'እስካሁን ተሽከርካሪ የለም።', 'never': 'ፈጽሞ',
    'Messages: not being sent': 'መልዕክቶች፦ እየተላኩ አይደለም', 'Messages: some are failing': 'መልዕክቶች፦ አንዳንዶቹ አልተላኩም', 'Messages: job running': 'መልዕክቶች፦ ስራው እየሠራ ነው',
    'No backup for 36 hours': 'ለ36 ሰዓታት ምትኬ የለም', 'Backup': 'ምትኬ',
    'System check': 'የስርዓት ምርመራ', 'Every-minute job: last run': 'በየደቂቃው የሚሠራው ስራ፦ መጨረሻ የሠራበት', 'Last good backup': 'መጨረሻ የተሳካ ምትኬ',
    'No run recorded yet': 'እስካሁን አልተመዘገበም', 'No backup yet': 'እስካሁን ምትኬ የለም', 'Problem': 'ችግር አለ', 'OK': 'ደህና',
    'The every-minute job is not running. Alerts by Telegram and email are not being sent.': 'በየደቂቃው የሚሠራው ስራ እየሠራ አይደለም። የቴሌግራም እና የኢሜይል ማንቂያዎች እየተላኩ አይደሉም።',
    'No good backup in the last 36 hours.': 'ባለፉት 36 ሰዓታት የተሳካ ምትኬ የለም።',
    'Which vehicles': 'ለየትኞቹ ተሽከርካሪዎች', 'Nothing ticked means every vehicle.': 'ምንም ካልተመረጠ ሁሉንም ተሽከርካሪዎች ያካትታል።', 'All vehicles': 'ሁሉም ተሽከርካሪዎች', 'Only': 'ብቻ',
    'Car': 'መኪና', 'Bus': 'አውቶብስ', 'Truck': 'የጭነት መኪና', 'Ambulance': 'አምቡላንስ', 'Motorbike': 'ሞተር ሳይክል', 'Other': 'ሌላ',
    'setup.html is still on the server. Delete it in cPanel File Manager.': 'setup.html አሁንም በሰርቨሩ ላይ አለ። በ cPanel File Manager ይሰርዙት።'
  };
  var lang = localStorage.getItem('trk_lang') || 'en';
  TRK.t = function (s) { return (lang === 'am' && AM[s]) ? AM[s] : s; };
  TRK.lang = function () { return lang; };
  TRK.setLang = function (l) { lang = l; localStorage.setItem('trk_lang', l); location.reload(); };

  /* ---------- theme (light is the default in every Etel system) ---------- */
  var theme = localStorage.getItem('trk_theme') || 'light';
  document.documentElement.setAttribute('data-theme', theme);
  TRK.theme = function () { return theme; };
  TRK.toggleTheme = function () {
    theme = theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('trk_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    if (TRK.onTheme) { TRK.onTheme(theme); }
  };

  /* ---------- small helpers ---------- */
  TRK.esc = function (s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  TRK.$ = function (sel, root) { return (root || document).querySelector(sel); };
  TRK.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  TRK.ago = function (ts) {
    var t = TRK.t;
    if (!ts) { return t('never'); }
    var s = Math.max(0, Math.floor(Date.now() / 1000) - ts);
    var ago = function (n, unit) { return lang === 'am' ? 'ከ' + n + ' ' + t(unit) + ' በፊት' : n + ' ' + unit + ' ago'; };
    if (s < 10) { return t('now'); }
    if (s < 60) { return ago(s, 's'); }
    if (s < 3600) { return ago(Math.floor(s / 60), 'min'); }
    if (s < 86400) { return ago(Math.floor(s / 3600), 'h'); }
    return ago(Math.floor(s / 86400), 'd');
  };
  TRK.pad = function (n) { return (n < 10 ? '0' : '') + n; };
  TRK.hm = function (ts) { var d = new Date(ts * 1000); return TRK.pad(d.getHours()) + ':' + TRK.pad(d.getMinutes()); };
  TRK.hms = function (ts) { var d = new Date(ts * 1000); return TRK.hm(ts) + ':' + TRK.pad(d.getSeconds()); };
  TRK.dt = function (ts) {
    var d = new Date(ts * 1000);
    return d.getFullYear() + '-' + TRK.pad(d.getMonth() + 1) + '-' + TRK.pad(d.getDate()) + ' ' + TRK.hm(ts);
  };
  TRK.dur = function (sec) {
    sec = Math.round(sec);
    if (sec < 60) { return sec + ' s'; }
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h > 0 ? h + ' h ' + TRK.pad(m) + ' min' : m + ' min';
  };
  TRK.num = function (n, d) { return Number(n).toLocaleString('en-US', { maximumFractionDigits: d === undefined ? 0 : d, minimumFractionDigits: d === undefined ? 0 : d }); };
  TRK.localInput = function (ts) {
    var d = new Date(ts * 1000);
    return d.getFullYear() + '-' + TRK.pad(d.getMonth() + 1) + '-' + TRK.pad(d.getDate()) + 'T' + TRK.pad(d.getHours()) + ':' + TRK.pad(d.getMinutes());
  };
  TRK.fromInput = function (v) { return v ? Math.floor(new Date(v).getTime() / 1000) : 0; };
  TRK.dayStart = function (offsetDays) {
    var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (offsetDays || 0));
    return Math.floor(d.getTime() / 1000);
  };
  TRK.can = function (role) {
    var lv = { viewer: 1, officer: 2, admin: 3 };
    return TRK.user && lv[TRK.user.role] >= lv[role];
  };
  TRK.STATUS = {
    moving: { label: 'Moving', color: '#0F7552', text: 'var(--green)' }, idle: { label: 'Engine on', color: '#C98A00', text: 'var(--amber)' },
    parked: { label: 'Parked', color: '#1E4FA8', text: 'var(--blue)' }, offline: { label: 'Offline', color: '#7A8296', text: 'var(--muted)' },
    never: { label: 'No signal yet', color: '#8A94A6', text: 'var(--muted)' }
  };
  TRK.ALERT = {
    speed: { label: 'Speeding', icon: 'gauge' }, sos: { label: 'Emergency', icon: 'sos' }, offline: { label: 'Offline', icon: 'off' },
    online: { label: 'Back online', icon: 'on' }, battery: { label: 'Low battery', icon: 'battery' },
    geo_enter: { label: 'Entered zone', icon: 'zone' }, geo_exit: { label: 'Left zone', icon: 'zone' },
    maint: { label: 'Service', icon: 'list' }, paper: { label: 'Paper', icon: 'shield' },
    engine_on: { label: 'Engine started', icon: 'car' }, engine_off: { label: 'Engine stopped', icon: 'car' },
    breach: { label: 'Out of its area', icon: 'zone' }, breach_back: { label: 'Back in its area', icon: 'zone' },
    fuel: { label: 'Fuel drop', icon: 'gauge' }, power: { label: 'Power cut', icon: 'battery' }, temp: { label: 'Temperature', icon: 'gauge' }, door: { label: 'Door opened', icon: 'shield' }
  };

  /* ---------- icons (24px line icons) ---------- */
  var P = {
    live: '<circle cx="12" cy="10" r="3"/><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    zone: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="2.5"/>',
    replay: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    chart: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-8"/><path d="M22 20H2"/>',
    truck: '<path d="M1 6h13v10H1z"/><path d="M14 9h4l4 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14.5c2.5.7 4 2.6 4 5.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M18 6L6 18M6 6l12 12"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    play: '<path d="M7 4l13 8-13 8z"/>', pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z"/>',
    layers: '<path d="M12 2l10 5-10 5L2 7z"/><path d="M2 12l10 5 10-5"/><path d="M2 17l10 5 10-5"/>',
    battery: '<rect x="2" y="7" width="16" height="10" rx="2"/><path d="M22 11v2"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    gauge: '<path d="M12 14l4-4"/><path d="M3.3 17a10 10 0 1 1 17.4 0"/>',
    sos: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
    off: '<path d="M2 2l20 20"/><path d="M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5-2.6M19 12.9a10 10 0 0 0-2.2-1.7M12 20h.01"/>',
    on: '<path d="M5 12.9a10 10 0 0 1 14 0M8.5 16.4a5 5 0 0 1 7 0M12 20h.01"/>',
    shield: '<path d="M12 2l8 3v6c0 5-3.5 9.2-8 11-4.5-1.8-8-6-8-11V5z"/><path d="M9 12l2 2 4-4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    car: '<path d="M5 17H3v-5l2-6h14l2 6v5h-2M9 17h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>', chev: '<path d="M9 6l6 6-6 6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>', check: '<path d="M20 6L9 17l-5-5"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'
  };
  TRK.icon = function (n, cls) {
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || '') + '</svg>';
  };

  /* ---------- API ---------- */
  TRK.api = function (action, data) {
    var h = { 'Content-Type': 'application/json' };
    if (TRK.token) { h['X-Track-Token'] = TRK.token; }
    return fetch(API + '?action=' + action, { method: 'POST', headers: h, body: JSON.stringify(data || {}) })
      .then(function (r) {
        return r.json().catch(function () { return { success: false, message: 'Bad answer from server' }; })
          .then(function (j) { j._status = r.status; return j; });
      })
      .then(function (j) {
        if (j.must_2fa && j._status === 403 && TRK.user) { TRK.user.must_2fa = true; if (location.hash !== '#/security') { location.hash = '#/security'; } }
        if (j._status === 401 && action !== 'login' && action !== 'login_etelid' && action !== 'login_totp' && TRK.token) { TRK.signedOut('Your session ended. Please sign in again.'); }
        return j;
      })
      .catch(function () { return { success: false, message: 'No connection to the server', _status: 0 }; });
  };

  /* ---------- toasts and dialogs ---------- */
  TRK.toast = function (msg, kind) {
    var box = TRK.$('#toasts'); if (!box) { return; }
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = '<span>' + TRK.esc(msg) + '</span>';
    box.appendChild(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 300); }, kind === 'crit' ? 9000 : 4500);
  };

  TRK.modal = function (title, html, opts) {
    opts = opts || {};
    TRK.closeModal();
    var m = document.createElement('div');
    m.id = 'modal'; m.className = 'modal-bg';
    m.innerHTML = '<div class="modal ' + (opts.cls || '') + '" role="dialog" aria-modal="true" aria-label="' + TRK.esc(title) + '">' +
      '<div class="modal-h"><h3>' + TRK.esc(title) + '</h3><button class="icon-btn" data-close aria-label="Close">' + TRK.icon('x') + '</button></div>' +
      '<div class="modal-b">' + html + '</div></div>';
    document.body.appendChild(m);
    m.addEventListener('mousedown', function (e) { if (e.target === m) { TRK.closeModal(); } });
    TRK.$('[data-close]', m).onclick = TRK.closeModal;
    var f = TRK.$('input,select,textarea', m); if (f && !opts.noFocus) { f.focus(); }
    return m;
  };
  TRK.closeModal = function () { var m = TRK.$('#modal'); if (m) { m.remove(); } };
  TRK.confirm = function (msg, okLabel, cb) {
    var m = TRK.modal('Please confirm', '<p class="pad-b">' + TRK.esc(msg) + '</p><div class="row end gap"><button class="btn ghost" data-close2>Cancel</button><button class="btn danger" id="cf-ok">' + TRK.esc(okLabel || 'Yes') + '</button></div>', { noFocus: true });
    TRK.$('[data-close2]', m).onclick = TRK.closeModal;
    TRK.$('#cf-ok', m).onclick = function () { TRK.closeModal(); cb(); };
  };

  /* ---------- small sound for emergency alerts ---------- */
  TRK.beep = function () {
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) { return; }
      var c = new C(), o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.08;
      o.connect(g); g.connect(c.destination); o.start(); setTimeout(function () { o.stop(); c.close(); }, 350);
    } catch (e) { }
  };

  TRK.signedOut = function (msg) { /* replaced by app.js */ location.reload(); };
})();
