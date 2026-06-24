# GiroCode Generator (MD3 PWA) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a static, build-free PWA that generates EPC069-12 GiroCodes (SEPA-QR), styled with Material 3 via CSS tokens, hosted on GitHub Pages, installable + offline.

**Architecture:** Single `index.html` (MD3-token CSS + inline DOM/event JS). Pure business logic extracted to DOM-free `girocode.js` so a no-build browser harness (`test.html`) can unit-test it. QR encoding via vendored `qrcode.min.js`. Roboto Flex vendored as woff2. PWA shell via `manifest.json` + `sw.js`. All paths relative for GitHub Pages project hosting.

**Tech Stack:** Plain HTML/CSS/JS (no framework, no bundler, no npm at runtime), node-qrcode 1.5.3 (vendored), Roboto Flex (vendored woff2), Service Worker, localStorage, Web Share API.

**Spec:** `docs/superpowers/specs/2026-06-24-girocode-md3-design.md` (and inherited `giro_spec.md` §§1–3,5–9).

**Testing note (project constraint):** This repo forbids agent-run builds/tests. The harness `test.html` is opened by the **user** in a browser; the agent asks the user to open it and report PASS/FAIL. No npm/jest/vite anywhere.

---

## File Structure

```
/
├── index.html        # Markup + MD3 CSS + inline DOM/event JS
├── girocode.js       # Pure functions (no DOM): payload + normalizers + formatters
├── test.html         # Browser test harness for girocode.js (dev only, not cached)
├── make-icons.html   # Dev-only icon generator (canvas → PNG download; not cached)
├── qrcode.min.js     # node-qrcode 1.5.3, vendored
├── RobotoFlex.woff2  # Roboto Flex variable font, vendored
├── manifest.json
├── sw.js
├── icon-192.png
├── icon-512.png
├── .nojekyll         # empty
└── README.md
```

Responsibilities:
- `girocode.js` — pure, testable: `normalizeIban`, `normalizeAmount`, `formatIbanGroups`, `formatAmountDisplay`, `buildPayload`, `payloadByteLength`. No `window`/DOM.
- `index.html` — MD3 theme tokens, markup, and all DOM wiring (events, QR render, suggestions, share, reset, SW registration).
- `test.html` — loads `girocode.js`, runs assertions, prints PASS/FAIL.

---

## Task 1: Scaffold repo root

**Files:**
- Create: `.nojekyll`
- Create: `README.md`

- [ ] **Step 1: Create `.nojekyll` (empty)**

```bash
: > .nojekyll
```

- [ ] **Step 2: Create `README.md`**

```markdown
# GiroCode Generator

Static PWA that turns IBAN + recipient (+ optional amount / remittance info) into an
**EPC069-12 GiroCode** (SEPA-QR), scannable by German banking apps. Styled with Material 3.

- No backend, no tracking. All input stays in the browser (`localStorage`).
- Works offline; installable as a PWA (incl. iOS/Safari).
- Hosted on GitHub Pages.

## Develop
Open `index.html` over a local static server (SW + fonts need http, not `file://`):

    python3 -m http.server 8000

Then visit http://localhost:8000/ .

## Test
Open http://localhost:8000/test.html — it runs the pure-logic unit tests in-browser.

## Deploy (GitHub Pages)
Settings → Pages → Branch `main`, folder `/ (root)`. All paths are relative.

