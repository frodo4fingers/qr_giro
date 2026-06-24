# GiroCode MD3 — TODO / resume state

_Last updated: 2026-06-24._

## Status: app built, committed (local git, not pushed). No remote set.

Specs/plan: `docs/superpowers/specs/2026-06-24-girocode-md3-design.md`,
`docs/superpowers/plans/2026-06-24-girocode-md3.md`.

---

## DKB "some information recognized" — RESOLVED (root cause)

- Cause: scanned a **made-up/test IBAN**. DKB runs IBAN checksum (mod-97) → fake IBAN
  parses but fails validation → "some information could be recognized".
- Encoding proven byte-perfect EPC069-12 v002 (round-trip exact, no BOM, fields correct).
- **NOT an app bug.** Action: re-test with a **real valid IBAN** → should fully prefill.

## Done this session
- [x] MD3 dark app shell (CSS tokens only, mobile-first), all logic wired.
- [x] Vendored qrcode (ESM bundle) + Roboto Flex woff2; PWA manifest/sw/icons.
- [x] Headless verify: payload 83B → QR v5, no BOM, BCD header intact.
- [x] Fix: Betrag input restricted to digits + , . ; robust DE/EN amount parsing.

## Next (resume here)
- [ ] **Re-scan with a real IBAN** to confirm DKB full prefill (acceptance §8).
- [ ] Add **IBAN mod-97 validation** (spec §8 nice-to-have): inline hint on invalid IBAN,
      block/warn before generate. Add tests in `test.html`.
- [ ] Run browser checks (serve `python3 -m http.server 8000`):
      - [ ] `test.html` → all pass
      - [ ] generate / umlaut / suggestions / share / reset
      - [ ] PWA: SW `girocode-v1` active, offline reload works
- [ ] Deploy: create GitHub repo, push, Settings→Pages→main/(root). Need repo URL from user.

## Open decisions for later
- [ ] H3 (unconfirmed): some parsers dislike empty BIC in v002. If a real IBAN still
      misbehaves, consider adding optional BIC input field.
