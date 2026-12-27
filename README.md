# Rochade

Lokale Schach-Trainingsapp: Eröffnungen, Taktik, Lektionen, Partien gegen Stockfish und Analyse. Kein Konto, keine Werbung, kein Internet nötig.

Die App läuft als Programm unter Windows und als App auf dem Home-Bildschirm von iPhone und iPad. Der Fortschritt bleibt auf dem Gerät.

- **iPhone:** [Auf GitHub Pages veröffentlichen und installieren](docs/VEROEFFENTLICHEN.md)
- **Windows:** siehe unten

## Starten unter Windows

`Rochade.exe` doppelklicken. Das Programm öffnet ein App-Fenster in Edge oder Chrome und beendet sich etwa eine Minute nach dem Schließen des Fensters von selbst. Die Datei ist nicht signiert, deshalb kann Windows beim ersten Start warnen: „Weitere Informationen“, dann „Trotzdem ausführen“.

Der Fortschritt liegt in `%APPDATA%\Rochade\fortschritt.json`, der vorige Stand daneben als `.bak`, dazu im Ordner `Sicherungen` der Stand der letzten sieben Tage. Ist die Datei beschädigt, lädt das Programm von selbst den jüngsten lesbaren Stand und hebt die beschädigte Datei als `.defekt` auf. Der Server lauscht nur auf `127.0.0.1:47615`.

## Bedienung

Die Leiste links führt zu allen Bereichen, auf dem Handy unten: Start, Spielen, Training, Eröffnungen, Mehr. `Strg K` öffnet die Suche über Bereiche, Kurse, Varianten, Motive, Lektionen und Endspiele. Unterseiten zeigen, wohin sie gehören, und haben einen Weg zurück.

- **Start:** Tagesplan aus fälligen Karten, schwächstem Motiv und offenen Inhalten, passend zum Tagesziel (10 bis 45 Minuten).
- **Spielen:** Bots, Trainer oder zu zweit. Partien können in einer Kursvariante beginnen, zählen dann aber nicht für die Wertung.
- **Taktik:** nach Wertung, nach Motiv, Tagesrätsel, Sprint über 3 oder 5 Minuten oder bis zum dritten Fehler.
- **Endspiele:** 22 Stellungen gegen Stockfish mit Ziel Gewinn oder Remis.
- **Meisterpartien:** 29 berühmte Partien von 1851 bis 1999 zum Ansehen und Mitraten. Eigene Ideen bewertet Stockfish, für denselben Zug gibt es drei Punkte.
- **Eröffnungskarten:** Einzelne Stellungen aus den Kursen, gefragt ist nur der nächste Zug. Eigener Wiederholungsplan je Stellung, Runden mit 10 oder 25 Karten oder Zeitlauf, wählbare Tiefe und Farbe, Stand je Eröffnung.
- **Springerlauf:** 30 feste Stufen in drei Kapiteln mit Sternen, Tipp, gedeckten Feldern und Lösung. Dazu ein Zeitlauf in drei Schwierigkeiten.
- **Blindschach:** Drei Stufen vom verdeckten Gegner bis zum leeren Brett, Züge per Feld oder Eingabe wie `Sf3`, fünf Blicke je Partie, Ansage der Gegnerzüge. Vorübung: Stellungen merken und aufbauen.
- **Vorausdenken:** Zugfolgen nur in Notation lesen und den nächsten Zug auf dem unveränderten Brett finden.
- **Stellung einschätzen:** 306 ruhige Stellungen aus Kursen und Meisterpartien. Du entscheidest, wer besser steht, danach folgen das Urteil von Stockfish und die Merkmale der Stellung.
- **Koordinaten:** Felder in 30 Sekunden finden.
- **Eröffnungen:** 29 Kurse mit 357 Varianten, Plänen, typischen Fehlern und der Bewertung am Ende jeder Variante, eigenes Repertoire, Liste aller Eröffnungen, Explorer. Im Praxistest spielt der Gegner so, wie es in echten Partien vorkommt, acht Züge lang. Jeder Kurs lässt sich als Zugbaum im Analysebrett öffnen. Das Game Review meldet, wo eine Partie das Repertoire verlässt.
- **Partien:** Archiv ohne Obergrenze mit Suche, Filter, PGN-Import, PGN-Ausgabe und Auswertung im Stapel.
- **Analyse:** Stockfish mit mehreren Varianten, „Drohung zeigen“ (Taste X), „Stellung lesen“ mit Feldkontrolle und Merkmalen (Taste K), eigene Kommentare und Zeichen, Speichern mit Varianten. Jede Stellung lässt sich gegen einen Bot weiterspielen.
- **Fortschritt:** Verlauf der Wertungen, Trainingskalender, Genauigkeit nach Partiephase, Stärken und Schwächen. Aussagen erscheinen erst, wenn genug Daten da sind.
- **App-Prüfung:** Selbsttest für Speicher, Stockfish, Inhalte, eine ganze Partie, Ton und Stimme, dazu eine Checkliste für Windows und iPhone.

