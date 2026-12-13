/* Offline checks for the shared drop-subscriber store: the Supabase migration
   contract, the browser bridge (window.KYROlll_SUBSCRIBERS), the storefront
   wiring, and the Resend bulk sender's payload, de-duplication and batching.

   Nothing here touches the network: fetch is always a stub. Run with
   `node --test drop-subscribers.test.mjs`. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  RESEND_BATCH_MAX,
  buildAnnouncement,
  chunk,
  dedupeEmails,
  maskEmail,
  normalizeEmail,
  parseArgs,
  runAnnouncement,
  subscribersUrl,
} from "./scripts/send-drop-announcement.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

/* A value that crossed the vm boundary carries the sandbox's prototypes, so it
   is compared as plain data. */
const plain = (value) => JSON.parse(JSON.stringify(value));

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve(body),
  text: () => Promise.resolve(typeof body === "string" ? body : JSON.stringify(body)),
});

function subscribersContext(config, fetchImpl) {
  const calls = [];
  const window = {
    KYROlll_SUPABASE: config,
    fetch: fetchImpl || ((url, options) => {
      calls.push({ url: String(url), options });
      return Promise.resolve(jsonResponse(null));
    }),
  };
  vm.runInContext(read("./supabase-subscribers.js"), vm.createContext({ window }));
  return { api: window.KYROlll_SUBSCRIBERS, calls };
}

test("the migration creates one normalised, opt-in-only subscriber table", () => {
  const sql = read("./supabase/migrations/20261213120000_drop_subscribers.sql");

  assert.match(sql, /create table if not exists public\.drop_subscribers/);
  for (const column of ["id uuid", "email text", "source text", "opted_in boolean", "verified boolean", "created_at timestamptz"]) {
    assert.ok(sql.includes(column), `the table declares ${column}`);
  }
  assert.match(sql, /constraint drop_subscribers_email_unique unique \(email\)/, "one row per address");
  assert.match(sql, /constraint drop_subscribers_email_normalised check \(email = lower\(btrim\(email\)\)\)/,
    "stored addresses are lower-cased and trimmed");
  assert.match(sql, /check \(source in \('beat', 'app', 'plugin'\)\)/, "only the known sources are stored");
  assert.match(sql, /alter table public\.drop_subscribers enable row level security/);
  assert.match(sql, /revoke all on table public\.drop_subscribers from anon, authenticated/,
    "the browser can never read the list");
  assert.match(sql, /create policy "drop_subscribers anon opt-in insert"[\s\S]*?with check \(\s*opted_in is true/,
    "the insert policy only accepts a real opt-in");
  assert.match(sql, /create policy "drop_subscribers no public read"[\s\S]*?using \(false\)/,
    "no public SELECT policy hands out addresses");
  assert.match(sql, /security definer[\s\S]*?set search_path = public, pg_temp/,
    "the upsert RPC is definer-scoped with a pinned search path");
  assert.match(sql, /on conflict \(email\) do update/, "a repeat submission updates the one row");
  assert.match(sql, /grant execute on function public\.subscribe_drop_subscriber\(text, text, boolean, boolean\)\s*to anon, authenticated, service_role/);
});

test("the browser bridge normalises an address and writes it through the RPC", async () => {
  const { api, calls } = subscribersContext({
    url: "https://store.supabase.co/", anonKey: "publishable-key",
  });

  assert.equal(normalizeEmail("  Fan@Example.COM "), "fan@example.com");
  assert.equal(api.normalizeEmail("  Fan@Example.COM "), "fan@example.com");
  assert.equal(api.normalizeSource("BEAT"), "beat");
  assert.equal(api.normalizeSource("mailing"), "", "an unknown source is refused");
  assert.equal(api.endpointUrl(), "https://store.supabase.co/rest/v1/rpc/subscribe_drop_subscriber");

  const result = await api.save({ email: "  Fan@Example.COM ", source: "beat", optedIn: true, verified: true });
  assert.deepEqual(plain(result), { ok: true });
  assert.equal(calls.length, 1, "one write per submission");
  assert.equal(calls[0].url, "https://store.supabase.co/rest/v1/rpc/subscribe_drop_subscriber");
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[0].options.headers.apikey, "publishable-key");
  assert.equal(calls[0].options.headers.Authorization, "Bearer publishable-key");
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    p_email: "fan@example.com",
    p_source: "beat",
    p_opted_in: true,
    p_verified: true,
  });
});

