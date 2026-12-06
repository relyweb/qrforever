# QRForever

**QR codes that never expire. No signup, no subscription trap.**

Live: https://relyweb.github.io/qrforever/

Many "free" QR generators make *dynamic* codes that redirect through their servers, then switch them off after a trial, holding printed menus and flyers hostage. QRForever makes *static* codes: the data is encoded in the pattern itself and generated entirely in the browser, so they keep working forever.

## Features
- **Free:** URL, text, WiFi, vCard, email QR codes; custom colors; PNG download (small "qrforever" caption).
- **Pro ($5/mo or $29/yr):** logo in center, SVG export, bulk generate from CSV (ZIP of PNG+SVG), no caption.

Static files only: `index.html`, `app.js`, `style.css`. Libraries from jsDelivr: `qrcode-generator`, `JSZip`. No build step.

## Set up payments (Lemon Squeezy)
1. Create a Lemon Squeezy store and a **subscription product** "QRForever Pro" with two variants: $5/month and $29/year.
2. In the product settings, enable **License keys** (Generate license keys = on; set activation limit as you like, e.g. 3; no expiry needed because subscription status controls validity).
3. Copy the product's **checkout/share URL** (e.g. `https://yourstore.lemonsqueezy.com/buy/xxxx`).
4. Open `app.js` and paste it into `CONFIG.checkoutUrl` at the top.
5. Commit and push. Done.

Unlock flow: the buyer gets a license key by email, pastes it into "Enter license key", and the page POSTs `license_key=<key>` (form-encoded) to `https://api.lemonsqueezy.com/v1/licenses/validate`. If the JSON response has `valid: true`, the key is saved to `localStorage` and Pro is unlocked in that browser.

> Note: this is client-side gating (honor system) suited to a zero-cost static site. Determined users can bypass it; that's an accepted trade-off.

## Deploy (GitHub Pages)
The repo is served by GitHub Pages from the `main` branch root. Every push to `main` redeploys automatically within a minute or two. Enable it once via Settings -> Pages -> Source: `main` / `/ (root)`, or:

```
gh api -X POST repos/relyweb/qrforever/pages -f 'source[branch]=main' -f 'source[path]=/'
```

Local preview: `python3 -m http.server` then open http://localhost:8000.

## Launch
See [GTM.md](GTM.md).

## Required: lock licenses to your store
In `app.js` set `CONFIG.storeId` to your Lemon Squeezy store ID (Settings → Stores, numeric). Until it's set, a valid license key from *any* Lemon Squeezy store unlocks Pro.
Stored keys are re-checked weekly, so a cancelled or expired subscription loses Pro automatically.
