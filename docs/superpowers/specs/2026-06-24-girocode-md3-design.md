# GiroCode Generator (PWA) — Material 3 Design Spec

**Date:** 2026-06-24
**Status:** Approved (design phase)
**Supersedes styling of:** `giro_spec.md` §4 (Design / UI). All other sections of `giro_spec.md` remain authoritative.

---

## 1. Summary

Static, build-free PWA that turns IBAN, recipient, amount, and remittance info into an
**EPC069-12 GiroCode** (SEPA-QR), scannable by German banking apps. Hosted on GitHub Pages
(static, HTTPS), installable as a PWA (incl. iOS/Safari), works offline.

This spec **replaces the original "dark fintech / glassmorphism" styling with Google
Material Design 3 (MD3)**, implemented purely via CSS custom-property design tokens — no UI
library, no build step, no runtime CDN. Everything else (payload format, QR library,
suggestions, share, reset, PWA, GitHub Pages constraints) is carried over unchanged from
`giro_spec.md`.

---

## 2. Locked decisions

| Decision | Choice | Rationale |
|---|---|---|
| MD3 application | **CSS tokens only** (`--md-sys-*` + plain HTML/CSS classes) | Keeps static / no-build / offline / relative-path constraints fully intact. No `@material/web`, no npm. |
| Color scheme | **Dark theme, blue seed `#3b82f6`** | Preserves original fintech feel, MD3-tokenized. Dark-only (no light/dynamic) per scope. |
| Surfaces | **Full MD3 tonal** (surface-container tiers); no glass/blur/gradient | True MD3 depth via tonal color, not shadows/blur. Lighter on mobile GPUs. |
| Font | **Roboto Flex, vendored** (woff2 committed to repo) | Correct MD3 default typeface; vendored to stay offline / zero-CDN. `system-ui, sans-serif` fallback. |
| Layout | **Mobile-first** | Primary target is phones; constrain content width on larger windows. |

---

## 3. Architecture

Single static `index.html` containing markup + CSS + JS inline (per `giro_spec.md` §7).
No framework, no bundler. Vendored binary/text assets committed alongside.

### File structure (repo root)

```
/
├── index.html          # App: markup + CSS (MD3 tokens) + JS, inline
├── qrcode.min.js       # node-qrcode 1.5.3, vendored (committed)
├── RobotoFlex.woff2     # Roboto Flex variable font, vendored (committed)
├── manifest.json
├── sw.js
├── icon-192.png
├── icon-512.png
├── .nojekyll           # empty
└── README.md
```

All references relative (`./qrcode.min.js`, `./RobotoFlex.woff2`, `./manifest.json`,
`./sw.js`, `./icon-*.png`) — no leading slashes (GitHub Pages project-page constraint,
`giro_spec.md` §6).

### Logical modules (within index.html JS)

- **payload builder** — fields → EPC069-12 string (12 LF-separated fields, `giro_spec.md` §2).
  Amount: accept comma, normalize to dot, `toFixed(2)`, prefix `EUR`; empty/0 → field 8 blank.
  IBAN: strip spaces, uppercase.
- **qr renderer** — `new TextEncoder().encode(payload)` → byte-mode → `QRCode.toCanvas` with
  `errorCorrectionLevel:'M', margin:2, width:300`. Guard: `if (typeof QRCode === 'undefined')`
  → visible error message. Guarantees UTF-8, no BOM.
- **suggestions store** — localStorage `gc_ibans` / `gc_names`, max 5, newest-first. Custom
  dropdown (not native autocomplete). Render with `textContent` only → no XSS. Data never leaves device.
- **share / reset** — Web Share API with file (`navigator.canShare({files})` precheck);
  `AbortError` ignored silently; fallback `canvas.toDataURL` PNG download. Reset clears fields,
  hides result.
- **MD3 theme layer** — `:root` token block + component CSS classes (see §5).

### Data flow

```
input → validate (IBAN + recipient non-empty)
      → normalize (IBAN, amount)
      → build EPC069-12 payload
      → TextEncoder → bytes → QRCode.toCanvas
      → render summary (IBAN in 4-groups, € with comma)
      → persist IBAN + name to localStorage suggestions
```

---

## 4. MD3 design tokens (dark, blue seed)

Defined once on `:root`. All component styling references these — **no raw hex in components**,
**no `border-radius` literals** (use shape tokens), **no shadow-based elevation** (tonal surfaces).

### Color (`--md-sys-color-*`), dark scheme from seed `#3b82f6`

| Token | Value (approx, finalize via material-color-utilities) |
|---|---|
| `primary` | `#a8c7fa` |
| `on-primary` | `#0a305f` |
| `primary-container` | `#28467c` |
| `on-primary-container` | `#d7e3ff` |
| `surface` | `#111318` |
| `on-surface` | `#e2e2e9` |
| `on-surface-variant` | `#c4c6d0` |
| `surface-container-lowest` | `#0c0e13` |
| `surface-container-low` | `#191c20` |
| `surface-container` | `#1d2024` |
| `surface-container-high` | `#272a2f` |
| `surface-container-highest` | `#32353a` |
| `outline` | `#8d9199` |
| `outline-variant` | `#43474e` |
| `error` | `#ffb4ab` |
| `on-error` | `#690005` |

