<?php require_once __DIR__ . '/includes/config.php'; ?>
<?php
/* Embedded inside the admin Station Console iframe (same origin): allow framing by this site only. */
if ( isset( $_GET['embed'] ) && ! headers_sent() ) {
    header_remove( 'X-Frame-Options' );
    header( 'X-Frame-Options: SAMEORIGIN' );
    header( "Content-Security-Policy: frame-ancestors 'self'" );
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Controller Panel - Etel Madeya</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Ethiopic:wght@300;400;500;600;700&family=Cormorant+Garamond:wght@500;600;700&family=Rajdhani:wght@400;500;600;700&family=Barlow+Condensed:wght@400;600;700;800;900&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="assets/css/controller-style.css">
    <link rel="stylesheet" href="assets/css/etel-premium.css">
    <link rel="stylesheet" href="assets/css/controller-mainpanel.css">
    <link rel="stylesheet" href="assets/css/madeya-pro-r2.css">
    <link rel="stylesheet" href="assets/css/madeya-vehicles.css">
    <link rel="stylesheet" href="assets/css/madeya-plates-r3.css">
    <link rel="stylesheet" href="assets/css/madeya-limits.css">
    <link rel="stylesheet" href="assets/css/madeya-liters.css">
    <link rel="stylesheet" href="assets/css/madeya-alerts-r5.css">
    <link rel="stylesheet" href="assets/css/madeya-confirm-r1.css?v=2">
    <link rel="stylesheet" href="assets/css/madeya-staff-r1.css?v=1">
    <link rel="stylesheet" href="assets/css/madeya-base-r1.css?v=1">
    <script src="assets/js/madeya-pro-r2.js?v=3"></script>
    <link rel="icon" type="image/png" href="/EtelGroup/icons/tab-icon-96.png?v=1">
    <link rel="apple-touch-icon" href="assets/images/madeya-apple-touch-icon.png?v=2">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"></script>
</head>
<body class="mc-app<?= isset($_GET['embed']) ? ' mc-embed' : '' ?>">
    <div id="app">
        <!-- Login Screen -->
        <div id="loginScreen" class="login-screen">
            <div class="login-orb login-orb-1"></div>
            <div class="login-orb login-orb-2"></div>
            <div class="login-box login-box-etelid">
                <div class="login-logo-ring">
                    <img src="assets/img/etel-madeya-badge.webp" alt="Etel Madeya" class="login-logo">
                </div>
                <h1>Controller Panel</h1>
                <p class="login-subtitle">የኢትል ማደያ የቁጥጥር ፓነል</p>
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
            <header class="mc-hdr">
                <div class="mc-hdr-l">
                    <img src="assets/img/etel-madeya-badge.webp" alt="Logo" class="mc-hdr-logo">
                    <div>
                        <div class="mc-hdr-name" id="stationName">Gas Station</div>
                        <div class="mc-hdr-station" id="controllerName">Controller</div>
                    </div>
                </div>
                <div class="mc-hdr-r">
                    <span class="st-chip" id="stDay" hidden></span>
                    <button type="button" id="stLang" class="st-round">አማ</button>
                    <button type="button" class="mp-theme st-round" data-keep aria-label="Dark mode"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/></svg></button>
                    <button type="button" onclick="handleLogout()" class="btn-logout st-round" aria-label="Logout"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg></button>
                </div>
            </header>
            <p class="st-banner" id="stBanner" role="status" hidden></p>

            <!-- Now: the next car -->
            <div id="tab-now" class="mc-tab-panel active"></div>

            <!-- Queue: normal, VIP and waiting lists -->
            <div id="tab-queue" class="mc-tab-panel"></div>

            <!-- Fuel and end of day -->
            <div id="tab-fuel" class="mc-tab-panel">
                <div class="lit-strip" id="litStrip" style="display:none"></div>
                <div class="fuel-card2" id="fuelCard" style="display:none"></div>
                <div class="fuel-card2 day-card" id="dayCard" style="display:none"></div>
            </div>

            <!-- Tab: Register Vehicle + Active Queue -->
            <div id="tab-register" class="mc-tab-panel">
                <div class="st-back"><button type="button" class="st-round" onclick="mcSwitchTab('now')" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button><b>Add a car</b></div>
                <div class="mc-body">
                    <!-- Register panel -->
                    <div class="pnl">
                        <div class="pnl-h"><h3>Register Vehicle</h3><span class="rg-rule" id="regRule"></span></div>
                        <div class="pnl-b rg-form">
                            <div class="rg-step"><span class="rg-n">1</span> Plate category</div>
                            <div class="pcats" id="regCats"></div>

                            <div class="rg-step"><span class="rg-n">2</span> Region</div>
                            <div class="pregs" id="regRegs"></div>

                            <div class="rg-step"><span class="rg-n">3</span> Plate number <small>(numbers only)</small></div>
                            <div class="plate-wrap">
                                <input type="text" id="regPlate" class="mc-plate-inp" placeholder="06369" maxlength="10" inputmode="numeric" pattern="[0-9]*" autocomplete="off">
                                <div class="pc tl"></div><div class="pc tr"></div><div class="pc bl"></div><div class="pc br"></div>
                            </div>
                            <div class="parity-hint" id="regParHint">&nbsp;</div>

                            <div class="rg-step"><span class="rg-n">4</span> Vehicle type</div>
                            <div id="vtypeGrid" class="vtypes"><!-- filled by JS --></div>

                            <div class="rg-step"><span class="rg-n">5</span> Driver details <small>(optional)</small></div>
                            <div class="rg-two">
                                <div class="mc-field">
                                    <label for="regDriverName">Driver name</label>
                                    <input type="text" id="regDriverName" placeholder="Full name" autocomplete="off">
                                </div>
                                <div class="mc-field">
                                    <label for="regDriverPhone">Driver phone</label>
                                    <input type="tel" id="regDriverPhone" placeholder="09XXXXXXXX" inputmode="tel" autocomplete="off">
                                </div>
                            </div>

                            <div class="rg-sum" id="regSummary"><span class="rg-sum-empty">Enter a plate and choose a vehicle type</span></div>
                            <div class="rg-actions">
                                <button type="button" class="rg-clear" onclick="clearRegForm()">Clear</button>
                                <button type="button" id="mcRegBtn" class="mc-reg-btn" onclick="handleRegisterVehicle()">Register &amp; Assign Token</button>
                            </div>
                            <div id="mcFb" class="mc-fb"><span></span><div><span id="mcFbMsg"></span><span class="fb-tk" id="mcFbTk"></span></div></div>

                        </div>
                    </div>
                    <div class="st-more">
                        <button type="button" class="st-btn soft" onclick="mcSwitchTab('vip')">Add a VIP car</button>
                        <button type="button" class="st-btn soft" data-tab="duplicates" onclick="mcSwitchTab('duplicates')">Check and import files</button>
                        <button type="button" class="st-btn soft" onclick="showBulkImport()">Import a list</button>
                    </div>
                </div>
            </div><!-- end tab-register -->

            <!-- Tab: VIP -->
            <div id="tab-vip" class="mc-tab-panel">
                <div class="st-back"><button type="button" class="st-round" onclick="mcSwitchTab('queue')" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button><b>Add a VIP car</b></div>
                <div style="padding:0 12px 16px;">
                    <div class="pnl vip-pnl">
                        <div class="pnl-h vip-pnl-h">
                            <h3 class="vip-title">VIP Queue<span class="vip-badge">Paid Priority</span></h3>
                                                    </div>
                        <div class="vip-grid">
                            <div class="vip-grid-l">
                                <div class="mc-subhead" style="color:#e74c3c;">Register VIP Vehicle</div>
                                <div class="vip-cats"><div class="pcats" id="vipCats"></div><div class="pregs" id="vipRegs"></div></div>
                                <input type="text" id="vipPlate" class="vip-plate-inp" placeholder="VIP PLATE (numbers)" maxlength="10" inputmode="numeric" pattern="[0-9]*" autocomplete="off">
                                <div class="mc-field">
                                    <label for="vipVehicleType">Vehicle Type</label>
                                    <select id="vipVehicleType"><option value="">Select type...</option></select>
                                </div>
                                <button type="button" class="vip-reg-btn" id="vipRegBtn" onclick="handleVipRegister()">Add to VIP Queue</button>
                                <div id="vipFb" class="vip-fb"><span id="vipFbMsg"></span></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div><!-- end tab-vip -->

            <!-- Tab: Report (served vehicles) -->
            <div id="tab-report" class="mc-tab-panel">
                <div class="pnl" style="margin:16px 20px;">
                    <div class="rpt-toolbar">
                        <div class="rpt-field">
                            <label for="reportDate">Report Date</label>
                            <input type="date" id="reportDate" onchange="loadReport()">
                        </div>
                        <div class="rpt-field grow">
                            <label for="reportSearch">Search Plate</label>
                            <input type="text" id="reportSearch" placeholder="Search plate number..." oninput="filterReport()">
                        </div>
                        <button type="button" class="clr-btn" onclick="clearReportSearch()">Clear</button>
                        <span class="rpt-count" id="reportCount"></span>
                    </div>
                    <div id="reportLiters" class="lit-report" style="display:none"></div>
                    <div id="reportMatchAlert" class="rpt-match-alert" style="display:none">
                        <span id="reportMatchText"></span>
                    </div>
                    <div class="mc-tbl-wrap" style="max-height:calc(100vh - 340px); margin-top:14px;">
                        <table class="qtbl">
                            <thead><tr><th>#</th><th>Plate Number</th><th>Vehicle Type</th><th>Parity</th><th>Token</th><th>Served At</th></tr></thead>
                            <tbody id="reportTableBody">
                                <tr><td colspan="6" class="eq"><p>Select a date to load report</p></td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div><!-- end tab-report -->

            <!-- Tab: Duplicates (Import & Check) -->
            <div id="tab-duplicates" class="mc-tab-panel">
                <div class="pnl" style="margin:16px 20px;">
                    <div class="pnl-h"><h3>Import &amp; Duplicate Check</h3></div>
                    <div class="imp-panel">

                        <!-- Drop Zone -->
                        <div class="imp-dropzone" id="impDropzone"
                             ondragover="impDragOver(event)" ondragleave="impDragLeave(event)" ondrop="impDrop(event)">
                            <div class="imp-drop-icon"></div>
                            <div class="imp-drop-title">Drop TXT or ZIP files here</div>
                            <div class="imp-drop-sub">or click to browse</div>
                            <label for="impFileInput" style="display:none">Choose files</label>
                            <input type="file" id="impFileInput" accept=".txt,.zip" multiple style="display:none" onchange="impFilesChosen(this.files)">
                            <button type="button" class="imp-browse-btn" onclick="document.getElementById('impFileInput').click()">Browse Files</button>
                        </div>

                        <!-- File List -->
                        <div id="impFileList" class="imp-file-list" style="display:none"></div>

                        <!-- Vehicle Type + Check Button -->
                        <div class="imp-controls" id="impControls" style="display:none">
                            <div class="bulk-sec"><label>Plate category (applies to number-only lines)</label><div class="pcats" id="impCats"></div></div>
                            <div class="bulk-sec"><label>Region</label><div class="pregs" id="impRegs"></div></div>
                            <div class="imp-controls-row">
                                <div class="imp-ctrl-group">
                                    <label for="impVehicleType">Vehicle Type</label>
                                    <select id="impVehicleType"></select>
                                </div>
                                <button type="button" class="imp-check-btn" onclick="runImportCheck()">Check for Duplicates</button>
                                <button type="button" class="imp-clear-btn" onclick="clearImport()">Clear</button>
                            </div>
                        </div>

                        <!-- Results -->
                        <div id="impResults" style="display:none">

                            <!-- Summary Cards -->
                            <div class="imp-summary">
                                <div class="imp-card imp-card-total">
                                    <div class="imp-card-num" id="impTotal">0</div>
                                    <div class="imp-card-label">Total Plates</div>
                                </div>
                                <div class="imp-card imp-card-clean">
                                    <div class="imp-card-num" id="impClean">0</div>
                                    <div class="imp-card-label">Ready to Import</div>
                                </div>
                                <div class="imp-card imp-card-infile">
                                    <div class="imp-card-num" id="impInFile">0</div>
                                    <div class="imp-card-label">Duplicates in File</div>
                                </div>
                                <div class="imp-card imp-card-inqueue">
                                    <div class="imp-card-num" id="impInQueue">0</div>
                                    <div class="imp-card-label">Already in Queue</div>
                                </div>
                                <div class="imp-card imp-card-served">
                                    <div class="imp-card-num" id="impServed">0</div>
                                    <div class="imp-card-label">Already Served Today</div>
                                </div>
                            </div>

                            <!-- Duplicate List -->
                            <div id="impDupSection" style="display:none">
                                <div class="imp-section-title">Duplicate &amp; Conflict List</div>
                                <div class="imp-legend">
                                    <span class="imp-badge imp-badge-infile">Dup in File</span>
                                    <span class="imp-badge imp-badge-inqueue">In Queue</span>
                                    <span class="imp-badge imp-badge-served">Served Today</span>
                                </div>
                                <div class="imp-dup-table-wrap">
                                    <table class="imp-dup-table">
                                        <thead><tr><th>#</th><th>Plate Number</th><th>Status</th><th>Detail</th></tr></thead>
                                        <tbody id="impDupBody"></tbody>
                                    </table>
                                </div>
                            </div>

                            <!-- Clean Plates Preview -->
                            <div id="impCleanSection" style="display:none">
                                <div class="imp-section-title">Clean Plates Ready to Import</div>
                                <div class="imp-clean-wrap" id="impCleanList"></div>
                                <button type="button" class="imp-import-btn" id="impImportBtn" onclick="doImportClean()">
                                    Import <span id="impImportCount">0</span> Plates into Queue
                                </button>
                                <div id="impImportFb" class="imp-import-fb" style="display:none"></div>
                            </div>

                        </div>
                    </div>
                </div>
            </div><!-- end tab-duplicates -->
        </div>

        <!-- Modals -->
        <div id="modalOverlay" class="modal-overlay" style="display:none" onclick="closeModal()"></div>

        <!-- Bulk Import Modal -->
        <div id="bulkImportModal" class="modal" style="display:none">
            <div class="modal-content mc-modal">
                <div class="modal-header">
                    <h2>Bulk Import Vehicles</h2>
                    <button onclick="closeModal()" class="close-btn">✕</button>
                </div>
                <form id="bulkImportForm" onsubmit="handleBulkImport(event)">
                    <div class="form-group">
                        <label for="bulkVehicleType">Vehicle Type *</label>
                        <select id="bulkVehicleType" required></select>
                    </div>
                    <div class="bulk-sec"><label>Plate category</label><div class="pcats" id="bulkCats"></div></div>
                    <div class="bulk-sec"><label>Region</label><div class="pregs" id="bulkRegs"></div></div>
                    <div class="form-group">
                        <label for="bulkPlates">Plate Numbers (one per line, numbers only) *</label>
                        <textarea id="bulkPlates" rows="10" required inputmode="numeric" placeholder="06369&#10;06370&#10;06371"></textarea>
                    </div>
                    <div class="modal-actions">
                        <button type="button" onclick="closeModal()" class="btn-secondary">Cancel</button>
                        <button type="submit" class="btn-primary">Import</button>
                    </div>
                </form>
            </div>
        </div>

        <nav class="st-tabs" id="stTabs" hidden><button type="button" class="mc-tab active" data-tab="now" onclick="mcSwitchTab('now')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg><span data-w="now">Now</span></button><button type="button" class="mc-tab" data-tab="queue" onclick="mcSwitchTab('queue')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg><span data-w="queue">Queue</span></button><button type="button" class="mc-tab" data-tab="fuel" onclick="mcSwitchTab('fuel')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M2 21h13M6 8h5M14 11h2a2 2 0 0 1 2 2v4a2 2 0 0 0 4 0V9l-4-4"/></svg><span data-w="fuel">Fuel</span></button><button type="button" class="mc-tab" data-tab="report" onclick="mcSwitchTab('report')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg><span data-w="report">Reports</span></button></nav>

        <!-- Notification -->
        <div id="notification" class="notification mc-toast" style="display:none"></div>
    </div>

    <script>
    const API = 'index.php?route=api';
    let currentController = null;
    let vehicleTypes = [];
    </script>
    <script src="assets/js/madeya-vehicles-r4.js"></script>
    <script src="assets/js/madeya-plates-r2.js?v=3"></script>
    <script src="assets/js/icons.js"></script>
    <script src="assets/js/controller-app-r15.js?v=3"></script>
    <script src="assets/js/controller-now-r1.js?v=1"></script>
    <script src="assets/js/madeya-confirm-r1.js?v=1"></script>
    <script src="assets/js/controller-register-r1.js?v=3"></script>
    <script src="assets/js/controller-import-r1.js?v=1"></script>
</body>
</html>
