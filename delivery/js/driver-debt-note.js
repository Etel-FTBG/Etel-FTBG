/* ETEL Driver - "You owe Etel ETB X / limit", ALWAYS visible on Home and Money (Phase 2 D0; before it showed only from 80% of the limit).
 * Own file; the driver bundle is not touched. Asks the server (driver_get_debt): owed, limit, blocked. Over the limit the driver cannot take
 * cash trips (wallet trips still work); "Pay now" opens the existing top-up. No fee percent anywhere. A limit of 0 means the rule is off: nothing shows.
 * Checks again every 2 minutes and when the app comes back to the front. States: loading (dash), ok, warn (80%), blocked, error (Try again).
 * Amharic is a draft text for a native speaker to check. ASCII-only source (Amharic as escapes is not needed: the dictionary does it). */
(function () {
  "use strict";
  if (window.__etelDebtNote) return;
  window.__etelDebtNote = true;
  var LAST = null, FAILED = false, HOSTS = [
    { id: "etel-debt-note", sel: "#req-sheet", first: true },
    { id: "etel-debt-note-money", sel: "#page-money .money-page", first: true }
  ];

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
  function birr(n) { return String(Math.round(Number(n) || 0)); }
  function tr(s) { return s; } /* the page translator (driver-i18n.js) rewrites the text */

  function build(host) {
    var el = document.createElement("div");
    el.id = host.id; el.className = "d0-debt"; el.setAttribute("role", "status"); el.hidden = true;
    el.innerHTML = '<div class="d0-debt-row"><span>You owe Etel</span><span class="d0-debt-amt">ETB <b data-o>-</b> <small>/ <span data-l>-</span></small></span></div>' +
      '<div class="d0-debt-bar"><i></i></div>' +
      '<div class="d0-debt-sub"><span data-msg></span><button type="button" class="d0-debt-pay">Pay now</button></div>';
    el.querySelector(".d0-debt-pay").addEventListener("click", function () {
      if (FAILED) { check(); return; }
      if (typeof window.openEtelMoneyTopup === "function") { try { window.openEtelMoneyTopup(); return; } catch (e) {} }
      var card = document.querySelector(".etel-money-card");
      if (typeof window.switchPage === "function") { try { window.switchPage("money"); } catch (e) {} }
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return el;
  }
  function mount() {
    HOSTS.forEach(function (h) {
      if (document.getElementById(h.id)) return;
      var p = document.querySelector(h.sel);
      if (!p) return;
      var el = build(h);
      p.insertBefore(el, p.firstChild);
      if (LAST || FAILED) paint(el);
    });
  }
  function paint(el) {
    var d = LAST, state = "ok", msg = "";
    if (FAILED && !d) { state = "error"; msg = "Could not load. Try again."; }
    else if (!d) { state = "loading"; msg = ""; }
    else {
      state = d.blocked ? "blocked" : (d.owed * 5 >= d.limit * 4 ? "warn" : "ok");
      msg = d.blocked ? "Cash trips are paused. Pay to take cash trips again. Wallet trips still come."
        : "At ETB " + birr(d.limit) + ", cash trips pause until you pay.";
    }
    el.hidden = !(d || FAILED || state === "loading") || (d && !(d.limit > 0));
    el.setAttribute("data-state", state);
    el.querySelector("[data-o]").textContent = d ? birr(d.owed) : "-";
    el.querySelector("[data-l]").textContent = d ? birr(d.limit) : "-";
    var pct = d && d.limit > 0 ? Math.min(100, Math.round(d.owed / d.limit * 100)) : 0;
    el.querySelector(".d0-debt-bar i").style.width = pct + "%";
    el.querySelector("[data-msg]").textContent = tr(msg);
    var b = el.querySelector(".d0-debt-pay");
    b.textContent = tr(state === "error" ? "Try again" : "Pay now");
    b.hidden = state === "loading" || (state === "ok" && d && d.owed <= 0);
    el.setAttribute("aria-busy", state === "loading" ? "true" : "false");
  }
  function paintAll() { HOSTS.forEach(function (h) { var el = document.getElementById(h.id); if (el) paint(el); }); }

  function check() {
    mount();
    if (!token()) { LAST = null; FAILED = false; HOSTS.forEach(function (h) { var el = document.getElementById(h.id); if (el) el.hidden = true; }); return; }
    fetch(apiUrl(), { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token() },
      body: JSON.stringify({ action: "driver_get_debt" }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var d = j && j.success && j.data;
        if (!d) throw new Error("no data");
        FAILED = false; LAST = { owed: Number(d.owed) || 0, limit: Number(d.limit) || 0, blocked: !!d.blocked };
        window.dispatchEvent(new CustomEvent("etel:debt", { detail: LAST }));
        paintAll();
      })
      .catch(function () { FAILED = true; paintAll(); }); /* offline: keep what is shown */
  }

  function start() {
    mount(); paintAll(); check();
    setInterval(function () { if (!document.hidden) check(); }, 120000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
    window.addEventListener("etel:bundle-ready", function () { setTimeout(check, 500); });
    window.addEventListener("online", check);
    window.addEventListener("etel:debt-check", check); /* the Over-the-limit card asks again after the Top up closes */
    window.addEventListener("etel:lang", paintAll);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
