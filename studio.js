/* KYROIII — the studio tools view.
 *
 * The TOOLS category is the studio catalog: a hub bar over a grid of compact
 * product cards (today the KYROlll SOUL audio plug-in), with the KYROlll
 * MANAGER desktop app behind the hanging all-builds plaque every card's CTA
 * opens. The section is static markup so it paints with the page; this file only does the
 * things markup cannot: it reads the MANAGER catalog for the current version,
 * file sizes and download URLs, starts a manager download without leaving the
 * page, tilts the two product cards with the pointer, and copies the macOS
 * first-launch command to the clipboard.
 *
 * Motion is decoration only. Every pointer effect is skipped under
 * `prefers-reduced-motion` and on touch/coarse pointers, so the content is
 * fully usable with the cards at rest.
 */
(function () {
  "use strict";

  const section = document.getElementById("yx-tools");
  if (!section) return;

  const qa = (selector, scope) => [...(scope || section).querySelectorAll(selector)];
  const setText = (selector, value) => {
    if (value == null || value === "") return;
    qa(selector).forEach((node) => { node.textContent = String(value); });
  };
  /* The hub bar's instrument count is read from the catalog itself, so a new
     product card raises it without a second edit in the bar. */
  setText("[data-studio-count]", String(qa(".studio-card--plugin").length).padStart(2, "0"));

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const canTilt = () => finePointer.matches && !reducedMotion.matches;

  /* ------------------------------------------------------------- catalog */

  /* The release assets live on the MANAGER repo, but nothing on the page links
     out to it: the download rows are buttons and the file is pulled through a
     detached frame, so the visitor never leaves the store. These fallbacks are
     the last-known URLs (the markup carries the matching names) and
     `catalog.json` overwrites them as soon as it lands. */
  const DOWNLOAD_FALLBACKS = {
    macArm64: "https://github.com/KYROllll/KYROlll-MANAGER/releases/latest/download/KYROlll-MANAGER-1.0.18-arm64.dmg",
    macIntel: "https://github.com/KYROllll/KYROlll-MANAGER/releases/latest/download/KYROlll-MANAGER-1.0.18-x64.dmg",
    win: "https://github.com/KYROllll/KYROlll-MANAGER/releases/latest/download/KYROlll-MANAGER-Setup-1.0.18.exe"
  };
  const downloadUrls = Object.assign({}, DOWNLOAD_FALLBACKS);

  const DEFAULT_REPO = { owner: "KYROllll", repo: "KYROlll-MANAGER" };
  let repo = Object.assign({}, DEFAULT_REPO);
  let appVersion = "";
  let pluginVersion = "";
  let syncStarted = false;

  const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  function formatBytes(bytes) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return "";
    return `${Math.round(value / 1e6)} MB`;
  }

  function formatDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
    if (!match) return "";
    const month = MONTHS[Number(match[2]) - 1];
    return month ? `${match[3]} ${month} ${match[1]}` : "";
  }

  function isNewer(candidate, current) {
    if (!candidate) return false;
    if (!current) return true;
    const next = String(candidate).match(/\d+(?:\.\d+)*/);
    const prev = String(current).match(/\d+(?:\.\d+)*/);
    if (!next) return false;
    if (!prev) return true;
    const a = next[0].split(".").map(Number);
    const b = prev[0].split(".").map(Number);
    for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
      const delta = (a[index] || 0) - (b[index] || 0);
      if (delta !== 0) return delta > 0;
    }
    return false;
  }

  function fileNameFromUrl(url) {
    const match = /\/([^/?#]+)(?:[?#].*)?$/.exec(String(url || ""));
    return match ? decodeURIComponent(match[1]) : "";
  }

  /* A release asset is matched by what it is, not by a hard-coded name, so a
     future build number or a renamed installer still finds its row. */
  function assetKey(name) {
    const lower = String(name || "").toLowerCase();
    if (lower.endsWith(".dmg")) {
      if (/arm64|aarch64|apple/.test(lower)) return "macArm64";
      if (/x64|intel|x86_64/.test(lower)) return "macIntel";
      return null;
    }
    if (lower.endsWith(".exe")) return "win";
    return null;
  }

  function catalogSnapshot(data) {
    const app = data && data.app;
    if (!app) return null;
    const downloads = {};
    Object.keys(app.downloads || {}).forEach((key) => {
      const item = app.downloads[key];
      if (!item || !item.url) return;
      downloads[key] = { url: item.url, size: item.size, file: fileNameFromUrl(item.url) };
    });
    const plugin = Array.isArray(data.plugins)
      ? (data.plugins.find((item) => item && item.id === "kyrolll-soul") || data.plugins[0])
      : null;
    return {
      version: app.latestVersion,
      releasedAt: app.releasedAt,
      downloads,
      pluginVersion: plugin && plugin.version
    };
  }

  function releaseSnapshot(release) {
    if (!release || release.draft || release.prerelease) return null;
    const version = String(release.tag_name || release.name || "").replace(/^v/i, "").trim();
    const downloads = {};
    (Array.isArray(release.assets) ? release.assets : []).forEach((asset) => {
      const key = assetKey(asset && asset.name);
      if (!key || downloads[key]) return;
      downloads[key] = {
        url: asset.browser_download_url,
        size: asset.size,
        file: asset.name
      };
    });
    return { version, releasedAt: release.published_at, downloads };
  }

  /* Versions only ever move forwards: a stale catalog or an old release can
     never pull a newer page back down. The plug-in version is independent of
     the desktop app and is adopted on its own. */
  function adoptSnapshot(snapshot) {
    if (!snapshot) return false;
    let applied = false;
    if (snapshot.version && isNewer(snapshot.version, appVersion)) {
      applied = true;
      appVersion = snapshot.version;
      setText("[data-studio-version]", appVersion);
      const released = formatDate(snapshot.releasedAt);
      if (released) setText("[data-studio-released]", released);
      const downloads = snapshot.downloads || {};
      Object.keys(downloads).forEach((key) => {
        const item = downloads[key];
        if (!item || !item.url) return;
        downloadUrls[key] = item.url;
        if (item.size) {
          const size = formatBytes(item.size);
          if (size) qa(`[data-studio-size="${key}"]`).forEach((node) => { node.textContent = size; });
        }
        if (item.file) {
          qa(`[data-studio-build="${key}"]`).forEach((node) => {
            node.setAttribute("data-studio-file", item.file);
          });
        }
      });
    }
    if (snapshot.pluginVersion && isNewer(snapshot.pluginVersion, pluginVersion)) {
      pluginVersion = snapshot.pluginVersion;
      setText("[data-studio-plugin-version]", pluginVersion);
    }
    return applied;
  }

  function readRepo(data) {
    const info = data && data.repository;
    if (!info || !info.owner || !info.repo) return;
    repo = { owner: info.owner, repo: info.repo };
  }

  /* A local copy of the MANAGER catalog is the seed: it paints the release
     numbers and asset URLs with no network at all, so a failed or slow fetch
     never leaves a dead download button. Bump the `v` query whenever
     catalog.json changes: it is the cache-buster a static host needs
     (server.mjs only revalidates .html/.js/.mjs/.css). */
  fetch("catalog.json?v=3", { cache: "no-cache" })
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      if (!data) return;
      readRepo(data);
      adoptSnapshot(catalogSnapshot(data));
    })
    .catch(() => {});

  /* The live sync. Two independent public reads, both CORS-enabled and both
     optional: the repo's own catalog carries the plug-in version, and the
     Releases API is the authority on the desktop app and its assets. Each one
     only speaks when it is ahead of what the page already shows, so publishing
     a release is the whole update — no site edit, no rebuild. The calls wait
     until the tools view is looked at, so the archive home never pays for
     them. */
  function repoCatalogUrl() {
    return `https://raw.githubusercontent.com/${repo.owner}/${repo.repo}/main/catalog.json`;
  }

  function repoReleaseUrl() {
    return `https://api.github.com/repos/${repo.owner}/${repo.repo}/releases/latest`;
  }

  function syncFromGitHub() {
    if (syncStarted) return;
    syncStarted = true;
    Promise.allSettled([
      fetch(repoCatalogUrl(), { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => { if (data) adoptSnapshot(catalogSnapshot(data)); }),
      fetch(repoReleaseUrl(), {
        cache: "no-store",
        headers: { Accept: "application/vnd.github+json" }
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((release) => { if (release) adoptSnapshot(releaseSnapshot(release)); })
    ]);
  }

  /* ---------------------------------------------------------------- tilt */

  const tiltCards = qa("[data-studio-tilt]");
  const MAX_TILT = 5.5;
  let tiltFrame = 0;
  let tiltTarget = null;

  function writeTilt() {
    tiltFrame = 0;
    if (!tiltTarget) return;
    const { card, x, y } = tiltTarget;
    tiltTarget = null;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.max(-1, Math.min(1, ((x - rect.left) / rect.width) * 2 - 1));
    const py = Math.max(-1, Math.min(1, ((y - rect.top) / rect.height) * 2 - 1));
    card.style.setProperty("--rx", `${(-py * MAX_TILT).toFixed(2)}deg`);
    card.style.setProperty("--ry", `${(px * MAX_TILT).toFixed(2)}deg`);
    card.style.setProperty("--px", px.toFixed(3));
    card.style.setProperty("--py", py.toFixed(3));
    card.style.setProperty("--mx", `${(((x - rect.left) / rect.width) * 100).toFixed(1)}%`);
    card.style.setProperty("--my", `${(((y - rect.top) / rect.height) * 100).toFixed(1)}%`);
    card.style.setProperty("--glow", "1");
  }

  function resetTilt(card) {
    card.classList.remove("is-tilting");
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
    card.style.setProperty("--px", "0");
    card.style.setProperty("--py", "0");
    card.style.setProperty("--glow", "0");
  }

  tiltCards.forEach((card) => {
    card.addEventListener("pointerenter", (event) => {
      if (!canTilt() || event.pointerType === "touch") return;
      card.classList.add("is-tilting");
    });
    card.addEventListener("pointermove", (event) => {
      if (!canTilt() || event.pointerType === "touch") return;
      tiltTarget = { card, x: event.clientX, y: event.clientY };
      if (!tiltFrame) tiltFrame = requestAnimationFrame(writeTilt);
    });
    card.addEventListener("pointerleave", () => resetTilt(card));
    card.addEventListener("pointercancel", () => resetTilt(card));
  });

  const stopTilt = () => {
    if (tiltFrame) cancelAnimationFrame(tiltFrame);
    tiltFrame = 0;
    tiltTarget = null;
    tiltCards.forEach(resetTilt);
  };
  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener("change", () => {
      if (!reducedMotion.matches) return;
      stopTilt();
    });
    finePointer.addEventListener("change", () => { if (!finePointer.matches) stopTilt(); });
  }
  /* Leaving the view while a card is tilted never fires pointerleave, because
     the section goes `hidden` under the pointer. Settle it on the way out so a
     return never shows a stale angle. The same observer starts the release
     sync the first time the tools view is actually looked at. */
  new MutationObserver(() => {
    if (!section.hidden) {
      syncFromGitHub();
      return;
    }
    stopTilt();
    if (buildsOpen) setBuilds(false, false);
  }).observe(section, { attributes: true, attributeFilter: ["hidden"] });
  if (!section.hidden) syncFromGitHub();

  /* ------------------------------------------------------ plug-in placeholder */

  /* The faceplate is a lazy image on a black frame. Until it has decoded the
     frame holds the original flat logo, turning in place, so the wait is the
     brand rather than an empty square. A cache hit is marked on the spot. */
  const media = section.querySelector("[data-studio-media]");
  const pluginImg = media && media.querySelector(".studio-card__plugin-img");
  if (media && pluginImg) {
    const settleMedia = () => media.classList.add("is-loaded");
    if (pluginImg.complete && pluginImg.naturalWidth) settleMedia();
    else {
      pluginImg.addEventListener("load", settleMedia, { once: true });
      pluginImg.addEventListener("error", settleMedia, { once: true });
    }
  }

  /* ------------------------------------------------------- download rows */

  /* A download row is a button, not a link. The release asset is served with
     `Content-Disposition: attachment`, so a detached, invisible frame streams it
     to the browser's download manager while the storefront stays on screen. */
  function downloadFrame(url) {
    const frame = document.createElement("iframe");
    frame.className = "studio-dl-frame";
    frame.title = "MANAGER DOWNLOAD";
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    frame.src = url;
    document.body.appendChild(frame);
    /* The frame keeps the response alive while the file streams; it is dropped
       well after any download manager has taken the transfer over. */
    window.setTimeout(() => frame.remove(), 120000);
  }

  /* The clicked row wears the brand flower while the transfer is handed over:
     the platform glyph gives way to a small turning mark, and the row settles
     back to rest as soon as the download has been triggered. Under reduced
     motion the mark is shown still (no clock) and settles sooner. */
  const DOWNLOAD_FEEDBACK_MS = 1100;
  const downloadTimers = new WeakMap();

  function settleDownload(row) {
    const timer = downloadTimers.get(row);
    if (timer) window.clearTimeout(timer);
    downloadTimers.delete(row);
    row.classList.remove("is-downloading");
    row.removeAttribute("aria-busy");
  }

  function markDownloading(row) {
    const timer = downloadTimers.get(row);
    if (timer) window.clearTimeout(timer);
    row.classList.add("is-downloading");
    row.setAttribute("aria-busy", "true");
    downloadTimers.set(
      row,
      window.setTimeout(() => settleDownload(row), reducedMotion.matches ? 420 : DOWNLOAD_FEEDBACK_MS)
    );
  }

  /* The all-builds plaque is the only download surface, so one wiring pass
     covers every build row. */
  qa("[data-studio-build]").forEach((row) => {
    row.addEventListener("click", () => {
      if (row.classList.contains("is-downloading")) return;
      const key = row.getAttribute("data-studio-build");
      const url = downloadUrls[key];
      if (!url) return;
      markDownloading(row);
      downloadFrame(url);
    });
  });

  /* ------------------------------------------------------ all builds plaque */

  /* The plug-in has no standalone installer: the CTA hangs the MANAGER plaque
     from the header, and it gathers every build and the current release
     number. The plaque is fixed to the viewport, so it never joins the catalog
     grid; it drops on a cord when opened, retracts before it is hidden, and
     closes from its own button, from the CTA again, or with Escape. */
  const buildsCard = document.getElementById("studio-builds");
  const buildsHang = buildsCard && buildsCard.querySelector(".studio-builds__hang");
  const buildsToggle = section.querySelector("[data-studio-builds-toggle]");
  const buildsClose = section.querySelector("[data-studio-builds-close]");
  const BUILD_HIDE_BUFFER_MS = 140;
  const BUILD_FALLBACK_RETRACT_MS = 560;
  let buildsOpen = false;
  let buildsHideTimer = 0;
  let buildsHideListener = null;

  /* Drop the pending hide work in one place: a reopen (or a route change) must
     never leave a stale timer/listener that hides a plaque which is already
     coming back down. */
  function cancelBuildsHide() {
    if (buildsHideTimer) {
      window.clearTimeout(buildsHideTimer);
      buildsHideTimer = 0;
    }
    if (buildsHideListener && buildsCard) {
      buildsCard.removeEventListener("animationend", buildsHideListener);
      buildsHideListener = null;
    }
  }

  function hideBuildsPlaque() {
    if (!buildsCard) return;
    cancelBuildsHide();
    buildsCard.hidden = true;
    buildsCard.classList.remove("is-closing");
  }

  /* The cord, hook and plaque are one animated rig, so a single `animationend`
     on the wrapper is the exact moment the combined retraction is complete.
     The duration is read back from CSS rather than duplicated here, and a
     fallback timer covers a skipped event (a paused page, an interrupted
     animation) without ever hiding the plaque early. */
  function retractDurationMs() {
    if (!buildsCard) return BUILD_FALLBACK_RETRACT_MS;
    const styles = window.getComputedStyle(buildsCard);
    const raw = (styles.animationDuration || "").split(",")[0].trim();
    const value = parseFloat(raw);
    if (!Number.isFinite(value) || value <= 0) return BUILD_FALLBACK_RETRACT_MS;
    return /ms$/.test(raw) ? value : value * 1000;
  }

  function armBuildsHide() {
    if (!buildsCard) return;
    const onEnd = (event) => {
      if (event.target !== buildsCard || event.animationName !== "studioRigRetract") return;
      hideBuildsPlaque();
    };
    buildsHideListener = onEnd;
    buildsCard.addEventListener("animationend", onEnd);
    buildsHideTimer = window.setTimeout(hideBuildsPlaque, retractDurationMs() + BUILD_HIDE_BUFFER_MS);
  }

  function setBuilds(open, returnFocus) {
    if (!buildsCard) return;
    const next = Boolean(open);
    const wasOpen = buildsOpen;
    buildsOpen = next;
    if (buildsToggle) buildsToggle.setAttribute("aria-expanded", next ? "true" : "false");
    cancelBuildsHide();
    if (!reducedMotion.matches) resetTilt(buildsHang || buildsCard);
    if (!next) {
      if (wasOpen || !buildsCard.hidden) {
        buildsCard.classList.remove("is-open");
        if (reducedMotion.matches) {
          buildsCard.hidden = true;
          buildsCard.classList.remove("is-closing");
        } else {
          buildsCard.classList.add("is-closing");
          armBuildsHide();
        }
      }
      if (returnFocus && buildsToggle) buildsToggle.focus({ preventScroll: true });
      return;
    }
    buildsCard.hidden = false;
    buildsCard.classList.remove("is-closing", "is-open");
    /* Read layout between the two classes so the drop restarts even when the
       plaque is reopened while it is still retracting. */
    void buildsCard.offsetWidth;
    buildsCard.classList.add("is-open");
    if (buildsClose) buildsClose.focus({ preventScroll: true });
  }

  if (buildsToggle) {
    buildsToggle.addEventListener("click", () => setBuilds(!buildsOpen, true));
  }
  if (buildsClose) {
    buildsClose.addEventListener("click", () => setBuilds(false, true));
  }
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !buildsOpen) return;
    setBuilds(false, true);
  });

  /* ------------------------------------------------------------- lock */

  /* The studio catalog publishes at 23:00 on 4 December 2026. Until that
     instant the catalog is visible but locked: a live countdown shows when it
     opens, the download rows are disabled, and the moment the clock lands the
     lock drops on its own — no refresh, no reload. The clock honours the same
     `?now=` / `window.KYROlll_NOW` override as the beat catalog, so a preview
     or a test can stand at any moment. */
  const UNLOCK_AT = Date.parse('2026-12-04T23:00:00+02:00');
  const CLOCK_OFFSET = (function () {
    let override = null;
    if (typeof window !== 'undefined' && window.KYROlll_NOW != null) {
      const v = window.KYROlll_NOW;
      const t = typeof v === 'number' ? v : (/^-?\d+$/.test(String(v).trim()) ? Number(v) : Date.parse(v));
      if (Number.isFinite(t)) override = t;
    }
    if (override == null && typeof location !== 'undefined' && location.search) {
      try {
        const q = new URLSearchParams(location.search).get('now');
        if (q != null) {
          const t = /^-?\d+$/.test(q.trim()) ? Number(q) : Date.parse(q);
          if (Number.isFinite(t)) override = t;
        }
      } catch (error) { override = null; }
    }
    return override == null ? 0 : override - Date.now();
  })();
  function studioNow() { return Date.now() + CLOCK_OFFSET; }
  function isUnlocked() { return studioNow() >= UNLOCK_AT; }
  function msUntilUnlock() { return Math.max(0, UNLOCK_AT - studioNow()); }
  function formatStudioCountdown(ms) {
    const total = Math.max(0, Math.floor(Number(ms) / 1000));
    const pad = (n) => ('0' + n).slice(-2);
    return pad(Math.floor(total / 3600)) + ':' + pad(Math.floor((total % 3600) / 60)) + ':' + pad(total % 60);
  }

  const lockEl = section.querySelector('[data-studio-lock]');
  const countdownEl = section.querySelector('[data-studio-countdown]');

  function applyStudioLock() {
    const unlocked = isUnlocked();
    if (lockEl) lockEl.hidden = unlocked;
    section.classList.toggle('is-studio-locked', !unlocked);
    qa('[data-studio-build]').forEach((row) => {
      if (unlocked) {
        row.removeAttribute('disabled');
        row.removeAttribute('aria-disabled');
      } else {
        row.setAttribute('disabled', '');
        row.setAttribute('aria-disabled', 'true');
      }
    });
    if (!unlocked && countdownEl) {
      countdownEl.textContent = formatStudioCountdown(msUntilUnlock());
    }
  }

  function tickStudioLock() {
    applyStudioLock();
    if (isUnlocked()) return;
    window.setTimeout(tickStudioLock, 1000);
  }

  applyStudioLock();
  if (!isUnlocked()) {
    window.setTimeout(tickStudioLock, 1000);
    const wait = msUntilUnlock();
    if (wait > 0 && wait < 2147483647) {
      window.setTimeout(applyStudioLock, wait);
    }
  }

  /* ------------------------------------------------------- copy the command */

  const copyButton = section.querySelector("[data-studio-copy]");
  const command = section.querySelector("[data-studio-command]");
  const copyLabel = section.querySelector("[data-studio-copy-label]");
  const copyStatus = section.querySelector("[data-studio-copy-status]");
  let copyTimer = 0;

  function selectCommand() {
    if (!command) return;
    const range = document.createRange();
    range.selectNodeContents(command);
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function writeClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      const field = document.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.top = "-1000px";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      field.setSelectionRange(0, field.value.length);
      let copied = false;
      try { copied = document.execCommand("copy"); } catch (error) { copied = false; }
      field.remove();
      if (copied) resolve();
      else reject(new Error("copy unavailable"));
    });
  }

  function resetCopyFeedback() {
    window.clearTimeout(copyTimer);
    copyTimer = 0;
    if (copyButton) copyButton.dataset.copied = "false";
    if (copyLabel) copyLabel.textContent = "COPY COMMAND";
    if (copyStatus) {
      copyStatus.textContent = "ONE CLICK — READY TO PASTE IN TERMINAL";
      copyStatus.classList.remove("is-live");
    }
  }

  if (copyButton && command) {
    copyButton.addEventListener("click", () => {
      const text = command.textContent.trim();
      writeClipboard(text).then(() => {
        window.clearTimeout(copyTimer);
        copyButton.dataset.copied = "true";
        if (copyLabel) copyLabel.textContent = "COPIED";
        if (copyStatus) {
          copyStatus.textContent = "COPIED TO CLIPBOARD — PASTE IT IN TERMINAL AND PRESS RETURN.";
          copyStatus.classList.add("is-live");
        }
        copyTimer = window.setTimeout(resetCopyFeedback, 2600);
      }).catch(() => {
        selectCommand();
        if (copyButton) copyButton.dataset.copied = "false";
        if (copyLabel) copyLabel.textContent = "COPY COMMAND";
        if (copyStatus) {
          copyStatus.textContent = "CLIPBOARD BLOCKED — THE COMMAND IS SELECTED; COPY IT MANUALLY.";
          copyStatus.classList.add("is-live");
        }
      });
    });
  }
})();
