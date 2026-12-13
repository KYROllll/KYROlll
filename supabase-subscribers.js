/* Drop/update subscriber bridge for the KYROIII storefront.

   Writes one row to Supabase's `drop_subscribers` table (see
   supabase/migrations/20261213120000_drop_subscribers.sql) through the
   `subscribe_drop_subscriber` RPC. This replaces Formspree as the store's
   subscriber store: the beat gate records `source: "beat"` and the KYROlll
   MANAGER / plug-in gate records `source: "app"` (or `"plugin"`).

   It only ever sends an opted-in address. Nothing is stored on the client, no
   address is persisted and a failure never blocks a download — the caller
   treats the write as best-effort.

   Exposes window.KYROlll_SUBSCRIBERS = { save, normalizeEmail,
   normalizeSource, payloadFor, isConfigured, endpointUrl }. */
(function () {
  "use strict";

  var RPC_PATH = "/rest/v1/rpc/subscribe_drop_subscriber";
  var SOURCES = ["beat", "app", "plugin"];
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function cfg() { return window.KYROlll_SUPABASE || {}; }

  function isConfigured() {
    var c = cfg();
    var url = String(c.url || "").trim();
    var key = String(c.anonKey || "").trim();
    if (!url || !key) return false;
    if (/YOUR_PROJECT_REF/i.test(url)) return false;
    if (!/^https?:\/\//i.test(url)) return false;
    return true;
  }

  function endpointUrl() {
    return String(cfg().url || "").replace(/\/+$/, "") + RPC_PATH;
  }

  function normalizeEmail(value) {
    return String(value == null ? "" : value).trim().toLowerCase();
  }

  function normalizeSource(value) {
    var source = String(value == null ? "" : value).trim().toLowerCase();
    return SOURCES.indexOf(source) === -1 ? "" : source;
  }

  /* The RPC arguments for one submission. `opted_in` is only ever true: the
     store never stores an address whose consent box was clear. */
  function payloadFor(entry) {
    var item = entry || {};
    return {
      p_email: normalizeEmail(item.email),
      p_source: normalizeSource(item.source) || "beat",
      p_opted_in: true,
      p_verified: !!item.verified
    };
  }

  function fetcher() {
    if (typeof window.fetch === "function") return window.fetch;
    if (typeof fetch === "function") return fetch;
    return null;
  }

  /* Best-effort. Resolves to { ok: true } on a 2xx, { ok: false, skipped: true }
     when there is nothing to send (no Supabase, no valid address or no opt-in),
     and { ok: false, error } on a refused request. It never rejects. */
  function save(entry) {
    var item = entry || {};
    if (item.optedIn === false) {
      return Promise.resolve({ ok: false, skipped: true, reason: "not opted in" });
    }
    if (!isConfigured()) {
      return Promise.resolve({ ok: false, skipped: true, reason: "supabase not configured" });
    }
    var payload = payloadFor(item);
    if (!EMAIL_RE.test(payload.p_email)) {
      return Promise.resolve({ ok: false, skipped: true, reason: "invalid email" });
    }
    var send = fetcher();
    if (!send) return Promise.resolve({ ok: false, skipped: true, reason: "no fetch" });

    var headers = {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "apikey": String(cfg().anonKey || "")
    };
    headers.Authorization = "Bearer " + headers.apikey;

    return Promise.resolve(send(endpointUrl(), {
      method: "POST",
      headers: headers,
      body: JSON.stringify(payload),
      keepalive: true
    })).then(function (res) {
      if (!res || !res.ok) return { ok: false, error: "HTTP " + (res ? res.status : "0") };
      return { ok: true };
    }).catch(function (err) {
      return { ok: false, error: (err && err.message) || "network error" };
    });
  }

  window.KYROlll_SUBSCRIBERS = {
    save: save,
    normalizeEmail: normalizeEmail,
    normalizeSource: normalizeSource,
    payloadFor: payloadFor,
    isConfigured: isConfigured,
    endpointUrl: endpointUrl
  };
})();
