/* Privacy-preserving cookieless conversion analytics for AlphaLab Docs.
 * Strictly NEVER transmits CSV contents, SQL strings, filenames, emails, or monetary values.
 */
(function () {
  "use strict";

  var ANALYTICS_ENDPOINT = ""; // Optional: set to free Cloudflare Web Analytics / GoatCounter endpoint when configured
  var UTM_STORAGE_KEY = "alphalab_utm_v1";
  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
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
    var allow = ["tool", "preset_or_currency", "target", "page", "ref_host", "utm_source", "utm_medium", "utm_campaign", "utm_content"];
    for (var i = 0; i < allow.length; i++) {
      var k = allow[i];
      if (typeof dims[k] === "string" && dims[k].length > 0) {
        out[k] = dims[k].replace(/[^A-Za-z0-9._:/\-]/g, "_").slice(0, 64);
      }
    }
    return out;
  }

  function readStoredUtms() {
    var stored = {};
    try {
      if (window.sessionStorage) {
        var raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") {
            for (var i = 0; i < UTM_KEYS.length; i++) {
              var k = UTM_KEYS[i];
              if (typeof parsed[k] === "string" && parsed[k].length > 0) {
                stored[k] = parsed[k].replace(/[^A-Za-z0-9._:/\-]/g, "_").slice(0, 64);
              }
            }
          }
        }
      }
    } catch (_e) {}
    return stored;
  }

  function captureSessionUtms() {
    var current = readStoredUtms();
    var hasIncoming = false;
    var incoming = {};
    try {
      var sp = new URLSearchParams(window.location.search || "");
      for (var i = 0; i < UTM_KEYS.length; i++) {
        var k = UTM_KEYS[i];
        var v = sp.get(k);
        if (v) {
          hasIncoming = true;
          incoming[k] = v.replace(/[^A-Za-z0-9._:/\-]/g, "_").slice(0, 64);
        }
      }
      if (hasIncoming) {
        current = incoming;
        if (window.sessionStorage) {
          window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(current));
        }
      }
    } catch (_e) {}
    return current;
  }

  function propagateUtmLinks(utms) {
    if (!utms || !utms.utm_source) return;
    document.querySelectorAll("a[href]").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || href.indexOf("mailto:") === 0 || href.indexOf("javascript:") === 0) return;
      try {
        var url = new URL(href, window.location.href);
        var isInternalDoc = url.origin === window.location.origin && url.pathname.indexOf("/alphalab-docs/") === 0;
        var isMcpize = url.hostname === "mcpize.com" || url.hostname.endsWith(".mcpize.com");
        var isGhAction = url.hostname === "github.com" && url.pathname.indexOf("/marketplace/actions/querygate-postgresql-pr-guard") === 0;
        if (!isInternalDoc && !isMcpize && !isGhAction) return;
        for (var i = 0; i < UTM_KEYS.length; i++) {
          var k = UTM_KEYS[i];
          if (utms[k]) {
            url.searchParams.set(k, utms[k]);
          } else if (isMcpize) {
            url.searchParams.delete(k);
          }
        }
        a.setAttribute("href", isInternalDoc ? url.pathname + url.search + url.hash : url.toString());
      } catch (_e) {}
    });
  }

  function pageContext() {
    var refHost = "";
    try {
      if (document.referrer) refHost = new URL(document.referrer).hostname || "";
    } catch (_e) {}
    var utms = captureSessionUtms();
    return {
      page: (window.location.pathname || "/").slice(0, 80),
      ref_host: refHost,
      utm_source: utms.utm_source || "",
      utm_medium: utms.utm_medium || "",
      utm_campaign: utms.utm_campaign || "",
      utm_content: utms.utm_content || ""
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
      utm_content: ctx.utm_content,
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
    var utms = captureSessionUtms();
    propagateUtmLinks(utms);
    track("page_view", {});
    document.querySelectorAll("a[data-track-upgrade]").forEach(function (a) {
      a.addEventListener("click", function () {
        track("upgrade_click", { target: a.getAttribute("data-track-upgrade") || "cta" });
      });
    });
  });

  window.AlphaLabAnalytics = { track: track };
})();
