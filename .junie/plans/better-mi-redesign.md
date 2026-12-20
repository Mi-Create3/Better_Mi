---
sessionId: session-261220-055157-rnwi
---

# Requirements

### Overview & Goals
Die App „Tageszeichen“ wird zu „Better Mi“ – umbenannt, visell auf ein einziges dunkles Farbschema umgestellt und funktional erweitert:
- Neue Markenbotschaft („Mein Weg zum besseren Ich“), reduzierter Header.
- Sticky-Layouts: App-Header bleibt beim Scrollen stehen; Monats-/Jahreszeile in Daily, Weekly und Editor bleibt fix, nur die Listen scrollen intern.
- Ziele bekommen einen Gültigkeitszeitraum (Startdatum/Enddatum) und eine Bullet-Point-Liste als Erfüllungs­kriterien („Wann ist das Ziel erfüllt?“).
- Goals werden nur in Daily/Weekly angezeigt und ausgewertet, wenn sie am jeweiligen Tag gültig sind.
- Weekly wird komplett neu gebaut: Liste aller Kalenderwochen eines Jahres mit Balkendiagramm pro Ziel (x/y erreicht/möglich, Zielicon links).
- Tagesdialog verschlankt (kein „Dein Tag“, kein ×, kein „Tippen zum Abhaken“), 2 Spalten beibehalten, größere Icons, scrollbarer Icon-Bereich bei fixem Header/Footer.
- Emoji-Auswahl im Editor als freies Textfeld (iPhone-Emoji-Tastatur); Symbole füllen das Icon-Quadrat fast ganz aus.
- File-basierter Export/Import von Zielen + Tagesstatus als JSON; Import **merged** per upsert in die bestehende IndexedDB.

### Scope
**In Scope:** Alle Punkte des Issues (Umbenennung, Header, Scrolling, Daily, Dialog, Editor, Weekly-Neubau, Coloring, Icons, Export/Import), Anpassung von `index.html`, `manifest.webmanifest`, `src/app.js`, `styles.css`, README; Neu: Modul `src/export-import.js`; Löschung von `src/theme.js`.
**Out of Scope:** Server/Konto/Sync, neue PWA-Icons (Dateien bleiben), Änderung des IndexedDB-Schemas (Version bleibt 1; Alt-Daten werden beim Lesen normalisiert), Testsuite-Aufbau.

### Functional Requirements
- **App-Name/Header:** Brand „Better Mi“ in `index.html`, Manifest und README. Eyebrow = „Mein Weg zum besseren Ich“. Untertitelzeile („Ein Blick auf deine Gewohnheiten…“) entfällt. Die Kalender-Kopfzeile „Tag + Mini-Icons“ (`.calendar-head`) entfällt.
- **Scrolling:** Topbar bleibt via `position: sticky` fix am Viewport-oberrand. In jedem Panel bleibt die Toolbar-Zeile (Monat im Daily, Jahres/Header in Weekly, Editor-Toolbar) statisch; nur Tagesliste/Wochenliste/Zielliste scrollt intern (`overflow-y: auto`).
- **Daily:** Keine Monatsangabe pro Zeile (steht schon im Header). Kein „HEUTE“-Pill; heute wird durch aquamarine Hervorhebung von Zahl + Wochentag kenntlich gemacht.
- **Dialog:** Ohne „Dein Tag“, ohne ×-Button, ohne Statuszeile/Toggle-Text. Icon in der Box größer, Grid bleibt 2 Spalten. Bei Überlauf scrollt nur der Icon-Bereich; Datumszeile und „Fertig“-Button bleiben sichtbar (Flex-Spalte, Body `overflow-y: auto`). Schließen nur über „Fertig“.
- **Editor:** Feld „Wann ist das Ziel erfüllt?“ statt „Kriterienbeschreibung (optional)“. Kriterien = eine pro Zeile im Textarea → intern Array; in der Zielliste als `<ul>`-Bulletliste angezeigt. Pro Ziel: Startdatum (Default: Anlege-tag, required) und Enddatum (Default: leer = unbegrenzt). Gültigkeitsprüfung `isGoalActiveOn(goal, date)` filtert Daily-Zeilen, Dialog, Weekly-Balken.
- **Weekly:** Liste aller ISO-Kalenderwochen des gewählten Jahres; Jahres-Header mit ‹ › zum Blättern. Pro Woche pro Ziel ein horizontaler Balken: Icon links, Länge = erreicht/möglich, Text „x/y“, wobei y = Anzahl gültiger Tage des Ziels in dieser Woche (Mo–So geschnitten). Nur gültige Ziele werden je Woche gelistet.
- **Coloring (matplotlib named colors):** Ein einziges Schema: Hintergrund schwarz (`#000`), Panels sehr dunkelgrau, Text weiß, Highlight Aquamarine (`aquamarine #7fffd4`). Rahmen Umschalter + aktiver Tab-Indicator: `dodgerblue #1e90ff`. Rahmen Daily-Kalender: `lime #00ff00`. Rahmen Weekly-Panel: `magenta #ff00ff`. Rahmen Zieltabelle Editor: `gold #ffd700`. Light/Dark-Toggle entfällt vollständig.
- **Icons:** Symbol-Schriftgröße so hoch, dass sie das Quadrat fast ausfüllt (ca. 80–90 %). Emoji-Eingabe = freies Textfeld im Ziel-Formular (Nutzer nutzt iPhone-Emoji-Tastatur); leer → Fallback `☀️`.
- **Export/Import:** Export-Button lädt JSON-Datei (`{ version, exportedAt, goals[], dayStates[] }`) herunter; Import liest Datei, validiert Struktur und merged per upsert (gleiche ID/Datum überschreibt) in IndexedDB + State, danach Re-Render. Beide Buttons im Topbar-Bereich.