test("the bridge never writes without consent and never throws", async () => {
  const configured = { url: "https://store.supabase.co", anonKey: "key" };

  const optedOut = subscribersContext(configured);
  assert.deepEqual(plain(await optedOut.api.save({ email: "a@b.co", source: "beat", optedIn: false })),
    { ok: false, skipped: true, reason: "not opted in" });
  assert.equal(optedOut.calls.length, 0, "a clear consent box stores nothing");

  const badEmail = subscribersContext(configured);
  assert.equal((await badEmail.api.save({ email: "not-an-address", source: "beat", optedIn: true })).skipped, true);
  assert.equal(badEmail.calls.length, 0);

  const unconfigured = subscribersContext({ url: "", anonKey: "key" });
  assert.equal((await unconfigured.api.save({ email: "a@b.co", source: "app", optedIn: true })).skipped, true,
    "a local preview with Supabase off writes nothing");

  const refused = subscribersContext(configured, () => Promise.resolve(jsonResponse("nope", 500)));
  assert.deepEqual(plain(await refused.api.save({ email: "a@b.co", source: "app", optedIn: true })),
    { ok: false, error: "HTTP 500" });

  const offline = subscribersContext(configured, () => Promise.reject(new Error("offline")));
  assert.deepEqual(plain(await offline.api.save({ email: "a@b.co", source: "app", optedIn: true })),
    { ok: false, error: "offline" });

  assert.equal(subscribersContext(configured).api.payloadFor({ email: "X@Y.IO" }).p_source, "beat",
    "no source means the beat gate");
});

test("both storefront gates write their opt-in to the register, not Formspree", () => {
  const downloads = read("./downloads.js");
  const studio = read("./studio.js");
  const index = read("./index.html");
  const download = read("./download.html");

  assert.match(downloads, /saveDropSubscriber\(email, "beat", optin, true\)/,
    "the beat gate records a beat opt-in");
  assert.match(downloads, /KYROlll_SUBSCRIBERS/, "the beat gate uses the shared bridge");
  assert.match(studio, /recordAppSubscriber/, "the MANAGER gate records its own opt-in");
  assert.match(studio, /source: source, optedIn: true, verified: true/);
  assert.match(studio, /\/plugin\/i\.test\(String\(key \|\| ""\)\) \? "plugin" : "app"/,
    "a plug-in build is tagged as such");
  assert.doesNotMatch(studio, /appFormspreeEndpoint|APP_FORMSPREE_ENDPOINT/, "the app gate no longer posts to Formspree");
  assert.doesNotMatch(read("./catalog.js"), /appFormspreeEndpoint/, "the retired app form is gone from the catalog");

  for (const page of [index, download]) {
    assert.match(page, /<script src="supabase-subscribers\.js\?v=\d+"><\/script>/, "the bridge ships on every gated page");
  }
});

test("announcement addresses are normalised and de-duplicated", () => {
  const emails = dedupeEmails([
    { email: "Fan@Example.com" },
    "fan@example.com ",
    { email: " FAN@EXAMPLE.COM" },
    "second@list.io",
    "not-an-address",
    { email: "" },
    null,
  ]);
  assert.deepEqual(emails, ["fan@example.com", "second@list.io"]);
  assert.deepEqual(dedupeEmails([]), []);
  assert.equal(maskEmail("Fan@Example.com"), "f***@example.com");
});

test("announcements batch the way Resend expects", () => {
  const emails = Array.from({ length: 250 }, (_, i) => `fan${i}@list.io`);
  const batches = chunk(emails, 100);
  assert.deepEqual(batches.map((batch) => batch.length), [100, 100, 50]);
  assert.equal(RESEND_BATCH_MAX, 100, "batches never exceed the provider limit");
  assert.equal(chunk(emails, 1000)[0].length, 250, "an oversized request is clamped by the sender, not the chunker");
});

test("the announcement payload names the drop type, escapes copy and points at the drop", () => {
  const beat = buildAnnouncement({
    subject: "NEW DROP — FLESH",
    type: "beat",
    summary: "A free exclusive just landed <in> the archive & it is gone once.",
    url: "https://kyroill.store/?focus=flesh",
  });
  assert.equal(beat.subject, "NEW DROP — FLESH");
  assert.equal(beat.kicker, "KYROlll BEAT DROP");
  assert.match(beat.text, /OPEN THE DROP: https:\/\/kyroill\.store\/\?focus=flesh/);
  assert.match(beat.html, /&lt;in&gt; the archive &amp; it is gone once\./);
  assert.match(beat.html, /href="https:\/\/kyroill\.store\/\?focus=flesh"/);
  assert.doesNotMatch(beat.html, /<in>/, "subscriber copy cannot inject markup");

  const plugin = buildAnnouncement({
    subject: "SOUL 2.0", type: "plugin", summary: "The plug-in update is live.",
    url: "https://kyroill.store/?view=tools",
  });
  assert.equal(plugin.kicker, "KYROlll PLUG-IN / APP DROP");
  assert.match(plugin.text, /OPEN THE TOOLS/);

  assert.throws(() => buildAnnouncement({ subject: "x", summary: "y", type: "merch", url: "https://a.b" }), /type must be one of/);
  assert.throws(() => buildAnnouncement({ subject: "x", summary: "y", type: "beat", url: "not a url" }), /url must be an/);
});

