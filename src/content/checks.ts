export interface Step { id: string; title: string; how: string; good: string; bad?: string; href?: string }
export interface Part { title: string; steps: Step[] }

/** Checklisten für den Alltag. Jeder Punkt sagt, was zu tun ist, woran man Erfolg erkennt und was sonst hilft. */
const PC: Part = { title: 'Installieren und starten', steps: [
  { id: 'pc-start', title: 'Rochade starten', how: 'ZIP mit Rechtsklick und „Alle extrahieren“ entpacken. Dann im neuen Ordner Rochade.exe doppelklicken.', good: 'Nach wenigen Sekunden öffnet sich ein Fenster mit der Startseite.', bad: 'Warnt Windows, klicke auf „Weitere Informationen“ und „Trotzdem ausführen“. Die Datei ist nicht signiert.' },
  { id: 'pc-offline', title: 'Ohne Internet', how: 'Schalte das WLAN aus, schließe Rochade und starte es neu.', good: 'Alles funktioniert wie vorher, auch Stockfish.' },
  { id: 'pc-neustart', title: 'Nach dem Neustart', how: 'Merke dir deine Taktikwertung, starte den PC neu und öffne Rochade.', good: 'Wertung, Partien und Einstellungen sind noch da.', bad: 'Unter Einstellungen steht, wo deine Daten liegen. Über „Früherer Stand“ holst du einen älteren zurück.', href: 'einstellungen' },
] }
const PHONE: Part = { title: 'Installieren und starten', steps: [
  { id: 'ip-symbol', title: 'Auf den Home-Bildschirm', how: 'Öffne die Adresse in Safari. Tippe auf Teilen und dann auf „Zum Home-Bildschirm“.', good: 'Das grüne Turm-Symbol liegt auf dem Home-Bildschirm und öffnet Rochade ohne Safari-Leiste.', bad: 'Der Eintrag fehlt in anderen Browsern oft. Nimm Safari und scrolle im Teilen-Fenster nach unten.' },
  { id: 'ip-offline', title: 'Ohne Internet', how: 'Warte, bis unter Einstellungen „Offline bereit“ steht. Schalte den Flugmodus ein, wische die App weg und öffne sie neu.', good: 'Die App startet und eine Partie gegen Mika lässt sich spielen.', bad: 'Öffne die App noch einmal mit Internet und lass sie eine Minute offen.', href: 'einstellungen' },
  { id: 'ip-ton', title: 'Stummschalter', how: 'Schalte das iPhone auf laut und stelle die Lautstärke hoch. Mache einen Zug.', good: 'Du hörst den Zug. Laufende Musik spielt weiter.', bad: 'Tippe einmal auf eine Schaltfläche und ziehe noch einmal. iOS gibt den Ton erst nach dem Tippen frei.' },
  { id: 'ip-wechsel', title: 'App wechseln', how: 'Starte eine Partie, wechsle für ein paar Minuten zu einer anderen App und komm zurück.', good: 'Die Partie steht unverändert da und der Gegner zieht weiter.' },
] }
const ALL: Part[] = [
  { title: 'Ton und Stimme', steps: [
    { id: 'ton', title: 'Zugtöne', how: 'Öffne „Design und Töne“, dann „Töne“, und tippe unter „Jeden Ton anhören“ alles durch. Tippe mehrmals auf „Zug“.', good: 'Es klingt nach Holz auf Holz. Schlagen, Rochade und Schach sind klar verschieden, und kein Zug klingt wie der davor.', bad: 'Prüfe die Lautstärke in der App und am Gerät.', href: 'design' },
    { id: 'stimme', title: 'Sprachansage', how: 'Starte Blindschach „Ganz blind“ mit eingeschalteter Ansage und warte auf den Gegnerzug.', good: 'Eine deutsche Stimme sagt den Zug an.', bad: 'Es fehlt eine deutsche Stimme. Auf dem iPhone lädst du sie unter Einstellungen, Bedienungshilfen, Gesprochene Inhalte, in Windows unter Zeit und Sprache.', href: 'blind' } ] },
  { title: 'Aussehen', steps: [
    { id: 'figuren', title: 'Figuren und Brett', how: 'Öffne „Design und Töne“ und tippe nacheinander ein paar Figurensätze und Bretter an.', good: 'Das große Brett oben ändert sich sofort. Alle Figuren sind scharf und auf hellen wie dunklen Feldern gut zu erkennen.', bad: 'Fehlen Bilder, öffne die App einmal mit Internet und warte auf „Offline bereit“.', href: 'design' } ] },
  { title: 'Ganze Partien', steps: [
    { id: 'partie', title: 'Eine Partie bis zum Ende', how: 'Spiele gegen Mika bis zum Matt oder gib auf.', good: 'Am Ende steht das Ergebnis, und du kannst das Game Review öffnen.', bad: 'Meldet sich der Gegner nicht, erscheint „Noch einmal“. Ein Tippen darauf lässt ihn ziehen.', href: 'spielen' },
    { id: 'review', title: 'Game Review', how: 'Öffne nach der Partie das Game Review und blättere mit den Pfeilen durch.', good: 'Jeder Zug hat ein Urteil, zu Fehlern steht ein besserer Zug.', href: 'partien' },
    { id: 'mitten', title: 'Mitten in der Partie schließen', how: 'Schließe Rochade während einer Partie und öffne es wieder.', good: 'Unter „Spielen“ geht es an derselben Stelle weiter.', href: 'spielen' } ] },
  { title: 'Daten behalten', steps: [
    { id: 'sichern', title: 'Sicherung speichern', how: 'Tippe unter Einstellungen auf „Sicherung speichern“. Auf dem iPhone wählst du „In Dateien sichern“.', good: 'Du findest eine Datei, deren Name mit „rochade“ beginnt.', href: 'einstellungen' },
    { id: 'laden', title: 'Sicherung laden', how: 'Lade die Datei auf demselben oder einem anderen Gerät mit „Sicherung laden“.', good: 'Partien und Wertungen sind da. Der vorherige Stand bleibt unter „Früherer Stand“.', href: 'einstellungen' },
    { id: 'pgn', title: 'Partien als PGN', how: 'Tippe unter Partien auf „Alle als PGN“ und lies die Datei danach mit „Importieren“ wieder ein.', good: 'Die Partien lassen sich auch in anderen Schachprogrammen öffnen.', href: 'partien' } ] },
]
export const checklist = (device: 'pc' | 'iphone'): Part[] => [device === 'pc' ? PC : PHONE, ...ALL]
