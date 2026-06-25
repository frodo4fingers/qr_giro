# GiroCode

Generate scannable SEPA payment QR codes (GiroCode) right in your browser.

**→ [frodo4fingers.github.io/qr_giro](https://frodo4fingers.github.io/qr_giro/)**

Enter recipient, IBAN and (optionally) amount and purpose, then scan the QR
code with your banking app to prefill a transfer. Works offline as an
installable PWA.

## Why

The DKB banking app can *scan* GiroCodes to prefill a transfer, but it can't
*create* one to request a payment. This fills that gap: generate a GiroCode for
yourself, share it, and let anyone pay you with a single scan.

## Tech

- Encodes the **EPC069-12** standard (GiroCode / SCT) payload, version 002, UTF-8.
- **IBAN** validated with the ISO 13616 mod-97 checksum before generating.
- No backend, no tracking — plain HTML + vanilla JS, runs fully on-device.

## Privacy

Nothing you type ever leaves your device. There is no server and no network
request — the QR code is built locally in the browser. Recent IBANs and names
are remembered only in your browser's local storage for autocomplete, and stay
on your device.

## License

MIT — see [LICENSE](LICENSE).
