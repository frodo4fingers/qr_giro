# spec.md — GiroCode Generator (PWA)

Eine statische Web-App, die aus IBAN, Empfänger, Betrag und Verwendungszweck einen
**EPC069-12 GiroCode** (SEPA-QR) erzeugt. Der Code wird von deutschen Banking-Apps
(DKB, Sparkasse, ING, …) gescannt; alle Felder sind dann vorausgefüllt. Kein PayPal,
keine Drittanbieter, keine Server-Logik.

Ziel-Hosting: **GitHub Pages** (statisch, HTTPS automatisch). Optional als PWA auf den
Home-Bildschirm installierbar — dank HTTPS auch unter iOS/Safari.

---

## 1. Wichtigste Designentscheidung: echte QR-Bibliothek

QR-Encoding **nicht** selbst implementieren. Ein realer GiroCode ist ~80+ Bytes groß
und landet damit bei QR-**Version 5**, die mehrere Fehlerkorrektur-Blöcke mit
Verschachtelung braucht. Ein selbstgebauter Single-Block-Encoder erzeugt dann
technisch ungültige Codes: Androids Scanner verzeiht das oft, iPhones lehnen es ab
(„funktioniert auf Android, nicht auf dem iPhone"). Deshalb:

- Bibliothek: **node-qrcode** (`qrcode`), Version `1.5.3`, MIT-Lizenz.
- Browser-Build `qrcode.min.js` **ins Repo committen** (vendored), nicht per CDN laden
  → funktioniert offline, keine externe Abhängigkeit zur Laufzeit.
  Quelle: `https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js`
- Payload als **exakte UTF-8-Bytes** übergeben, im **Byte-Modus**, Fehlerkorrektur **M**:
  ```js
  const bytes = new TextEncoder().encode(payload);
  QRCode.toCanvas(canvasEl, [{ data: bytes, mode: 'byte' }], {
    errorCorrectionLevel: 'M', margin: 2, width: 300,
    color: { dark: '#000000', light: '#ffffff' }
  }, cb);
  ```
  Grund: garantiert korrektes UTF-8 (Umlaute wie ä/ö/ü/ß), und **kein UTF-8-BOM**,
  das sonst den `BCD`-Header zerstören würde. (Manche QR-Libs setzen bei Multibyte-Text
  automatisch ein BOM an den Anfang — das muss vermieden werden.)

---

## 2. EPC069-12 Payload-Format

Felder durch Linefeed (`\n`) getrennt, in genau dieser Reihenfolge:

| # | Feld                         | Inhalt / Regel                                   | Pflicht |
|---|------------------------------|--------------------------------------------------|---------|
| 1 | Service Tag                  | immer `BCD`                                       | ja      |
| 2 | Version                      | `002`                                             | ja      |
| 3 | Zeichensatz                  | `1` (= UTF-8)                                     | ja      |
| 4 | Identification               | `SCT` (SEPA Credit Transfer)                      | ja      |
| 5 | BIC                          | leer lassen (innerhalb EWR optional bei v002)     | nein    |
| 6 | Empfängername                | max. 70 Zeichen                                   | ja      |
| 7 | IBAN                         | ohne Leerzeichen, Großbuchstaben                  | ja      |
| 8 | Betrag                       | `EUR` + Wert mit Punkt, z. B. `EUR42.50`; sonst leer | nein |
| 9 | Purpose Code                 | leer                                              | nein    |
| 10| Strukturierte Referenz       | leer                                              | nein    |
| 11| Verwendungszweck (frei)      | max. 140 Zeichen                                  | nein    |
| 12| Hinweis Empf.→Auftraggeber   | leer                                              | nein    |

Beispiel-Payload (ein String, `⏎` = `\n`):
```
BCD⏎002⏎1⏎SCT⏎⏎Jürgen Müller⏎DE89370400440532013000⏎EUR42.50⏎⏎⏎Abendessen 12.04.⏎
```

Constraints:
- Betrag-Format: Punkt als Dezimaltrenner, immer 2 Nachkommastellen (`toFixed(2)`).
  Eingabe mit Komma akzeptieren und intern in Punkt umwandeln.
- Betragsbereich: 0.01 bis 999999999.99. Bei 0 / leer → Feld 8 leer lassen (Empfänger
  trägt den Betrag dann selbst ein).
- Gesamtpayload ≤ 331 Bytes (von EPC vorgegeben; bei normalen Eingaben unkritisch).

---

## 3. Funktionale Anforderungen

### Eingabe
- Felder: **IBAN** (Pflicht), **Empfänger** (Pflicht), **Betrag €** (optional),
  **Verwendungszweck** (optional, maxlength 140).
- IBAN beim Verarbeiten normalisieren: Leerzeichen entfernen, Großbuchstaben.
- Validierung minimal: IBAN und Empfänger dürfen nicht leer sein. (Keine strenge
  IBAN-Prüfsummen-Validierung nötig; optional als Nice-to-have, siehe §8.)

### Ausgabe
- QR-Code auf einem `<canvas>` rendern.
- Darunter eine Zusammenfassung: Empfängername, IBAN (in 4er-Gruppen formatiert),
  Betrag (mit `€` und Komma), Verwendungszweck.
- Hinweistext: „Mit Banking-App scannen".

### Vorschläge (Autocomplete via localStorage)
- IBAN und Empfänger werden nach erfolgreichem Generieren in `localStorage` gespeichert
  (Keys z. B. `gc_ibans`, `gc_names`), je max. 5 Einträge, neuester zuerst.
- Beim Fokussieren/Tippen erscheint eine eigene Dropdown-Liste (kein natives
  Browser-Autocomplete, da bei statischen Seiten unzuverlässig).
- Auswahl per Klick/Touch füllt das Feld.
- Liste rein lokal auf dem Gerät, verlässt es nie.
- Beim Rendern der Vorschläge `textContent` verwenden (kein `innerHTML` mit User-Daten)
  → kein XSS.

### Teilen
- Button „Teilen": nutzt die **Web Share API** mit Datei, falls verfügbar:
  ```js
  canvas.toBlob(b => navigator.share({ files: [new File([b],'girocode.png',{type:'image/png'})] }))
  ```
- Vorher mit `navigator.canShare({files:[…]})` prüfen.
- `AbortError` (User bricht ab) still ignorieren.
- Fallback ohne Share-API: PNG per `canvas.toDataURL` herunterladen.

### Reset
- Button „Neu": leert die Felder und blendet das Ergebnis aus.

---

## 4. Design / UI

Stil: modern, dunkel, „Fintech" (Anmutung wie N26/Revolut-Onboarding).

- Font: **Plus Jakarta Sans** (Google Fonts), Fallback `system-ui, sans-serif`.
- Farben (CSS-Variablen):
  - Hintergrund `--bg: #080d1a` mit radialem Blau-Glow oben:
    `radial-gradient(ellipse 80% 50% at 50% -10%, rgba(59,130,246,0.15), transparent 70%)`
  - Glass-Card: `background: rgba(255,255,255,0.04)`, Border `rgba(255,255,255,0.08)`,
    `backdrop-filter: blur(12px)`, weicher Schatten.
  - Akzent-Verlauf: `linear-gradient(135deg, #3b82f6, #06b6d4)` (Buttons).
  - Text `#f1f5f9`, gedämpft `#94a3b8` / `#64748b`, Fehler `#f87171`.
  - Radius 16px (Cards), 10–12px (Inputs/Buttons).
- Layout: zentriert, mobile-first, `max-width: 420px`.
- Header: kleines Icon-Badge (`⬡` im Akzent-Verlauf), Titel „GiroCode",
  Unterzeile „SEPA · EPC069-12".
- Inputs: dezent gefüllt, beim Fokus Akzent-Border + leichter Glow.
- QR-Box: weißer Hintergrund, `border-radius: 14px`, Schatten.
- Sanfte Animationen: Card fadet beim Laden ein, Ergebnis slidet hoch.
- Keine externen UI-Libs; reines HTML/CSS/JS.

(Falls beim Umsetzen mit dem Frontend-Design-Skill gearbeitet wird: die Tokens oben
sind verbindlich, der Skill darf nur Feinschliff machen, nicht die Richtung ändern.)

---

## 5. PWA

- `manifest.json`:
  - `name: "GiroCode"`, `short_name: "GiroCode"`
  - `display: "standalone"`, `orientation: "portrait"`
  - `background_color` und `theme_color`: `#080d1a`
  - `start_url: "./"`, `scope: "./"`  ← **relativ**, siehe §6
  - Icons 192×192 und 512×512 (`purpose: "any maskable"`)
- `index.html` Head: `<link rel="manifest" href="./manifest.json">`,
  `<meta name="theme-color" content="#080d1a">`, plus
  `apple-mobile-web-app-capable`, `-status-bar-style`, `-title`.
- `sw.js` (Service Worker): cached App-Shell offline.
  - Cache-Name versioniert (z. B. `girocode-v1`), alte Caches bei `activate` löschen.
  - Zu cachen: `./`, `./index.html`, `./manifest.json`, `./qrcode.min.js`, Icons.
  - Strategie: cache-first mit Netzwerk-Fallback.
  - Registrierung **mit relativem Pfad**: `navigator.serviceWorker.register('sw.js')`.
- Icons: zwei PNGs (dunkler Hintergrund, Akzent-Symbol). Können simpel generiert werden.

---

## 6. GitHub-Pages-Besonderheiten (kritisch)

Project Pages werden unter `https://<user>.github.io/<repo>/` ausgeliefert, also **nicht**
im Domain-Root. Daher:

- **Alle Pfade relativ** halten: `./qrcode.min.js`, `./manifest.json`, `./sw.js`,
  `./icon-192.png`, … — **keine** führenden Slashes (`/qrcode.min.js` würde auf
  `…github.io/qrcode.min.js` zeigen und 404 liefern).
- Service Worker relativ registrieren (`register('sw.js')`) → Scope wird automatisch das
  Repo-Unterverzeichnis. Passt, solange alles dort liegt.
- `manifest.json`: `start_url` und `scope` auf `"./"`.
- `.nojekyll`-Datei ins Repo-Root legen, damit GitHub die Dateien unverändert ausliefert
  (kein Jekyll-Processing).
- Bei eigener Domain oder User-/Org-Page (Root-Hosting) funktionieren die relativen Pfade
  ebenfalls — relativ ist also der sichere Default.

Aktivierung: Repo → Settings → Pages → Branch `main`, Ordner `/ (root)`.

Hinweis Sichtbarkeit/Datenschutz: GitHub Pages ist öffentlich (private Pages nur mit
GitHub Pro/Enterprise). Das ist hier unkritisch — im Repo liegen **keine** sensiblen
Daten; IBAN-Eingabe und Vorschläge bleiben ausschließlich clientseitig im Browser des
Nutzers (`localStorage`). Wer die URL kennt, sieht nur einen leeren Generator.

---

## 7. Dateistruktur (Repo-Root)

```
/
├── index.html        # App: Markup + CSS + JS (kann inline bleiben)
├── qrcode.min.js     # node-qrcode 1.5.3, vendored (committen!)
├── manifest.json
├── sw.js
├── icon-192.png
├── icon-512.png
├── .nojekyll         # leer
└── README.md
```

`index.html` lädt die Lib via `<script src="./qrcode.min.js"></script>` **vor** dem
Inline-Script. Im Generieren-Handler vorher prüfen: `if (typeof QRCode === 'undefined')`
→ verständliche Fehlermeldung statt stillem Versagen.

---

## 8. Akzeptanzkriterien

- [ ] Eingabe von IBAN + Name (+ optional Betrag/Zweck) erzeugt einen QR-Code.
- [ ] Der QR-Code ist ein valider EPC069-12 GiroCode und lässt sich mit der DKB-App
      (Foto-/QR-Überweisung) einlesen; alle Felder erscheinen korrekt vorausgefüllt.
- [ ] **iPhone-Test:** derselbe Code wird von der Banking-App auf einem iPhone erkannt.
- [ ] **Umlaut-Test:** Name „Jürgen Müller" wird korrekt übertragen (UTF-8, kein BOM,
      `BCD`-Header intakt). Payload ~83 Bytes → QR-Version 5 (Multi-Block) wird sauber
      erzeugt.
