# Better Mi

Better Mi – „Mein Weg zum besseren Ich“ – ist eine installierbare, offline nutzbare PWA für persönliche Tagesziele. Ziele und Tagesstände bleiben ausschließlich in der lokalen IndexedDB des Browsers; es gibt keinen Server, kein Konto und keine Synchronisierung.

## Lokal starten

Service Worker und Installationsfunktionen benötigen einen sicheren Kontext. Für die lokale Vorschau genügt Pythons eingebauter Webserver:

```bash
python3 -m http.server 8000
```



Anschließend `http://localhost:8000` im Browser öffnen. Änderungen werden direkt lokal gespeichert und bleiben nach einem Neuladen erhalten.

## Neue Version pushen
- Versionsnummer in service-worker.js und manifest.webmanifest anpassen.

## Auf iPhone installieren

1. Die App über eine HTTPS-Adresse in Safari öffnen.
   “Your site is live at https://mi-create3.github.io/Better_Mi/”
2. Auf „Teilen“ und anschließend „Zum Home-Bildschirm“ tippen.
3. Better Mi vom Home-Bildschirm starten. Nach dem ersten Laden kann die App ohne Netzwerk geöffnet werden.

## Bedienung

Die App hat ein einziges dunkles Farbschema (schwarzer Hintergrund, graue Panels, weißer Text mit aquamarine-Highlights). Der App-Header bleibt beim Scrollen oben fix; innerhalb der Panels bleibt die Zeitraum-Zeile statisch, nur die Listen scrollen.

- **Daily:** Monatsliste ohne Monatsnamen pro Zeile; heute wird durch aquamarine Zahl + Wochentag hervorgehoben. Ein Symbol schaltet den Tagesstatus direkt um, ein Tag öffnet den Bediendialog mit 2 Icon-Spalten (große Symbole, bei Bedarf nur der Icon-Bereich scrollbar – „Fertig“ schließt).
- **Weekly:** Liste aller ISO-Kalenderwochen des gewählten Jahres. Pro Woche gibt es pro Ziel einen Balken mit Zielicon links: Länge und Label zeigen an, wie oft das Ziel erreicht wurde (x von y möglichen Tagen in dieser Woche). Mit ‹ › wird das Jahr gewechselt.
- **Editor:** Ziele mit Name, Emoji-Symbol (freies Textfeld – auf dem iPhone über die Emoji-Tastatur wählbar), Farbe, Bullet-Kriterien („Wann ist das Ziel erfüllt?“ – je eine Bedingung pro Zeile) sowie Startdatum (Default: Anlegetag) und Enddatum (leer = unbegrenzt) anlegen, bearbeiten oder löschen. Die Zielliste zeigt die Kriterien als Bullet-Liste plus Gültigkeitszeitraum.
- **Gültigkeit:** Ziele werden in Daily und Weekly nur angezeigt und ausgewertet, wenn sie am jeweiligen Tag gültig sind (`startDate` bis `endDate`).
- **Export/Import:** Über ⬇ bzw. ⬆ oben rechts werden alle Ziele samt Tagesstatus als JSON-Datei exportiert. Beim Import wird die Datei validiert und per Upsert in die vorhandenen Daten gemischt (gleiche IDs/Daten werden überschrieben, ohne Duplikate zu erzeugen); bei einer fehlerhaften Datei bleibt die Datenbank unverändert.

## Manuelle Smoke-Checkliste

- [ ] Im Daily ein Ziel umschalten, die Seite neu laden und den gespeicherten Zustand prüfen; heute-Zeile ist aquamarine hervorgehoben, es gibt weder „HEUTE“-Text noch Monatsnamen in den Zeilen.
- [ ] Tagesdialog öffnen: kein ×, kein „Dein Tag“, Schließen nur über „Fertig“; bei vielen Zielen scrollt nur der Icon-Bereich.
- [ ] Im Editor ein Ziel mit mehreren Kriterienzeilen anlegen – die Bullet-Liste erscheint in der Zielliste; Start-/Enddatum setzen und prüfen, dass ein abgelaufenes/zukunftiges Ziel in Daily/Weekly verschwindet.
- [ ] Weekly: Jahresliste mit ‹ › durchblättern (inkl. Jahreswechsel), Balkenlänge und „x/y“ gegen manuell gesetzte Tagesstatus-Werte prüfen.
- [ ] Scrollen: App-Header bleibt fix, Monats-/Jahreszeile der Panels bleibt statisch, nur die Listen scrollen intern – in Daily, Weekly und Editor.
- [ ] Export erstellen, Datenbank leeren (DevTools → Application → IndexedDB), Import aus Datei – Ziele und Tagesstatus müssen vollständig wiederhergestellt sein; ein zweiter Import erzeugt keine Duplikate.
- [ ] Eine kaputte/fremde JSON-Datei importieren: Fehlermeldung erscheint, vorhandene Daten bleiben unverändert.
- [ ] Die Seite nach dem ersten Laden offline neu öffnen und sicherstellen, dass App-Shell und gespeicherte Daten verfügbar sind.
- [ ] Auf einem schmalen Touch-Viewport Dialog, Fokusdarstellung und Zielgrößen prüfen.