test("the command parses a full drop announcement and defaults to a dry run", () => {
  const args = parseArgs([
    "--type", "plugin", "--subject", "SOUL", "--summary", "Update is live.",
    "--url", "https://kyroill.store/?view=tools", "--batch-size", "25", "--limit", "10",
  ]);
  assert.equal(args.type, "plugin");
  assert.equal(args.batchSize, 25);
  assert.equal(args.limit, 10);
  assert.equal(args.yes, false, "sending needs an explicit --yes");
  assert.throws(() => parseArgs(["--subject"]), /needs a value/);
  assert.throws(() => parseArgs(["--bogus"]), /unknown flag/);
  assert.match(subscribersUrl("https://store.supabase.co/", 0, 1000),
    /^https:\/\/store\.supabase\.co\/rest\/v1\/drop_subscribers\?select=email&opted_in=eq\.true&order=created_at\.asc&limit=1000&offset=0$/);
});

test("a dry run reads the list, de-duplicates it and sends nothing", async () => {
  const calls = [];
  const fetchImpl = (url) => {
    calls.push(String(url));
    return Promise.resolve(jsonResponse([
      { email: "Fan@Example.com" }, { email: "fan@example.com" }, { email: "two@list.io" },
    ]));
  };
  const lines = [];
  const result = await runAnnouncement({
    subject: "NEW DROP", type: "beat", summary: "It is live.", url: "https://kyroill.store/",
    supabaseUrl: "https://store.supabase.co", serviceKey: "service-key",
    dryRun: true, fetchImpl, log: (line) => lines.push(line),
  });
  assert.equal(result.dryRun, true);
  assert.equal(result.recipients, 2, "the list is de-duplicated before it is counted");
  assert.equal(result.sent, 0);
  assert.equal(calls.length, 1, "one read, no send");
  assert.match(calls[0], /opted_in=eq\.true/, "only opted-in addresses are read");
  assert.ok(lines.some((line) => /recipients: 2/.test(line)));
  assert.ok(lines.some((line) => /t\.\*\*\*|f\*\*\*@example\.com/.test(line)), "samples are masked in the log");
});

test("a real run sends every opted-in address in batches and reports a refused batch", async () => {
  const reads = [];
  const sends = [];
  const rows = Array.from({ length: 120 }, (_, i) => ({ email: `fan${i}@list.io` }));
  const fetchImpl = (url, options = {}) => {
    if (!options.method || options.method === "GET") {
      reads.push(String(url));
      return Promise.resolve(jsonResponse(rows));
    }
    const body = JSON.parse(options.body);
    sends.push({ url: String(url), recipients: body.map((message) => message.to[0]), body });
    if (sends.length === 2) return Promise.resolve(jsonResponse("server error", 500));
    return Promise.resolve(jsonResponse({ data: [] }));
  };
  const result = await runAnnouncement({
    subject: "NEW DROP", type: "beat", summary: "It is live.", url: "https://kyroill.store/",
    supabaseUrl: "https://store.supabase.co", serviceKey: "service-key",
    apiKey: "resend-key", from: "KYROlll <drops@kyroill.store>", batchSize: 50,
    dryRun: false, fetchImpl, log: () => {},
  });

  assert.equal(reads.length, 1);
  assert.deepEqual(sends.map((send) => send.recipients.length), [50, 50, 20]);
  assert.ok(sends.every((send) => send.url === "https://api.resend.com/emails/batch"));
  assert.equal(sends[0].body[0].from, "KYROlll <drops@kyroill.store>");
  assert.equal(sends[0].body[0].subject, "NEW DROP");
  assert.equal(new Set(sends.flatMap((send) => send.recipients)).size, 120, "each address is mailed once");
  assert.equal(result.sent, 70, "accepted batches are counted, the refused one is not");
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].status, 500);
  assert.match(result.failures[0].error, /server error/, "the provider's answer is kept for the report");
});