- [ ] Betrag mit Komma-Eingabe (`42,50`) ergibt `EUR42.50` im Payload.
- [ ] Leerer/0-Betrag → Betragsfeld im Payload leer.
- [ ] Vorschläge: nach erstem Generieren erscheinen IBAN/Name beim nächsten Fokus.
- [ ] „Teilen" öffnet das native Share-Sheet (mobil) bzw. lädt PNG herunter (Desktop).
- [ ] Über GitHub Pages (HTTPS) installierbar als PWA — auch in Safari/iOS — und
      funktioniert anschließend offline.
- [ ] Keine Konsolenfehler; keine 404 auf Assets (relative Pfade greifen).

Optionale Nice-to-haves:
- IBAN-Prüfsummen-Validierung (Mod-97) mit dezentem Inline-Hinweis.
- Betrag live formatieren.
- „Neuesten zuletzt genutzten Empfänger" beim Start vorbefüllen.

---

## 9. Nicht-Ziele

- Keine direkte Integration/Deep-Link in die DKB-App über die normale Kamera — die DKB
  bietet dafür kein öffentliches URI-Schema, und ein EPC-Code ist keine URL. Der Weg ist
  bewusst: Code anzeigen/teilen → Empfänger scannt ihn in seiner Banking-App.
- Kein Backend, keine Datenbank, keine Accounts, kein Tracking.
- Docker/nginx wird für GitHub Pages **nicht** benötigt (HTTPS kommt von GitHub).
```
