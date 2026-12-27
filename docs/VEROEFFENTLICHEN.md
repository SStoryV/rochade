# Rochade auf GitHub Pages veröffentlichen

Danach hat die App eine eigene https-Adresse, und du kannst sie auf den Home-Bildschirm des iPhones legen. Veröffentlicht wird nur das Programm. Dein Fortschritt liegt immer nur auf deinem Gerät und wird nie hochgeladen.

GitHub Pages ist im kostenlosen Konto nur für **öffentliche** Repositorys verfügbar. Der Quellcode ist dann für alle sichtbar, ebenso dein GitHub-Benutzername in der Adresse.

## Einmal einrichten

1. Auf https://github.com ein Konto anlegen oder anmelden.
2. Oben rechts **+**, **New repository**. Name: `rochade`. **Public** wählen. Keine README, keine Lizenz und keine .gitignore hinzufügen. **Create repository**.
3. Den Quellcode hochladen, einer der drei Wege genügt:
   - **Claude:** GitHub mit Claude verbinden (https://claude.ai/connect-github) und das Repository freigeben. Den Rest übernimmt Claude.
   - **GitHub Desktop am PC:** Das ZIP mit dem Quellcode entpacken, in GitHub Desktop **File**, **Add local repository**, den Ordner wählen, **create a repository** bestätigen, dann **Publish repository** und dabei das Häkchen bei **Keep this code private** entfernen. Schritt 2 entfällt dann.
   - **Kommandozeile:** im entpackten Ordner `git init -b main`, `git add .`, `git commit -m "Rochade"`, `git remote add origin https://github.com/DEINNAME/rochade.git`, `git push -u origin main`.
4. Im Repository **Settings**, links **Pages**, unter **Build and deployment** bei **Source** den Eintrag **GitHub Actions** wählen.
5. Oben **Actions**, links **Veröffentlichen**, rechts **Run workflow**. Nach einigen Minuten steht dort ein grüner Haken.

Die Adresse lautet `https://DEINNAME.github.io/rochade/`. Sie steht auch unter **Settings**, **Pages**.

Das Hochladen über die Webseite von GitHub eignet sich nicht, weil dabei der versteckte Ordner `.github` leicht verloren geht. Ohne ihn wird nichts gebaut.

## Auf dem iPhone installieren

1. Die Adresse in **Safari** öffnen.
2. **Teilen**, dann **Zum Home-Bildschirm**, dann **Hinzufügen**.
3. Rochade **vom Home-Bildschirm** öffnen, solange noch Internet da ist. Die App hat dort einen eigenen Speicher und lädt sich einmal selbst herunter, etwa 9 MB.
4. In der App **Mehr**, **Einstellungen**: Warten, bis dort **Offline bereit** steht. Ab dann geht alles ohne Internet.

## Fortschritt mitnehmen

Einstellungen, **Sicherung speichern**. Am iPhone öffnet sich das Teilen-Fenster, dort **In Dateien sichern**. Auf dem anderen Gerät **Sicherung laden**. Die Geräte gleichen sich nicht von selbst ab.

Wer das Symbol vom Home-Bildschirm löscht, löscht auch den Fortschritt auf diesem Gerät. Vorher eine Sicherung speichern.

## Neue Fassungen

Jede Änderung auf `main` baut und veröffentlicht die Seite neu. Vorher laufen die Tests, und `scripts/check-public.mjs` sucht nach Spielständen, Zugangsdaten und Mailadressen. Schlägt etwas fehl, bleibt die alte Fassung online. Das iPhone lädt die neue Fassung beim nächsten Öffnen mit Internet im Hintergrund, sie erscheint beim Start danach. Der Fortschritt bleibt erhalten.

## Wenn etwas nicht klappt

| Anzeichen | Lösung |
| --- | --- |
| Actions meldet „Get Pages site failed“ | Schritt 4 fehlt noch. Danach unter **Actions** den Lauf neu starten. |
| Die Adresse zeigt 404 | Ein paar Minuten warten und prüfen, ob der Lauf unter **Actions** grün ist. |
| **Pages** ist gesperrt oder verlangt ein Upgrade | Das Repository ist privat. **Settings**, ganz unten **Change visibility**, **Public**. |
| „Offline noch nicht bereit“ | Mit WLAN öffnen und die App offen lassen, bis die Anzeige wechselt. |
| Kein „Zum Home-Bildschirm“ | Die Seite in Safari öffnen, nicht im Browser einer anderen App. |

## Windows und Safari prüfen lassen

Unter **Actions** gibt es **Windows und WebKit prüfen**. Der Lauf startet `Rochade.exe` auf einem Windows-Rechner von GitHub und bedient die iPhone-Fassung mit WebKit, der Technik von Safari. Das ersetzt kein echtes iPhone, findet aber viele Fehler vorher. Die Windows-Datei liegt danach zum Herunterladen am Lauf.
