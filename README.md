# Tageszeichen

Tageszeichen ist eine installierbare, offline nutzbare PWA für persönliche Tagesziele. Ziele und Tagesstände bleiben ausschließlich in der lokalen IndexedDB des Browsers; es gibt keinen Server, kein Konto und keine Synchronisierung.

## Lokal starten

Service Worker und Installationsfunktionen benötigen einen sicheren Kontext. Für die lokale Vorschau genügt Pythons eingebauter Webserver:

```bash
python3 -m http.server 8000
```

Anschließend `http://localhost:8000` im Browser öffnen. Beim ersten Start werden Beispielziele angelegt. Änderungen werden direkt lokal gespeichert und bleiben nach einem Neuladen erhalten.

## Auf iPhone installieren

1. Die App über eine HTTPS-Adresse in Safari öffnen.
2. Auf „Teilen“ und anschließend „Zum Home-Bildschirm“ tippen.
3. Tageszeichen vom Home-Bildschirm starten. Nach dem ersten Laden kann die App ohne Netzwerk geöffnet werden.

## Bedienung

- **Daily:** Monatskalender; ein Symbol schaltet den Tagesstatus direkt um. Die Tageszeile öffnet die große Detailansicht.
- **Weekly:** Wochenüberblick mit erledigten Zielen pro Tag.
- **Editor:** Ziele mit Name, Symbol, Farbe und optionaler Kriterienbeschreibung anlegen, bearbeiten oder löschen.
- Der Editor und die Ansichten verwenden dieselben lokalen Daten; fehlende Tagesstände werden als offene Ziele angezeigt.
- **Dark Mode:** Das Symbol oben rechts schaltet zwischen hellem und dunklem Design um. Ohne manuelle Wahl folgt die App der System-Einstellung (`prefers-color-scheme`); die Entscheidung wird lokal gespeichert.

## Manuelle Smoke-Checkliste

- [ ] Im Daily ein Ziel umschalten, die Seite neu laden und den gespeicherten Zustand prüfen.
- [ ] Tagesdetail öffnen, ein anderes Ziel umschalten und die Darstellung im Kalender kontrollieren.
- [ ] Im Editor ein Ziel anlegen, bearbeiten und löschen; Änderungen in Daily und Weekly prüfen.
- [ ] Mit den Zeitraum-Pfeilen Monats- und Wochenwechsel über Jahresgrenzen hinweg prüfen.
- [ ] Die Seite nach dem ersten Laden offline neu öffnen und sicherstellen, dass App-Shell und gespeicherte Daten verfügbar sind.
- [ ] Auf einem schmalen Touch-Viewport Dialog, Fokusdarstellung und Zielgrößen prüfen.