Turniere, Freunde und Zuschauen gibt es nicht, weil sie einen Onlinedienst brauchen.

## Speichern und Wiederherstellen

- Jeder Zug einer laufenden Partie ist sofort gesichert. Nach einem Absturz geht es unter „Weiterspielen“ weiter. Im Hintergrund stehen die Uhr und alle Zeitspiele.
- Auf iPhone und iPad liegt der Stand in der IndexedDB, jede Partie einzeln. Die Seite schreibt zusätzlich eine kleine Sofortkopie, die nur noch nicht abgelegte Partien enthält.
- Unter Einstellungen, „Früherer Stand“ gibt es die Stände der letzten sieben Tage und den Stand vor der letzten großen Änderung.
- Schlägt das Speichern fehl, steht das oben in der App. Nichts Wichtiges wird gelöscht, um Platz zu schaffen.
- „Sicherung speichern“ schreibt alles in eine Datei. Der Tagesplan erinnert daran, wenn die letzte lange her ist.
- Eine nicht gespeicherte Analyse bleibt bis zum nächsten Öffnen erhalten.

## Zugbewertungen

Nach jeder Partie bewertet Stockfish im Hintergrund jeden Zug beider Seiten. In der Zugliste steht danach an jedem Zug ein Zeichen, ein Klick öffnet die Zuganalyse. Während einer gewerteten Partie bleiben die Bewertungen verborgen, mit Trainer erscheinen sie sofort.

Maß ist der Verlust an Gewinnwahrscheinlichkeit gegenüber dem besten Zug, in Prozentpunkten.

| Bewertung | Bedingung |
|---|---|
| Brillant `!!` | Bester oder fast gleichwertiger Zug (unter 2), der eine Figur opfert. Der Gegner darf nehmen, das Material fehlt danach wirklich, und die Partie war nicht ohnehin gewonnen. Mit längerer Rechnung geprüft. |
| Großartig `!` | Bester Zug, alle anderen sind mindestens 10 schlechter und verderben das Ergebnis. Naheliegendes Zurückschlagen zählt nicht. |
| Bester Zug | Genau der erste Zug der Engine, oder Matt |
| Exzellent / Gut | Verlust unter 2 / unter 5 |
| Theoriezug | Stellung steht in der Eröffnungsliste von Lichess, ohne Lücke seit Zug 1, Verlust unter 15 |
| Interessant `!?` | Spielbares Opfer, aber nicht die beste Wahl |
| Trickreich | Nicht der beste Zug, Verlust unter 8, und ein verlockender Schlagzug des Gegners verliert mindestens 15 |
| Erzwungen | Einziger legaler Zug, oder im Schach der einzige, der nicht matt gesetzt wird |
| Ungenauigkeit `?!` / Fehler `?` / Patzer `??` | Verlust ab 5 / ab 10 / ab 20 |
| Chance verpasst | Verlust ab 10 nach einem Fehler des Gegners oder bei verpasstem Materialgewinn, die Stellung bleibt haltbar |
| Gewinn verpasst | Aus einer Gewinnstellung (ab 85 %) wird eine offene |

Die objektive Qualität steht in der Zuganalyse getrennt von der praktischen Schwierigkeit für den Gegner. Die Grenzen sind eigene, denen von Chess.com nur ähnlich, deren genaue Regeln nicht öffentlich sind. Bei knapper Rechenzeit können Grenzfälle zwischen zwei Läufen um eine Stufe schwanken.


## Game Review

Nach jeder Partie führt „Partie analysieren“ ins Game Review. Auch ältere gespeicherte Partien lassen sich so öffnen, fehlende Bewertungen werden dann nachgerechnet.

