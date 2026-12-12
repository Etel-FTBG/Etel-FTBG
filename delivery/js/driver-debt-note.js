/* ETEL Driver - unpaid commission note (audit C3). Own file; the driver bundle is not touched.
 * Asks the server (driver_get_debt) how much the driver owes and what the limit is. Over the limit the driver cannot take
 * cash trips, so a bar at the top says so, with a button that opens the existing top-up. Close to the limit (80%) it warns.
 * Wallet trips are never blocked. Checks again every 2 minutes and when the app comes back to the front.
 * Amharic is a draft text. */
(function () {
  "use strict";
  if (window.__etelDebtNote) return;
  window.__etelDebtNote = true;

  function apiUrl() {
    var path = window.location.pathname, marker = "/delivery/", idx = path.indexOf(marker);
    var base = idx >= 0 ? path.substring(0, idx + marker.length) : path.substring(0, path.lastIndexOf("/") + 1).replace(/\/(driver|ride|courier)\/$/, "/");
    return window.location.protocol + "//" + window.location.host + base + "api/boot.php";
  }
  function token() {
    var t = "";
    try { t = window.Auth && Auth.getToken ? Auth.getToken() : (localStorage.getItem("etel_token") || ""); } catch (e) {}
    return t;
  }
  function am() { var l = ""; try { l = localStorage.getItem("etel_lang") || localStorage.getItem("etel_driver_lang") || ""; } catch (e) {} return l === "am"; }
  function birr(n) { return String(Math.round(Number(n) || 0)); }

  function text(d) {
    if (d.blocked) {
      return am()
        ? "ከገደቡ በላይ ዕዳ አለብዎት (ብር " + birr(d.owed) + ", ገደብ ብር " + birr(d.limit) + ")። የጥሬ ገንዘብ ጉዞ ለመቀበል ኢE Money ይሙሉ። የዋሌት ጉዞ ይቀጥላል።"
        : "You owe ETB " + birr(d.owed) + " (limit ETB " + birr(d.limit) + "). Top up your Etel money to take cash trips again. Wallet trips still work.";
    }
    return am()
      ? "ዕዳዎ ብር " + birr(d.owed) + " ደርሷል (ገደብ ብር " + birr(d.limit) + ")። ጥሬ ገንዘብ ጉዞ እንዳይቆም ኢE Money ይሙሉ።"
      : "You owe ETB " + birr(d.owed) + " (limit ETB " + birr(d.limit) + "). Top up so cash trips do not stop.";
  }

  function remove() { var o = document.getElementById("etel-debt-note"); if (o && o.parentNode) o.parentNode.removeChild(o); }

  function show(d) {
    remove();
    var bar = document.createElement("div");
    bar.id = "etel-debt-note";
    bar.setAttribute("role", "status");
    bar.setAttribute("data-state", d.blocked ? "blocked" : "warn");
    bar.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:9000;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;" +
      "padding:10px 14px;font:600 14px/1.4 Outfit,'Noto Sans Ethiopic',sans-serif;color:#fff;" +
      "background:" + (d.blocked ? "#B3261E" : "#8A5A00") + ";box-shadow:0 2px 10px rgba(0,0,0,.35)";
    var msg = document.createElement("span");
    msg.style.cssText = "flex:1 1 220px";
    msg.textContent = text(d);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = am() ? "አሁን ይክፈሉ" : "Pay now";
    btn.style.cssText = "min-height:48px;padding:0 20px;border:0;border-radius:12px;background:#F6C22B;color:#061230;font:700 15px Outfit,'Noto Sans Ethiopic',sans-serif;cursor:pointer";
    btn.addEventListener("click", function () {
      if (typeof window.openEtelMoneyTopup === "function") { try { window.openEtelMoneyTopup(); return; } catch (e) {} }
      var card = document.querySelector(".etel-money-card");
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    bar.appendChild(msg);
    bar.appendChild(btn);
    (document.body || document.documentElement).appendChild(bar);
  }

  function check() {
    if (!token()) { remove(); return; }
    fetch(apiUrl(), { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token() },
      body: JSON.stringify({ action: "driver_get_debt" }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var d = j && j.success && j.data;
        if (!d || !(d.limit > 0)) { remove(); return; }
        if (d.blocked || d.owed >= d.limit * 0.8) show(d); else remove();
      })
      .catch(function () { /* offline: keep what is shown */ });
  }

  function start() {
    check();
    setInterval(function () { if (!document.hidden) check(); }, 120000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
    window.addEventListener("etel:bundle-ready", function () { setTimeout(check, 500); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
