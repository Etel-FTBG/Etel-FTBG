<?php require_once __DIR__ . '/../includes/config.php'; ?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Panel - Etel Madeya</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Ethiopic:wght@300;400;500;600;700&family=Cormorant+Garamond:wght@500;600;700&family=Rajdhani:wght@400;500;600;700&family=Barlow+Condensed:wght@400;600;700;800;900&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="../assets/css/admin-style.css">
    <link rel="stylesheet" href="../assets/css/etel-premium.css">
    <link rel="stylesheet" href="../assets/css/admin-mainpanel.css">
    <link rel="stylesheet" href="../assets/css/madeya-pro-r2.css">
    <link rel="stylesheet" href="../assets/css/madeya-vehicles.css">
    <link rel="stylesheet" href="../assets/css/madeya-plates-r3.css">
    <link rel="stylesheet" href="../assets/css/madeya-modals.css">
    <link rel="stylesheet" href="../assets/css/madeya-settings.css">
    <link rel="stylesheet" href="../assets/css/madeya-liters.css">
    <link rel="stylesheet" href="../assets/css/madeya-alerts-r5.css">
    <link rel="stylesheet" href="../assets/css/madeya-base-r1.css?v=1">
    <link rel="stylesheet" href="../assets/css/madeya-admin-r1.css?v=1">
    <script src="../assets/js/madeya-pro-r2.js?v=3"></script>
    <link rel="icon" type="image/png" href="/EtelGroup/icons/tab-icon-96.png?v=1">
    <link rel="apple-touch-icon" href="../assets/images/madeya-apple-touch-icon.png?v=2">