### User Stories
- Als Nutzer sehe ich beim Scrollen jederzeit App-Titel und den aktuellen Zeitraum, ohne zurückscrollen zu müssen.
- Als Nutzer erkenne ich auf einen Blick, welches Ziel an einem Tag überhaupt gilt (Gültigkeitszeitraum).
- Als Nutzer kann ich meine Fortschritte pro Kalenderwoche als Balken ablesen (x/y).
- Als Nutzer sichere ich meine Daten per Datei und stelle sie nach Datenverlust im Browser wieder her.

# Technical Design

### Current Implementation
- **`src/app.js`** (359 Zeilen): Single-File-Renderer. `state`-Objekt, Template-String-Funktionen (`renderDaily`, `renderWeekly`, `renderEditor`, `renderDetail`, `renderGoalForm`), ein globaler Click-/Submit-Delegations-Handler via `data-action`. Goals: `{ id, name, symbol, color, criteria (string), createdAt, updatedAt }`; Tagesstatus: `{ date: 'YYYY-MM-DD', goalIds[] }`. Seeding von 4 Beispielzielen bei leerer DB.
- **`src/storage/indexed-db.js`**: IndexedDB „tageszeichen“ v1, Stores `goals`/`dayStates`, Promise-Wrapper `transact()`.
- **`src/theme.js`** + Inline-Script in `index.html`: Light/Dark via `data-theme` und localStorage-Key `tageszeichen-theme`.
- **`styles.css`**: CSS-Variablen in `:root` + `[data-theme="dark"]`, Panels mit `overflow: hidden` (kein internes Scrollen), `.calendar-head` als Kopfzeile, Dialog als `<dialog>`.
- **`index.html` / `manifest.webmanifest`**: Name „Tageszeichen“ an mehreren Stellen, Theme-Toggle-Button in der Topbar.

