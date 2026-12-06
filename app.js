// ===== CONFIG =====
const CONFIG = {
  checkoutUrl: "https://YOURSTORE.lemonsqueezy.com/buy/REPLACE",
  validateUrl: "https://api.lemonsqueezy.com/v1/licenses/validate",
  // Your Lemon Squeezy store ID (Settings → Stores). Without it, ANY store's valid key unlocks Pro.
  storeId: 0,
  storageKey: "qrforever_license",
  footerText: "qrforever",
  size: 1024
};

const $ = (id) => document.getElementById(id);
let logoImg = null;
const isPro = () => !!localStorage.getItem(CONFIG.storageKey);

// ---- payload builders ----
const esc = (s) => String(s || "").replace(/([\\;,:"])/g, "\\$1");
function payload() {
  const t = $("type").value, v = (id) => ($(id) ? $(id).value.trim() : "");
  switch (t) {
    case "url": return v("f-url");
    case "text": return v("f-text");
    case "wifi": return `WIFI:T:${v("f-enc")};S:${esc(v("f-ssid"))};P:${esc(v("f-pass"))};;`;
    case "email": return `mailto:${v("f-to")}?subject=${encodeURIComponent(v("f-subj"))}&body=${encodeURIComponent(v("f-body"))}`;
    case "vcard": return ["BEGIN:VCARD", "VERSION:3.0", `N:${v("f-last")};${v("f-first")}`, `FN:${v("f-first")} ${v("f-last")}`,
      `ORG:${v("f-org")}`, `TEL:${v("f-tel")}`, `EMAIL:${v("f-email")}`, `URL:${v("f-web")}`, "END:VCARD"].join("\n");
  }
  return "";
}

// ---- QR core (qrcode-generator) ----
function makeQR(text) {
  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
  const q = qrcode(0, logoImg && isPro() ? "H" : "M");
  q.addData(text || " ");
  q.make();
  return q;
}

function drawCanvas(q, canvas, opts) {
  const n = q.getModuleCount(), quiet = 4, footer = opts.footer ? 60 : 0;
  const cell = Math.floor(CONFIG.size / (n + quiet * 2)), dim = cell * (n + quiet * 2);
  canvas.width = dim; canvas.height = dim + footer;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = opts.bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = opts.fg;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
    if (q.isDark(r, c)) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
  if (opts.logo) {
    const s = dim * 0.22, x = (dim - s) / 2;
    ctx.fillStyle = opts.bg; ctx.fillRect(x - cell, x - cell, s + cell * 2, s + cell * 2);
    ctx.drawImage(opts.logo, x, x, s, s);
  }
  if (footer) {
    ctx.fillStyle = opts.fg; ctx.font = "28px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(CONFIG.footerText, dim / 2, dim + 38);
  }
  return canvas;
}

function toSVG(q, fg, bg) {
  const n = q.getModuleCount(), quiet = 4, dim = n + quiet * 2;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
    if (q.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  let logo = "";
  if (logoImg && isPro()) {
    const s = dim * 0.22, x = (dim - s) / 2;
    logo = `<rect x="${x - 1}" y="${x - 1}" width="${s + 2}" height="${s + 2}" fill="${bg}"/><image href="${logoImg.src}" x="${x}" y="${x}" width="${s}" height="${s}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${bg}"/><path d="${d}" fill="${fg}"/>${logo}</svg>`;
}

const opts = () => ({ fg: $("fg").value, bg: $("bg").value, logo: isPro() ? logoImg : null, footer: !isPro() });

function render() {
  drawCanvas(makeQR(payload()), $("preview"), opts());
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---- Pro gating ----
function requirePro() {
  if (isPro()) return true;
  $("pro-msg").textContent = "That's a Pro feature. Get Pro or enter your license key below.";
  document.getElementById("license").scrollIntoView({ behavior: "smooth" });
  return false;
}

function refreshPro() {
  const pro = isPro();
  document.body.classList.toggle("pro", pro);
  $("pro-status").textContent = pro ? "Pro unlocked. Thank you!" : "Free plan";
  render();
}

async function activate(e) {
  e.preventDefault();
  const key = $("license-key").value.trim();
  if (!key) return;
  $("pro-msg").textContent = "Checking...";
  try {
    const res = await fetch(CONFIG.validateUrl, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ license_key: key })
    });
    const json = await res.json();
    if (licenseOk(json)) {
      localStorage.setItem(CONFIG.storageKey, key);
      $("pro-msg").textContent = "License valid. Pro unlocked.";
      refreshPro();
    } else {
      $("pro-msg").textContent = "Invalid license key: " + (json.error || "not valid");
    }
  } catch (err) {
    $("pro-msg").textContent = "Could not reach license server. Try again.";
  }
}

// ---- CSV bulk ----
function parseCSV(text) {
  // ponytail: simple CSV (quoted fields with commas ok, no embedded newlines)
  return text.split(/\r?\n/).filter((l) => l.trim()).map((line) => {
    const out = []; let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q && ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = !q;
      else if (ch === "," && !q) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur); return out;
  });
}

async function bulk() {
  if (!requirePro()) return;
  const file = $("csv").files[0];
  if (!file) { $("bulk-msg").textContent = "Choose a CSV file first."; return; }
  const rows = parseCSV(await file.text());
  if (rows.length && /^(name|filename|label)$/i.test(rows[0][0]) ) rows.shift();
  const zip = new JSZip(), c = document.createElement("canvas"), used = {};
  for (const [i, row] of rows.entries()) {
    const data = (row.length > 1 ? row[1] : row[0]).trim();
    if (!data) continue;
    let name = ((row.length > 1 ? row[0] : `qr-${i + 1}`).trim() || `qr-${i + 1}`).replace(/[^\w.-]+/g, "_");
    if (used[name]) name += `-${i + 1}`; used[name] = 1;
    const q = makeQR(data);
    drawCanvas(q, c, opts());
    zip.file(name + ".png", c.toDataURL("image/png").split(",")[1], { base64: true });
    zip.file(name + ".svg", toSVG(q, $("fg").value, $("bg").value));
  }
  download(await zip.generateAsync({ type: "blob" }), "qrforever-bulk.zip");
  $("bulk-msg").textContent = `Generated ${Object.keys(used).length} QR codes.`;
}

// ---- wiring ----
function showFields() {
  document.querySelectorAll(".fields").forEach((f) => (f.hidden = f.dataset.type !== $("type").value));
  render();
}

if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", () => {
  $("checkout").href = CONFIG.checkoutUrl;
  document.querySelectorAll(".checkout-link").forEach((a) => (a.href = CONFIG.checkoutUrl));
  $("type").addEventListener("change", showFields);
  $("tool").addEventListener("input", render);
  $("png").addEventListener("click", () => $("preview").toBlob((b) => download(b, "qrforever.png")));
  $("svg").addEventListener("click", () => {
    if (!requirePro()) return;
    download(new Blob([toSVG(makeQR(payload()), $("fg").value, $("bg").value)], { type: "image/svg+xml" }), "qrforever.svg");
  });
  $("logo").addEventListener("change", (e) => {
    if (!requirePro()) { e.target.value = ""; return; }
    const f = e.target.files[0]; if (!f) { logoImg = null; return render(); }
    const r = new FileReader();
    r.onload = () => { const img = new Image(); img.onload = () => { logoImg = img; render(); }; img.src = r.result; };
    r.readAsDataURL(f);
  });
  $("bulk-btn").addEventListener("click", bulk);
  $("license").addEventListener("submit", activate);
  $("logout").addEventListener("click", () => { localStorage.removeItem(CONFIG.storageKey); refreshPro(); });
  showFields();
  refreshPro();
});

// ---- license guard ----
function licenseOk(j) { return j.valid === true && (!CONFIG.storeId || j.meta?.store_id === CONFIG.storeId); }
// Re-check the stored key weekly so cancelled/expired subscriptions lose Pro. Network errors keep Pro.
(async () => {
  const key = localStorage.getItem(CONFIG.storageKey), stamp = "qrforever_lic_checked";
  if (!key || Date.now() - (+localStorage.getItem(stamp) || 0) < 7 * 864e5) return;
  try {
    const j = await (await fetch(CONFIG.validateUrl, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ license_key: key }) })).json();
    if (licenseOk(j)) localStorage.setItem(stamp, Date.now());
    else if ("valid" in j) { localStorage.removeItem(CONFIG.storageKey); location.reload(); }
  } catch {}
})();
