/* Privacy-preserving cookieless conversion analytics for AlphaLab Docs.
 * Strictly NEVER transmits CSV contents, SQL strings, filenames, emails, or monetary values.
 */
(function () {
  "use strict";

  var ANALYTICS_ENDPOINT = ""; // Optional: set to free Cloudflare Web Analytics / GoatCounter endpoint when configured
  var ALLOWED_EVENTS = {
    page_view: true,
    sample_loaded: true,
    reconcile_success: true,
    reconcile_blocked: true,
    journal_downloaded: true,
    migration_checked: true,
    upgrade_click: true
  };

  function dntEnabled() {
    var dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
    return dnt === "1" || dnt === "yes";
  }

  function sanitizeDims(dims) {
    var out = {};
    if (!dims || typeof dims !== "object") return out;
    var allow = ["tool", "preset_or_currency", "target", "page", "ref_host", "utm_source", "utm_medium", "utm_campaign"];
    for (var i = 0; i < allow.length; i++) {
      var k = allow[i];
      if (typeof dims[k] === "string" && dims[k].length > 0) {
        out[k] = dims[k].replace(/[^A-Za-z0-9._:/\-]/g, "_").slice(0, 64);
      }
    }
    return out;
  }

  function pageContext() {
    var refHost = "";
    try {
      if (document.referrer) refHost = new URL(document.referrer).hostname || "";
    } catch (_e) {}
    var params = {};
    try {
      var sp = new URLSearchParams(window.location.search || "");
      params.utm_source = sp.get("utm_source") || "";
      params.utm_medium = sp.get("utm_medium") || "";
      params.utm_campaign = sp.get("utm_campaign") || "";
    } catch (_e) {}
    return {
      page: (window.location.pathname || "/").slice(0, 80),
      ref_host: refHost,
      utm_source: params.utm_source,
      utm_medium: params.utm_medium,
      utm_campaign: params.utm_campaign
    };
  }

  function track(eventName, dims) {
    if (!ALLOWED_EVENTS[eventName] || dntEnabled()) return;
    var ctx = pageContext();
    var merged = sanitizeDims({
      page: ctx.page,
      ref_host: ctx.ref_host,
      utm_source: ctx.utm_source,
      utm_medium: ctx.utm_medium,
      utm_campaign: ctx.utm_campaign,
      tool: dims && dims.tool,
      preset_or_currency: dims && dims.preset_or_currency,
      target: dims && dims.target
    });
    var payload = JSON.stringify({ event: eventName, ts_day: new Date().toISOString().slice(0, 10), dims: merged });
    if (ANALYTICS_ENDPOINT && navigator.sendBeacon) {
      try {
        navigator.sendBeacon(ANALYTICS_ENDPOINT, new Blob([payload], { type: "application/json" }));
      } catch (_e) {}
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    track("page_view", {});
    document.querySelectorAll("a[data-track-upgrade]").forEach(function (a) {
      a.addEventListener("click", function () {
        track("upgrade_click", { target: a.getAttribute("data-track-upgrade") || "cta" });
      });
    });
  });

  window.AlphaLabAnalytics = { track: track };
})();