### Key Decisions
1. **Ein dunkles Schema nur durch CSS-Variablen:** `[data-theme]`-Mechanik komplett entfernen (`theme.js` löschen, Inline-Script und Toggle-Button aus `index.html`, Dark-Block aus `styles.css`). Alle Farben laufen künftig über ein einziges `:root`-Set; Panel-Rahmen über dedizierte Variablen `--border-daily/--border-weekly/--border-editor/--border-switch`.
2. **Scrolling per internen Scroll-Containern:** Jedes Panel wird Flex-Spalte mit fester Toolbar (nicht scrollend) und Listenbereich `flex: 1; overflow-y: auto`; Panels erhalten eine Viewport-bezogene Maxhöhe. Topbar zusätzlich `position: sticky; top: 0`. Grund: erfüllt „Monatszeile bleibt statisch“ deterministisch ohne Sticky-Stacking-Probleme über mehrschichtigen Containern.
3. **Gültigkeitslogik als reine Funktion** `isGoalActiveOn(goal, date)` in `app.js` (nicht im Storage), aufgerufen beim Rendern von Daily-Zeilen, Dialog und Weekly; Tagesstatus-Einträge für ungültige Tage bleiben unangetastet in der DB.
4. **Datenmodell-Erweiterung ohne DB-Version-Bump:** `criteria` wird intern Array (`criteriaLines: string[]`) plus `startDate` (ISO) / `endDate` (ISO oder `null` = unbegrenzt). Bestehende Records werden beim Laden in `init()` normalisiert (String-Kriterien → 1-Element-Array, fehlende Daten → heute/unbegrenzt). IndexedDB bleibt Version 1, kein Migrations-Transakt needed.
5. **Weekly-Aggregation on-the-fly:** Kein neuer Store; die Wochenliste zählt pro Woche pro gültigem Ziel die `goalIds`-Treffer aus dem in-memory `dayStates`-Map und schneidet den Gültigkeitszeitraum auf Montag–Sunday der ISO-Woche.
6. **Export/Import als eigenes Modul** `src/export-import.js` (analog zu `theme.js`: kleine ES-Module unter `src/`). JSON via Blob + `<a download>`; Import via verborgenem `<input type="file">`. Merge = Upsert pro `id`/`date`.

### Data Models / Contracts
```js
// Goal (neu)
{
  id, name, symbol /* Emoji-String */, color,
  criteriaLines: string[],        // Bullet Points; aus altem `criteria`-String migriert
  startDate: 'YYYY-MM-DD',        // Pflicht, Default = Anlegetag
  endDate: 'YYYY-MM-DD' | null,   // null = unbegrenzt
  createdAt, updatedAt
}

// Exportdatei (better-mi-export.json)
{ version: 1, exportedAt: ISO-String, goals: Goal[], dayStates: { date, goalIds }[] }
```
```js
function isGoalActiveOn(goal, date) // startDate <= date <= endDate(null=∞), Tagesgenauigkeit via dateKey()
function isoWeeksOfYear(year)       // Listet alle ISO-KW des Jahres (52/53) mit Mo–So-Spanne
function weekStats(goal, monday, dayStatesMap) // → { hit: x, max: y }  (y = gültige Tage der Woche)
```

### Proposed Changes
- **`index.html`:** Titel/Brand/Meta auf „Better Mi“, Untertitel entfällt, `#theme-toggle` entfernen, Inline-Theme-Script entfernen, zwei Icon-Buttons für Export/Import in `.topbar-actions` (mit `<input type="file" hidden>`), `theme-color`-Meta auf Schwarz.
- **`manifest.webmanifest`:** `name`/`short_name` → „Better Mi“, `background_color`/`theme_color` → `#000000`.
- **`src/app.js`:** Texte/Header anpassen; `renderDaily` ohne `.calendar-head`, ohne Monats-/Heute-Markup, mit Aquamarinen-Highlight und Gültigkeitsfilter; `renderDetail` entschlacken (kein Eyebrow/×/Statuszeile), Grid 2 Spalten; `renderEditor` mit Bullet-Liste im Formular (Textarea, eine Zeile = ein Punkt) + Start-/Enddatum-Feldern und `<ul>` in Goal-Cards; `renderWeekly` komplett neu (Jahresliste + Balken); `init()` normalisiert Alt-Daten; Submit-Handler speichert neue Felder.
- **Neu `src/export-import.js`:** `exportData(state)` → Blob-Download; `importData(file)` → validieren, upserten (`storage.putGoal`/`putDayState`), State neu laden, Fehler bei ungültiger Struktur melden.
- **`styles.css`:** Ein dunkles Schema (schwarz/sehr dunkelgrau/weiß/aquamarine + 4 Rahmenfarben), Sticky-/Flex-Scroll-Layouts für Panels und Dialog, größere Emoji-Symbole, neue Weekly-Balken-Komponente, `.calendar-head`-Regeln löschen.
- **Löschen:** `src/theme.js`.
- **`README.md`:** Neuer Stand dokumentieren (Name, Farbschema, Views, Gültigkeit, Export/Import) inkl. aktualisierter Smoke-Checkliste.

### File Structure
- Geändert: `index.html`, `manifest.webmanifest`, `styles.css`, `src/app.js`, `README.md`
- Neu: `src/export-import.js`
- Gelöscht: `src/theme.js`

