/* kyrolll — the elite PDF license generator.
 *
 * A dependency-free PDF writer. Every issued license is a single dark branded
 * certificate, redesigned around one centered hero: the 3D flower mark in the
 * middle of the masthead — floating free, with no box, frame or plate around
 * it — the kyrolll wordmark beneath it, a full-width divider, then the title,
 * the hero serial block, one ruled metadata row, the numbered clauses and two
 * pre-filled signature blocks over a document-control footer with a vector
 * barcode.
 *
 * The LICENSEE block carries the signature captured in the gate's
 * review-and-sign step on `download.html` (see `downloads.js`). A typed
 * signature is set large on its rule; a *drawn* one is re-emitted as vector
 * strokes in pure crisp white, so it stays crisp at any zoom and the document
 * stays monochrome. Both pads are pre-filled and dated, so no license ever goes
 * out blank.
 *
 * The LICENSOR block, bottom-right, is closed by the store's official approval
 * stamp: the 3D flower mark — the same `/DCTDecode` image that leads the masthead
 * — set inside a razor-sharp architectural brand plate. A crisp white outer
 * hairline and a silver inner hairline (with the master frame's white corner
 * ticks) open the box; the flower and the official `kyrolll 0001` wordmark
 * graphic then sit tight together as one centred lockup, with no duplicate
 * vector wordmark or extra legend on the plate.
 * Nothing is drawn behind the LICENSEE signature any more: the customer signs on
 * a clean field, never over the brand mark, and the full name that signed rides
 * in the LICENSEE metadata micro-line even when a hand-drawn mark is used.
 *
 * The document is 100% ALL CAPS: every string runs through `toAscii`, which
 * uppercases it; only the brand wordmark, the license serial and the producer
 * credit keep their authored lowercase branding. The palette is
 * strictly monochromatic — deep matte black (#0B0B0B), crisp pure white
 * (#FFFFFF) and silver (#A1A1A1) — every channel equal, so there is no blue (or
 * any other hue) anywhere in the document: not a line, not an accent, not a
 * border. The borders themselves are pure white and silver: a crisp white outer
 * frame with a silver inner hairline, silver rules and silver column separators.
 *
 * Every issuance mints a fresh serial (`kyrolll-<year>-<SLUG>-<6 random digits>`
 * from `crypto.getRandomValues`), so no two licenses ever share an id, and the
 * serial shown on `download.html` is exactly the one printed in the PDF. The
 * serial and the brand wordmark are the two strings that keep their authored
 * case (`kyrolll`, never shouted into `KYROLLL`); everything else is uppercase.
 *
 * One layout rule holds the whole document together: it must stay on a single
 * page. `FOOT_Y` is the hard floor the flow may not cross, and `ensure(...)`
 * reserves space for every block that must not be split. The exclusive
 * package — and, on an artwork drop, its cover-art clauses — is the tightest
 * fit, so it sets `SIG_LEAD` (20 pt) — the clearance that opens the band the LICENSOR approval stamp
 * stands in while still landing the signature block above the floor. Any new
 * block, bigger flower or looser leading has to be paid for by reclaiming the
 * same space above it.
 *
 * There is one audio grant and it is identical for every beat: a 100% EXCLUSIVE,
 * first-come, first-served license of full ownership. The claimant receives all
 * rights, owes no royalties and must carry the beat's producer credit on every
 * release (see `KYROlll_CREDIT` / `creditFor` in `catalog.js`); the beat is
 * retired and never licensed again. A drop that ships an original hand-drawn
 * cover adds two clauses: an exclusive license to use that artwork as the
 * official release cover, and kyrolll's retained 100% ownership/copyright/IP in
 * the drawing itself (for exhibitions, prints, art books and merchandise). The
 * masthead subtitle and clauses state that grant, and the document still fits on
 * one page.
 */
