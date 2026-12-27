# Stand und Prüfbericht

Stand: 27. Dezember 2026. Rochade ist für den privaten Gebrauch gemacht: kein Konto, keine Werbung, keine Kosten, kein eigener Server. Alle Daten bleiben auf dem Gerät.

## Neu in dieser Fassung

- **Aktualisierung am iPhone:** Die App sucht bei jeder Rückkehr und alle fünf Minuten nach einer neuen Fassung. Kurz nach dem Öffnen erscheint sie von selbst, sonst über einen Hinweis oben auf der Seite.
- **Wie weit bin ich:** Taktik, Endspiele, Lektionen, Meisterpartien und Springerlauf zeigen beim Lösen, wie viel schon geschafft ist, zum Beispiel „1 von 15.185 Taktikaufgaben gelöst“. Jede Aufgabe zählt einmal, auch mit Umweg. Ein gezeigter Zug oder eine gezeigte Lösung zählt nicht. Neue Aufgaben kommen zuerst.
- **Ampel für Eröffnungen:** Grau heißt neu, Rot angefangen (auch über Karten und Praxistest), Gelb mittendrin, Grün mit Haken geschafft. Eine Variante ist geschafft, wenn sie einmal fehlerfrei und ohne Tipp gespielt wurde, beim Üben oder beim Prüfen. Rot reicht bis zum ersten Drittel, Grün gibt es erst mit allen Varianten. Früherer Fortschritt zählt mit.
- **Freier Bildschirm in den Kursen:** Nach der Wahl einer Variante oder dem ersten Zug bleiben am Handy Brett, Trainingsart, Rook und Knöpfe. Der Pfeil oben links führt zur Übersicht.
- **Vollbild beim Spielen und Üben:** Am Handy nur noch Brett, Namen, Uhren und Knöpfe, hochkant und quer. Der Knopf oben rechts schaltet zurück, die Wahl wird gespeichert. Am PC unter „Optionen“, beim Ansehen einer Eröffnung über den Knopf unter dem Brett.
- **Neue Geräusche:** Holzschläge aus freien Klangbibliotheken statt berechneter Töne. Neun Fassungen für den Zug, sechs für das Schlagen, je drei für Rochade und Schach, dazu ein eigener Klang für Matt und ein leises Geräusch beim Aufnehmen einer Figur. Die Klänge Pop, Glas und Retro sind entfernt. Zur Wahl stehen drei Bretter: Turnierbrett, mit Filz, schweres Brett.
- **Ergebnis nach jeder Partie** mit „Partie analysieren“, „Nochmal spielen“, „Partie ansehen“ und „Zurück zum Hauptmenü“.
- **Aus einer laufenden Partie ins Hauptmenü:** unter „Optionen“. Die Partie wartet dort zum Weiterspielen.

## Behobene Fehler in dieser Fassung

| Fehler | Folge | Jetzt |
| --- | --- | --- |
| Eine beendete Partie galt für die Navigation weiter als laufend | Am Handy blieb die Leiste ausgeblendet, es gab keinen Weg zurück | Nur eine wirklich laufende Partie blendet die Leiste aus |
| „Spielen“ nach dem Ende führte auf dieselbe Seite | Knopf ohne Wirkung | öffnet die Auswahl für eine neue Partie |
| Der Ton zum Ergebnis schnitt den letzten Zug ab | Schach und Matt kaum hörbar | Ergebnis folgt nach dem Zug |
| Taktik und Lösungen spielten immer den normalen Zugton | Schlagen und Schach klangen falsch | richtiger Ton zum Zug |
| Lautstärkeregler wirkte erst beim nächsten Ton | verzögert | wirkt sofort |

Die Klangqualität wurde nur gemessen (Pegel, Anschlag, Ausklang, Unterschiede), nicht angehört.

## Vorige Fassung

- **Eröffnungen überarbeitet:** 26 neue Varianten, zusammen 357, vor allem in Nimzo-Indisch, Katalanisch, Wolga-Gambit und im Schottischen Gambit. 554 fehlende Erklärungen ergänzt. Jeder Kurs hat jetzt Pläne nach der Eröffnung und typische Fehler.
- **Ehrliche Bewertung:** Am Ende jeder Variante steht das Urteil von Stockfish. Bei scharfen Gambits wie Alien oder Halloween sieht man damit, dass sie bei richtiger Antwort objektiv schlechter sind.
- **Stellung einschätzen:** neue Übung. Wer steht besser und warum?
- **Stellung lesen** im Analysebrett (Taste K): Feldkontrolle in Farben, dazu Material, Königslage, Bauernschwächen, offene Linien und ungedeckte Figuren.
- **App-Prüfung:** Selbsttest auf Knopfdruck und Checkliste für Windows und iPhone. Zum Ausdrucken auch als `PRUEFLISTE.md`.
- **Neue Oberfläche** für Start, Spielen und die Kursseiten: Brett schon beim Einrichten der Partie, Tagesrätsel mit Brett, nächste Variante auf der Startseite, Varianten nach Haupt, Neben und Fallen geordnet.

## Früher behobene Fehler

