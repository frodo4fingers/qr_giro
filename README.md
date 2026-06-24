# GiroCode Generator

Static PWA that turns IBAN + recipient (+ optional amount / remittance info) into an
**EPC069-12 GiroCode** (SEPA-QR), scannable by German banking apps. Styled with Material 3.

- No backend, no tracking. All input stays in the browser (`localStorage`).
- Works offline; installable as a PWA (incl. iOS/Safari).
- Hosted on GitHub Pages.

## Develop
The service worker, fonts, and ES modules need `http://`, not `file://`. Serve locally:

    python3 -m http.server 8000

Then visit http://localhost:8000/ .

## Test
Open http://localhost:8000/test.html — it runs the pure-logic unit tests in-browser.

## Deploy (GitHub Pages)
Settings → Pages → Branch `main`, folder `/ (root)`. All paths are relative.

## Vendored dependencies
- QR encoding: [node-qrcode](https://github.com/soldair/node-qrcode) 1.5.3 (MIT), vendored as a
  self-contained ES module `qrcode.min.js` (bundled via esm.sh, deps inlined).
- Font: [Roboto Flex](https://fonts.google.com/specimen/Roboto+Flex) (OFL), vendored weight-axis
  variable subset `RobotoFlex.woff2`.
