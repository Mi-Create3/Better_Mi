---
sessionId: session-261218-170014-15w2
---

# Anforderungen

### Zielbild
Eine installierbare Progressive Web App für iPhone, die persönliche wiederkehrende Tagesziele als Icons in einer Kalenderansicht visualisiert. Sie läuft ohne kostenpflichtige Services, ist offline nutzbar und kann über `Zum Home-Bildschirm` als App-Icon im Vollbild gestartet werden.

### Funktionsumfang
- `Daily`-Ansicht mit Tageszeilen, Datum, Wochentag und Icon-Zuständen.
- Auswahl eines Tages öffnet eine große, zentrierte Tagesansicht mit allen Ziel-Icons.
- Tippen auf ein Icon toggelt zwischen `ON` (farbig) und `OFF` (grau).
- `Editor` zum Anlegen, Bearbeiten und Löschen von Zielen mit Symbol, Hintergrundfarbe, Name und Kriterienbeschreibung.
- Navigation zwischen `Daily`, optionaler `Weekly`-Übersicht und `Editor`, entsprechend der Skizze `../../Mocks`.
- Speicherung lokal im Browser; keine Anmeldung, kein kostenpflichtiger Server und keine zwingende Internetverbindung.

### Nicht im ersten Umfang
- Benutzerkonten und geräteübergreifende Synchronisation.
- Push-Benachrichtigungen, soziale Funktionen und kostenpflichtige Cloud-Dienste.

### Akzeptanzkriterien
- Die App kann auf iOS installiert und ohne Browser-Chrome im Vollbild geöffnet werden.
- Tageszustände bleiben nach einem Neustart und offline erhalten.
- Ein Tages-Icon ist eindeutig als farbig oder grau erkennbar und per Touch bedienbar.
- Änderungen im Editor werden unmittelbar in Kalender- und Tagesansicht sichtbar.
- Die Bedienung funktioniert für Touch-Ziele, Safe Areas und kleine iPhone-Bildschirme.

# Technisches Konzept

### Ausgangslage und Architektur
Das Repository enthält derzeit nur das Python-Gerüst `main.py`, `pyproject.toml` und eine leere `README.md`; bestehende Web-Komponenten oder Datenmodelle gibt es nicht. Daher wird die PWA als eigenständiger, statisch auslieferbarer Frontend-Teil konzipiert und nicht an das vorhandene Python-Skript gekoppelt.

Die gewählte Struktur ist eine Vanilla-PWA ohne Framework und mit Local-first-Datenhaltung:

```mermaid
graph LR
UI[ HTML CSS UI ] --> APP[ JavaScript App State ]
APP --> DB[ IndexedDB ]
SW[ Service Worker ] --> CACHE[ Asset Cache ]
CACHE --> UI
APP --> DAILY[ Daily View ]
APP --> DETAIL[ Day Detail ]
APP --> EDITOR[ Editor ]
```

### Datenmodell und Datenfluss
- `Goal`: stabile `id`, `name`, `symbol`, `color`, `criteria`, `createdAt`, `updatedAt`, optional `active`.
- `DayState`: `date` im lokalen ISO-Tagesformat und eine Menge/Map aktivierter `goalId`s.
- `AppState`: Ziele, ausgewähltes Datum, aktueller Ansichtsmodus und sichtbare Kalenderperiode.
- `IndexedDB` erhält getrennte Stores für `goals` und `dayStates`; Schreibvorgänge erfolgen nach jedem Toggle und nach jeder Editor-Änderung.
- Beim Start werden Ziele und Zustände geladen; fehlende Tageszustände werden als vollständig `OFF` behandelt.

### Vorgeschlagene Struktur
- `../../Mocks`: umsetzbares Gesamt-Konzept, Scope, User Flows und offene Erweiterungen.
- `../../Mocks`: PWA-, Offline-, iOS-Installations- und Datenmodell-Entscheidungen.
- `../../Mocks`: aus `Draft.png` abgeleitete Screens, Interaktionen und responsive Regeln.
- Für die spätere Implementierung: `index.html`, `styles.css`, `src/app.js`, `src/state/`, `src/views/`, `src/storage/indexed-db.js`, `manifest.webmanifest`, `service-worker.js`, `icons/`.