| Fehler | Folge | Jetzt |
| --- | --- | --- |
| Partie-Test blieb selten hängen (etwa 1 von 15 Läufen) | Test meldete kein Matt | siehe unten |
| Stockfish bekam vor jeder Suche alle Einstellungen neu | unnötige Arbeit, mögliche Wartezeit | nur Geändertes wird gesendet, und eine stumme Engine wird neu gestartet |
| Computerzug konnte nach einem Fehler ausbleiben | Partie stand | Zug wird geprüft und wiederholt, danach gibt es „Noch einmal“ |
| 14 Kurstexte behaupteten Falsches über das Brett | irreführende Erklärung | berichtigt, ein Test prüft Angriffe und Deckungen künftig |
| 7 eigene Kurszüge waren deutlich schwächer als nötig | schlechtere Stellung gelernt | durch bessere Züge ersetzt |
| Aufgegebene Partie wurde als laufend gespeichert | „Weiterspielen“ öffnete eine beendete Partie | wird beim Beenden geleert |
| Uhr lief im Hintergrund weiter | Niederlage auf Zeit durch einen Anruf | Uhr steht |
| Zeitspiele liefen im Hintergrund weiter | Lauf verloren | Zeit steht |
| Partien über 300 und Statistiken nach 400 Tagen wurden gelöscht | stiller Datenverlust | alles bleibt |
| Windows: Ein halb geschriebener Stand wurde unverändert ausgeliefert | Fortschritt erschien leer, der nächste Speichervorgang hätte auch die Vorgängerdatei ersetzt | Prüfung beim Laden und Speichern |
| Beschädigter Stand im Browser | Neubeginn bei null | Rettung aus Tagesständen |
| „Offline bereit“ prüfte die Dateien nicht | Anzeige konnte falsch sein | jede Datei wird gezählt und per Prüfsumme geprüft |
| Tippen direkt nach dem Start ging verloren | Seite wechselte nicht | zählt mit |
| Ton blieb nach einer Unterbrechung stumm | kein Ton bis zum Neustart | neuer Tonausgang |
| Umschalter und Karten ragten auf schmalen Displays hinaus | abgeschnittener Text | Umbruch |

**Zum hängenden Partie-Test:** Nachweisbar war eine Ursache. Der Test spielte stur weiter und führte manchmal eine dreifache Stellungswiederholung herbei, die Partie endete dann korrekt remis statt mit Matt. In 1297 nachgespielten Partien kam das dreimal vor, das ist seltener als das beobachtete Hängen. Ein ausgebliebener Computerzug ließ sich in keiner davon und in rund 18.000 Suchen nicht erzeugen. Dass die alten Aussetzer allein daran lagen, ist deshalb nicht bewiesen. Seit der Überarbeitung sind sie nicht mehr aufgetreten.

## Prüfbericht

| Womit | Was | Ergebnis |
| --- | --- | --- |
| Automatische Tests (Node, Go) | Regeln, Inhalte, Speichern, Sicherungen, Zugriffsschutz | 285 und 4 bestanden |
| Stockfish-Prüfläufe | alle neuen Varianten, Lektionen, 22 Endspiele, Zugbewertungen | bestanden |
| Chromium am PC (Browsersimulation) | 55 Bedientests: ganze Partie bis zum Matt, jedes Partieende mit allen Ausgängen, jeder Ton, Review, Training, Sicherung laden und speichern, Absturz, Unterbrechung | bestanden |
| Chromium mit iPhone-Maßen (Simulation) | Installation, Update, Start ohne Netz, Partie, Berührungen, 22 Seiten in 320 bis 844 Punkten Breite | bestanden |
| WebKitGTK 2.52 unter Linux (Technik von Safari, aber nicht Safari) | Start ohne Server, abgebrochener Download, harter Abbruch mitten in der Partie, Ton nach Unterbrechung | bestanden |
| Wine unter Linux (kein Windows) | `Rochade.exe` startet, liefert aus, speichert unter AppData, übersteht harten Abbruch und beschädigte Datei | bestanden |
| **Echtes Safari** | | **nicht geprüft** |
| **Echtes iPhone** | | **nicht geprüft** |
| **Echtes Windows** | | **nicht geprüft** |
| GitHub Actions und Pages | Bau, Tests und Bereitstellung der iPhone-Fassung | gelaufen, bestanden |

## Noch am echten Gerät zu prüfen

**iPhone, etwa zehn Minuten**
Die ausführliche Fassung steht in `PRUEFLISTE.md`. Hier nur, was darüber hinausgeht oder besonders wichtig ist.

1. Installation nach `VEROEFFENTLICHEN.md`, danach steht in den Einstellungen „Offline bereit“.
2. Flugmodus an, App aus dem App-Umschalter wischen, neu öffnen: Startseite, eine Partie gegen Mika.
3. Mitten in der Partie die App wegwischen und wieder öffnen: „Weiterspielen“ zeigt dieselbe Stellung.
4. Während einer Partie mit Uhr anrufen lassen: Die Uhr steht, danach kommt der Ton wieder.
5. Blindschach mit „Züge vorlesen“: Ist eine deutsche Stimme zu hören?
6. Sicherung speichern, in Dateien sichern, wieder laden.
7. Figuren ziehen und antippen, Hoch- und Querformat, Abstand zu Notch und Home-Leiste.

**Windows, etwa fünf Minuten**
1. `Rochade.exe` starten. SmartScreen warnt, weil die Datei nicht signiert ist.
2. Öffnet sich das Fenster in Edge oder Chrome? Eine Partie anfangen, Fenster schließen, neu starten.
3. Zwei Minuten nach dem Schließen darf im Task-Manager kein `Rochade.exe` mehr laufen.
