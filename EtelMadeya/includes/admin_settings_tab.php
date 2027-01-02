<?php /* Etel Madeya - Admin: the Settings page (markup only, included by admin/index.php). Plain ASCII. */ ?>
                <!-- Settings Tab -->
                <div id="settingsTab" class="tab-content">
                    <div class="am-page-hdr">
                        <h1>Settings</h1>
                    </div>
                    <div class="am-notice" id="settNotice"></div>
                    <div class="settings-grid">
                        <div class="settings-card">
                            <h3>General Settings</h3>
                            <form id="generalSettingsForm" onsubmit="saveSettings(event, 'general')">
                                <div class="am-field">
                                    <label for="settingStationName">Station Name</label>
                                    <input type="text" id="settingStationName" required>
                                </div>
                                <div class="am-field">
                                    <label for="settingStationNameAm">Station Name (Amharic)</label>
                                    <input type="text" id="settingStationNameAm" required>
                                </div>
                                <div class="am-field">
                                    <label for="settingPhone">Phone</label>
                                    <input type="tel" id="settingPhone" required>
                                </div>
                                <div class="am-field">
                                    <label for="settingEmail">Email</label>
                                    <input type="email" id="settingEmail" required>
                                </div>
                                <button type="submit" class="am-btn">Save Changes</button>
                            </form>
                        </div>
                        <div class="settings-card">
                            <h3>Header &amp; Footer (public driver page)</h3>
                            <form id="siteSettingsForm" onsubmit="saveSettings(event, 'site')">
                                <p class="am-note">What drivers see at the top and bottom of the public page. Leave a field empty to use the default. For two languages write <b>English | &#x12A0;&#x121B;&#x122D;&#x129B;</b>.</p>
                                <div class="am-field"><label for="siteSetPhone">Phone</label><input type="text" id="siteSetPhone" placeholder="+251-467-34-64-41"></div>
                                <div class="am-field"><label for="siteSetEmail">Email</label><input type="text" id="siteSetEmail" placeholder="ethelmarket@gmail.com"></div>
                                <div class="am-field"><label for="siteSetAddress">Address</label><input type="text" id="siteSetAddress" placeholder="Addis Ababa, Ethiopia"></div>
                                <div class="am-field"><label for="siteSetHours">Opening hours</label><input type="text" id="siteSetHours" placeholder="Mon-Sun: 24/7"></div>
                                <div class="am-field"><label for="siteSetTagline">Footer tagline</label><input type="text" id="siteSetTagline" placeholder="Modern gas station queue management for Ethiopia. | &#x1208;&#x12A2;&#x1275;&#x12EE;&#x1335;&#x12EB; &#x12D8;&#x1218;&#x1293;&#x12CA; &#x12E8;&#x1290;&#x12F3;&#x1305; &#x12C8;&#x1228;&#x134B; &#x12A0;&#x1235;&#x1270;&#x12F3;&#x12F0;&#x122D;&#x1362;"></div>
                                <div class="am-field"><label for="siteSetLinks">Quick links (one per line: Label | link)</label><textarea id="siteSetLinks" rows="4" placeholder="Check Position | #check&#10;Live Stations | #stations&#10;About | #about&#10;Etel Group | https://ethelmarket.com"></textarea></div>
                                <div class="am-field"><label for="siteSetInfo">Station info lines (one per line)</label><textarea id="siteSetInfo" rows="4" placeholder="Real-time queue updates | &#x12E8;&#x1245;&#x133D;&#x1260;&#x1273;&#x12CA; &#x12C8;&#x1228;&#x134B; &#x12DD;&#x1218;&#x1293;&#x12CE;&#x127D;&#10;Fair queue management | &#x134D;&#x1275;&#x1203;&#x12CA; &#x12C8;&#x1228;&#x134B; &#x12A0;&#x1235;&#x1270;&#x12F3;&#x12F0;&#x122D;"></textarea></div>
                                <div class="am-field"><label for="siteSetCopy">Copyright text</label><input type="text" id="siteSetCopy" placeholder="Etel Madeya. All rights reserved."></div>
                                <div class="am-field"><label for="siteSetPowered">Bottom line</label><input type="text" id="siteSetPowered" placeholder="Powered by ETEL | &#x1260;&#x12A2;&#x1275;&#x120D; &#x12E8;&#x1270;&#x130E;&#x1208;&#x1260;&#x1270;"></div>
                                <button type="submit" class="am-btn">Save Changes</button>
                            </form>
                        </div>
                        <div class="settings-card">
                            <h3>Driver access</h3>
                            <form id="accessSettingsForm" onsubmit="saveSettings(event, 'access')">
                                <p class="am-note">Now Check Position and Live Stations are open to everyone. When you turn this on, drivers must sign in once with their EtelID (button in the page header) before they can use them. Controllers and admins are never blocked.</p>
                                <div class="am-field">
                                    <label class="am-check-label" for="siteSetRequireLogin">
                                        <input type="checkbox" id="siteSetRequireLogin">
                                        Require EtelID login for drivers
                                    </label>
                                </div>
                                <button type="submit" class="am-btn">Save Changes</button>
                            </form>
                        </div>
                        <div class="settings-card">
                            <h3>Plate registry</h3>
                            <p class="am-note">A plate belongs to the vehicle type it was <b>first</b> registered under. If a controller picked the wrong type by mistake, find the plate here and correct it or release it.</p>
                            <div class="am-field"><label for="prSearch">Search plate</label>
                                <div style="display:flex;gap:8px"><input type="text" id="prSearch" placeholder="e.g. 06369 or 1-SD-06369" onkeydown="if(event.key==='Enter'){event.preventDefault();searchPlateRegistry()}"><button type="button" class="am-btn" onclick="searchPlateRegistry()">Search</button></div>
                            </div>
                            <div class="pr-act pr-filters"><select id="prFCat" title="Category"></select><select id="prFReg" title="Region"></select><select id="prFType" title="Vehicle type"></select></div>
                            <div id="prBulk" class="pr-bulk" style="display:none">
                                <label class="am-check-label"><input type="checkbox" id="prAll" onchange="prToggleAll(this.checked)"> Select all <b id="prSelCount">0</b></label>
                                <div class="pr-act"><select id="prBCat" title="New category"></select><select id="prBReg" title="New region"></select><select id="prBType" title="New vehicle type"></select></div>
                                <button type="button" class="am-btn" onclick="bulkPlateRegistry()">Apply to selected plates</button>
                            </div>
                            <div id="prResults"></div>
                            <details class="pr-log"><summary onclick="loadPlateLog()">Change log (who changed what)</summary>
                                <div class="pr-act" style="margin-top:8px"><input type="text" id="prLogQ" placeholder="Filter by plate or admin" onkeydown="if(event.key==='Enter'){event.preventDefault();loadPlateLog(true)}" style="flex:1;min-height:40px;border-radius:10px"><button type="button" class="am-btn" onclick="loadPlateLog(true)">Filter</button></div>
                                <div id="prLogList"></div>
                            </details>
                        </div>
                        <div class="settings-card">
                            <h3>Fuel shortage alerts (Telegram)</h3>
                            <p class="am-note">When a station's waiting queue needs more fuel than is left (or the fuel is finished), a Telegram message goes to the chats below - once, then again every 3 hours while it lasts. Create a bot with @BotFather, paste its token, press Start on the bot from each phone (or add it to a group), then use "Find chats".</p>
                            <label class="am-check-label"><input type="checkbox" id="faEnabled"> Send fuel alerts</label>
                            <div class="am-field"><label for="faToken">Bot token <span id="faTokenState" style="opacity:.7"></span></label><input type="password" id="faToken" autocomplete="off" placeholder="Paste the token from @BotFather (leave empty to keep the saved one)"></div>
                            <div class="am-field"><label for="faChats">Telegram chat IDs (comma separated)</label><input type="text" id="faChats" autocomplete="off" placeholder="e.g. 123456789, -1001234567890"></div>
                            <div id="faFound"></div>
                            <div class="pr-act"><button type="button" class="am-btn ghost" onclick="findTelegramChats()">Find chats</button><button type="button" class="am-btn" onclick="saveFuelAlert()">Save</button><button type="button" class="am-btn ghost" onclick="testFuelAlert()">Send test message</button></div>
                        </div>
                        <div class="settings-card">
                            <h3>SMS when 3 cars are left</h3>
                            <p class="am-note">Phone alerts are free and always on. An SMS costs money: it is sent only to a signed-in driver's own EtelID phone, and only when this is on. Use your SMSEthiopia key.</p>
                            <label class="am-check-label"><input type="checkbox" id="alSmsOn"> Send SMS alerts</label>
                            <div class="am-field"><label for="alKey">SMS key <span id="alKeyState"></span></label><input type="password" id="alKey" autocomplete="new-password" placeholder="Leave empty to keep the saved key"></div>
                            <div class="am-field"><label for="alLimit">Most SMS in one day</label><input type="number" id="alLimit" min="0" max="5000"></div>
                            <p class="am-note" id="alUsed"></p>
                            <div class="pr-act"><button type="button" class="am-btn" id="alSave">Save</button></div>
                            <div class="am-field"><label for="alPhone">Test: send one SMS to</label><input type="tel" id="alPhone" placeholder="09XXXXXXXX"></div>
                            <div class="pr-act"><button type="button" class="am-btn ghost" id="alTest">Send test SMS</button></div>
                        </div>
                        <div class="settings-card">
                            <h3>Queue Settings</h3>
                            <form id="queueSettingsForm" onsubmit="saveSettings(event, 'queue')">
                                <div class="am-field">
                                    <label for="settingAlertThreshold">Alert Threshold (minutes)</label>
                                    <input type="number" id="settingAlertThreshold" required>
                                </div>
                                <div class="am-field">
                                    <label for="settingMaxQueueSize">Max Queue Size (vehicles)</label>
                                    <input type="number" id="settingMaxQueueSize" required>
                                </div>
                                <div class="am-field">
                                    <label class="am-check-label" for="settingEnableVip">
                                        <input type="checkbox" id="settingEnableVip">
                                        Enable VIP Queue
                                    </label>
                                </div>
                                <div class="am-field">
                                    <label class="am-check-label" for="settingEnableWaiting">
                                        <input type="checkbox" id="settingEnableWaiting">
                                        Enable Waiting Queue
                                    </label>
                                </div>
                                <button type="submit" class="am-btn">Save Changes</button>
                            </form>
                        </div>
                    </div>
                </div>