## Licenses
- QR encoding: [node-qrcode](https://github.com/soldair/node-qrcode) 1.5.3 (MIT), vendored.
- Font: [Roboto Flex](https://fonts.google.com/specimen/Roboto+Flex) (OFL), vendored.
```

- [ ] **Step 3: Commit**

```bash
git add .nojekyll README.md
git commit -m "chore: scaffold repo root (.nojekyll, README)"
```

---

## Task 2: Vendor third-party assets

**Files:**
- Create: `qrcode.min.js`
- Create: `RobotoFlex.woff2`

- [ ] **Step 1: Download node-qrcode browser build**

```bash
curl -fsSL https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js -o qrcode.min.js
```

- [ ] **Step 2: Verify it defines QRCode**

```bash
grep -c "QRCode" qrcode.min.js
```
Expected: a number > 0 (non-empty match). File size should be ~50KB+.

- [ ] **Step 3: Download Roboto Flex variable woff2**

```bash
curl -fsSL "https://github.com/google/fonts/raw/main/ofl/robotoflex/RobotoFlex%5BGRAD%2CXOPQ%2CXTRA%2CYOPQ%2CYTAS%2CYTDE%2CYTFI%2CYTLC%2CYTUC%2Copsz%2Cslnt%2Cwdth%2Cwght%5D.ttf" -o RobotoFlex.ttf || true
```
If the variable `.ttf` downloads, convert is not available without tools; prefer a direct woff2.
Preferred single-axis woff2 source (smaller, weight axis):

```bash
curl -fsSL "https://cdn.jsdelivr.net/fontsource/fonts/roboto-flex@latest/latin-wght-normal.woff2" -o RobotoFlex.woff2
```

- [ ] **Step 4: Verify font downloaded**

```bash
test -s RobotoFlex.woff2 && echo "OK: $(wc -c < RobotoFlex.woff2) bytes"
```
Expected: `OK: <bytes>` with a non-trivial byte count (tens–hundreds of KB). Remove any stray `RobotoFlex.ttf`.

```bash
rm -f RobotoFlex.ttf
```

- [ ] **Step 5: Commit**

```bash
git add qrcode.min.js RobotoFlex.woff2
git commit -m "chore: vendor qrcode.min.js 1.5.3 and Roboto Flex woff2"
```

---

## Task 3: Pure logic in `girocode.js` (TDD via test.html)

**Files:**
- Create: `test.html`
- Create: `girocode.js`

- [ ] **Step 1: Write the failing test harness `test.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>girocode tests</title>
<style>body{font:14px monospace;padding:16px}.pass{color:#137333}.fail{color:#c5221f}</style>
</head>
<body>
<h1>girocode.js unit tests</h1>
<pre id="out"></pre>
<script src="./girocode.js"></script>
<script>
const out = document.getElementById('out');
let pass = 0, fail = 0;
function eq(actual, expected, name) {
  const ok = actual === expected;
  ok ? pass++ : fail++;
  const line = (ok ? 'PASS ' : 'FAIL ') + name +
    (ok ? '' : `\n   expected: ${JSON.stringify(expected)}\n   actual:   ${JSON.stringify(actual)}`);
  const span = document.createElement('span');
  span.className = ok ? 'pass' : 'fail';
  span.textContent = line + '\n';
  out.appendChild(span);
}
function throws(fn, name) {
  let threw = false;
  try { fn(); } catch (e) { threw = true; }
  threw ? pass++ : fail++;
  const span = document.createElement('span');
  span.className = threw ? 'pass' : 'fail';
  span.textContent = (threw ? 'PASS ' : 'FAIL ') + name + '\n';
  out.appendChild(span);
}

// normalizeIban
eq(GiroCode.normalizeIban('de89 3704 0044 0532 0130 00'), 'DE89370400440532013000', 'normalizeIban strips+uppercases');
eq(GiroCode.normalizeIban('  DE89370400440532013000 '), 'DE89370400440532013000', 'normalizeIban trims');

// normalizeAmount → field 8 content
eq(GiroCode.normalizeAmount('42,50'), 'EUR42.50', 'amount comma → EUR42.50');
eq(GiroCode.normalizeAmount('42.5'), 'EUR42.50', 'amount dot one-dp → EUR42.50');
eq(GiroCode.normalizeAmount('1000'), 'EUR1000.00', 'amount integer → EUR1000.00');
eq(GiroCode.normalizeAmount(''), '', 'empty amount → blank');
eq(GiroCode.normalizeAmount('0'), '', 'zero amount → blank');
eq(GiroCode.normalizeAmount('0,00'), '', 'zero with decimals → blank');
eq(GiroCode.normalizeAmount('abc'), '', 'non-numeric amount → blank');
eq(GiroCode.normalizeAmount('-5'), '', 'negative amount → blank');
eq(GiroCode.normalizeAmount('999999999.99'), 'EUR999999999.99', 'max amount ok');
eq(GiroCode.normalizeAmount('1000000000'), '', 'over-max amount → blank');

// formatIbanGroups
eq(GiroCode.formatIbanGroups('DE89370400440532013000'), 'DE89 3704 0044 0532 0130 00', 'iban 4-groups');

// formatAmountDisplay
eq(GiroCode.formatAmountDisplay('EUR42.50'), '42,50 €', 'display amount comma+euro');
eq(GiroCode.formatAmountDisplay(''), '', 'display empty amount → blank');

// buildPayload
const p = GiroCode.buildPayload({name:'Jürgen Müller', iban:'DE89 3704 0044 0532 0130 00', amountRaw:'42,50', purpose:'Abendessen 12.04.'});
eq(p, 'BCD\n002\n1\nSCT\n\nJürgen Müller\nDE89370400440532013000\nEUR42.50\n\n\nAbendessen 12.04.\n', 'buildPayload exact EPC string');
const pNoAmt = GiroCode.buildPayload({name:'A', iban:'DE89370400440532013000', amountRaw:'', purpose:''});
eq(pNoAmt, 'BCD\n002\n1\nSCT\n\nA\nDE89370400440532013000\n\n\n\n\n', 'buildPayload blank amount+purpose');
throws(() => GiroCode.buildPayload({name:'', iban:'DE1', amountRaw:'', purpose:''}), 'buildPayload throws on empty name');
throws(() => GiroCode.buildPayload({name:'X', iban:'', amountRaw:'', purpose:''}), 'buildPayload throws on empty iban');
eq(GiroCode.buildPayload({name:'x'.repeat(80), iban:'DE1', amountRaw:'', purpose:''}).split('\n')[5].length, 70, 'name truncated to 70');
eq(GiroCode.buildPayload({name:'x', iban:'DE1', amountRaw:'', purpose:'y'.repeat(200)}).split('\n')[10].length, 140, 'purpose truncated to 140');

// payloadByteLength (UTF-8, no BOM)
eq(GiroCode.payloadByteLength('BCD'), 3, 'byte length ascii');
eq(GiroCode.payloadByteLength('ü'), 2, 'byte length umlaut = 2');

out.appendChild(Object.assign(document.createElement('div'),
  {textContent:`\n${pass} passed, ${fail} failed`}));
</script>
</body>
</html>
```

- [ ] **Step 2: Open test.html — verify it FAILS**

Run a static server, then ask the user to open it:

```bash
python3 -m http.server 8000 >/dev/null 2>&1 &
```
Tell the user: open http://localhost:8000/test.html — expected: all tests FAIL / error (`GiroCode is not defined`) because `girocode.js` is empty.

- [ ] **Step 3: Implement `girocode.js`**

```javascript
// girocode.js — pure EPC069-12 GiroCode logic. No DOM. Exposed as global `GiroCode`.
(function (root) {
  'use strict';

  const MAX_NAME = 70;
  const MAX_PURPOSE = 140;
  const MIN_AMOUNT = 0.01;
  const MAX_AMOUNT = 999999999.99;

  function normalizeIban(raw) {
    return String(raw || '').replace(/\s+/g, '').toUpperCase();
  }

  // Returns EPC field-8 content ("EUR42.50") or "" when empty/zero/invalid/out-of-range.
  function normalizeAmount(raw) {
    const s = String(raw == null ? '' : raw).trim().replace(',', '.');
    if (s === '') return '';
    if (!/^\d+(\.\d+)?$/.test(s)) return '';
    const n = Number(s);
    if (!isFinite(n) || n < MIN_AMOUNT || n > MAX_AMOUNT) return '';
    return 'EUR' + n.toFixed(2);
  }

  function formatIbanGroups(iban) {
    return normalizeIban(iban).replace(/(.{4})/g, '$1 ').trim();
  }

  // "EUR42.50" -> "42,50 €"; "" -> "".
  function formatAmountDisplay(field) {
    if (!field) return '';
    const value = field.replace(/^EUR/, '');
    return value.replace('.', ',') + ' €';
  }

  function buildPayload(input) {
    const name = String(input.name || '').trim();
    const iban = normalizeIban(input.iban);
    if (!name) throw new Error('Empfängername fehlt');
    if (!iban) throw new Error('IBAN fehlt');
    const fields = [
      'BCD',                                  // 1 service tag
      '002',                                  // 2 version
      '1',                                    // 3 charset = UTF-8
      'SCT',                                  // 4 identification
      '',                                     // 5 BIC (empty, optional in EEA v002)
      name.slice(0, MAX_NAME),                // 6 recipient name
      iban,                                   // 7 IBAN
      normalizeAmount(input.amountRaw),       // 8 amount or blank
      '',                                     // 9 purpose code
      '',                                     // 10 structured reference
      String(input.purpose || '').slice(0, MAX_PURPOSE), // 11 remittance (free)
      ''                                      // 12 note
    ];
    return fields.join('\n');
  }

  function payloadByteLength(payload) {
    return new TextEncoder().encode(payload).length;
  }

  root.GiroCode = {
    normalizeIban, normalizeAmount, formatIbanGroups,
    formatAmountDisplay, buildPayload, payloadByteLength,
    MAX_PURPOSE: MAX_PURPOSE
  };
})(typeof window !== 'undefined' ? window : this);
```

- [ ] **Step 4: Open test.html — verify it PASSES**

Ask the user to reload http://localhost:8000/test.html — expected: `N passed, 0 failed`.

- [ ] **Step 5: Commit**

```bash
git add girocode.js test.html
git commit -m "feat: add pure EPC069-12 payload logic with browser test harness"
```

---

## Task 4: MD3 theme + app shell markup in `index.html`

**Files:**
- Create: `index.html`

- [ ] **Step 1: Create `index.html` with MD3 tokens, mobile-first layout, and markup**

```html
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>GiroCode</title>
<meta name="theme-color" content="#111318">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="GiroCode">
<link rel="manifest" href="./manifest.json">
<link rel="apple-touch-icon" href="./icon-192.png">
<style>
@font-face{
  font-family:'Roboto Flex';
  src:url('./RobotoFlex.woff2') format('woff2');
  font-weight:100 1000;font-display:swap;
}
:root{
  /* MD3 color — dark, blue seed #3b82f6 */
  --md-sys-color-primary:#a8c7fa;
  --md-sys-color-on-primary:#0a305f;
  --md-sys-color-primary-container:#28467c;
  --md-sys-color-on-primary-container:#d7e3ff;
  --md-sys-color-surface:#111318;
  --md-sys-color-on-surface:#e2e2e9;
  --md-sys-color-on-surface-variant:#c4c6d0;
  --md-sys-color-surface-container-low:#191c20;
  --md-sys-color-surface-container:#1d2024;
  --md-sys-color-surface-container-high:#272a2f;
  --md-sys-color-surface-container-highest:#32353a;
  --md-sys-color-outline:#8d9199;
  --md-sys-color-outline-variant:#43474e;
  --md-sys-color-error:#ffb4ab;
  /* shape */
  --md-sys-shape-corner-extra-small:4px;
  --md-sys-shape-corner-medium:12px;
  --md-sys-shape-corner-full:9999px;
  /* type */
  --md-font:'Roboto Flex', system-ui, sans-serif;
  /* motion */
  --md-easing-emphasized:cubic-bezier(0.2,0,0,1);
}
*{box-sizing:border-box}
html,body{margin:0}
body{
  font-family:var(--md-font);
  background:var(--md-sys-color-surface);
  color:var(--md-sys-color-on-surface);
  min-height:100dvh;
  padding:16px;
  padding-bottom:max(16px, env(safe-area-inset-bottom));
  display:flex;justify-content:center;
}
.app{width:100%;max-width:480px}
.header{display:flex;align-items:center;gap:12px;margin:8px 0 20px}
.badge{
  width:44px;height:44px;border-radius:var(--md-sys-shape-corner-full);
  background:var(--md-sys-color-primary-container);
  color:var(--md-sys-color-on-primary-container);
  display:grid;place-items:center;font-size:22px;
}
.title{font-size:28px;line-height:1.15;font-weight:600;margin:0}
.subtitle{font-size:13px;color:var(--md-sys-color-on-surface-variant);margin:2px 0 0}
.card{
  background:var(--md-sys-color-surface-container);
  border-radius:var(--md-sys-shape-corner-medium);
  padding:20px;
  animation:fade .4s var(--md-easing-emphasized) both;
}
@keyframes fade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.field{position:relative;margin-bottom:16px}
.field label{display:block;font-size:13px;color:var(--md-sys-color-on-surface-variant);margin-bottom:6px}
.field input{
  width:100%;font:inherit;font-size:16px;
  color:var(--md-sys-color-on-surface);
  background:var(--md-sys-color-surface-container-high);
  border:1px solid var(--md-sys-color-outline);
  border-radius:var(--md-sys-shape-corner-extra-small);
  padding:14px 12px;outline:none;
}
.field input:focus{border-color:var(--md-sys-color-primary);border-width:2px;padding:13px 11px}
.field .err{color:var(--md-sys-color-error);font-size:12px;margin-top:4px;min-height:14px}
.suggest{
  position:absolute;left:0;right:0;top:100%;z-index:5;
  background:var(--md-sys-color-surface-container-highest);
  border:1px solid var(--md-sys-color-outline-variant);
  border-radius:var(--md-sys-shape-corner-extra-small);
  margin-top:4px;overflow:hidden;display:none;
}
.suggest.open{display:block}
.suggest div{padding:12px;cursor:pointer;font-size:14px}
.suggest div:hover,.suggest div.active{background:var(--md-sys-color-surface-container-high)}
.actions{display:flex;gap:8px;margin-top:4px}
.btn{
  font:inherit;font-size:14px;font-weight:600;cursor:pointer;
  border-radius:var(--md-sys-shape-corner-full);
  padding:12px 20px;border:none;min-height:48px;flex:1;
  transition:filter .2s var(--md-easing-emphasized);
}
.btn:active{filter:brightness(1.1)}
.btn-filled{background:var(--md-sys-color-primary);color:var(--md-sys-color-on-primary)}
.btn-tonal{background:var(--md-sys-color-surface-container-highest);color:var(--md-sys-color-on-surface)}
.btn-text{background:transparent;color:var(--md-sys-color-primary);flex:0 0 auto;padding:12px 16px}
#result{display:none;margin-top:20px}
#result.show{display:block;animation:fade .4s var(--md-easing-emphasized) both}
.qrbox{
  background:#fff;border-radius:var(--md-sys-shape-corner-medium);
  padding:16px;display:grid;place-items:center;
  box-shadow:0 4px 16px rgba(0,0,0,.4);
}
.qrbox canvas{display:block;max-width:100%;height:auto}
.scanhint{text-align:center;color:var(--md-sys-color-on-surface-variant);font-size:13px;margin:12px 0}
.summary{
  background:var(--md-sys-color-surface-container-low);
  border-radius:var(--md-sys-shape-corner-medium);
  padding:14px 16px;margin-top:8px;font-size:14px;
}
.summary div{display:flex;justify-content:space-between;gap:12px;padding:4px 0}
.summary .k{color:var(--md-sys-color-on-surface-variant)}
.summary .v{text-align:right;word-break:break-all}
.fatal{color:var(--md-sys-color-error);font-size:14px;margin-top:12px;min-height:18px}
</style>
</head>
<body>
<main class="app">
  <header class="header">
    <div class="badge" aria-hidden="true">⬡</div>
    <div>
      <h1 class="title">GiroCode</h1>
      <p class="subtitle">SEPA · EPC069-12</p>
    </div>
  </header>

  <section class="card">
    <div class="field">
      <label for="iban">IBAN</label>
      <input id="iban" autocomplete="off" inputmode="text" placeholder="DE89 3704 0044 0532 0130 00">
      <div class="suggest" id="iban-suggest"></div>
      <div class="err" id="iban-err"></div>
    </div>
    <div class="field">
      <label for="name">Empfänger</label>
      <input id="name" autocomplete="off" maxlength="70" placeholder="Max Mustermann">
      <div class="suggest" id="name-suggest"></div>
      <div class="err" id="name-err"></div>
    </div>
    <div class="field">
      <label for="amount">Betrag € (optional)</label>
      <input id="amount" inputmode="decimal" autocomplete="off" placeholder="42,50">
    </div>
    <div class="field">
      <label for="purpose">Verwendungszweck (optional)</label>
      <input id="purpose" maxlength="140" autocomplete="off" placeholder="Rechnung 2024-001">
    </div>
    <div class="actions">
      <button class="btn btn-filled" id="gen">Erzeugen</button>
      <button class="btn btn-tonal" id="reset" type="button">Neu</button>
    </div>
    <div class="fatal" id="fatal" role="alert"></div>
  </section>

  <section id="result">
    <div class="qrbox"><canvas id="qr" aria-label="GiroCode QR"></canvas></div>
    <p class="scanhint">Mit Banking-App scannen</p>
    <div class="summary" id="summary"></div>
    <div class="actions" style="margin-top:12px">
      <button class="btn btn-filled" id="share">Teilen</button>
    </div>
  </section>
</main>

<script src="./qrcode.min.js"></script>
<script src="./girocode.js"></script>
<script>
// DOM wiring added in later tasks.
</script>
</body>
</html>
```

- [ ] **Step 2: Visual check**

Ask the user to open http://localhost:8000/ — expected: dark MD3 surface, header badge, card with four inputs and Erzeugen/Neu buttons. No errors in console. Buttons do nothing yet (wired next tasks).

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: add MD3 dark theme tokens and mobile-first app shell"
```

---

## Task 5: Wire generate → QR render + summary

**Files:**
- Modify: `index.html` (replace the `// DOM wiring added in later tasks.` block)

- [ ] **Step 1: Replace the inline script body with generation logic**

Replace this exact line in `index.html`:

```javascript
// DOM wiring added in later tasks.
```

with:

```javascript
'use strict';
const $ = (id) => document.getElementById(id);
const els = {
  iban:$('iban'), name:$('name'), amount:$('amount'), purpose:$('purpose'),
  gen:$('gen'), reset:$('reset'), share:$('share'),
  fatal:$('fatal'), result:$('result'), summary:$('summary'), qr:$('qr'),
  ibanErr:$('iban-err'), nameErr:$('name-err')
};

function clearErrors(){ els.ibanErr.textContent=''; els.nameErr.textContent=''; els.fatal.textContent=''; }

function renderSummary(name, ibanField, amountField, purpose){
  const rows = [
    ['Empfänger', name],
    ['IBAN', GiroCode.formatIbanGroups(ibanField)],
  ];
  const amt = GiroCode.formatAmountDisplay(amountField);
  if (amt) rows.push(['Betrag', amt]);
  if (purpose) rows.push(['Zweck', purpose]);
  els.summary.replaceChildren(...rows.map(([k,v]) => {
    const row = document.createElement('div');
    const kEl = document.createElement('span'); kEl.className='k'; kEl.textContent=k;
    const vEl = document.createElement('span'); vEl.className='v'; vEl.textContent=v;
    row.append(kEl, vEl); return row;
  }));
}

function generate(){
  clearErrors();
  const name = els.name.value.trim();
  const iban = GiroCode.normalizeIban(els.iban.value);
  let ok = true;
  if (!iban){ els.ibanErr.textContent='IBAN erforderlich'; ok=false; }
  if (!name){ els.nameErr.textContent='Empfänger erforderlich'; ok=false; }
  if (!ok) return;

  if (typeof QRCode === 'undefined'){
    els.fatal.textContent='QR-Bibliothek konnte nicht geladen werden.';
    return;
  }

  let payload;
  try { payload = GiroCode.buildPayload({name, iban, amountRaw:els.amount.value, purpose:els.purpose.value.trim()}); }
  catch(e){ els.fatal.textContent=e.message; return; }

  if (GiroCode.payloadByteLength(payload) > 331){
    els.fatal.textContent='Eingabe zu lang (max. 331 Bytes).'; return;
  }

  const bytes = new TextEncoder().encode(payload);
  QRCode.toCanvas(els.qr, [{data:bytes, mode:'byte'}], {
    errorCorrectionLevel:'M', margin:2, width:300,
    color:{dark:'#000000', light:'#ffffff'}
  }, (err) => {
    if (err){ els.fatal.textContent='QR-Code konnte nicht erzeugt werden.'; return; }
    renderSummary(name, iban, GiroCode.normalizeAmount(els.amount.value), els.purpose.value.trim());
    els.result.classList.add('show');
    onGenerated(iban, name); // suggestions persistence (Task 6)
  });
}

function onGenerated(){ /* overridden in Task 6 */ }

els.gen.addEventListener('click', generate);
```

- [ ] **Step 2: Manual check — basic generate**

Ask the user to open http://localhost:8000/, enter IBAN `DE89 3704 0044 0532 0130 00`, name `Jürgen Müller`, amount `42,50`, purpose `Abendessen`, click **Erzeugen**.
Expected: QR canvas renders; summary shows Empfänger / IBAN (4-groups) / Betrag `42,50 €` / Zweck. Empty IBAN or name → inline error, no QR.

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: wire generate handler, QR rendering, and summary"
```

---

## Task 6: Suggestions via localStorage (separate IBAN / name lists)

**Files:**
- Modify: `index.html` (replace the `function onGenerated(){ /* overridden in Task 6 */ }` stub and add dropdown wiring)

- [ ] **Step 1: Replace the `onGenerated` stub with the suggestions module**

Replace this exact line:

```javascript
function onGenerated(){ /* overridden in Task 6 */ }
```

with:

```javascript
const STORE = { iban:'gc_ibans', name:'gc_names' };
const MAX_SUGGEST = 5;

function loadList(key){
  try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
function saveEntry(key, value){
  if (!value) return;
  let list = loadList(key).filter(x => x !== value);
  list.unshift(value);
  list = list.slice(0, MAX_SUGGEST);
  try { localStorage.setItem(key, JSON.stringify(list)); } catch {}
}

function onGenerated(iban, name){
  saveEntry(STORE.iban, GiroCode.formatIbanGroups(iban)); // store display form
  saveEntry(STORE.name, name);
}

// Custom dropdown — no native autocomplete, textContent only (no XSS).
function attachSuggest(inputEl, boxEl, storeKey){
  function render(){
    const q = inputEl.value.trim().toLowerCase();
    const items = loadList(storeKey).filter(x => x.toLowerCase().includes(q));
    boxEl.replaceChildren(...items.map(text => {
      const d = document.createElement('div');
      d.textContent = text;
      d.addEventListener('mousedown', (e) => {  // mousedown fires before blur
        e.preventDefault();
        inputEl.value = text;
        boxEl.classList.remove('open');
      });
      return d;
    }));
    boxEl.classList.toggle('open', items.length > 0);
  }
  inputEl.addEventListener('focus', render);
  inputEl.addEventListener('input', render);
  inputEl.addEventListener('blur', () => setTimeout(() => boxEl.classList.remove('open'), 120));
}

attachSuggest(els.iban, $('iban-suggest'), STORE.iban);
attachSuggest(els.name, $('name-suggest'), STORE.name);
```

- [ ] **Step 2: Manual check — suggestions persist**

Ask the user: after generating once (Task 5), reload the page, then click into the IBAN field and the Empfänger field.
Expected: previously used IBAN (in 4-groups) and name appear in a dropdown; clicking one fills the field. Close browser, reopen, repeat → still there (localStorage persists).

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: add localStorage suggestions with custom XSS-safe dropdown"
```

---

## Task 7: Share + reset

**Files:**
- Modify: `index.html` (append to inline script)

- [ ] **Step 1: Append share + reset wiring at the end of the inline script (before `</script>`)**

```javascript
function shareOrDownload(){
  els.qr.toBlob((blob) => {
    if (!blob) return;
    const file = new File([blob], 'girocode.png', {type:'image/png'});
    if (navigator.canShare && navigator.canShare({files:[file]})){
      navigator.share({files:[file], title:'GiroCode'})
        .catch((e) => { if (e && e.name !== 'AbortError') downloadPng(); });
    } else {
      downloadPng();
    }
  }, 'image/png');
}
function downloadPng(){
  const a = document.createElement('a');
  a.href = els.qr.toDataURL('image/png');
  a.download = 'girocode.png';
  a.click();
}
function resetAll(){
  ['iban','name','amount','purpose'].forEach(k => els[k].value='');
  clearErrors();
  els.result.classList.remove('show');
  els.iban.focus();
}
els.share.addEventListener('click', shareOrDownload);
els.reset.addEventListener('click', resetAll);
```

- [ ] **Step 2: Manual check — share + reset**

Ask the user: generate a code, click **Teilen** — on mobile the native share sheet opens; on desktop a `girocode.png` downloads. Cancelling the share sheet does nothing (no error). Click **Neu** — fields clear, result hides, focus returns to IBAN.

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: add Web Share API sharing with PNG download fallback, and reset"
```

---

## Task 8: PWA manifest + icons

**Files:**
- Create: `manifest.json`
- Create: `make-icons.html`
- Create: `icon-192.png`
- Create: `icon-512.png`

- [ ] **Step 1: Create `manifest.json`**

```json
{
  "name": "GiroCode",
  "short_name": "GiroCode",
  "description": "EPC069-12 GiroCode (SEPA-QR) generator",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#111318",
  "theme_color": "#111318",
  "start_url": "./",
  "scope": "./",
  "icons": [
    { "src": "./icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable" },
    { "src": "./icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}
```

- [ ] **Step 2: Create `make-icons.html` (dev-only canvas icon generator)**

```html
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>icon generator</title></head>
<body style="font-family:system-ui;padding:16px">
<p>Click to download icon-192.png and icon-512.png, then move them to repo root.</p>
<button id="go">Generate</button>
<script>
function draw(size){
  const c = document.createElement('canvas'); c.width=size; c.height=size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#111318'; ctx.fillRect(0,0,size,size);        // surface bg (maskable safe)
  ctx.fillStyle = '#a8c7fa';                                      // primary
  ctx.font = `bold ${Math.round(size*0.55)}px system-ui`;
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('⬡', size/2, size*0.54);
  return c;
}
function dl(canvas, name){
  const a=document.createElement('a'); a.href=canvas.toDataURL('image/png'); a.download=name; a.click();
}
document.getElementById('go').onclick = () => {
  dl(draw(192),'icon-192.png');
  setTimeout(() => dl(draw(512),'icon-512.png'), 300);
};
</script>
</body></html>
```

- [ ] **Step 3: Generate the icon PNGs**

Ask the user to open http://localhost:8000/make-icons.html, click **Generate**, and move the two downloaded files (`icon-192.png`, `icon-512.png`) into the repo root.

- [ ] **Step 4: Verify icons exist**

```bash
test -s icon-192.png && test -s icon-512.png && echo "icons OK"
```
Expected: `icons OK`.

- [ ] **Step 5: Commit**

```bash
git add manifest.json make-icons.html icon-192.png icon-512.png
git commit -m "feat: add PWA manifest and app icons"
```

---

## Task 9: Service worker (offline app shell)

**Files:**
- Create: `sw.js`
- Modify: `index.html` (register SW)

- [ ] **Step 1: Create `sw.js`**

```javascript
const CACHE = 'girocode-v1';
const ASSETS = [
  './', './index.html', './manifest.json',
  './qrcode.min.js', './girocode.js', './RobotoFlex.woff2',
  './icon-192.png', './icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
```

- [ ] **Step 2: Register the SW in `index.html`**

Append at the end of the inline script (before `</script>`):

```javascript
if ('serviceWorker' in navigator){
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(()=>{}));
}
```

- [ ] **Step 3: Manual check — offline**

Ask the user: reload http://localhost:8000/ (registers SW), then in DevTools → Application → Service Workers confirm `girocode-v1` active. Set Network to **Offline**, reload — app still loads and can generate a code. No 404s in console.

- [ ] **Step 4: Commit**

```bash
git add sw.js index.html
git commit -m "feat: add service worker for offline app shell"
```

---

## Task 10: Acceptance pass + cleanup

**Files:** none (verification only)

- [ ] **Step 1: Re-run unit tests**

Ask the user to open http://localhost:8000/test.html — expected: `N passed, 0 failed`.

- [ ] **Step 2: Walk the acceptance checklist (spec §9)**

Ask the user to confirm each, reporting any failure:
- IBAN + name (+ optional amount/purpose) generates a QR.
- Umlaut "Jürgen Müller" — generate, confirm summary shows umlauts; payload ~83 bytes → QR renders (v5 multiblock handled by library).
- Amount `42,50` → summary `42,50 €` (and payload field `EUR42.50`).
- Empty/0 amount → no Betrag row; payload field 8 blank.
- Suggestions appear after reload.
- Share opens native sheet (mobile) / downloads PNG (desktop).
- PWA installable over HTTPS (after deploy) and works offline locally.
- No console errors, no 404 (relative paths).
- **Real scan:** DKB app + iPhone banking app both read the code with fields prefilled. (Requires deploy or LAN access from phone.)

- [ ] **Step 3: Stop the dev server**

```bash
kill %1 2>/dev/null || true
```

- [ ] **Step 4: Final commit (if any cleanup)**

```bash
git add -A
git commit -m "chore: acceptance pass for GiroCode MD3 PWA" --allow-empty
```

---

## Self-Review Notes

- **Spec coverage:** §1 vendored qrcode (T2) · §2 payload format/constraints (T3) · §3 inputs/validation/output/suggestions/share/reset (T3,T5,T6,T7) · §4 MD3 tokens/surfaces/Roboto Flex/mobile-first (T4) · §5 PWA manifest/icons (T8) + SW incl. font cache (T9) · §6 relative paths + .nojekyll (T1, throughout) · §7 file structure (all) · §8/§9 acceptance/non-goals (T10).
- **No `@material/web`, no build, no CDN at runtime** — honored: MD3 via CSS tokens, all assets vendored/relative.
- **Deviation from giro_spec §7 (inline JS):** pure logic extracted to `girocode.js` for testability; DOM/event code remains inline in `index.html`. `girocode.js` added to SW cache list.
- **Test commands** are user-run in-browser (project forbids agent-run tests/builds).