- **Übersicht:** Genauigkeit und Zählung beider Seiten, Verlauf, Wendepunkt, stärkste und schwächste Phase und die drei Fragen: Was war gut, was war falsch und warum, was trainieren?
- **Züge:** Jeder wichtige Zug wird erklärt. Das Brett zeigt die Stellung davor, den gespielten Zug, die bessere Folge und die Fortsetzung. Jeder eigene Zug auf dem Brett startet ein freies Ausprobieren mit Live-Analyse.
- **Chancen:** Verpasste Taktik, verschenkte Gewinnstellungen und übersehene Verteidigungen.
- **Eröffnung:** Name, Theorietiefe, Abweichung, bekannte Alternativen und Link in den passenden Kurs.
- **Training:** Eigene Fehler werden automatisch zu Aufgaben unter „Meine Fehler“. Muster, die häufig schiefgehen, kommen in kürzeren Abständen wieder.

Ein Motiv wird nur genannt, wenn die Folge von Stockfish es einlöst: Die Zielfigur fällt darin mit Gewinn von mindestens zwei Bauerneinheiten, oder es wird matt. `node scripts/verify-review.mjs 11 --only=stafford` rechnet jede dieser Aussagen mit einer zweiten, tieferen Suche nach.

Wie ausführlich die Erklärungen sind, richtet sich nach der Wertung und lässt sich in den Einstellungen festlegen. Texte entstehen aus festen Regeln, nicht aus einem Sprachmodell. Gibt es kein erkennbares Motiv, sagt die App das.

## Selbst bauen

Benötigt Node.js 22 oder neuer und Go 1.24 oder neuer.

    npm ci
    npm run build
    npm run windows        # erzeugt release/Rochade.exe
    npm run web            # erzeugt dist-web/, eine Fassung für gehostete Seiten
    npm run iphone         # erzeugt dist-iphone/, als App für den Home-Bildschirm und ohne Internet
    npm run dev            # Entwicklung im Browser

## Figuren, Bretter und Geräusche

Alle Figuren und Bretter sind selbst gemacht oder frei lizenziert und unter „Design und Töne“ wählbar.

- **2D mit Material** (Metall, Gold, Roségold, Holz, Glas, Neon): eigene Silhouetten, deren Oberfläche `scripts/figuren/flach.py` berechnet. „Metall“ ist der Standard.
- **2D gezeichnet:** der frühere Standard „Rochade“ (`scripts/build-pieces.mjs`) und die freien Sätze.
- **3D** (Klub, Staunton, Messing, Marmor), dazu die Bretter aus Holz und Stein und die Bilder auf den Seiten: eigene Modelle in Blender (`scripts/figuren/raum/`).

Für den normalen Bau sind diese Skripte nicht nötig, die fertigen Bilder liegen bei. App-Symbol: `node scripts/build-icon.mjs`, Symbole in der Oberfläche: `node scripts/build-icons.mjs`.

Alle 17 Ereignistöne lassen sich unter „Design und Töne“ einzeln anhören. Die Geräusche sind Holzschläge aus freien Klangbibliotheken. Quellen und Lizenzen stehen in `scripts/klang/HERKUNFT.md`. `python3 scripts/build-sounds.py` (braucht ffmpeg und numpy) baut daraus `public/sounds/holz.wav` mit neun Fassungen für den Zug und sechs für das Schlagen. Die App spielt nie zweimal dieselbe Fassung hintereinander. Für den normalen Bau ist das Skript nicht nötig, das Ergebnis liegt bei.

## Eröffnungstrainer

In jeder Trainingsart (Ansehen, Üben, Prüfen) gilt nur ein Zug aus dem Kurs als richtig. Ein legaler, aber falscher Zug wird zurückgenommen, die richtige Zugfolge erscheint, danach ist derselbe Zug wieder dran. Den Gegner spielt die App. Freies Ausprobieren geht über den eigenen Knopf in den Explorer.