### Architecture Diagram
``` mermaid
graph LR
  A[index.html Topbar sticky] --> M[src/app.js Renderer]
  S[Storage IndexedDB] <--> M
  X[src/export-import.js] <--> S
  T[Topbar Export/Import Buttons] --> X
  M --> C[styles.css dunkles Schema]
```

### Risks
- **Sticky vs. internes Scrollen auf iOS Safari:** `overflow-y: auto` in Flex-Containern braucht explizite Höhenkette; Mitigation: Panels mit `height: calc(100dvh - ...)` bzw. `min-height: 0` auf dem Listenbereich.
- **Alt-Daten-Migration:** Alte Goals ohne Daten/Kriterien-Array → Normalisierung in `init()` muss idempotent sein; sonst Fehler beim Bearbeiten.
- **Weekly-Leistung:** Bei vielen Zielen × 53 Wochen viele DOM-Knoten; Mitigation: nur gültige Ziele pro Woche rendern, Balken als reine CSS-Breiten (keine SVGs).
- **Emoji-Freitext:** Nutzer können Mehrzeichen-Eingaben machen → Trimmen und Längenlimit, sonst Layout-Bruch in den Icon-Boxen.

# Testing

### Validation Approach
App lokal über `python3 -m http.server 8000` öffnen (Chrome DevTools bzw. Browser-Automatisierung), manuelle Smoke-Schritte aus README abfahren; DOM-Zustand nach Aktionen prüfen.

### Key Scenarios
- Branding: „Better Mi“ in Titel, Topbar und Manifest; Untertitel und Kalender-Kopfzeile („Tag“) weg.
- Scrollen: Beim Seiten-Scroll bleibt die Topbar stehen; Monatszeile im Daily fix, Tagesliste scrollt intern – identisch für Editor-Zielliste und Weekly-Jahresliste.
- Daily: Heute-Zeile ohne „HEUTE“-Text, Zahl + Wochentag aquamarine; keine Monatsnamen in Zeilen.
- Dialog: kein ×/„Dein Tag“/Statuszeile, 2 Spalten, bei vielen Zielen scrollt nur der Icon-Bereich, „Fertig“ schließt.
- Editor: Kriterien als Bullet Points angelegt und in der Liste sichtbar; Ziel mit Enddatum in der Vergangenheit erscheint in Daily/Weekly nicht.
- Weekly: Jahresliste zeigt alle KWs; Balkenlänge und „x/y“-Label stimmen mit manuell gesetzten Tagesstatus-Werten überein; ‹ › wechseln das Jahr.
- Export → DB leeren (DevTools) → Import → Ziele und Tagesstatus identisch wiederhergestellt, Merge überschreibt gleiche IDs ohne Duplikate.

### Edge Cases
- Jahreswechsel in Weekly: KW 1/52–53 korrekt zugeordnet; Ziel mit Start-/Enddatum mitten in einer Woche → y zählt nur gültige Tage.
- Import einer kaputten/fremden JSON-Datei → Fehlermeldung, DB unverändert.
- Emoji-Feld leer oder > 2 Zeichen gespeichert → Fallback/Trimming sichtbar korrekt.

# Delivery Steps

### ✓ Step 1: Umbenennung auf Better Mi und Header-Kurs
Die App heißt überall „Better Mi“; der Header ist auf die neue Botschaft reduziert.
- In `index.html`: `<title>`, Brand-Text, `apple-mobile-web-app-title` und Meta-Description auf „Better Mi“ umstellen; Eyebrow im Renderer (`src/app.js`) auf „Mein Weg zum besseren Ich“, Untertitelzeile entfernen.
- `.calendar-head` („Tag“ + Mini-Icons) aus `renderDaily()` und `styles.css` entfernen.
- Theme-Toggle-Button, sein Inline-Script in `index.html` und `src/theme.js` löschen (Vorbereitung für eingleisches Schema).
- `manifest.webmanifest`: name/short_name → „Better Mi“, Hintergrund-/Theme-Farben auf Schwarz.