(function () {
  "use strict";

  const FLOWER_SRC = "assets/kyrolll-flower-label.png?v=1";
  const SEAL_SRC = "assets/kyrolll-0001.jpg?v=2";
  const SERIAL_PREFIX = "kyrolll";
  const SUPPORT_EMAIL = "kyrolll00@gmail.com";
  const STORE_URL = "www.kyrolll.store";
  const SEAL_FLOWER = 28;          // points — the 3D flower inside the stamp's left compartment
  const SEAL_PLATE_H = 46;         // height of the LICENSOR approval stamp plate
  const SIG_LEAD = 22;             // clearance above the signature band (the stamp's room)

  /* ------------------------------------------------------ font metrics */
  /* Adobe AFM advance widths for Helvetica / Helvetica-Bold, ASCII 32..126,
     per 1000 units. The base-14 fonts are guaranteed present, so measuring with
     their own metrics gives exact column alignment with nothing embedded. */
  const HELV = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584
  ];
  const HELVB = [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
    975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
    333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
    611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584
  ];

  /* Helvetica is the base-14 font, so nothing is embedded; the only characters
     it cannot draw are the typographic ones, which fold to ASCII first. Every
     ordinary string in the document goes through here, and the very first thing
     it does is force uppercase. Only the brand wordmark, license serial and
     producer credit pass through `toAsciiExact` to keep their lowercase brand
     casing. */
  function toAscii(value) {
    return String(value == null ? "" : value)
      .toUpperCase()
      .replace(/[\u2014\u2013]/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u00ae\u00a9]/g, "(c)")
      .replace(/\u00b7/g, "-")
      .replace(/[\u2192\u2197]/g, ">")
      .replace(/[^\x20-\x7E]/g, "");
  }

  /* The brand wordmark and the license serial keep their authored case: the
     name is lowercase `kyrolll` and must not be shouted into `KYROLLL`. This
     sanitises to printable ASCII without uppercasing. */
  function toAsciiExact(value) {
    return String(value == null ? "" : value)
      .replace(/[\u2014\u2013]/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u00ae\u00a9]/g, "(c)")
      .replace(/\u00b7/g, "-")
      .replace(/[\u2192\u2197]/g, ">")
      .replace(/[^\x20-\x7E]/g, "");
  }

  function escapePdfString(value) {
    return String(value == null ? "" : value)
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");
  }

  function measure(str, font, size) {
    const table = font === "F2" ? HELVB : HELV;
    const text = String(str == null ? "" : str);
    let units = 0;
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i);
      units += (code >= 32 && code <= 126) ? table[code - 32] : 556;
    }
    return units * size / 1000;
  }

  /* Width-driven wrap (not character-count), so columns never overflow. */
  function wrapToWidth(text, font, size, maxWidth) {
    const words = toAscii(text).split(/\s+/);
    const lines = [];
    let line = "";
    words.forEach((word) => {
      if (!word) return;
      const next = line ? line + " " + word : word;
      if (measure(next, font, size) > maxWidth && line) { lines.push(line); line = word; }
      else { line = next; }
    });
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  function toBytes(value) { return new TextEncoder().encode(value); }

  function concatBytes() {
    const parts = Array.prototype.slice.call(arguments);
    let length = 0;
    parts.forEach((part) => { length += part.length; });
    const out = new Uint8Array(length);
    let offset = 0;
    parts.forEach((part) => { out.set(part, offset); offset += part.length; });
    return out;
  }

  /* ------------------------------------------------------------ serials */

  function randomDigits(count) {
    const values = new Uint32Array(count);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(values);
    else for (let i = 0; i < count; i += 1) values[i] = Math.floor(Math.random() * 4294967296);
    let out = "";
    for (let i = 0; i < count; i += 1) out += String(values[i] % 10);
    return out;
  }

  /* `kyrolll-2026-FLESH-482913` / `kyrolll-2026-THE-FLOW-482913` — one unique
     serial per issued license. The slug keeps its internal hyphens (so a
     multi-word beat reads as itself), but never a leading or trailing one. */
  function makeLicenseId(beat) {
    const year = String(new Date().getFullYear());
    const raw = toAscii((beat && (beat.slug || beat.id)) || "BEAT").toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const slug = ((raw || "BEAT").slice(0, 12).replace(/-+$/g, "") || "BEAT");
    return SERIAL_PREFIX + "-" + year + "-" + slug + "-" + randomDigits(6);
  }

  /* ---------------------------------------------------- the still flower */

  /* `undefined` = not attempted yet, `null` = attempted and unusable, object =
     ready. The distinction lets `generateLicensePDF` build synchronously on the
     very first click once the flower has been warmed, while still degrading to a
     text-only document when the image cannot be decoded. */
  let flowerCache;

  function flowerJpeg() {
    if (flowerCache !== undefined) return Promise.resolve(flowerCache);
    return new Promise((resolve) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#0b0b0b";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(image, 0, 0);
          let ink = { x0: 0, y0: 0, x1: 1, y1: 1 };
          /* Flatten the mark onto the field: any near-black background pixel is
             snapped to the page's own #0B0B0B so the flat logo floats instead of
             carrying a shaded square behind it. */
          try {
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const px = data.data;
            let minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1;
            for (let i = 0; i < px.length; i += 4) {
              const lum = (px[i] + px[i + 1] + px[i + 2]) / 3;
              if (lum < 40) {
                px[i] = 11; px[i + 1] = 11; px[i + 2] = 11;
              } else if (lum > 70) {
                const p = i / 4;
                const x = p % canvas.width;
                const yy = (p - x) / canvas.width;
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (yy < minY) minY = yy;
                if (yy > maxY) maxY = yy;
              }
            }
            ctx.putImageData(data, 0, 0);
            /* The ink box (normalised) lets the stamp centre the flower and
               the wordmark as one lockup without the still's own black margin
               counting as part of the mark. */
            if (maxX >= minX && maxY >= minY) {
              ink = {
                x0: minX / canvas.width,
                y0: minY / canvas.height,
                x1: (maxX + 1) / canvas.width,
                y1: (maxY + 1) / canvas.height
              };
            }
          } catch (err) { /* leave as drawn if the canvas is tainted */ }
          const base64 = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
          const binary = atob(base64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
          flowerCache = { bytes: bytes, width: canvas.width, height: canvas.height, ink: ink };
          resolve(flowerCache);
        } catch (err) { flowerCache = null; resolve(null); }
      };
      image.onerror = () => { flowerCache = null; resolve(null); };
      image.src = FLOWER_SRC;
    });
  }

  /* ---------------------------------------------------- the seal graphic */

  /* The official "kyrolll 0001" wordmark graphic, embedded beside the flower
     emblem in the LICENSOR approval stamp. It degrades to the typed wordmark
     when the asset cannot be decoded, so the PDF is never blocked by it. */
  let sealCache;
  function sealJpeg() {
    if (sealCache !== undefined) return Promise.resolve(sealCache);
    return new Promise((resolve) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        try {
          let canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#0b0b0b";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(image, 0, 0);
          /* Key the plate's own near-black field to the page's #0B0B0B, so the
             graphic can be drawn anywhere on the certificate (the stamp and
             the masthead) without its bounding box showing as a slightly
             different black rectangle. The ink's bounding box is tracked at the
             same time and the plate cropped to it, so the artwork carries no
             black padding: in the seal it can sit right against the flower
             emblem, and the masthead draws it at its true ink size. */
          try {
            const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = px.data;
            let minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1;
            for (let i = 0; i < data.length; i += 4) {
              const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
              if (lum < 40) {
                data[i] = 11; data[i + 1] = 11; data[i + 2] = 11;
              } else if (lum > 48) {
                const p = i / 4;
                const x = p % canvas.width;
                const yy = (p - x) / canvas.width;
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (yy < minY) minY = yy;
                if (yy > maxY) maxY = yy;
              }
            }
            ctx.putImageData(px, 0, 0);
            if (maxX >= minX && maxY >= minY) {
              const cropped = document.createElement("canvas");
              cropped.width = maxX - minX + 1;
              cropped.height = maxY - minY + 1;
              cropped.getContext("2d").drawImage(
                canvas, minX, minY, cropped.width, cropped.height,
                0, 0, cropped.width, cropped.height
              );
              canvas = cropped;
            }
          } catch (err) { /* leave as drawn if the canvas is tainted */ }
          const base64 = canvas.toDataURL("image/jpeg", 0.92).split(",")[1];
          const binary = atob(base64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
          sealCache = { bytes: bytes, width: canvas.width, height: canvas.height };
          resolve(sealCache);
        } catch (err) { sealCache = null; resolve(null); }
      };
      image.onerror = () => { sealCache = null; resolve(null); };
      image.src = SEAL_SRC;
    });
  }

  /* ------------------------------------------------------------- palette */

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  /* The frame sits close to the trim and the content column fills it edge to
     edge: the certificate reads as a full-bleed document, not a narrow strip
     floating on black. Both margins are equal, and the column stays clear of
     the double frame by the same 16 pt inset on either side. */
  const M = 28;                    // outer margin (minimal, fills the page)
  const INNER = 6;                 // inner hairline inset inside the frame
  const COL_X = M + 16;            // content column, clear of the frame
  const COL_W = PAGE_W - COL_X * 2;
  const MID = PAGE_W / 2;          // the masthead's centre line
  const FOOT_Y = M + 40;           // flow stops here; footer lives below
  const MARK = 104;                // the flower mark, centred in the masthead
  const MARK_TOP = PAGE_H - M - 20;
  /* Strictly monochromatic greys — every channel equal, so the document is deep
     black, crisp white and silver with zero blue cast. The two border values are
     the equal-channel realisation of the requested "#ffffff / #a1a1aa" pair:
     pure #FFFFFF for the frame and #A1A1A1 (the neutral twin of #A1A1AA) for the
     silver hairlines and rules, so the borders read exactly as asked while not
     one blue unit exists anywhere in the file. */
  const BG = "0.043 0.043 0.043 rg";     // #0B0B0B — the deep matte black field
  const FRAME = "1 1 1";                 // #FFFFFF — crisp pure white outer frame
  const HAIR = "0.631 0.631 0.631";      // #A1A1A1 — silver hairline, rules & columns
  const TICK = "1 1 1";                  // #FFFFFF — crisp white corner ticks
  const WHITE = "1 1 1 rg";              // #FFFFFF — crisp pure white
  const SIG_INK = "1 1 1";               // #FFFFFF — the drawn signature's pen (pure crisp white)
  const SEAL_SILVER = "0.533 0.533 0.533";    // #888888 — the approval stamp's inner frame & divider
  const BODY = "0.85 0.85 0.85 rg";
  const MUTED = "0.55 0.55 0.55 rg";

  /* The signature payload: `{ name, strokes, pad }` where the strokes are
     normalised 0..1 polylines off the sign pad (`[[[x, y], ...], ...]`) and
     `pad` is the pad's aspect (`{ w, h }`). A plain string stays supported so a
     caller that only has a typed name keeps working. */
  function normalizeSignature(value) {
    if (!value) return { name: "", strokes: null, pad: null, email: "" };
    if (typeof value === "string") return { name: value.trim(), strokes: null, pad: null, email: "" };
    const strokes = Array.isArray(value.strokes)
      ? value.strokes
        .map((stroke) => (Array.isArray(stroke) ? stroke : [])
          .filter((point) => Array.isArray(point) && point.length === 2)
          .map((point) => [Number(point[0]) || 0, Number(point[1]) || 0]))
        .filter((stroke) => stroke.length > 1)
      : null;
    const pad = value.pad && Number(value.pad.w) > 0 && Number(value.pad.h) > 0
      ? { w: Number(value.pad.w), h: Number(value.pad.h) } : null;
    return {
      name: String(value.name == null ? "" : value.name).trim(),
      strokes: strokes && strokes.length ? strokes : null,
      pad: pad,
      email: String(value.email == null ? "" : value.email).trim()
    };
  }

  /* The strokes, as a cache key fragment — exact, because two different
     drawings must never share a cached blob. */
  function signatureKey(sig) {
    const s = normalizeSignature(sig);
    return s.name + "|" + s.email + "|" + (s.strokes ? JSON.stringify(s.strokes) : "");
  }

  /* ---------------------------------------------------------------- page */

  function buildPdf(data) {
    const flower = data.flower;
    const seal = data.seal;
    const sig = data.signature;
    const pages = [];
    let current = null;
    let y = 0;                     // current baseline

    function raw(line) { current += line + "\n"; }

    const stroke = (color, width) => raw(color + " " + width + " RG");
    const hline = (x1, x2, yLine, color, width) => {
      stroke(color, width || 0.6);
      raw(x1.toFixed(2) + " " + yLine.toFixed(2) + " m " + x2.toFixed(2) + " " + yLine.toFixed(2) + " l S");
    };
    const vline = (xLine, y1, y2, color, width) => {
      stroke(color, width || 0.6);
      raw(xLine.toFixed(2) + " " + y1.toFixed(2) + " m " + xLine.toFixed(2) + " " + y2.toFixed(2) + " l S");
    };
    const box = (x, boxY, w, h, color, width) => {
      stroke(color, width || 0.6);
      raw(x.toFixed(2) + " " + boxY.toFixed(2) + " " + w.toFixed(2) + " " + h.toFixed(2) + " re S");
    };
    /* A full-width silver divider — the masthead's cut line. */
    const rule = (yLine, color, width) => hline(COL_X, COL_X + COL_W, yLine, color, width);

    /* One run of text at a baseline. Letter-spacing uses the text-space `Tc`
       operator: the run stays a single string, so the PDF remains searchable
       and copyable — a legal document, not a stack of loose glyphs. (Verified:
       `Tc` adds its value in points per gap, unscaled by the font size.) */
    const put = (x, baseline, str, font, size, color, tracking) => {
      const text = toAscii(str);
      raw("BT /" + font + " " + size + " Tf " + (tracking || 0) + " Tc " + color + " " +
        x.toFixed(2) + " " + baseline.toFixed(2) + " Td (" + escapePdfString(text) + ") Tj ET");
      return tracking ? measure(text, font, size) + tracking * Math.max(0, text.length - 1) : measure(text, font, size);
    };
    const putTracked = put;
    const trackedWidth = (str, font, size, tracking) => {
      const text = toAscii(str);
      return measure(text, font, size) + tracking * Math.max(0, text.length - 1);
    };
    const putRight = (xRight, baseline, str, font, size, color, tracking) => {
      const w = tracking ? trackedWidth(str, font, size, tracking) : measure(str, font, size);
      return put(xRight - w, baseline, str, font, size, color, tracking);
    };
    const putRightExact = (xRight, baseline, str, font, size, color, tracking) => {
      const w = tracking ? trackedWidthExact(str, font, size, tracking) : measure(str, font, size);
      return putExact(xRight - w, baseline, str, font, size, color, tracking);
    };
    const putCenter = (cx, baseline, str, font, size, color, tracking) => {
      const w = tracking ? trackedWidth(str, font, size, tracking) : measure(str, font, size);
      return put(cx - w / 2, baseline, str, font, size, color, tracking);
    };
    /* The same run, but case-preserving — used only for the brand wordmark and
       the license serial, which keep their authored `kyrolll` casing. */
    const putExact = (x, baseline, str, font, size, color, tracking) => {
      const text = toAsciiExact(str);
      raw("BT /" + font + " " + size + " Tf " + (tracking || 0) + " Tc " + color + " " +
        x.toFixed(2) + " " + baseline.toFixed(2) + " Td (" + escapePdfString(text) + ") Tj ET");
      return tracking ? measure(text, font, size) + tracking * Math.max(0, text.length - 1) : measure(text, font, size);
    };
    const trackedWidthExact = (str, font, size, tracking) => {
      const text = toAsciiExact(str);
      return measure(text, font, size) + tracking * Math.max(0, text.length - 1);
    };
    const putCenterExact = (cx, baseline, str, font, size, color, tracking) => {
      const w = tracking ? trackedWidthExact(str, font, size, tracking) : measure(str, font, size);
      return putExact(cx - w / 2, baseline, str, font, size, color, tracking);
    };
    /* A micro-line that must never run into the neighbouring column (the LICENSEE
       metadata line can carry the signature's full name AND the address): step
       the size and tracking down until the one line fits its own rule. */
    const putMicro = (x, baseline, str, maxW) => {
      const text = toAscii(str);
      let size = 6.5, tracking = 0.9;
      while (size > 4.6 && measure(text, "F1", size) + tracking * Math.max(0, text.length - 1) > maxW) {
        size -= 0.25;
        if (tracking > 0) tracking = Math.max(0, tracking - 0.1);
      }
      putTracked(x, baseline, text, "F1", size, MUTED, tracking);
    };

    /* The dark field, the double frame with its corner ticks and — the mark the
       whole page is built around — the flower, centred in the masthead. */
    const chrome = () => {
      raw(BG + " 0 0 " + PAGE_W + " " + PAGE_H + " re f");
      box(M, M, PAGE_W - M * 2, PAGE_H - M * 2, FRAME, 1);
      box(M + INNER, M + INNER, PAGE_W - (M + INNER) * 2, PAGE_H - (M + INNER) * 2, HAIR, 0.6);
      const t = 13;
      const corners = [
        [M + INNER, M + INNER, 1, 1],
        [PAGE_W - M - INNER, M + INNER, -1, 1],
        [M + INNER, PAGE_H - M - INNER, 1, -1],
        [PAGE_W - M - INNER, PAGE_H - M - INNER, -1, -1]
      ];
      corners.forEach((c) => {
        hline(c[0], c[0] + t * c[2], c[1], TICK, 1);
        vline(c[0], c[1], c[1] + t * c[3], TICK, 1);
      });
      if (flower) {
        const imgX = (PAGE_W - MARK) / 2;
        const imgY = MARK_TOP - MARK;
        /* The hero mark floats: the still is composited on the field's own
           #0B0B0B, so it lands invisibly on the page — and there is deliberately
           no box, plate or frame around it. Nothing outlines the flower. */
        raw("q " + MARK.toFixed(2) + " 0 0 " + MARK.toFixed(2) + " " + imgX.toFixed(2) + " " + imgY.toFixed(2) + " cm /Im1 Do Q");
      }
    };

    const ensure = (height) => {
      if (y - height < FOOT_Y) { startPage(); return true; }
      return false;
    };

    /* Flow primitives, all expressed as a moving baseline. The clause section
       is composed twice (measure, then draw), so a solved amount of extra air
       is added per gap there; everywhere else the cadence is fixed. */
    let spread = 0;        // extra points added to every clause-section gap
    let spreadZone = false;
    let spreadGaps = 0;    // how many gaps the clause section made
    const gap = (amount) => {
      if (spreadZone) {
        spreadGaps += 1;
        y -= amount + spread;
        return;
      }
      y -= amount;
    };
    /* A clause heading, optionally answered on its own baseline by a value at
       the right edge of the column — clause 2.0 prints the mandatory credit
       there, so the producer's name sits beside the clause that requires it
       instead of taking a separate line below. The right-hand run steps its
       size down until it clears the label, so a long collaboration credit can
       never collide with the heading. It is case-preserving (`putExact`),
       because the credit's `kyrolll` is the brand wordmark. */
    const heading = (label, rightValue) => {
      ensure(26);
      gap(4);
      const labelWidth = trackedWidth(label, "F2", 10, 0.4);
      putTracked(COL_X, y, label, "F2", 10, WHITE, 0.4);
      if (rightValue) {
        const text = toAsciiExact(rightValue);
        /* The credit sits immediately beside the clause heading instead of being
           pushed out to the far right edge of the line. */
        const gapX = 16;
        const avail = COL_W - labelWidth - gapX;
        let size = 10;
        while (size > 6 && trackedWidthExact(text, "F2", size, 0.6) > avail) size -= 0.5;
        putExact(COL_X + labelWidth + gapX, y, text, "F2", size, WHITE, 0.6);
      }
      gap(7);
      rule(y + 3, HAIR, 0.6);
      gap(7);
    };
    const LEAD = 3.9;
    const paragraph = (text, size, indent) => {
      const s = size || 9;
      const inset = Number(indent) || 0;
      wrapToWidth(text, "F1", s, COL_W - inset).forEach((line) => {
        ensure(s + 4);
        put(COL_X + inset, y, line, "F1", s, BODY, 0);
        gap(s + LEAD);
      });
    };
    const bullet = (text) => {
      const s = 9;
      const lines = wrapToWidth(text, "F1", s, COL_W - 14);
      ensure(lines.length * (s + LEAD));
      put(COL_X, y, "-", "F2", s, BODY, 0);
      lines.forEach((line, i) => {
        if (i) gap(s + LEAD);
        put(COL_X + 14, y, line, "F1", s, BODY, 0);
        gap(s + LEAD);
      });
    };

    /* A ruled metadata row: micro-labels on one baseline, bold values on the
       row below, hairline columns between them and a hairline rule under the
       lot. It is laid out as a real grid — every column shares the label and
       value baselines and the row is as tall as its tallest value — because
       one measured row of four is what buys the centered masthead its room
       without ever pushing the stems license onto a second page. */
    const gridRow = (pairs, weights) => {
      const total = weights.reduce((sum, w) => sum + w, 0);
      const columns = pairs.map((pair, i) => {
        const colW = COL_W * weights[i] / total;
        return {
          label: pair.label,
          x: COL_X + COL_W * weights.slice(0, i).reduce((sum, w) => sum + w, 0) / total,
          lines: wrapToWidth(pair.value, "F2", 9.5, colW - 14).slice(0, 2)
        };
      });
      const rows = columns.reduce((max, col) => Math.max(max, col.lines.length), 1);
      const labelY = y;
      ensure(13 + rows * 12 + 20);
      columns.forEach((col) => putTracked(col.x, labelY, col.label, "F1", 7, MUTED, 0.5));
      gap(13);
      for (let r = 0; r < rows; r += 1) {
        columns.forEach((col) => { if (col.lines[r]) put(col.x, y, col.lines[r], "F2", 9.5, WHITE, 0); });
        gap(12);
      }
      gap(4);
      columns.forEach((col, i) => { if (i > 0) vline(col.x - 7, y + 6, labelY + 8, HAIR, 0.6); });
      rule(y + 8, HAIR, 0.6);
      gap(14);
    };

    /* The drawn signature: the pointer polylines off the sign pad, re-emitted as
       real vector strokes in pure crisp white (#FFFFFF) — zero blue or lavender.
       Nothing rasterised, nothing embedded — the mark stays crisp at any zoom
       and cannot carry a hue into the document. */
    const drawSignature = (strokes, pad, bx, by, bw, bh) => {
      const aspect = pad && pad.w > 0 && pad.h > 0 ? pad.w / pad.h : bw / bh;
      const scale = Math.min(bw / (aspect * 100), bh / 100);
      const drawW = aspect * 100 * scale;
      const drawH = 100 * scale;
      const x0 = bx + (bw - drawW) / 2;
      const y0 = by;
      raw("1 J 1 j 1.05 w");
      stroke(SIG_INK, 1.05);
      strokes.forEach((points) => {
        let path = "";
        points.forEach((point, i) => {
          const px = x0 + Math.min(Math.max(point[0], 0), 1) * drawW;
          const py = y0 + (1 - Math.min(Math.max(point[1], 0), 1)) * drawH;
          path += px.toFixed(2) + " " + py.toFixed(2) + (i ? " l " : " m ");
        });
        raw(path + "S");
      });
      raw("0 J 0 j");
    };

    /* The LICENSOR approval stamp: a precision architectural brand plate, aligned
       with the LICENSOR (kyrolll) column above its signature line. A crisp white
       outer hairline and a silver inner hairline — carrying the same white corner
       ticks the master frame wears — open the box; the 3D flower mark and the
       official `kyrolll 0001` wordmark graphic then read as one tight lockup,
       centred on the plate with the wordmark's ink a couple of points from the
       flower's petals. The graphic is cropped to its ink at load, so its black
       margin never pads the gap, and no duplicate vector wordmark is printed on
       the plate. It is real vector ink plus the masthead's own embedded image, so
       it costs the file nothing extra and carries no hue. */
    const licensorStamp = (x, bottom, w, h) => {
      const inset = 2.5;
      box(x, bottom, w, h, FRAME, 1);
      box(x + inset, bottom + inset, w - inset * 2, h - inset * 2, SEAL_SILVER, 0.5);
      const t = 5;
      const corners = [
        [x + inset, bottom + inset, 1, 1],
        [x + w - inset, bottom + inset, -1, 1],
        [x + inset, bottom + h - inset, 1, -1],
        [x + w - inset, bottom + h - inset, -1, -1]
      ];
      corners.forEach((c) => {
        hline(c[0], c[0] + t * c[2], c[1], FRAME, 1);
        vline(c[0], c[1], c[1] + t * c[3], FRAME, 1);
      });
      /* One lockup: the flower, then the official wordmark graphic tight beside
         it. The flower's own still carries a black margin, so its ink box (read
         off the image) is what gets centred; the seal graphic is already cropped
         to its ink, so the gap is exactly the two points set here. */
      const fw = SEAL_FLOWER;
      const fInk = flower ? fw * (flower.ink ? flower.ink.x1 - flower.ink.x0 : 1) : 0;
      const gap = flower ? 2.4 : 0;
      const sealH = 12;
      const sealW = seal ? sealH * (seal.width / seal.height) : 0;
      const fallbackW = seal ? 0 : trackedWidthExact("kyrolll 0001", "F1", 8, 0.6);
      const lockW = fInk + gap + (seal ? sealW : fallbackW);
      const lockX = x + (w - lockW) / 2;
      if (flower) {
        const fDrawX = lockX - fw * (flower.ink ? flower.ink.x0 : 0);
        raw("q " + fw.toFixed(2) + " 0 0 " + fw.toFixed(2) + " " +
          fDrawX.toFixed(2) + " " + (bottom + h / 2 - fw / 2).toFixed(2) + " cm /Im1 Do Q");
      }
      if (seal) {
        raw("q " + sealW.toFixed(2) + " 0 0 " + sealH.toFixed(2) + " " +
          (lockX + fInk + gap).toFixed(2) + " " + (bottom + h / 2 - sealH / 2).toFixed(2) + " cm /Im2 Do Q");
      } else {
        /* Fallback only when the graphic cannot decode: the vector issue
           wordmark takes the same slot beside the flower, so the plate still
           carries its inscription and no other copy is added. */
        putExact(lockX + fInk + gap, bottom + h / 2 - 3, "kyrolll 0001", "F1", 8, WHITE, 0.6);
      }
    };

    function startPage() {
      if (current !== null) pages.push(current);
      current = "";
      chrome();
      y = MARK_TOP - MARK;
    }

    /* ------------------------------------------------------- page one */

    /* The certificate is composed twice. The first pass draws with the authored
       cadence and reports where the flow ended; the second pass adds a solved
       amount of air to every gap in the clause section, so the signature band
       closes the page just above the footer instead of leaving a wide dead
       band of black under it. Wrapping never depends on the vertical cadence,
       so both passes break every line identically — only the spacing moves. */
    function composePage(perGap) {
      pages.length = 0;
      current = null;
      spread = perGap;
      spreadZone = false;
      spreadGaps = 0;
      startPage();

      /* Masthead — the centered hero: the mark, the wordmark, the programme name,
       then the divider the title hangs under. The wordmark is the official
       `kyrolll 0001` graphic (the same asset the seal carries), centred under
       the flower; the vector wordmark is only the fallback for a decode that
       failed, so the page is never left brand-less. */
      if (seal) {
        /* The graphic is cropped to its ink at load, so this is its true wordmark
           size — the same visual weight the padded plate carried before, now
           without counting black margin as part of the mark. */
        const wordH = 16;
        const wordW = wordH * (seal.width / seal.height);
        raw("q " + wordW.toFixed(2) + " 0 0 " + wordH.toFixed(2) + " " +
          (MID - wordW / 2).toFixed(2) + " " + (MARK_TOP - MARK - 28.5).toFixed(2) + " cm /Im2 Do Q");
      } else {
        putCenterExact(MID, MARK_TOP - MARK - 25, "kyrolll", "F2", 26, WHITE, 1.4);
      }
      putCenter(MID, MARK_TOP - MARK - 40, "100% EXCLUSIVE OWNERSHIP - ARCHIVE GRANT", "F1", 7.5, MUTED, 1.9);
      rule(MARK_TOP - MARK - 54, FRAME, 0.9);
      putCenter(MID, MARK_TOP - MARK - 79, "CERTIFICATE OF EXCLUSIVE OWNERSHIP", "F2", 19, WHITE, 0.9);
      putCenter(MID, MARK_TOP - MARK - 95, "EXCLUSIVE - WORLDWIDE - PERPETUAL - ROYALTY-FREE", "F1", 7.5, MUTED, 1.5);

      /* Serial block — the hero of the document. */
      const boxTop = MARK_TOP - MARK - 109;
      const boxH = 46;
      box(COL_X, boxTop - boxH, COL_W, boxH, FRAME, 1);
      putTracked(COL_X + 14, boxTop - 13, "LICENSE ID", "F1", 7, MUTED, 1.4);
      putExact(COL_X + 14, boxTop - 33, data.serial, "F2", 15, WHITE, 0.9);
      putRight(COL_X + COL_W - 14, boxTop - 13, "ISSUED", "F1", 7, MUTED, 1.4);
      putRight(COL_X + COL_W - 14, boxTop - 33, data.issued, "F2", 11, WHITE, 0);
      /* 30: the streaming-credit clause below is paid for here, so the artwork
       drop's four clauses still land above the signature band on one page. Do
       not widen this gap without reclaiming the same space. */
      y = boxTop - boxH - 30;

      gridRow([
      { label: "BEAT", value: data.title },
      { label: "PACKAGE", value: data.packageName },
      { label: "BPM / KEY", value: data.bpm + " BPM  -  " + data.key },
      { label: "TERRITORY", value: "WORLDWIDE" }
      ], [1.7, 1.25, 0.85, 0.85]);

      /* A sample-based drop carries its source record as its own metadata line,
       separate from the producer credit. Only drops with a sample print it, so
       every other certificate keeps its original one-row layout. */
      if (data.sample) {
      putTracked(COL_X, y, "SAMPLE CREDIT", "F1", 7, MUTED, 1.4);
      put(COL_X + 78, y, toAscii(data.sample), "F2", 9, WHITE, 0.2);
      gap(14);
      }

      /* ------------------------------------------------------- clauses */

      spreadZone = true;
      heading("1.0    GRANT OF FULL EXCLUSIVE OWNERSHIP");
      paragraph("FIRST COME, FIRST SERVED: 100% EXCLUSIVE FULL OWNERSHIP. Once claimed, no one else " +
      "may use, license or claim it. Unlimited COMMERCIAL + NON-COMMERCIAL use - streaming, " +
      "distribution, sync, live and monetization - ZERO ROYALTIES to the licensor.");

      /* The credit is the subject of the clause, so it prints on the clause's own
       heading line, right-aligned — `2.0 MANDATORY PRODUCER CREDIT` on the
       left, `kyrolll` (or the collaboration credit) on the right. That keeps
       the name beside the rule that requires it, reclaims the line it used to
       occupy below, and keeps the single-page artwork license on one page. */
      heading("2.0    MANDATORY PRODUCER CREDIT", data.credit || "kyrolll");
      /* The lowercase wordmark and its trailing ells are the brand. This note
       is set with `putExact` so the lowercase brand and sample (`lll`) print
       lowercase — the one place besides the wordmark, serial and credit where
       the authored case is load-bearing. */
      putExact(COL_X + 12, y, "SPELLING NOTE: kyrolll IS SPELLED WITH THREE LOWERCASE L (lll), NOT THREE UPPERCASE I (III).",
      "F1", 6.5, MUTED, 0.6);
      gap(10);
      /* Streaming platforms surface a producer in the track/release credits rather
       than in the title, so the credit is described that way. A collaboration or
       a sample-based drop names its contributor; an original beat states that the
       producer credit is the only attribution required. No absolute legal claim
       is made about how a platform renders the credit. */
      const creditNote = data.hasLoopCredit
      ? "Carry this credit in the track and release credits on every platform, including Spotify and Apple Music; a title format is not required. Credit the loop contributor(s) above alongside the producer on every release. This is a condition of this grant."
      : data.hasSample
        ? "Carry this credit in the track and release credits on every platform, including Spotify and Apple Music; a title format is not required. Also credit the source record named in SAMPLE CREDIT in the release metadata. This is a condition of this grant."
        : "Carry this credit in the track and release credits on every platform, including Spotify and Apple Music; a title format is not required. The beat is original to the producer, so this is the only attribution required. This is a condition of this grant.";
      paragraph(creditNote, 9, 12);

      heading("3.0    WHAT THIS PACKAGE INCLUDES");
      /* The artwork drop lists its files on four compact lines instead of six, so
       the extra cover clause still lands above the signature band on page one. */
      const includes = data.hasCoverArt
      ? ["UNTAGGED MP3 + HIGH-QUALITY WAV + TRACKED STEMS",
        "100% EXCLUSIVE OWNERSHIP - FULL RIGHTS + MANDATORY CREDIT / ZERO ROYALTIES",
        "ORIGINAL HAND-DRAWN COVER ART FILE + COVER ART LICENSE"]
      : (data.includes || []);
      includes.forEach(bullet);

      /* Drops that ship an original drawing add one compact clause carrying both
       halves: the exclusive cover-art usage license and the artist's retained IP.
       It is deliberately one paragraph so the painting drop still fits a single
       page. The audio grant above is unchanged. */
      if (data.hasCoverArt) {
      heading("4.0    COVER ART LICENSE + ARTIST IP RETAINED");
      paragraph("The artwork file is licensed EXCLUSIVELY as the OFFICIAL RELEASE COVER on " +
        "Spotify, Apple Music, YouTube and other digital streaming platforms, and for that " +
        "release's promotion. The licensor retains 100% ownership, copyright and all intellectual " +
        "property rights in the original artwork for exhibitions, prints, art books and " +
        "merchandise.");
      }

      spreadZone = false;

      /* --------------------------------------------------- signatures */
      /* Two clean, straight, pre-filled signature blocks close the contract: the
       licensee, stamped with the signature captured in the gate's review-and-sign
       step (falling back to the address submitted there), and the licensor
       kyrolll, closed by its official approval stamp. The licensee name is set
       upright — no script face — on its own white rule under a micro-label, so
       the block reads as a signed instrument rather than a blank to fill in. */
      ensure(SIG_LEAD + 66 + 4);
      /* The lead-in gap opens the band the approval stamp sits in, so the plate
       stands cleanly above the Licensor's signature line without crowding the
       last clause. `ensure` above is the one-page guard: if the clauses have
       taken too much room the block starts a fresh page instead of colliding
       with the footer. */
      gap(SIG_LEAD);
      const sigTop = y;
      const sigW = (COL_W - 40) / 2;
      const sigX2 = COL_X + sigW + 40;
      /* Long addresses must not run into the neighbouring column: step the name
       down in half-points until it fits its own rule. */
      const fitSize = (value, size, maxWidth) => {
      let s = size;
      while (s > 6.5 && measure(toAscii(value), "F2", s) > maxWidth) s -= 0.5;
      return s;
      };
      const signatureBlock = (x, name, label, micro, strokes, pad) => {
      hline(x, x + sigW, sigTop - 42, FRAME, 0.9);
      if (strokes) {
        drawSignature(strokes, pad, x + 2, sigTop - 40, sigW - 4, 30);
      } else {
        putTracked(x, sigTop - 30, name, "F2", fitSize(name, 12, sigW - 8), WHITE, 0.5);
      }
      putTracked(x, sigTop - 55, label, "F1", 7, MUTED, 1.2);
      putMicro(x, sigTop - 66, micro, sigW - 4);
      };
      const licenseeName = sig.name || "-";
      /* The micro line under the LICENSEE rule records who this issuance went to:
       the FULL name that signed it — carried even when the signature is a drawing,
       so a hand-signed license is still attributed — alongside the date and the
       address the flow submitted at the gate. */
      const signedLine = "SIGNED " + data.issued +
      (sig.name ? " - " + sig.name : "") +
      (sig.email ? " - " + sig.email : "");
      /* Nothing is drawn behind the LICENSEE signature any more: the customer signs
       on a clean field, never over the brand's flower. */
      signatureBlock(COL_X, licenseeName, "LICENSEE SIGNATURE", signedLine, sig.strokes, sig.pad);
      /* The LICENSOR column carries the official approval stamp — the 3D flower
       inside a precision architectural brand plate — aligned with the column and
       sitting cleanly above its signature line, in place of a plain name. */
      hline(sigX2, sigX2 + sigW, sigTop - 42, FRAME, 0.9);
      licensorStamp(sigX2, sigTop - 42 + 10, sigW, SEAL_PLATE_H);
      putExact(sigX2, sigTop - 55, "LICENSOR (kyrolll)", "F1", 7, MUTED, 1.2);
      putExact(sigX2, sigTop - 66, "AUTHORIZED SIGNATORY - kyrolll", "F1", 6.5, MUTED, 0.9);
      gap(84);
      const endY = y;
      if (current !== null) { pages.push(current); current = null; }
      return { endY: endY, gaps: spreadGaps, count: pages.length };
    }

    /* Measure, then fill: the slack between the measured flow and the footer
       floor becomes additional leading in the clauses. The per-gap growth is
       capped so a short grant never turns into a sparse poster, and a reflow
       that would cost the single contract page is discarded. */
    let body = composePage(0);
    if (body.count === 1) {
      const slack = body.endY - FOOT_Y;
      if (slack > 8 && body.gaps > 0) {
        const per = Math.min(2.6, (slack - 8) / body.gaps);
        if (per > 0.05) {
          const filled = composePage(per);
          if (filled.count === 1) body = filled;
          else composePage(0);
        }
      }
    }

    /* ------------------------------------------------ document footer */
    /* Close the last page first: `startPage` only pushes when a new one begins,
       so the final page would otherwise never reach `pages` at all. */
    if (current !== null) { pages.push(current); current = null; }

    /* The control block names the program, carries the support address, repeats
       the serial and numbers the page — the marks that make a printed contract
       feel authoritative. It is appended now that every page is known, so
       "PAGE n OF m" is always right. */
    const pageCount = pages.length;
    const footRuleY = M + 38;
    const footTextY = M + 28;
    /* Vector barcode graphic + the official store link, bottom-right of the
       footer. The bars are crisp white — black bars would be invisible on the
       black field — and their widths come from the license id, so every issued
       document carries its own mark. The link keeps the lowercase kyrolll
       domain to the left of the bars, on the same baseline. */
    function barcodeBlock() {
      const barsW = 116;
      const barsX = PAGE_W - M - 16 - barsW;
      const barsY = M + 12;
      const barsH = 11;
      /* Deterministic from the serial: the same license id always yields the
         same barcode, a different one always yields a different pattern. */
      let seed = 7;
      const serial = toAsciiExact(data.serial || "kyrolll");
      for (let i = 0; i < serial.length; i += 1) seed = (seed * 31 + serial.charCodeAt(i)) % 2147483647;
      let bc = "1 1 1 rg\n";
      let x = barsX;
      while (x < barsX + barsW - 2) {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        const barW = 0.9 + (seed / 2147483648) * 2.1;
        seed = (seed * 1103515245 + 12345) % 2147483648;
        const gap = 1.1 + (seed / 2147483648) * 1.7;
        bc += x.toFixed(2) + " " + barsY.toFixed(2) + " " + barW.toFixed(2) + " " + barsH.toFixed(2) + " re f\n";
        x += barW + gap;
      }
      bc += "BT /F1 6 Tf 0 Tc " + MUTED + " " + COL_X.toFixed(2) + " " + barsY.toFixed(2) + " Td (" + escapePdfString(STORE_URL) + ") Tj ET\n";
      return bc;
    }

    pages.forEach((content, i) => {
      const right = "PAGE " + (i + 1) + " OF " + pageCount;
      const center = toAsciiExact(data.serial || "");
      const left = toAsciiExact("SUPPORT " + SUPPORT_EMAIL);
      const footer =
        HAIR + " 0.6 RG\n" +
        rule(footRuleY, HAIR, 0.6) + "\n" +
        "BT /F1 7 Tf 0 Tc " + MUTED + " " + COL_X.toFixed(2) + " " + footTextY.toFixed(2) + " Td (" + escapePdfString(left) + ") Tj ET\n" +
        "BT /F1 7 Tf 0 Tc " + MUTED + " " + (MID - measure(center, "F1", 7) / 2).toFixed(2) + " " + footTextY.toFixed(2) + " Td (" + escapePdfString(center) + ") Tj ET\n" +
        "BT /F1 7 Tf 0 Tc " + MUTED + " " + (PAGE_W - M - 18 - measure(right, "F1", 7)).toFixed(2) + " " + footTextY.toFixed(2) + " Td (" + escapePdfString(right) + ") Tj ET\n" +
        barcodeBlock();
      pages[i] = content + footer;
    });

    /* ---- assemble: objects are emitted in number order --------------------
       1 catalog, 2 pages, 3 Helvetica, 4 Helvetica-Bold, 5 the flower image,
       then two objects per page (the page and its content stream) from 6 on. */
    const FIRST_PAGE_OBJ = 7;
    const kids = [];
    for (let i = 0; i < pageCount; i += 1) kids.push((FIRST_PAGE_OBJ + i * 2) + " 0 R");

    const chunks = [];
    let position = 0;
    const push = (bytes) => { chunks.push(bytes); position += bytes.length; };
    const putObject = (number, bytes) => { offsets[number] = position; push(bytes); };
    const offsets = [];

    /* "%PDF-1.4" plus the conventional binary marker line, so a reader can tell
       a PDF from plain text at a glance. */
    push(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    putObject(1, toBytes("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"));
    putObject(2, toBytes("2 0 obj << /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + pageCount + " >> endobj\n"));
    putObject(3, toBytes("3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> endobj\n"));
    putObject(4, toBytes("4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >> endobj\n"));
    /* The 3D flower mark. It leads the masthead and it is stamped again inside
       the LICENSOR approval plate, so the whole document is anchored by the same
       embedded `/DCTDecode` image — nothing else is embedded. */
    if (flower) {
      putObject(5, toBytes("5 0 obj << /Type /XObject /Subtype /Image /Width " + flower.width + " /Height " + flower.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + flower.bytes.length + " >> stream\n"));
      push(flower.bytes);
      push(toBytes("\nendstream\nendobj\n"));
    } else {
      putObject(5, toBytes("5 0 obj << >> endobj\n"));
    }
    /* The official "kyrolll 0001" wordmark graphic, embedded beside the flower
       emblem in the LICENSOR approval stamp. Object 6 keeps the page numbering
       stable whether or not the asset decodes. */
    if (seal) {
      putObject(6, toBytes("6 0 obj << /Type /XObject /Subtype /Image /Width " + seal.width + " /Height " + seal.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + seal.bytes.length + " >> stream\n"));
      push(seal.bytes);
      push(toBytes("\nendstream\nendobj\n"));
    } else {
      putObject(6, toBytes("6 0 obj << >> endobj\n"));
    }
    /* Two base-14 faces carry the whole document — Helvetica (F1) and
       Helvetica-Bold (F2) — so nothing is embedded and no third font is
       needed (the signatures are straight, not script). */
    pages.forEach((content, i) => {
      const pageObj = FIRST_PAGE_OBJ + i * 2;
      const contentObj = pageObj + 1;
      const stream = toBytes(content);
      putObject(pageObj, toBytes(pageObj + " 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PAGE_W + " " + PAGE_H + "]" +
        " /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 5 0 R /Im2 6 0 R >> >>" +
        " /Contents " + contentObj + " 0 R >> endobj\n"));
      putObject(contentObj, toBytes(contentObj + " 0 obj << /Length " + stream.length + " >> stream\n"));
      push(stream);
      push(toBytes("\nendstream\nendobj\n"));
    });

    const xrefStart = position;
    const total = FIRST_PAGE_OBJ + pageCount * 2;
    let xref = "xref\n0 " + total + "\n0000000000 65535 f \n";
    for (let i = 1; i < total; i += 1) xref += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    xref += "trailer << /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xrefStart + "\n%%EOF\n";
    push(toBytes(xref));

    return new Blob([concatBytes.apply(null, chunks)], { type: "application/pdf" });
  }

  /* ---------------------------------------------------------------- public */

  const cache = new Map(); // beatId::packageId::serial::name::strokes -> { blob, name }

  function cacheKey(beat, pack, serial, signature) {
    if (!beat) return "";
    return (beat.id || beat.slug || "beat") + "::" + (pack && pack.id || "pack") + "::" +
      (serial || "") + "::" + signatureKey(signature);
  }

  /* Force a real file download and never let the current view navigate away.
     The anchor's `download` attribute names the file and, where a browser cannot
     honour it, the link opens in a new tab instead of replacing this page. iOS
     Safari is the one holdout that renders a PDF inline rather than saving it, so
     there the payload is re-wrapped as `application/octet-stream`, which it does
     save. The object URL stays alive long enough for a slow phone to finish. */
  function forceDownload(blob, name) {
    const platform = (typeof navigator !== "undefined" && navigator.platform) || "";
    const isAppleMobile = /iP(hone|ad|od)/.test(platform) ||
      (/Mac/.test(platform) && typeof document !== "undefined" && "ontouchend" in document);
    const payload = isAppleMobile ? new Blob([blob], { type: "application/octet-stream" }) : blob;
    const url = URL.createObjectURL(payload);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.rel = "noopener";
    link.style.display = "none";
    // A browser without `download` support must still not eat the current page:
    // send the file to a new tab rather than navigate this one to the PDF.
    if (!("download" in link)) link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* The beat's studio name — its explicit short title or the tail of its title,
     exactly like the audio hand-overs in `downloads.js` (`… - FLESH`), falling
     back to the slug. The `!` is part of the authored name (SQUISH!), so it
     survives into the saved PDF filename. */
  function beatLabel(beat) {
    const short = String((beat && beat.shortTitle) || "").trim();
    const title = String((beat && beat.title) || "").trim();
    const tail = short || title.split(/\s+-\s+/).pop() || "";
    const safe = toAscii(tail || (beat && beat.slug) || "BEAT")
      .replace(/[^A-Za-z0-9 .,!-]/g, " ").trim().replace(/\s+/g, " ");
    return safe || "BEAT";
  }

  /* `kyrolll - LICENSE - FLESH (kyrolll-2026-FLESH-123456).pdf` — the beat, the
     serial and the document, all readable straight off the filename. */
  function safeFileName(beat, serial) {
    const tag = String(serial || "").replace(/[^A-Za-z0-9-]/g, "");
    return "kyrolll - LICENSE - " + beatLabel(beat) + (tag ? " (" + tag + ")" : "") + ".pdf";
  }

  function buildDocument(beat, pack, serial, signature, flower, seal) {
    return buildPdf({
      title: beat.title,
      packageName: pack.name,
      /* There is one grant now: the exclusive first-come license. The explicit
         `pack.grant` still wins, with the id/gate as the fallback for an older
         package object. */
      exclusive: pack.grant
        ? pack.grant === "exclusive"
        : (pack.id === "exclusive" || pack.gate === "exclusive"),
      /* A drop with an original hand-drawn cover carries the extra cover-art
         license and the artist's retained IP in the certificate. */
      hasCoverArt: !!(window.KYROlll_HELPERS && window.KYROlll_HELPERS.hasCoverArt &&
        window.KYROlll_HELPERS.hasCoverArt(beat)),
      bpm: String(beat.bpm),
      key: String(beat.key),
      /* The compulsory credit, rendered once from the beat's own data so a
         collaboration drop (`loopCredit`) prints both producers here without a
         second copy of the rule. The certificate presents the name in the
         production credits rather than as a title prefix, so the catalog's
         `PROD. ` prefix is dropped here and only here. */
      credit: (() => {
        const derived = (window.KYROlll_HELPERS && window.KYROlll_HELPERS.creditFor &&
          window.KYROlll_HELPERS.creditFor(beat)) || "kyrolll";
        return String(derived).replace(/^PROD\.\s+/i, "") || "kyrolll";
      })(),
      /* Which credit note clause 2.0 prints: a loop collaboration credits its
         contributor(s); a sample-based drop credits the source record; every
         other beat is original to the producer. */
      hasLoopCredit: !!(beat && (Array.isArray(beat.loopCredit)
        ? beat.loopCredit.some((name) => String(name || "").trim())
        : String(beat.loopCredit || "").trim())),
      hasSample: !!(window.KYROlll_HELPERS && window.KYROlll_HELPERS.sampleCreditFor &&
        window.KYROlll_HELPERS.sampleCreditFor(beat)),
      /* A sample-based drop names its source record here, separately from the
         producer credit, so the license never presents the sampled artist as a
         co-producer. */
      sample: (window.KYROlll_HELPERS && window.KYROlll_HELPERS.sampleCreditFor &&
        window.KYROlll_HELPERS.sampleCreditFor(beat)) || "",
      issued: new Date().toISOString().slice(0, 10),
      includes: pack.includes || [],
      serial: serial,
      signature: normalizeSignature(signature),
      flower: flower,
      seal: seal
    });
  }

  function saveBuilt(beat, pack, serial, signature, flower, seal, downloads) {
    const key = cacheKey(beat, pack, serial, signature);
    let entry = cache.get(key);
    if (!entry) {
      entry = { blob: buildDocument(beat, pack, serial, signature, flower, seal), name: safeFileName(beat, serial) };
      cache.set(key, entry);
    }
    try {
      forceDownload(entry.blob, entry.name);
      if (downloads && downloads.showToast) downloads.showToast("LICENSE PDF DOWNLOADED");
    } catch (err) {
      if (downloads && downloads.showToast) downloads.showToast("LICENSE UNAVAILABLE - TRY AGAIN");
    }
  }

  /* Assemble the document and park it in the cache, so a later click can save it
     without awaiting anything first. */
  async function primeLicensePDF(beat, pack, serial, signature) {
    if (!beat || !pack) return null;
    const sid = serial || makeLicenseId(beat);
    const key = cacheKey(beat, pack, sid, signature);
    const cached = cache.get(key);
    if (cached) return cached.blob;
    const [flower, seal] = await Promise.all([flowerJpeg(), sealJpeg()]);
    const blob = buildDocument(beat, pack, sid, signature, flower, seal);
    cache.set(key, { blob: blob, name: safeFileName(beat, sid) });
    return blob;
  }

  /* `signature` is the signature captured in the gate's review-and-sign step
     (`{ name, strokes, pad }`, or a plain typed string); it is stamped as the
     LICENSEE signature. */
  async function generateLicensePDF(beat, pack, downloads, serial, signature) {
    if (!beat || !pack) { if (downloads && downloads.showToast) downloads.showToast("LICENSE UNAVAILABLE"); return; }
    const sid = serial || makeLicenseId(beat);
    const key = cacheKey(beat, pack, sid, signature);
    const cached = cache.get(key);
    if (cached) {
      try { forceDownload(cached.blob, cached.name); if (downloads && downloads.showToast) downloads.showToast("LICENSE PDF DOWNLOADED"); }
      catch (err) { if (downloads && downloads.showToast) downloads.showToast("LICENSE UNAVAILABLE - TRY AGAIN"); }
      return;
    }
    // Once the flower is warmed this whole branch runs synchronously before any
    // `await`, so the save still happens inside the click — which is what Safari
    // and iOS require to download a generated file instead of opening a viewer.
    // The seal travels with the flower: both must be warmed before this fast
    // path, otherwise the on-demand branch below loads them together.
    if (flowerCache !== undefined && sealCache !== undefined) {
      try { saveBuilt(beat, pack, sid, signature, flowerCache, sealCache, downloads); }
      catch (err) {
        if (typeof console !== "undefined") console.error("kyrolll license PDF failed:", err);
        if (downloads && downloads.showToast) downloads.showToast("LICENSE UNAVAILABLE - TRY AGAIN");
      }
      return;
    }
    try {
      const [flower, seal] = await Promise.all([flowerJpeg(), sealJpeg()]);
      saveBuilt(beat, pack, sid, signature, flower, seal, downloads);
    } catch (err) {
      /* The still image is the only fragile part and it already degrades to a
         text-only document, so a throw here is a real bug — surface it rather
         than swallowing it. */
      if (typeof console !== "undefined") console.error("kyrolll license PDF failed:", err);
      if (downloads && downloads.showToast) downloads.showToast("LICENSE UNAVAILABLE - TRY AGAIN");
    }
  }

  window.KYROlll_LICENSE_PDF = {
    makeLicenseId: makeLicenseId,
    normalizeSignature: normalizeSignature,
    primeLicensePDF: primeLicensePDF,
    generateLicensePDF: generateLicensePDF
  };
})();