## Tests

    npm test                                  # Regeln, Training, Inhalte, Datensätze
    cd server && go test ./...                # Speichern und Zugriffsschutz
    node e2e/app.mjs                          # Bedientest, braucht Playwright und ein laufendes Startprogramm
    node scripts/verify-engine.mjs 13         # Kurse mit Stockfish prüfen
    node scripts/course-gaps.mjs 20 150       # häufige Gegnerzüge ohne Antwort im Kurs suchen
    node scripts/verify-ratings.mjs 13        # bekannte Partien bewerten und Urteile prüfen
    node scripts/verify-levels.mjs l2 l6      # stärkere Stufe muss besser bewertet werden
    node scripts/verify-lessons.mjs           # Lektionen mit Stockfish prüfen
    node scripts/verify-endgames.mjs          # Endspielziele mit Stockfish prüfen
    node scripts/verify-masters.mjs 14        # Kommentare der Meisterpartien mit Stockfish prüfen
    node scripts/check-public.mjs .           # sucht nach Privatem vor dem Veröffentlichen
    node e2e/web.mjs                          # Bedientest der gehosteten Fassung
    node e2e/iphone.mjs                       # Fassung für den Home-Bildschirm, auch mit getrenntem Netz
    node e2e/webkit.mjs                       # dieselbe Fassung in WebKitGTK unter Linux
    python3 e2e/webkit_neustart.py            # WebKitGTK mit dauerhaftem Speicher und harten Abbrüchen
    bash e2e/wine.sh                          # Rochade.exe unter Wine

Was womit geprüft ist und was nur an echten Geräten geht, steht in `docs/STAND.md`.

## Weitere Eröffnungen ergänzen

**In der App:** Eröffnungen, „Eigenen Kurs hinzufügen“, PGN mit Varianten und Kommentaren einfügen. Jede Variante wird eine trainierbare Linie.

**Als Datei:** Eine Markdown-Datei in `content/courses/` anlegen und neu bauen. Aufbau:

    ---
    id: mein-gambit
    titel: Mein Gambit
    name: Mein Gambit
    seite: w                (w oder b)
    eco: C50
    niveau: Einsteiger
    art: Gambit
    kurz: Ein Satz für die Übersicht.
    ---
    ## Überblick
    Worum es geht.
    ## Ideen Weiß
    - Ein Plan.
    ## Ideen Schwarz
    - Ein Plan.
    ## Nach der Eröffnung
    - Ein Plan für das Mittelspiel.
    ## Typische Fehler
    - Was man hier oft falsch macht.
    ## Linie Hauptvariante | haupt          (haupt, neben oder falle)
    > Kurzbeschreibung der Linie.
    1. e4 {Erklärung zum Zug.} e5 2. Nf3 [?Qh5 Warum dieser Zug hier schlecht ist.] Nc6

`npm test` prüft, ob alle Züge legal sind, jeder eigene Zug ab dem dritten eine Erklärung hat, jeder Kurs Pläne und typische Fehler nennt und behauptete Angriffe auf dem Brett stimmen. Danach `node scripts/build-urteile.mjs` ausführen: Stockfish bewertet damit die neuen Variantenenden.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/chess` | Schachlogik ohne Oberfläche: Partiebaum, PGN, Engine, Bewertung, Trainingsregeln |
| `src/state` | Spielstand und Wiederholungsplan |
| `src/nav.ts` | Alle Bereiche und ihre Ordnung |
| `src/components`, `src/pages`, `src/styles` | Oberfläche |
| `src/sound` | Auswahl und Wiedergabe der Töne |
| `src/content/endgames.ts` | Endspielstellungen |
| `src/content/bots.ts` | Computergegner |
| `content/courses` | Eröffnungskurse |
| `src/content/lessons.ts` | Lektionen |
| `public/data` | Eröffnungsliste, Aufgaben, Partiestatistik |
| `scripts` | Erzeugung und Prüfung der Daten |
| `server` | Startprogramm |
| `docs` | Anleitung zum Veröffentlichen, Prüfbericht, Checkliste (aus `src/content/checks.ts` mit `node scripts/build-pruefliste.mjs`) |
| `.github/workflows` | Bauen und Veröffentlichen auf GitHub |

## Daten neu erzeugen

Quelle ist https://database.lichess.org (CC0). Dateien mit `zstd -d` entpacken, dann:

    node scripts/build-puzzles.mjs - < lichess_db_puzzle.csv
    node scripts/build-explorer.mjs - "Dezember 2013" 20 < lichess_db_standard_rated_2013-12.pgn

## Lizenz

GPL-3.0-or-later, weil Stockfish enthalten ist. Der Text steht in `LICENSE`, alle Bestandteile in `public/LIZENZEN.txt`.
