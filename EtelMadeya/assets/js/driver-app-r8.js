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
    // Update active nav link
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.dataset.page === page) {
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
        default:
            content.innerHTML = getHomePage();
    }
}

// ─── PAGE TEMPLATES ─────────────────────────────────────────────────
function getHomePage() {
    return `
        <div class="container">
            <div class="mad-hero">
                <div class="mad-hero-stage">
                    <span class="mad-hero-ring" aria-hidden="true"><i style="--a:0deg"></i><i style="--a:60deg"></i><i style="--a:120deg"></i><i style="--a:180deg"></i><i style="--a:240deg"></i><i style="--a:300deg"></i></span>
                    <img class="mad-hero-img" src="assets/img/etel-madeya-badge.webp" width="640" height="640" alt="Etel Madeya logo: the blue E mark with a location pin and fuel pump, ETEL and Madeya inside a gold ring" decoding="async">
                </div>
            </div>
            <h1 class="page-title" data-t="Welcome to Etel Madeya|እንኳን ወደ ኢትል ማደያ በደህና መጡ">Welcome to Etel Madeya</h1>
            <p class="page-subtitle" data-t="Modern Gas Station Queue Management|ዘመናዊ የነዳጅ ወረፋ አስተዳደር">Modern Gas Station Queue Management</p>
            
            <div style="max-width: 800px; margin: 0 auto;">
                <div class="card">
                    <h2 class="card-title" data-t="Quick Actions|ፈጣን እርምጃዎች">Quick Actions</h2>
                    <div style="display: grid; grid-template-columns: 1fr; gap: 20px;">
                        <button onclick="navigate('check')" class="btn btn-primary btn-block">
                            ${ICONS.search} <span data-t="Check Position|ቦታ ፈልግ">Check Position</span>
                        </button>
                    </div>
                </div>
                
                <div class="card">
                    <h2 class="card-title" data-t="How It Works|እንዴት እንደሚሰራ">How It Works</h2>
                    <ol style="line-height: 2;">
                        <li data-t="Controller registers your vehicle|ተቆጣጣሪው ተሽከርካሪዎን ያስመዝግባል">Controller registers your vehicle</li>
                        <li data-t="You receive your queue position|የወረፋ ቦታዎን ይቀበላሉ">You receive your queue position</li>
                        <li data-t="Check your position anytime|ቦታዎን በማንኛውም ጊዜ ያረጋግጡ">Check your position anytime</li>
                    </ol>
                </div>
                
                <div class="card">
                    <h2 class="card-title" data-t="Important Notice|አስፈላጊ ማስታወቂያ">Important Notice</h2>
                    <p style="color: var(--gold); line-height: 1.8;">
                        <strong data-t="Registration is done by station controllers only.|ምዝገባ በጣቢያ ተቆጣጣሪዎች ብቻ ይከናወናል።">Registration is done by station controllers only.</strong><br>
                        <span data-t="Please visit the station to register your vehicle.|እባክዎ ተሽከርካሪዎን ለመመዝገብ ጣቢያውን ይጎብኙ።">Please visit the station to register your vehicle.</span><br>
                        <span data-t="Once registered, you can check your position here anytime.|አንዴ ከተመዘገቡ በኋላ ቦታዎን በማንኛውም ጊዜ እዚህ ማረጋገጥ ይችላሉ።">Once registered, you can check your position here anytime.</span>
                    </p>
                </div>
            </div>
        </div>
    `;
}

function getCheckPage() {
    return `
        <div class="container">
            <h1 class="page-title" data-t="Check Your Position|ቦታዎን ያረጋግጡ">Check Your Position</h1>
            <p class="page-subtitle" data-t="Enter your plate number to see your queue position|የታርጋ ቁጥርዎን ያስገቡ">Enter your plate number to see your queue position</p>
            
            <div style="max-width: 600px; margin: 0 auto;">
                <div class="card">
                    <form onsubmit="checkPosition(event)">
                        <div class="form-group">
                            <label for="checkPlate" data-t="Plate Number|የታርጋ ቁጥር">Plate Number</label>
                            <input type="text" id="checkPlate" class="form-control" placeholder="06369" inputmode="numeric" pattern="[0-9]*" maxlength="10" required>
                        </div>
                        <button type="submit" class="btn btn-primary btn-block">
                            ${ICONS.search} <span data-t="Check Position|ቦታ ፈልግ">Check Position</span>
                        </button>
                    </form>
                </div>
                
                <div id="positionResult"></div>
                <div class="card" style="text-align:center">
                    <p style="margin-bottom:10px" data-t="Find an open station near you|ከእርስዎ አቅራቢያ የተከፈተ ማደያ ያግኙ">Find an open station near you</p>
                    <button type="button" class="btn btn-primary btn-block" onclick="navigate('stations')">🗺️ <span data-t="Live map: open stations and cars waiting|ቀጥታ ካርታ">Live map: open stations and cars waiting</span></button>
                </div>
            </div>
        </div>
    `;
}

function getStationsPage() {
    return `
        <div class="container stn-wrap">
            <h1 class="page-title" data-t="Live Stations|ቀጥታ ማደያዎች">Live Stations</h1>
            <p class="page-subtitle" data-t="See which stations are open today, how many cars are waiting, and navigate to them|ዛሬ የተከፈቱ ማደያዎችን እና ወረፋ ይመልከቱ">See which stations are open today, how many cars are waiting, and navigate to them</p>
            <div class="stn-region"><label for="stnRegion" data-t="Region|ክልል / ከተማ">Region</label><select id="stnRegion" onchange="stnRegionPick(this.value)"><option value="">All regions</option></select></div>
            <div id="stnSummary" class="stn-bar">Loading...</div>
            <div id="stnMapWrap" class="stn-mapwrap">
                <div id="stnMap" class="stn-map"></div>
                <div id="stnNavTop" class="stn-navtop" style="display:none"></div>
                <div id="stnNavBot" class="stn-navbot" style="display:none"></div>
            </div>
            <div id="stnRoute" class="stn-route" style="display:none"></div>
            <div id="stnGrid" class="stn-grid"></div>
        </div>
    `;
}

function getAboutPage() {
    return `
        <div class="container">
            <h1 class="page-title" data-t="About Etel Madeya|ስለ ኢትል ማደያ">About Etel Madeya</h1>
            
            <div style="max-width: 800px; margin: 0 auto;">
                <div class="card">
                    <h2 class="card-title">Our Mission</h2>
                    <p>Etel Madeya provides a modern, efficient queue management system for gas stations across Ethiopia. We help reduce wait times, improve fairness, and make fuel distribution more transparent.</p>
                </div>
                
                <div class="card">
                    <h2 class="card-title">Features</h2>
                    <ul style="line-height: 2;">
                        <li>✅ Real-time queue position tracking</li>
                        <li>✅ Fair queue management</li>
                        <li>✅ Multiple vehicle type support</li>
                        <li>✅ Bilingual support (English & Amharic)</li>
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
    document.getElementById('langBtn').textContent = currentLang === 'en' ? '🇪🇹 አማ' : '🇬🇧 Eng';
    
    // Update all translatable elements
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