</head>
<body class="mc-admin">
    <div id="app">
        <!-- Login Screen -->
        <div id="loginScreen" class="login-screen">
            <div class="login-orb login-orb-1"></div>
            <div class="login-orb login-orb-2"></div>
            <div class="login-box login-box-etelid">
                <div class="login-logo-ring">
                    <img src="../assets/img/etel-madeya-badge.webp" alt="Etel Madeya" class="login-logo">
                </div>
                <h1>Admin Panel</h1>
                <p class="login-subtitle">የኢትል ማደያ አስተዳደር ፓነል</p>
                <div class="login-badge">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l8 4v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-4z"/></svg>
                    <span>Secured by EtelID</span>
                </div>

                <form id="etelidLoginForm" onsubmit="handleEtelIDLogin(event)">
                    <div class="form-group form-group-icon">
                        <label for="etelidIdentifier">EtelID, FIN, or Phone</label>
                        <svg class="input-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg>
                        <input type="text" id="etelidIdentifier" required placeholder="EG-... or +251 9XX XXX XXX" autocomplete="username">
                    </div>
                    <div class="form-group form-group-icon">
                        <label for="etelidPassword">EtelID Password</label>
                        <svg class="input-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
                        <input type="password" id="etelidPassword" required autocomplete="current-password">
                    </div>
                    <div class="form-group form-group-icon" id="etelidCodeRow" style="display:none">
                        <label for="etelidCode">Authenticator code</label>
                        <svg class="input-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l8 4v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-4z"/></svg>
                        <input type="text" id="etelidCode" inputmode="numeric" autocomplete="one-time-code" maxlength="16" placeholder="6-digit code or backup code">
                    </div>
                    <button type="submit" class="btn-primary btn-block">Sign in with EtelID</button>
                </form>
                <div id="loginError" class="error-message" style="display:none"></div>

                <p class="login-footer-note">
                    Don't have an EtelID? <a href="/EtelId/" target="_blank" rel="noopener">Register at the EtelID portal</a>
                </p>
            </div>
        </div>

        <!-- Main Panel -->
        <div id="mainPanel" style="display:none">
            <!-- Header -->
            <header class="am-hdr">
                <div class="am-hdr-l">
                    <img src="../assets/img/etel-madeya-badge.webp" alt="Logo" class="am-hdr-logo">
                    <div>
                        <div class="am-hdr-name">Etel-Madeya Admin</div>
                        <div class="am-hdr-sub" id="adminName">Admin</div>
                    </div>
                </div>
                <div class="am-hdr-r">
                    <button type="button" id="amLang" class="am-round">አማ</button>
                    <button type="button" class="mp-theme am-round" data-keep aria-label="Dark mode"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/></svg></button>
                    <button type="button" onclick="handleLogout()" class="btn-logout am-round" aria-label="Logout"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg></button>
                </div>
            </header>

            <!-- Tab Navigation -->
            <nav class="am-tab-nav">
                <button class="am-tab active" data-tab="dashboard" onclick="showTab('dashboard')">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10"/><path d="M12 20V4"/><path d="M20 20v-7"/><path d="M2 20h20"/></svg>
                    <span data-aw="overview">Overview</span>
                </button>
                <button class="am-tab" data-tab="controllers" onclick="showTab('controllers')">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 5 18.5V20"/><circle cx="9.5" cy="8" r="3.5"/><path d="M19 20v-1.5a3.5 3.5 0 0 0-2.5-3.35"/><path d="M15 4.6a3.5 3.5 0 0 1 0 6.8"/></svg>
                    <span data-aw="stations">Stations</span>
                </button>
                <button class="am-tab" data-tab="vehicles" onclick="showTab('vehicles')">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="7" width="13" height="10" rx="1"/><path d="M14 10h4l3 3v4h-7z"/><circle cx="6" cy="19" r="1.6"/><circle cx="17.5" cy="19" r="1.6"/></svg>
                    <span>Vehicle Types</span>
                </button>
                <button class="am-tab" data-tab="station" onclick="showTab('station')">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 22V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M15 10h2a2 2 0 0 1 2 2v3a2 2 0 0 0 4 0V9l-3-3"/><path d="M3 22h12"/><rect x="6" y="8" width="6" height="4"/></svg>
                    <span>Station Console</span>
                </button>
                <button class="am-tab" data-tab="queue" onclick="showTab('queue')">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/></svg>
                    <span data-aw="queue">Queue</span>
                </button>
                <button class="am-tab" data-tab="reports" onclick="showTab('reports')">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg>
                    <span>Reports</span>
                </button>
                <button class="am-tab" data-tab="settings" onclick="showTab('settings')">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>
                    <span>Settings</span>
                </button>
                <button type="button" class="am-more" id="amMore" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg><span data-aw="more">More</span></button>
            </nav>

            <!-- Main Content -->
            <main>
                <!-- Dashboard Tab -->
                <div id="dashboardTab" class="tab-content active">
                    <div class="ov">
                        <div id="ovAlerts"></div>
                        <div class="ov-card ov-kpis" id="ovKpis"></div>
                        <div class="ov-card">
                            <div class="ov-row"><b class="ov-grow" data-aw="stations">Stations</b><button type="button" class="ov-link" onclick="showAddController()" data-aw="add">Add</button></div>
                            <div id="ovStations"></div>
                        </div>
                        <div class="ov-card"><b data-aw="week">Cars served, last 7 days</b><div class="ov-week" id="ovWeek"></div></div>
                        <details class="ov-card"><summary data-aw="fuel">Fuel estimate details</summary>
                            <div class="lit-stats">
                                <div class="lit-sc"><b id="litToday">0</b><span>Est. liters served</span></div>
                                <div class="lit-sc"><b id="litAvg">0</b><span>Avg liters / vehicle</span></div>
                                <div class="lit-sc"><b id="litQueue">0</b><span>Liters the queue needs</span></div>
                            </div>
                            <h4 class="lit-h">By station</h4><div id="litStations" class="ov-scroll"></div>
                            <h4 class="lit-h">By vehicle type</h4><div id="litTypes" class="ov-scroll"></div>
                        </details>
                        <details class="ov-card"><summary data-aw="activity">Recent activity</summary><div id="recentActivity"></div></details>
                    </div>
                </div>

                <!-- Controllers Tab -->
                <div id="controllersTab" class="tab-content">
                    <div class="am-page-hdr">
                        <h1>Controllers</h1>
                        <button onclick="showAddController()" class="am-btn"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg> Add Controller</button>
                    </div>
                    <div class="am-notice" id="ctrlNotice"></div>
                    <div class="table-container">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Username</th>
                                    <th>Full Name</th>
                                    <th>Station</th>
                                    <th>Phone</th>
                                    <th>Status</th>
                                    <th>Last Login</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody id="controllersTableBody">
                                <tr><td colspan="8" class="empty-state">Loading...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Station Console Tab: the full controller screen, for any station -->
                <div id="stationTab" class="tab-content">
                    <div class="am-page-hdr">
                        <h1>Station Console</h1>
                        <div class="am-hdr-actions">
                            <a id="stationFull" class="am-btn" href="../controller.php" target="_blank" rel="noopener" style="display:none">Open full screen</a>
                            <button id="stationClose" class="am-btn" style="display:none">Close station</button>
                        </div>
                    </div>
                    <div class="am-notice show">Work any station as its controller: register vehicles, serve the queue, move to VIP or waiting, run reports and bulk import. Everything you do is recorded against that station.</div>
                    <div id="stationPicker" class="station-grid"><p class="empty-state">Loading stations...</p></div>
                    <iframe id="stationFrame" class="station-frame" title="Station console" style="display:none"></iframe>
                </div>

                <!-- Vehicle Types Tab -->
                <div id="vehiclesTab" class="tab-content">
                    <div class="am-page-hdr">
                        <h1>Vehicle Types</h1>
                        <button onclick="showAddVehicleType()" class="am-btn"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg> Add Vehicle Type</button>
                    </div>
                    <div class="am-notice" id="vtNotice"></div>
                    <div class="table-container">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Icon</th>
                                    <th>Name (EN)</th>
                                    <th>Name (AM)</th>
                                    <th>Sort Order</th>
                                    <th>Fuel every</th>
                                    <th>Tank</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody id="vehiclesTableBody">
                                <tr><td colspan="7" class="empty-state">Loading...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Queue Monitor Tab -->
                <div id="queueTab" class="tab-content">
                    <div class="am-page-hdr">
                        <h1>Queue Monitor</h1>
                        <button onclick="loadQueueMonitor()" class="am-btn ghost"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg> Refresh</button>
                    </div>
                    <div id="queueMonitor" style="padding-top:12px;">
                        <p class="empty-state">Loading...</p>
                    </div>
                </div>

                <!-- Reports Tab -->
                <div id="reportsTab" class="tab-content">
                    <div class="am-page-hdr">
                        <h1>Reports</h1>
                        <div class="report-filters">
                            <label for="reportDate" style="display:none">Report date</label>
                            <input type="date" id="reportDate" value="<?= date('Y-m-d') ?>">
                            <button onclick="loadReports()" class="am-btn">Generate Report</button>
                        </div>
                    </div>
                    <div id="reportsContent">
                        <p class="empty-state">Select a date and click Generate Report</p>
                    </div>
                    <div class="settings-card" style="margin-top:16px">
                        <h3>Liters per vehicle type, per day, per station</h3>
                        <p class="am-note">Uses the liters recorded for each fill, or the vehicle type's tank size when none was recorded. Vehicles with no tank size are counted but shown as "unknown".</p>
                        <div class="pr-act">
                            <input type="date" id="litFrom" aria-label="From">
                            <input type="date" id="litTo" aria-label="To">
                            <select id="litStation" aria-label="Station"><option value="">All stations</option></select>
                            <button type="button" class="am-btn" onclick="loadLitersReport()">Generate</button>
                            <button type="button" class="am-btn ghost" onclick="exportLitersCsv()">Download CSV</button>
                            <button type="button" class="am-btn" onclick="openDailySummary()">Print daily summary</button>
                        </div>
                        <div id="litReport"></div>
                    </div>
                    <div class="settings-card" style="margin-top:16px">
                        <h3>Fuel deliveries vs liters served</h3>
                        <p class="am-note">Deliveries are recorded by the station controllers. Balance = delivered minus served (estimated) in the period.</p>
                        <div class="pr-act">
                            <input type="date" id="fdFrom" aria-label="From"><input type="date" id="fdTo" aria-label="To">
                            <select id="fdStation" aria-label="Station"><option value="">All stations</option></select>
                            <button type="button" class="am-btn" onclick="loadFuelDeliveries()">Show</button>
                        </div>
                        <div id="fdReport"></div>
                    </div>
                    <div class="settings-card" style="margin-top:16px">
                        <h3>Day closings</h3>
                        <p class="am-note">When a controller closes the day, that station cannot register or serve until you reopen it here.</p>
                        <div id="dayClosings"></div>
                    </div>
                </div>

                <?php include __DIR__ . '/../includes/admin_settings_tab.php'; ?>
            </main>
        </div>

        <!-- Modals -->
        <div id="modalOverlay" class="modal-overlay" style="display:none" onclick="closeModal()"></div>
        <div id="modalContainer"></div>

        <!-- Notification -->
        <div id="notification" class="notification" style="display:none"></div>
    </div>

    <script>
    const API = 'api.php';
    let currentAdmin = null;
    </script>
    <script src="../assets/js/madeya-vehicles-r4.js"></script>
    <script src="../assets/js/madeya-plates-r2.js?v=3"></script>
    <script src="../assets/js/icons.js"></script>
    <script src="../assets/js/admin-app-r14.js?v=3"></script>
    <script src="../assets/js/admin-overview-r1.js?v=1"></script>
    <script src="../assets/js/admin-sso.js?v=2"></script>
    <script src="../assets/js/admin-station-r2.js?v=2"></script>
    <script src="../assets/js/admin-alerts-r1.js?v=1"></script>
<script src="/delivery/js/etel-langs.js?v=13" data-walk-am="1" defer></script>
</body>
</html>
