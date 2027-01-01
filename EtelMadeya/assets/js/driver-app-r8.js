// ═══════════════════════════════════════════════════════════════════
// ETEL MADEYA - DRIVER INTERFACE JAVASCRIPT
// ═══════════════════════════════════════════════════════════════════

let currentLang = 'en';

// Contact details: the SAME values as the header and footer (admin Settings, handed over by index.php as window.MADEYA_SITE).
// The fallbacks equal the defaults in includes/config.php, never a placeholder number.
const SITE = Object.assign({ phone: '+251-467-34-64-41', email: 'ethelmarket@gmail.com', address: 'Addis Ababa, Ethiopia' }, window.MADEYA_SITE || {});

// ─── INITIALIZATION ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    navigate('home');
});

// ─── NAVIGATION ─────────────────────────────────────────────────────
function navigate(page) {
    if (window.madTurnStop) madTurnStop();
    if (window.madHomeStop) madHomeStop();
    if (window.madStationsStop) madStationsStop();
    document.body.classList.toggle('m-stn', page === 'stations');
    // Account is part of the page (the server writes it); the others are drawn here. Check and About keep their tab.
    const account = document.getElementById('accountPage');
    if (account) account.hidden = page !== 'account';
    document.getElementById('mainContent').hidden = page === 'account';
    document.body.classList.toggle('m-first', page === 'home');
    window.scrollTo(0, 0);

    // Update active nav link
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.dataset.page === ({ check: 'home', about: 'account' }[page] || page)) {
            link.classList.add('active');
        }
    });
    
    // Load page content
    const content = document.getElementById('mainContent');
    
    switch(page) {
        case 'home':
            content.innerHTML = getHomePage();
            break;
        case 'check':
            if (window.madLocked && madLocked()) { content.innerHTML = madLockCard(); break; }
            content.innerHTML = getCheckPage();
            if (window.plateNumeric) plateNumeric(document.getElementById('checkPlate'));
            break;
        case 'stations':
            if (window.madLocked && madLocked()) { content.innerHTML = madLockCard(); break; }
            content.innerHTML = getStationsPage();
            if (window.initStationsPage) initStationsPage();
            break;
        case 'mine':
            content.innerHTML = '<div class="container"><div id="mineRoot" class="mine-wrap"><p class="mine-empty">Loading...</p></div></div>';
            if (window.initMinePage) initMinePage();
            break;
        case 'about':
            content.innerHTML = getAboutPage();
            break;
        case 'account':
            break;
        default:
            content.innerHTML = getHomePage();
    }
    applyLang();
    if (page === 'home' && window.madHomeLoad) madHomeLoad();
}

// ─── PAGE TEMPLATES ─────────────────────────────────────────────────
function getHomePage() {
    // A signed-in driver gets their car and the stations (driver-home-r1.js).
    if (window.MAD && MAD.member !== null && window.madHomePage) return madHomePage();
    // The first visit: look without an account; EtelID is one tap away.
    return `
        <div class="m-hero mad-hero">
            <img class="mad-hero-img" src="assets/img/etel-madeya-badge.webp" width="640" height="640" alt="Etel-Madeya logo" decoding="async">
            <h1 class="page-title"><span data-t="Fuel without|ያለ ረጅም ጥበቃ">Fuel without</span><br><span data-t="the long wait|ነዳጅ">the long wait</span></h1>
            <p><span data-t="See your place, the fuel and the time.|ወረፋዎን፣ ነዳጁን እና ሰዓቱን ይመልከቱ።">See your place, the fuel and the time.</span></p>
        </div>
        <div class="m-page">
            <button type="button" class="m-btn gold" onclick="navigate('check')"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg> <span data-t="Check my place|ወረፋዬን አሳይ">Check my place</span></button>
            <button type="button" class="m-btn navy" onclick="madLogin()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.500 8 8 9 4.500-1 8-4 8-9V6z"/></svg> <span data-t="Sign in with EtelID|በኢትልአይዲ ይግቡ">Sign in with EtelID</span></button>
            <div class="m-card">
                <ol class="m-steps">
                    <li><b>1</b><span data-t="The station adds your car|ጣቢያው መኪናዎን ይመዘግባል">The station adds your car</span></li>
                    <li><b>2</b><span data-t="You see your place on your phone|ወረፋዎን በስልክዎ ያያሉ">You see your place on your phone</span></li>
                    <li><b>3</b><span data-t="Come when your turn is near|ተራዎ ሲቀርብ ይምጡ">Come when your turn is near</span></li>
                </ol>
            </div>
            <p class="m-staff"><span data-t="Station staff?|የጣቢያ ሠራተኛ ነዎት?">Station staff?</span> <a href="controller.php"><span data-t="Staff sign in|የሠራተኛ መግቢያ">Staff sign in</span></a></p>
        </div>
    `;
}

function getCheckPage() {
    return window.madCheckPage();   // search, then My turn (driver-turn-r1.js)
}

function getStationsPage() {
    return window.madStationsPage();   // map, list and one station (driver-stations-r9.js)
}

function getAboutPage() {
    return `
        <div class="container">
            <h1 class="page-title" data-t="About Etel-Madeya|ስለ ኢትል-ማደያ">About Etel-Madeya</h1>
            
            <div style="max-width: 800px; margin: 0 auto;">
                <div class="card">
                    <h2 class="card-title">Our Mission</h2>
                    <p>Etel-Madeya provides a modern, efficient queue management system for gas stations across Ethiopia. We help reduce wait times, improve fairness, and make fuel distribution more transparent.</p>
                </div>
                
                <div class="card">
                    <h2 class="card-title">Features</h2>
                    <ul style="line-height: 2;">
                        <li>Real-time queue position tracking</li>
                        <li>Fair queue management</li>
                        <li>Multiple vehicle type support</li>
                        <li>Bilingual support (English & Amharic)</li>
                    </ul>
                </div>
                
                <div class="card">
                    <h2 class="card-title">Contact Us</h2>
                    <p>${ICONS.location} ${escHtml(SITE.address)}</p>
                    <p>${ICONS.phone} ${escHtml(SITE.phone)}</p>
                    <p>${ICONS.mail} ${escHtml(SITE.email)}</p>
                </div>
            </div>
        </div>
    `;
}

// ─── LANGUAGE TOGGLE ────────────────────────────────────────────────
function toggleLang() {
    currentLang = currentLang === 'en' ? 'am' : 'en';
    document.getElementById('langBtn').textContent = currentLang === 'en' ? 'አማ' : 'Eng';
    applyLang();
}

// Write every translatable element in the chosen language (also after a page is drawn again).
function applyLang() {
    document.querySelectorAll('[data-t]').forEach(el => {
        const translations = el.dataset.t.split('|');
        el.textContent = currentLang === 'en' ? translations[0] : translations[1];
    });
    
    document.querySelectorAll('[data-t-ph]').forEach(el => {
        const translations = el.dataset.tPh.split('|');
        el.placeholder = currentLang === 'en' ? translations[0] : translations[1];
    });
}

// ─── NOTIFICATION ───────────────────────────────────────────────────
function escHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    notification.innerHTML = message;
    notification.className = `notification ${type}`;
    notification.style.display = 'block';
    
    setTimeout(() => {
        notification.style.display = 'none';
    }, 5000);
}