### UI- und iOS-Entscheidungen
- Kalenderzeilen folgen der Skizze: Datum/Wochentag links, kompakte Icon-Reihe rechts, farbige ON-Icons und entsättigte OFF-Icons.
- Die Tagesauswahl wird als zentriertes, großes Modal beziehungsweise Bottom-Sheet mit ausreichend großen Touch-Flächen umgesetzt.
- Der Editor zeigt pro Ziel Symbol, Farbe, Namen und Kriterien; Änderungen werden validiert und erst dann gespeichert.
- `manifest.webmanifest` definiert Name, Start-URL, `display: standalone`, Theme-/Hintergrundfarbe und iPhone-taugliche Icons; zusätzlich werden iOS-spezifische Meta-Tags und Safe-Area-CSS vorgesehen.
- Der Service Worker cached die statischen Assets für den App-Shell-Start ohne Netzwerk; Daten bleiben in `IndexedDB`.

### Risiken und Leitplanken
- iOS-PWA-Speicher kann vom Betriebssystem verwaltet werden; deshalb sollte das Konzept später JSON-Export/-Import als kostenlose Backup-Funktion vorsehen.
- Kalenderberechnungen müssen lokale Zeitzonen und Monats-/Wochenwechsel berücksichtigen; Tages-Keys dürfen nicht aus UTC-Konvertierungen entstehen.
- Symbolauswahl wird zunächst auf eine lizenzfreie, integrierte Auswahl oder Unicode/SVG-Symbole begrenzt, damit keine externen kostenpflichtigen Icon-Dienste nötig sind.
- Accessibility umfasst sichtbaren Fokus, Textalternativen, ausreichenden Kontrast und `aria-pressed` für Toggles.

# Validierung

### Konzeptprüfung
- Prüfen, dass jeder Funktionswunsch aus der Beschreibung einem definierten Screen oder Datenmodell zugeordnet ist.
- Die Flows aus `../../Mocks` nachvollziehen: `Daily` → Tagesdetail → Toggle sowie `Daily` → `Editor` → gespeichertes Ziel.
- Offline-Szenario prüfen: App-Shell laden, Ziel anlegen, Tagesstatus ändern, App schließen/neu öffnen und Persistenz bestätigen.
- iPhone-Szenario prüfen: Manifest, Service Worker, Standalone-Darstellung, Safe Areas und Touch-Zielgrößen in Safari bzw. iOS-Simulator.
- Prüfen, dass der Konzeptumfang keine Backend-, Konto- oder kostenpflichtige Service-Abhängigkeit voraussetzt.

# Delivery Steps

###   Step 1: Konzeptgrundlage und Anforderungen dokumentieren
Die fachlichen Anforderungen und den initialen Scope der PWA sind in `../../Mocks` festgehalten.
- `Daily`, Tagesdetail und `Editor` anhand von `../../Mocks` beschreiben.
- Toggle-Verhalten, Icon-Zustände, Zieldefinitionen und iPhone-Akzeptanzkriterien festlegen.
- Nicht enthaltene Funktionen wie Konten und Cloud-Synchronisation abgrenzen.

###   Step 2: PWA- und Datenarchitektur ausarbeiten
Die technische Zielarchitektur für eine Vanilla-PWA mit lokaler Speicherung ist in `../../Mocks` beschrieben.
- `manifest.webmanifest`, Service Worker, iOS-Standalone-Modus und Offline-App-Shell definieren.
- `Goal`, `DayState` und `AppState` sowie die `IndexedDB`-Stores spezifizieren.
- Vorgesehene spätere Frontend-Dateien, Datenflüsse, Safe-Area-Regeln und Risiken dokumentieren.

###   Step 3: UI-Flows und Validierungskriterien ausarbeiten
Die aus der Skizze abgeleiteten Bedienabläufe und überprüfbaren Qualitätskriterien sind in `../../Mocks` dokumentiert.
- Layouts und Interaktionen für Kalenderzeilen, Tagesdialog, Navigation und Editor beschreiben.
- Touch-, Accessibility- und responsive Anforderungen festlegen.
- Offline-Persistenz, iPhone-Installation und Rückkehr vom Editor in die Kalenderansicht als Validierungsszenarien definieren.