### ✓ Step 2: Eingleisches dunkles Farbschema
`styles.css` erhält ein einziges dunkles Schema mit den geforderten matplotlib-Namenfarben.
- `:root`-Variablen neu setzen: Hintergrund schwarz (`#000`), Panels sehr dunkelgrau, Text weiß, Highlight Aquamarine (`#7fffd4`).
- `[data-theme="dark"]`-Block entfernen; neue Rahmen-Variablen einführen.
- Umschalter Daily/Weekly/Editor: Rahmen und aktiver Tab-Indicator Dodgerblue (`#1e90ff`).
- Panel-Rahmen: Daily lime (`#00ff00`), Weekly magenta (`#ff00ff`), Editor-Zieltabelle gold (`#ffd700`).

### ✓ Step 3: Editor-Umbau mit Kriterien-Bullets und Gültigkeitszeitraum
Der Editor speichert und zeigt jetzt Bullet-Point-Kriterien plus Start-/Enddatum; die Gültigkeitslogik steht als gemeinsame Funktion bereit.
- Ziel-Formular: Label „Wann ist das Ziel erfüllt?“ (Textarea, eine Kriterienzeile = ein Bullet), Pflichtfelder `startDate` (Default heute) und `endDate` (leer = unbegrenzt), Emoji-Auswahl als freies Textfeld mit Trim/Fallback `☀️`.
- Goal-Cards zeigen die Kriterien als `<ul>`-Bulletliste (erhöhte Zeilenhöhe) plus Zeitraum-Anzeige.
- Neu in `app.js`: `isGoalActiveOn(goal, date)`; Normalisierung alter Records (`criteria`-String → `criteriaLines`, fehlende Daten ergänzen) in `init()`.
- Submit-Handler und Seeding auf das neue Modell umstellen.

### ✓ Step 4: Daily-Liste und Tagesdialog umbauen
Daily-Zeilen und Detaildialog entsprechen dem neuen Verhalten mit internem Scrollen.
- Daily: Monatsname pro Zeile und „HEUTE“-Pill entfernen; heute durch aquamarine Zahl + Wochentag hervorheben; nur gültige Ziele (`isGoalActiveOn`) rendern; Symbole größer (füllen die Box fast aus).
- Panel-Layout als Flex-Spalte: Toolbar fix, `.day-list` mit `overflow-y: auto`; Topbar in `styles.css` sticky.
- Dialog: „Dein Tag“, ×-Button und Statuszeile/Toggle-Text entfernen; Grid fest auf 2 Spalten, Icons vergrößern; Body des Dialogs scrollt, Datumszeile + „Fertig“ bleiben fix (Flex-Spalte).

### ✓ Step 5: Weekly komplett neu bauen
Die Weekly-Ansicht zeigt eine Jahresliste aller Kalenderwochen mit Balkendiagrammen pro Ziel.
- Neu in `app.js`: `isoWeeksOfYear(year)` und `weekStats(goal, monday, dayStatesMap)` (x = Treffer, y = gültige Tage der Woche).
- Render: Jahres-Header mit ‹ › zum Jahrwechsel + „Heute“; pro KW eine Sektion, pro gültigem Ziel ein Balken mit Icon links, Breite = x/y und Label „x/y“.
- Toolbar fix, Wochenliste scrollt intern (magenta Rahmen aus Farbschema), alte Wochenkarten-Komponente entfernen.

### ✓ Step 6: Export/Import als JSON-Modul
Ziele und Tagesstatus lassen sich dateibasiert sichern und wiederherstellen (Merge per Upsert).
- Neu `src/export-import.js`: `exportData()` erzeugt `{ version, exportedAt, goals[], dayStates[] }` als Blob-Download; `importData(file)` validiert die Struktur und merged via `storage.putGoal`/`putDayState`.
- Export-/Import-Buttons in `.topbar-actions` verdrahten (mit verstecktem Datei-Input); nach Import State neu laden und Re-Render, bei fehlerhafter Datei Fehlermeldung ohne DB-Schreibzugriff.

### ✓ Step 7: README auf neuen Stand bringen
Die README dokumentiert den neuen Zustand der App.
- Name/Einleitung auf „Better Mi“ umstellen („Mein Weg zum besseren Ich“).
- Neue Bedienung beschreiben: Daily (Heute-Highlight, Gültigkeit), neuer Weekly (Kalenderwochen-Jahresliste mit x/y-Balken), Editor (Bullet-Kriterien, Start-/Enddatum), Eingleisches dunkles Schema statt Dark-Toggle.
- Export/Import-Ablauf dokumentieren; Smoke-Checkliste an die neuen Funktionen anpassen.