> Exact tonal values to be generated with `@material/material-color-utilities` from seed
> `#3b82f6` at implementation time; table above is the target reference.

### Typography (`--md-sys-typescale-*`) — Roboto Flex vendored

`@font-face { font-family:'Roboto Flex'; src:url('./RobotoFlex.woff2') format('woff2-variations'); font-weight:100 1000; }`
Fallback `system-ui, sans-serif`. Roles used: Display S (header title), Title M (card titles),
Body L (inputs/summary), Label L (buttons), Body M / Label M (hints, dropdown).

### Shape (`--md-sys-shape-corner-*`)

`extra-small` 4dp (inputs), `medium` 12dp (cards, QR box), `full` 9999px (buttons, chips).

### Elevation

Tonal only (surface-container tiers). Shadows reserved for QR-over-busy-background protection only.

### Motion

Emphasized easing `cubic-bezier(0.2,0,0,1)`, ~300–400ms, for card fade-in / result reveal.

---

## 5. UI mapping (original spec → MD3)

| Original (`giro_spec.md` §4) | MD3 replacement |
|---|---|
| Glass card (blur) | `.md3-card` on `surface-container`, `shape-corner-medium`, tonal (no blur/shadow) |
| Gradient buttons | `.md3-filled-button`, `primary` fill / `on-primary` label, `shape-corner-full` |
| Inputs (filled, accent glow) | `.md3-outlined-text-field` style: `outline` border, `shape-corner-extra-small`, focus → `primary` outline |
| Accent gradient `#3b82f6→#06b6d4` | single `primary` token |
| Plus Jakarta Sans | Roboto Flex (vendored) |
| `--bg #080d1a` + radial glow | `surface` `#111318`, **no glow** (full tonal) |
| Text colors | `on-surface` / `on-surface-variant`; errors `error` |
| QR box (white, radius, shadow) | white surface, `shape-corner-medium`; shadow allowed (protection) |
| Header icon badge `⬡` | `primary-container` tonal badge, `shape-corner-full` |
| theme-color `#080d1a` | `#111318` (`surface`) — update manifest `background_color`/`theme_color` + meta |
| Card fade / result slide | MD3 emphasized easing |

### Mobile-first layout

- Base styles target compact (phone) width; single column, full-width controls.
- Content constrained `max-width: 480px`, centered, with comfortable padding on wider windows
  (MD3 readable-width guidance — no full-bleed stretch).
- 8dp spacing system for margins/padding/gaps.
- Touch targets ≥ 48dp.

---

## 6. PWA (carried from `giro_spec.md` §5, theme-color updated)

- `manifest.json`: `name`/`short_name` "GiroCode", `display:"standalone"`,
  `orientation:"portrait"`, `background_color`/`theme_color` `#111318`, `start_url:"./"`,
  `scope:"./"`, icons 192 + 512 (`purpose:"any maskable"`).
- `index.html` head: relative manifest link, `theme-color` meta `#111318`,
  `apple-mobile-web-app-*` metas.
- `sw.js`: versioned cache (`girocode-v1`), delete old caches on activate, cache-first +
  network fallback. **Cache list must include `./RobotoFlex.woff2`** alongside `./`,
  `./index.html`, `./manifest.json`, `./qrcode.min.js`, icons. Register relative
  (`navigator.serviceWorker.register('sw.js')`).

---

## 7. GitHub Pages constraints (carried from `giro_spec.md` §6)

All paths relative; `.nojekyll` at root; SW + manifest scope `"./"`; activate via
Settings → Pages → branch `main`, `/ (root)`.

---

## 8. Error handling

| Case | Behavior |
|---|---|
| `QRCode` undefined | Visible error message (not silent) |
| Empty IBAN or recipient | Inline error, `error` token color |
| Share `AbortError` | Silent ignore |
| No Web Share API | PNG download fallback |
| Payload > 331 bytes | Guard / warn (edge case) |

---

## 9. Acceptance criteria (from `giro_spec.md` §8, styling-neutral)

- [ ] IBAN + name (+ optional amount/purpose) → QR code.
- [ ] Valid EPC069-12; scans in DKB app, fields prefilled.
- [ ] iPhone banking-app scan works.
- [ ] Umlaut "Jürgen Müller" correct (UTF-8, no BOM, BCD intact; ~83 bytes → QR v5 multiblock).
- [ ] Comma amount `42,50` → `EUR42.50`.
- [ ] Empty/0 amount → field 8 blank.
- [ ] Suggestions appear on next focus after first generate.
- [ ] Share opens native sheet (mobile) / downloads PNG (desktop).
- [ ] Installable PWA over HTTPS incl. iOS/Safari; works offline (incl. vendored font).
- [ ] No console errors, no 404 (relative paths).
- [ ] **MD3 compliance:** tokens used (no raw hex in components), tonal surfaces, shape
      tokens, Roboto Flex applied, mobile-first responsive.

### Nice-to-haves (optional)
IBAN mod-97 checksum inline hint; live amount formatting; prefill last-used recipient.

---

## 10. Non-goals (from `giro_spec.md` §9)

No DKB deep-link; no backend/DB/accounts/tracking; no Docker/nginx; no `@material/web`
web components; no light/dynamic color theme; no MD3 Expressive features (not on web).
