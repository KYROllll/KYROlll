// Real-file verification for the kyrolll MELTDOWN (MT-201) plugin drop.
//
// The check reads the same `catalog.js` register the storefront uses, checks
// that MELTDOWN is not a FREE BEATS entry, and verifies every artwork and
// release file it wires. Any missing or 0-byte file fails the check.

import { readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const window = {};
const context = vm.createContext({ window, console, Date, Intl, URLSearchParams });
vm.runInContext(readFileSync(resolve(root, "catalog.js"), "utf8"), context);

const drop = window.KYROlll_PLUGIN_DROP;
const catalog = Array.isArray(window.KYROlll_CATALOG) ? window.KYROlll_CATALOG : [];

let failed = false;

function checkFile(label, path) {
  if (!path) {
    console.log(`[FAIL] ${label.padEnd(46)} missing path`);
    failed = true;
    return;
  }
  if (/^https?:\/\//i.test(path)) {
    console.log(`[INFO] ${label.padEnd(46)} ${path} (remote URL; not a local file)`);
    return;
  }
  const absolute = resolve(root, path);
  const display = relative(root, absolute);
  let stat = null;
  try { stat = statSync(absolute); } catch (error) { stat = null; }
  if (!stat || !stat.isFile()) {
    console.log(`[FAIL] ${display.padEnd(58)} MISSING`);
    failed = true;
    return;
  }
  if (stat.size <= 0) {
    console.log(`[FAIL] ${display.padEnd(58)} ${stat.size} bytes (EMPTY)`);
    failed = true;
    return;
  }
  console.log(`[OK]   ${display.padEnd(58)} ${stat.size} bytes`);
}

console.log("kyrolll MELTDOWN (MT-201) — release file verification");
if (!drop) {
  console.log("[FAIL] window.KYROlll_PLUGIN_DROP is not defined in catalog.js");
  process.exit(1);
}
console.log(`release: ${drop.releaseAt} (${drop.releaseTimezone || "local"}) · version ${drop.version}`);
console.log("");

const leakedBeats = catalog.filter((beat) => {
  const keys = [beat.id, beat.slug].concat(Array.isArray(beat.aliases) ? beat.aliases : []);
  return keys.some((key) => /^(mt-201|meltdown)$/i.test(String(key || "")));
});
if (leakedBeats.length) {
  console.log(`[FAIL] MELTDOWN still appears in KYROlll_CATALOG (${leakedBeats.length} beat entr${leakedBeats.length === 1 ? "y" : "ies"})`);
  failed = true;
} else {
  console.log("[OK]   FREE BEATS / KYROlll_CATALOG contains no MELTDOWN beat entry");
}

checkFile("artwork", drop.image);
const downloads = Array.isArray(drop.downloads) ? drop.downloads : [];
if (!downloads.length) {
  console.log("[FAIL] no release downloads are wired to MELTDOWN");
  failed = true;
}
downloads.forEach((item) => checkFile(`download: ${item.key}`, item.url));
const hasWindows = downloads.some((item) => /win/i.test(`${item.platform} ${item.key} ${item.file}`));
if (!hasWindows) {
  console.log("[INFO] Windows VST3/ZIP: not present in the release bundle; no Windows row is wired");
}
console.log("");
if (failed) {
  console.log("FAIL — one or more MELTDOWN release files are missing or empty.");
  process.exit(1);
}
console.log(`PASS — ${downloads.length + 1} real file${downloads.length ? "s" : ""} checked, all exist and are non-empty.`);
