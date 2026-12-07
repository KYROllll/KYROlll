# KYROlll media relay

GitHub release assets rewrite spaces and parentheses in their filenames to dots,
and they send no CORS headers, so a static storefront cannot save a WAV or a
stems archive under the exact studio name. This Worker streams the same release
bytes with the correct `Content-Disposition` filename.

## Deploy (one time)

```bash
cd worker
npx wrangler login          # once, opens the browser
npx wrangler deploy
```

`wrangler` prints the deployed URL, e.g.
`https://kyrolll-media-relay.<your-subdomain>.workers.dev`.

## Point the store at it

In `catalog.js`, set:

```js
window.KYROlll_MEDIA_RELAY = "https://kyrolll-media-relay.<your-subdomain>.workers.dev";
```

The store probes `?probe=1` on load. When the relay answers `204`, every WAV and
stems hand-over is streamed through it and saved under the exact studio filename
(`KYROlll - GREEN FLESH (138 BPM - B).wav`). If the probe fails, downloads keep
working through the direct GitHub link (saved as the asset's own name).

## Test without deploying

Append `?relay=https://your-relay-url` to the store URL.
