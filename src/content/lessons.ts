export type Arrow = [string, string]
export interface TextStep { type: 'text'; title: string; text: string; fen: string; arrows?: Arrow[]; marks?: string[] }
/** line: eigener Zug, Antwort, eigener Zug ... ; accept: weitere gleichwertige erste Züge, die die Aufgabe sofort lösen. */
export interface ExerciseStep { type: 'exercise'; title: string; prompt: string; fen: string; line: string[]; accept?: string[]; hint: string; explain: string }
export interface PlayStep { type: 'play'; title: string; prompt: string; fen: string; goal: 'win' | 'draw' }
export interface PuzzleStep { type: 'puzzles'; title: string; prompt: string; theme: string }
export type Step = TextStep | ExerciseStep | PlayStep | PuzzleStep
export interface Lesson { id: string; cat: string; title: string; intro: string; steps: Step[]; summary: string[] }

export const CATEGORIES: { id: string; title: string; text: string }[] = [
  { id: 'grundlagen', title: 'Schachgrundlagen', text: 'Figuren, Matt, Patt und Sonderzüge' },
  { id: 'eroeffnungen', title: 'Eröffnungen', text: 'Die Prinzipien hinter den ersten Zügen' },
  { id: 'mittelspiel', title: 'Mittelspiel', text: 'Pläne finden und richtig abtauschen' },
  { id: 'endspiele', title: 'Endspiele', text: 'Elementare Matts, Bauern und Türme' },
  { id: 'taktik', title: 'Taktik', text: 'Gabel, Fesselung, Spieß und Abzug' },
  { id: 'strategie', title: 'Strategie', text: 'Offene Linien, Vorposten, Raum' },
  { id: 'angriff', title: 'Angriff', text: 'Opfer und Mattbilder am König' },
  { id: 'verteidigung', title: 'Verteidigung', text: 'Drohungen abwehren und Partien retten' },
  { id: 'bauernstrukturen', title: 'Bauernstrukturen', text: 'Ketten, Isolani und Freibauern' },
  { id: 'figurenaktivitaet', title: 'Figurenaktivität', text: 'Jede Figur auf ihr bestes Feld' },
  { id: 'koenigssicherheit', title: 'Königssicherheit', text: 'Rochade, Bauernschild und offene Könige' },
]

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export const LESSONS: Lesson[] = [
  {
    id: 'figurenwert', cat: 'grundlagen', title: 'Figuren und ihr Wert',
    intro: 'Wer weiß, was eine Figur wert ist, erkennt gute und schlechte Tauschgeschäfte sofort.',
    steps: [
      { type: 'text', title: 'Die Punkteskala', fen: START, text: 'Ein Bauer zählt 1 Punkt, Springer und Läufer je 3, ein Turm 5 und die Dame 9. Der König hat keinen Preis, denn mit ihm endet die Partie. Die Zahlen sind eine Faustregel: Eine aktive Figur ist mehr wert als eine, die nur herumsteht.' },
      { type: 'text', title: 'Gedeckt oder ungedeckt?', fen: '4k3/5ppp/8/3q4/8/2N5/5PPP/4K3 w - - 0 1', arrows: [['c3', 'd5']], text: 'Vor jedem Zug lohnen sich zwei Fragen: Was kann ich schlagen? Und was kann mein Gegner danach zurückschlagen? Eine ungedeckte Figur ist geschenkt.' },
      { type: 'exercise', title: 'Schlag zu', prompt: 'Weiß am Zug. Gewinne die wertvollste Figur.', fen: '4k3/5ppp/8/3q4/8/2N5/5PPP/4K3 w - - 0 1', line: ['Nxd5'], hint: 'Der Springer zieht zwei Felder geradeaus und eins zur Seite.', explain: 'Der Springer holt die ungedeckte Dame. Das sind neun Punkte ohne Gegenleistung.' },
      { type: 'exercise', title: 'Rechne genau', prompt: 'Zwei schwarze Figuren sind angegriffen. Welche darfst du nehmen?', fen: '4k3/2p5/3n4/8/8/r7/1P6/3RK3 w - - 0 1', line: ['bxa3'], hint: 'Welche der beiden Figuren ist gedeckt?', explain: 'Der Springer d6 ist vom Bauern c7 gedeckt und kostet dich den Turm. Der Turm a3 ist frei.' },
      { type: 'puzzles', title: 'Praxis', prompt: 'Löse Aufgaben, in denen eine Figur ungedeckt steht.', theme: 'hangingPiece' },
    ],
    summary: ['Bauer 1, Springer und Läufer 3, Turm 5, Dame 9.', 'Prüfe vor jedem Schlagen, ob das Ziel gedeckt ist.', 'Aktivität kann mehr wert sein als ein Punkt.'],
  },
  {
    id: 'matt-und-patt', cat: 'grundlagen', title: 'Schach, Matt und Patt',
    intro: 'Matt gewinnt, Patt ist remis. Der Unterschied ist oft nur ein Feld.',
    steps: [
      { type: 'text', title: 'Drei Antworten auf Schach', fen: '4k3/8/8/8/4r3/8/3B4/4K3 w - - 0 1', arrows: [['e4', 'e1']], marks: ['e1'], text: 'Steht dein König im Schach, gibt es höchstens drei Auswege: wegziehen, den Angreifer schlagen oder eine Figur dazwischenstellen. Gibt es keinen davon, ist es matt.' },
      { type: 'text', title: 'Patt ist kein Sieg', fen: 'k7/2Q5/1K6/8/8/8/8/8 b - - 0 1', marks: ['a8'], text: 'Schwarz ist am Zug, steht nicht im Schach und hat keinen legalen Zug. Das ist patt, also remis. Wer weit vorne liegt, sollte dem gegnerischen König immer ein Feld lassen, bis das Matt kommt.' },
      { type: 'exercise', title: 'Setze matt, nicht patt', prompt: 'Weiß am Zug. Matt in einem Zug.', fen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1', line: ['Qc8#'], hint: 'Die Dame braucht die Grundreihe.', explain: 'Qc8 gibt Schach auf der achten Reihe, der eigene König nimmt a7 und b7. Qc7 wäre dagegen patt.' },
      { type: 'exercise', title: 'Grundreihenmatt', prompt: 'Weiß am Zug. Matt in einem Zug.', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', line: ['Rd8#'], hint: 'Die eigenen Bauern sperren den schwarzen König ein.', explain: 'Der Turm beherrscht die achte Reihe. Die Bauern f7, g7 und h7 nehmen dem König jede Flucht.' },
      { type: 'play', title: 'Praxis: Mattführung', prompt: 'Setze Stockfish mit Dame und König matt. Pass auf das Patt auf.', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'win' },
    ],
    summary: ['Schach abwehren: ziehen, schlagen oder dazwischenstellen.', 'Patt heißt remis, auch mit Damenvorsprung.', 'Ein König hinter drei Bauern braucht ein Luftloch.'],
  },
  {
    id: 'sonderzuege', cat: 'grundlagen', title: 'Rochade, En passant, Umwandlung',
    intro: 'Drei besondere Züge, die in fast jeder Partie eine Rolle spielen.',
    steps: [
      { type: 'text', title: 'Rochade', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', arrows: [['e1', 'g1'], ['h1', 'f1']], text: 'Der König zieht zwei Felder zum Turm, der Turm springt über ihn. Erlaubt ist das nur, wenn beide noch nie gezogen haben, kein Feld dazwischen besetzt ist und der König weder im Schach steht noch über ein angegriffenes Feld zieht.' },
      { type: 'exercise', title: 'Rochiere', prompt: 'Bringe deinen König mit einem Zug in Sicherheit.', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', line: ['O-O'], hint: 'Ziehe den König von e1 zwei Felder nach rechts.', explain: 'Der König steht hinter seinen Bauern, und der Turm ist im Spiel.' },
      { type: 'exercise', title: 'En passant', prompt: 'Schwarz hat gerade d7–d5 gespielt. Schlage im Vorbeigehen.', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', line: ['exd6'], hint: 'Schlage so, als wäre der Bauer nur bis d6 gezogen.', explain: 'Zieht ein Bauer zwei Felder und landet neben deinem, darfst du ihn direkt danach im Vorbeigehen schlagen. Einen Zug später verfällt das Recht.' },
      { type: 'exercise', title: 'Nicht immer die Dame', prompt: 'Wandle den Bauern so um, dass du gewinnst.', fen: '8/k1P5/2K5/8/8/8/8/8 w - - 0 1', line: ['c8=R'], hint: 'Mit einer Dame hätte Schwarz keinen Zug mehr.', explain: 'Nach c8=Q ist Schwarz patt. Mit dem Turm bleibt Ka6 möglich, und dann setzt Ra8 matt.' },
      { type: 'puzzles', title: 'Praxis', prompt: 'Aufgaben, in denen eine Umwandlung entscheidet.', theme: 'promotion' },
    ],
    summary: ['Rochade: König zwei Felder, nie aus dem Schach heraus.', 'En passant geht nur im unmittelbar nächsten Zug.', 'Umwandlung ist auch in Turm, Läufer oder Springer erlaubt.'],
  },
  {
    id: 'eroeffnungsregeln', cat: 'eroeffnungen', title: 'Zentrum, Entwicklung, Rochade',
    intro: 'Mit drei Regeln kommst du durch fast jede Eröffnung, auch ohne auswendig gelernte Varianten.',
    steps: [
      { type: 'text', title: 'Das Zentrum', fen: 'rnbqkbnr/pppp1ppp/8/4p3/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2', marks: ['d4', 'e4', 'd5', 'e5'], text: 'Von den Feldern d4, e4, d5 und e5 aus erreichen Figuren beide Flügel. Ein Bauer im Zentrum nimmt dem Gegner gute Felder und öffnet deinen Läufern den Weg.' },
      { type: 'text', title: 'Entwicklung', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', arrows: [['g1', 'f3'], ['f1', 'c4']], text: 'Bringe mit jedem Zug eine neue Figur ins Spiel. Springer gehören meist vor die Läufer. Dieselbe Figur zweimal zu ziehen kostet Zeit, solange es keinen konkreten Grund gibt.' },
      { type: 'exercise', title: 'Entwickle mit Drohung', prompt: 'Weiß am Zug. Entwickle eine Figur und greife gleichzeitig etwas an.', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', line: ['Nf3'], hint: 'Der Bauer e5 ist noch ungedeckt.', explain: 'Nf3 entwickelt, greift e5 an und bereitet die Rochade vor. Drei Vorteile in einem Zug.' },
      { type: 'exercise', title: 'Die frühe Dame bestrafen', prompt: 'Weiß droht Matt auf f7. Wehre ab und greife die Dame an.', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', line: ['g6'], hint: 'Ein Bauernzug stellt sich in den Weg.', explain: 'g6 unterbricht die Linie nach f7 und greift die Dame an. Weiß muss sie noch einmal ziehen und verliert Zeit.' },
      { type: 'play', title: 'Praxis: Italienische Stellung', prompt: 'Spiele die Stellung mit Weiß weiter und halte dich an die drei Regeln. Remis oder Sieg zählt.', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', goal: 'draw' },
    ],
    summary: ['Besetze oder kontrolliere das Zentrum.', 'Jeder Zug bringt eine neue Figur ins Spiel.', 'Rochiere, bevor du angreifst.'],
  },
  {
    id: 'eroeffnungsfallen', cat: 'eroeffnungen', title: 'Fallen erkennen: Das Seekadettenmatt',
    intro: 'Eine Fesselung ist nur so stark wie das, was dahinter steht. Dieses 250 Jahre alte Motiv zeigt es.',
    steps: [
      { type: 'text', title: 'Die scheinbare Fesselung', fen: 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', arrows: [['g4', 'd1']], text: 'Der Läufer g4 fesselt den Springer f3 an die Dame. Das ist nur eine relative Fesselung: Der Springer darf ziehen, wenn dafür mehr herausspringt als eine Dame.' },
      { type: 'exercise', title: 'Seekadettenmatt', prompt: 'Weiß am Zug. Ignoriere die Fesselung und setze matt, falls Schwarz die Dame nimmt.', fen: 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', line: ['Nxe5', 'Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'], hint: 'Der Springer schlägt auf e5. Danach helfen drei Leichtfiguren zusammen.', explain: 'Nach Nxe5 darf Schwarz die Dame nicht nehmen. Läufer und beide Springer setzen den König mitten auf dem Brett matt.' },
      { type: 'text', title: 'Was du daraus lernst', fen: 'rn1q1bnr/ppp1kB1p/3p2p1/3NN3/4P3/8/PPPP1PPP/R1BbK2R b KQ - 2 7', marks: ['e7'], text: 'Frage dich vor jedem gierigen Schlagen: Welche Schachs hat mein Gegner danach? Schwarz hätte mit ...dxe5 nur einen Bauern verloren und weiterspielen können.' },
      { type: 'puzzles', title: 'Praxis', prompt: 'Taktische Schläge aus der Eröffnung.', theme: 'opening' },
    ],
    summary: ['Relative Fesselungen lassen sich brechen.', 'Prüfe vor jedem Damengewinn alle Schachgebote des Gegners.', 'Entwicklungsvorsprung macht Opfer möglich.'],
  },
  {
    id: 'plan-finden', cat: 'mittelspiel', title: 'Einen Plan finden',
    intro: 'Wenn nichts sofort gewinnt, hilft eine einfache Checkliste.',
    steps: [
      { type: 'text', title: 'Die drei Fragen', fen: 'r2q1rk1/pp2bppp/2npb3/4p3/4P3/2N1B3/PPP1BPPP/R2Q1RK1 w - - 0 1', arrows: [['c3', 'd5']], marks: ['d5'], text: 'Erstens: Was droht mein Gegner? Zweitens: Wo sind Schwächen, also Felder oder Bauern, die niemand mehr decken kann? Drittens: Welche meiner Figuren steht am schlechtesten? Hier ist d5 ein schwaches Feld, denn Schwarz hat keinen Bauern mehr, der es verteidigt.' },
      { type: 'exercise', title: 'Nutze das schwache Feld', prompt: 'Weiß am Zug. Stelle eine Figur auf das beste Feld im Zentrum.', fen: 'r2q1rk1/pp2bppp/2npb3/4p3/4P3/2N1B3/PPP1BPPP/R2Q1RK1 w - - 0 1', line: ['Nd5'], hint: 'Kein schwarzer Bauer kann d5 noch angreifen.', explain: 'Der Springer steht auf d5 unangreifbar für Bauern und schaut nach c7, e7 und f6.' },
      { type: 'text', title: 'Die schlechteste Figur', fen: 'r4rk1/1b3ppp/pp2p3/8/8/1P2P3/PB3PPP/R5K1 w - - 0 1', arrows: [['a1', 'd1']], text: 'Findest du keine Schwäche, verbessere die Figur, die am wenigsten tut. Ein Turm hinter eigenen Bauern gehört auf eine offene Linie.' },
      { type: 'exercise', title: 'Aktiviere den Turm', prompt: 'Weiß am Zug. Welche Linie gehört dem Turm?', fen: 'r5k1/1b3ppp/pp2p3/8/8/1P2P3/PB3PPP/R5K1 w - - 0 1', line: ['Rd1'], accept: ['Rc1'], hint: 'Suche eine Linie ohne Bauern.', explain: 'Auf der offenen Linie kann der Turm bis in die siebte Reihe eindringen.' },
      { type: 'puzzles', title: 'Praxis', prompt: 'Finde den stärksten Zug in echten Mittelspielen.', theme: 'middlegame' },
    ],
    summary: ['Zuerst die gegnerische Drohung prüfen.', 'Schwache Felder sind Ziele für Springer.', 'Verbessere die schlechteste Figur, wenn nichts Konkretes geht.'],
  },
  {
    id: 'abtausch', cat: 'mittelspiel', title: 'Richtig abtauschen',
    intro: 'Tauschen ist kein Selbstzweck. Entscheidend ist, was danach auf dem Brett bleibt.',
    steps: [
      { type: 'text', title: 'Wann tauschen?', fen: '8/5pp1/3k3p/P3r3/8/8/5PPP/4R1K1 w - - 0 1', arrows: [['e1', 'e5']], text: 'Tausche Figuren, wenn du Material vorne liegst, wenn dein König unter Druck steht oder wenn das entstehende Endspiel gewonnen ist. Tausche nicht, wenn du angreifst oder mehr Raum hast.' },
      { type: 'exercise', title: 'Ins gewonnene Endspiel', prompt: 'Weiß am Zug. Vereinfache in ein gewonnenes Bauernendspiel.', fen: '8/5pp1/3k3p/P3r3/8/8/5PPP/4R1K1 w - - 0 1', line: ['Rxe5', 'Kxe5', 'a6'], hint: 'Der schwarze König muss nach e5 und ist dann zu weit weg.', explain: 'Nach dem Tausch läuft der a-Bauer. Der König steht außerhalb des Quadrats und holt ihn nicht mehr ein.' },
      { type: 'text', title: 'Das Quadrat', fen: '8/5pp1/P6p/4k3/8/8/5PPP/6K1 b - - 0 1', marks: ['a6', 'a8', 'c8', 'c6'], text: 'Zeichne vom Freibauern aus ein Quadrat bis zur Umwandlungsreihe. Kommt der gegnerische König nicht in dieses Quadrat, läuft der Bauer durch.' },
      { type: 'play', title: 'Praxis', prompt: 'Gewinne das Endspiel mit dem Freibauern gegen Stockfish.', fen: '8/5pp1/3k3p/P3r3/8/8/5PPP/4R1K1 w - - 0 1', goal: 'win' },
    ],
    summary: ['Mit Mehrmaterial Figuren tauschen, nicht Bauern.', 'Vor dem Tausch das Endspiel bewerten.', 'Das Quadrat zeigt, ob ein Freibauer durchläuft.'],
  },
  {
    id: 'turmmatt', cat: 'endspiele', title: 'Mattführung mit Türmen',
    intro: 'Mit zwei Türmen geht es wie auf einer Leiter, mit einem Turm hilft der König.',
    steps: [
      { type: 'text', title: 'Die Leiter', fen: '8/8/4k3/1R6/R7/8/8/6K1 w - - 0 1', arrows: [['a4', 'a6'], ['b5', 'b7']], text: 'Ein Turm sperrt eine Reihe, der andere gibt auf der nächsten Schach. So treiben beide den König Reihe für Reihe an den Rand. Kommt der König den Türmen nahe, wechseln sie einfach auf die andere Brettseite.' },
      { type: 'exercise', title: 'Der letzte Schritt', prompt: 'Weiß am Zug. Matt in einem Zug.', fen: '4k3/R7/8/8/8/8/1R6/6K1 w - - 0 1', line: ['Rb8#'], hint: 'Ein Turm sperrt bereits die siebte Reihe.', explain: 'Der Turm a7 hält die siebte Reihe, der andere setzt auf der achten matt.' },
      { type: 'exercise', title: 'Matt mit einem Turm', prompt: 'Weiß am Zug. Die Könige stehen sich gegenüber. Matt in einem Zug.', fen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1', line: ['Ra8#'], hint: 'Der eigene König nimmt d7, e7 und f7.', explain: 'Stehen sich die Könige direkt gegenüber, reicht ein Turmschach am Rand zum Matt.' },
      { type: 'play', title: 'Praxis: Turm und König', prompt: 'Treibe den König mit Turm und König an den Rand und setze matt.', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'win' },
    ],
    summary: ['Zwei Türme arbeiten wie eine Leiter.', 'Mit einem Turm: König gegenüberstellen, dann Schach am Rand.', 'Wartezüge mit dem Turm bringen den Gegner in Zugzwang.'],
  },
  {
    id: 'opposition', cat: 'endspiele', title: 'Bauernendspiel und Opposition',
    intro: 'König und Bauer gegen König entscheidet oft ganze Partien. Der Schlüssel heißt Opposition.',
    steps: [
      { type: 'text', title: 'Opposition', fen: '8/8/4k3/8/4K3/4P3/8/8 w - - 0 1', marks: ['e4', 'e6'], text: 'Stehen sich beide Könige mit einem Feld Abstand gegenüber, hat derjenige die Opposition, der nicht ziehen muss. Der andere muss den Weg freigeben. In dieser Stellung ist Weiß am Zug und Schwarz hält remis.' },
      { type: 'exercise', title: 'Der König geht voran', prompt: 'Weiß am Zug. Sichere dem Bauern den Weg zur Umwandlung.', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', line: ['Kd6'], accept: ['Kf6'], hint: 'Dein König steht vor dem Bauern. Mach ihm Platz und behalte die Schlüsselfelder.', explain: 'Steht der König auf der sechsten Reihe vor seinem Bauern, gewinnt Weiß immer.' },
      { type: 'exercise', title: 'Remis halten', prompt: 'Schwarz am Zug. Nur ein Zug hält das Remis.', fen: '4k3/8/4P3/4K3/8/8/8/8 b - - 0 1', line: ['Ke7'], hint: 'Stelle dich direkt vor den Bauern.', explain: 'Nach Ke7 weicht Schwarz immer gerade nach hinten zurück und nimmt danach die Opposition. Jeder andere Zug verliert.' },
      { type: 'play', title: 'Praxis: Verwandeln', prompt: 'Gewinne mit König und Bauer gegen Stockfish.', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: 'win' },
      { type: 'puzzles', title: 'Mehr Bauernendspiele', prompt: 'Übe weiter mit Bauernendspielen.', theme: 'pawnEndgame' },
    ],
    summary: ['Opposition: Abstand ein Feld, der Gegner muss ziehen.', 'König vor den Bauern, nicht dahinter.', 'Der Verteidiger zieht gerade zurück.'],
  },
  {
    id: 'turmendspiele', cat: 'endspiele', title: 'Turmendspiele: Lucena und Philidor',
    intro: 'Zwei Stellungen, die jeder kennen sollte: eine zum Gewinnen, eine zum Remis halten.',
    steps: [
      { type: 'text', title: 'Lucena: die Brücke', fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1', arrows: [['f1', 'f4']], text: 'Der Bauer steht auf der siebten Reihe, der König davor. Weiß stellt den Turm auf die vierte Reihe. Tritt der König heraus und kommen Schachs, stellt sich der Turm dazwischen. Das ist die Brücke.' },
      { type: 'exercise', title: 'Baue die Brücke', prompt: 'Weiß am Zug. Auf welche Reihe gehört der Turm?', fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1', line: ['Rf4'], accept: ['Re1+'], hint: 'Auf der vierten Reihe schützt er später vor Schachs.', explain: 'Von f4 aus kann der Turm auf der g-Linie dazwischenziehen, sobald der König nach vorn läuft. Auch Re1+ ist gut und drängt den König zuerst ab.' },
      { type: 'text', title: 'Philidor: die dritte Reihe', fen: '4k3/7R/r7/3KP3/8/8/8/8 w - - 0 1', marks: ['a6', 'b6', 'c6', 'd6', 'e6'], text: 'Der Verteidiger hält seinen Turm auf der sechsten Reihe und lässt den weißen König nicht vor. Rückt der Bauer nach e6, verliert der König dort sein Versteck. Dann geht der Turm nach hinten und gibt Schachs von der anderen Seite.' },
      { type: 'exercise', title: 'Halte Remis', prompt: 'Schwarz am Zug. Der Bauer ist nach e6 gezogen. Wohin mit dem Turm?', fen: '4k3/7R/r3P3/3K4/8/8/8/8 b - - 0 1', line: ['Ra1'], accept: ['Ra2', 'Ra3', 'Ra4', 'Ra5+'], hint: 'Der weiße König kann sich vor Schachs von hinten nicht mehr verstecken.', explain: 'Jetzt kommen Schachs von hinten: Rd1+, Re1+ und so weiter. Weiß kommt nicht voran.' },
      { type: 'play', title: 'Praxis: Lucena gewinnen', prompt: 'Wandle den Bauern um und gewinne.', fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1', goal: 'win' },
      { type: 'puzzles', title: 'Mehr Turmendspiele', prompt: 'Turmendspiele aus echten Partien.', theme: 'rookEndgame' },
    ],
    summary: ['Lucena: Turm auf die vierte Reihe, Brücke bauen.', 'Philidor: Turm auf die sechste Reihe, nach e6 von hinten Schach geben.', 'Türme gehören hinter Freibauern.'],
  },
  {
    id: 'gabel-fesselung-spiess', cat: 'taktik', title: 'Gabel, Fesselung und Spieß',
    intro: 'Die drei häufigsten Motive. Alle beruhen darauf, dass eine Figur zwei Ziele trifft.',
    steps: [
      { type: 'text', title: 'Gabel', fen: '2r3k1/4Nppp/8/8/8/8/5PPP/4K3 b - - 0 1', arrows: [['e7', 'c8'], ['e7', 'g8']], text: 'Eine Figur greift zwei Ziele gleichzeitig an. Springer sind darin besonders gut, weil ihr Angriff nicht versperrt werden kann. Mit Schach ist die Gabel am stärksten, denn der Gegner muss den König retten.' },
      { type: 'exercise', title: 'Springergabel', prompt: 'Weiß am Zug. Gewinne den Turm.', fen: '2r3k1/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', line: ['Ne7+', 'Kf8', 'Nxc8'], hint: 'Suche ein Feld, von dem aus der Springer König und Turm trifft.', explain: 'Der König muss ziehen, danach fällt der Turm auf c8.' },
      { type: 'text', title: 'Fesselung und Spieß', fen: '4k3/4qppp/8/8/8/8/PP3PPP/4RK2 b - - 0 1', arrows: [['e1', 'e8']], text: 'Bei der Fesselung steht die wertvollere Figur hinten: Die vordere darf nicht weg. Beim Spieß ist es umgekehrt: Die wertvollere Figur steht vorn, weicht aus, und die hintere fällt.' },
      { type: 'exercise', title: 'Fesseln', prompt: 'Weiß am Zug. Gewinne die Dame.', fen: '4k3/4qppp/8/8/8/8/PP3PPP/R4K2 w - - 0 1', line: ['Re1'], hint: 'Dame und König stehen auf derselben Linie.', explain: 'Die Dame ist an den König gefesselt. Sie kann nur den Turm schlagen, und dann nimmt der König zurück.' },
      { type: 'exercise', title: 'Aufspießen', prompt: 'Weiß am Zug. Gewinne die Dame.', fen: 'q7/5ppp/8/3k4/8/8/PP6/4KB2 w - - 0 1', line: ['Bg2+', 'Kd6', 'Bxa8'], hint: 'König und Dame stehen auf derselben Diagonale.', explain: 'Der König muss aus dem Schach, dahinter steht die Dame schutzlos.' },
      { type: 'puzzles', title: 'Praxis: Gabeln', prompt: 'Trainiere Gabeln an echten Partiestellungen.', theme: 'fork' },
    ],
    summary: ['Gabel: ein Angreifer, zwei Ziele.', 'Fesselung: die wertvollere Figur steht hinten.', 'Spieß: die wertvollere Figur steht vorn.'],
  },
  {
    id: 'abzug-ablenkung', cat: 'taktik', title: 'Abzug und Ablenkung',
    intro: 'Manchmal greift die Figur an, die gar nicht zieht.',
    steps: [
      { type: 'text', title: 'Abzugsangriff', fen: '3q2k1/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1', arrows: [['d3', 'h7'], ['d1', 'd8']], text: 'Zieht der Läufer weg, greift der Turm dahinter die Dame an. Gibt der Läufer dabei Schach, hat Schwarz keine Zeit, die Dame zu retten.' },
      { type: 'exercise', title: 'Abzug mit Schach', prompt: 'Weiß am Zug. Gewinne die Dame.', fen: '3q2k1/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1', line: ['Bxh7+', 'Kxh7', 'Rxd8'], hint: 'Der Läufer muss mit Schach ziehen.', explain: 'Schwarz muss auf das Schach reagieren, und der Turm nimmt die Dame.' },
      { type: 'text', title: 'Ablenkung', fen: '2rr2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', arrows: [['d2', 'd8']], marks: ['c8', 'd8'], text: 'Eine Figur, die eine wichtige Aufgabe hat, lässt sich mit einem Opfer weglocken. Hier bewachen zwei Türme die Grundreihe.' },
      { type: 'exercise', title: 'Räume die Grundreihe', prompt: 'Weiß am Zug. Matt in zwei Zügen.', fen: '2rr2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', line: ['Qxd8+', 'Rxd8', 'Rxd8#'], hint: 'Zähle die Angreifer und Verteidiger auf d8.', explain: 'Die Dame lenkt den letzten Wächter ab, danach setzt der Turm auf der Grundreihe matt.' },
      { type: 'puzzles', title: 'Praxis: Ablenkung', prompt: 'Locke Verteidiger weg.', theme: 'deflection' },
    ],
    summary: ['Beim Abzug zählt die Figur dahinter.', 'Abzug mit Schach gewinnt fast immer Material.', 'Überlastete Verteidiger lassen sich ablenken.'],
  },
  {
    id: 'offene-linien', cat: 'strategie', title: 'Offene Linien und die siebte Reihe',
    intro: 'Türme brauchen freie Bahn. Wer die offene Linie besitzt, bestimmt oft die Partie.',
    steps: [
      { type: 'text', title: 'Besetzen, verdoppeln, eindringen', fen: 'r4rk1/pp3ppp/4p3/8/8/4P3/PP3PPP/R4RK1 w - - 0 1', arrows: [['f1', 'd1'], ['a1', 'c1']], text: 'Eine Linie ohne Bauern heißt offen. Der Plan ist immer derselbe: Turm auf die Linie, zweiten Turm dahinter, dann auf der siebten oder achten Reihe eindringen.' },
      { type: 'exercise', title: 'Besetze die Linie', prompt: 'Weiß am Zug. Stelle einen Turm auf eine offene Linie.', fen: 'r4rk1/pp3ppp/4p3/8/8/4P3/PP3PPP/R4RK1 w - - 0 1', line: ['Rfd1'], accept: ['Rad1', 'Rac1', 'Rfc1'], hint: 'Die c- und die d-Linie haben keine Bauern.', explain: 'Wer zuerst da ist, zwingt den Gegner zu reagieren.' },
      { type: 'exercise', title: 'Die siebte Reihe', prompt: 'Weiß am Zug. Wo richtet der Turm den größten Schaden an?', fen: '6k1/pp3pp1/7p/8/8/6P1/PP3P1P/3R2K1 w - - 0 1', line: ['Rd7'], hint: 'Dort stehen alle schwarzen Bauern nebeneinander.', explain: 'Von d7 aus greift der Turm b7 und f7 an und sperrt den König auf der achten Reihe ein.' },
      { type: 'puzzles', title: 'Praxis: Grundreihe', prompt: 'Offene Linien enden oft mit einem Grundreihenmatt.', theme: 'backRankMate' },
    ],
    summary: ['Türme auf offene Linien.', 'Verdoppeln erhöht den Druck.', 'Auf der siebten Reihe greift ein Turm Bauern an und sperrt den König ein.'],
  },
  {
    id: 'vorposten', cat: 'strategie', title: 'Schwache Felder und Vorposten',
    intro: 'Ein Feld, das kein gegnerischer Bauer mehr angreifen kann, ist ein Zuhause für deinen Springer.',
    steps: [
      { type: 'text', title: 'Was ist ein Vorposten?', fen: 'r2q1rk1/pp3ppp/3p1b2/3Np3/4P3/2P5/PP3PPP/R2Q1RK1 w - - 0 1', marks: ['d5'], text: 'Der Springer auf d5 wird vom Bauern e4 gestützt und kann von keinem schwarzen Bauern vertrieben werden. Der schwarze Läufer steht hinter seinen eigenen Bauern. Weiß hat dauerhaft Vorteil, obwohl das Material gleich ist.' },
      { type: 'exercise', title: 'Beseitige den Verteidiger', prompt: 'Weiß am Zug. Der Springer f6 kontrolliert d5. Was tun?', fen: 'r2q1rk1/pp2bppp/3p1n2/4p1B1/4P3/2N5/PPP2PPP/R2Q1RK1 w - - 0 1', line: ['Bxf6', 'Bxf6', 'Nd5'], hint: 'Tausche die Figur, die d5 bewacht.', explain: 'Nach dem Tausch auf f6 gehört das Feld d5 deinem Springer. Er ist dort stärker als der Läufer f6.' },
      { type: 'play', title: 'Praxis: Vorteil verwerten', prompt: 'Spiele mit dem starken Springer weiter. Remis oder Sieg zählt.', fen: 'r2q1rk1/pp3ppp/3p1b2/3Np3/4P3/2P5/PP3PPP/R2Q1RK1 w - - 0 1', goal: 'draw' },
    ],
    summary: ['Schwache Felder entstehen durch Bauernzüge.', 'Tausche die Verteidiger des Feldes ab.', 'Ein Springer auf dem Vorposten ist oft stärker als ein Läufer.'],
  },
  {
    id: 'laeuferopfer-h7', cat: 'angriff', title: 'Das Läuferopfer auf h7',
    intro: 'Das griechische Geschenk ist das bekannteste Angriffsopfer überhaupt. Es funktioniert nur unter bestimmten Bedingungen.',
    steps: [
      { type: 'text', title: 'Die Zutaten', fen: 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', arrows: [['d3', 'h7'], ['f3', 'g5'], ['d1', 'h5']], text: 'Du brauchst einen Läufer mit Blick auf h7, einen Springer, der nach g5 kommt, und eine Dame, die h5 erreicht. Der Bauer e5 vertreibt den Verteidiger von f6. Fehlt eine Zutat, verpufft das Opfer.' },
      { type: 'exercise', title: 'Opfere richtig', prompt: 'Weiß am Zug. Starte den Angriff.', fen: 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', line: ['Bxh7+', 'Kxh7', 'Ng5+', 'Kg8', 'Qh5'], hint: 'Läufer, Springer, Dame, in dieser Reihenfolge.', explain: 'Nach Qh5 droht Matt auf h7. Schwarz verliert mindestens entscheidendes Material.' },
      { type: 'puzzles', title: 'Praxis: Königsangriff', prompt: 'Angriffe auf den rochierten König.', theme: 'kingsideAttack' },
    ],
    summary: ['Läufer auf h7, Springer nach g5, Dame nach h5.', 'Prüfe immer auch ...Kg6 und ...Kh6.', 'Ohne Bauer auf e5 hat Schwarz oft ...Nf6 als Verteidigung.'],
  },
  {
    id: 'mattbilder', cat: 'angriff', title: 'Mattbilder: erstickt und auf der Grundreihe',
    intro: 'Wer Mattbilder kennt, sieht Kombinationen, die andere übersehen.',
    steps: [
      { type: 'text', title: 'Das erstickte Matt', fen: '6rk/5Npp/8/8/8/8/6PP/6K1 b - - 0 1', marks: ['h8'], text: 'Der König ist von eigenen Figuren umstellt. Ein einziges Springerschach genügt. Meist muss man die letzte Fluchtmöglichkeit erst mit einem Damenopfer zustellen.' },
      { type: 'exercise', title: 'Ersticke den König', prompt: 'Weiß am Zug. Matt in zwei Zügen.', fen: 'r4r1k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1', line: ['Qg8+', 'Rxg8', 'Nf7#'], hint: 'Das Feld g8 muss von Schwarz selbst besetzt werden.', explain: 'Die Dame zwingt den Turm nach g8. Danach hat der König kein einziges Feld mehr.' },
      { type: 'exercise', title: 'Morphys Opernpartie', prompt: 'Weiß am Zug. Matt in zwei Zügen, Paris 1858.', fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16', line: ['Qb8+', 'Nxb8', 'Rd8#'], hint: 'Lenke den Springer d7 von der d-Linie weg.', explain: 'Das Damenopfer lenkt den Springer ab. Turm und Läufer setzen gemeinsam matt.' },
      { type: 'puzzles', title: 'Praxis: Erstickte Matts', prompt: 'Trainiere das erstickte Matt.', theme: 'smotheredMate' },
    ],
    summary: ['Eigene Figuren können dem König die Luft nehmen.', 'Opfer zwingen den Gegner auf schlechte Felder.', 'Prüfe bei jedem Angriff alle Schachgebote.'],
  },
  {
    id: 'drohungen', cat: 'verteidigung', title: 'Drohungen erkennen und abwehren',
    intro: 'Die meisten Partien gehen nicht durch brillante Angriffe verloren, sondern durch übersehene Drohungen.',
    steps: [
      { type: 'text', title: 'Was will mein Gegner?', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', arrows: [['h5', 'f7'], ['c4', 'f7']], marks: ['f7'], text: 'Stelle dir nach jedem gegnerischen Zug vor, er dürfte noch einmal ziehen. Welcher Zug täte weh? Hier wäre es Matt auf f7.' },
      { type: 'exercise', title: 'Decke mit Nutzen', prompt: 'Schwarz am Zug. Wehre das Matt ab.', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4', line: ['Nxh5'], hint: 'Schau, ob du den Angreifer einfach schlagen kannst.', explain: 'Die beste Verteidigung ist oft, die angreifende Figur zu nehmen. Die Dame war ungedeckt.' },
      { type: 'exercise', title: 'Schaffe ein Luftloch', prompt: 'Weiß am Zug. Schwarz droht ein Grundreihenmatt. Sichere den König.', fen: '3r2k1/Q4pp1/7p/8/8/8/5PPP/6K1 w - - 0 1', line: ['h3'], accept: ['g3', 'h4', 'g4', 'f3', 'f4', 'Kf1'], hint: 'Ein kleiner Bauernzug genügt.', explain: 'Mit einem Luftloch ist die Grundreihe kein Problem mehr. Der Zug kostet wenig und spart viel Ärger.' },
      { type: 'puzzles', title: 'Praxis: Verteidigungszüge', prompt: 'Finde den einzigen rettenden Zug.', theme: 'defensiveMove' },
    ],
    summary: ['Nach jedem Gegnerzug fragen: Was droht?', 'Zuerst prüfen, ob der Angreifer geschlagen werden kann.', 'Ein Luftloch rechtzeitig schaffen.'],
  },
  {
    id: 'rettung', cat: 'verteidigung', title: 'Verlorene Partien retten',
    intro: 'Dauerschach und Patt haben schon viele hoffnungslose Stellungen gerettet.',
    steps: [
      { type: 'text', title: 'Dauerschach', fen: '6k1/6p1/8/7Q/8/8/rq6/7K w - - 0 1', arrows: [['h5', 'e8'], ['e8', 'h5']], text: 'Weiß liegt weit zurück und wird gleich matt. Aber der schwarze König findet kein Versteck vor den Damenschachs. Wiederholt sich die Stellung dreimal, ist die Partie remis.' },
      { type: 'exercise', title: 'Gib Dauerschach', prompt: 'Weiß am Zug. Rette das Remis.', fen: '6k1/6p1/8/7Q/8/8/rq6/7K w - - 0 1', line: ['Qe8+', 'Kh7', 'Qh5+', 'Kg8', 'Qe8+'], hint: 'Pendle zwischen e8 und h5.', explain: 'Schwarz kann den Schachs nicht entkommen. Dreimalige Stellungswiederholung bedeutet remis.' },
      { type: 'exercise', title: 'Der Patt-Trick', prompt: 'Weiß am Zug. Opfere die Dame und rette dich ins Patt.', fen: '6k1/1Q4pp/8/8/8/6q1/4r3/7K w - - 0 1', line: ['Qxg7+', 'Kxg7'], hint: 'Dein König hat keinen Zug mehr. Was passiert, wenn auch die Dame weg ist?', explain: 'Nach Kxg7 hat Weiß keinen legalen Zug und steht nicht im Schach: patt, also remis.' },
      { type: 'play', title: 'Praxis: Remis verteidigen', prompt: 'Halte mit Schwarz das Bauernendspiel remis.', fen: '4k3/8/4P3/4K3/8/8/8/8 b - - 0 1', goal: 'draw' },
    ],
    summary: ['Suche in schlechten Stellungen nach Schachserien.', 'Hat dein König keinen Zug, denke an Patt.', 'Aufgeben kann man später immer noch.'],
  },
  {
    id: 'freibauern', cat: 'bauernstrukturen', title: 'Freibauern und Durchbruch',
    intro: 'Ein Bauer ohne Gegenüber will nach vorn. Manchmal muss man ihn sich erst erkämpfen.',
    steps: [
      { type: 'text', title: 'Drei gegen drei', fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1', arrows: [['b5', 'b6']], text: 'Auf den ersten Blick blockieren sich die Bauern. Weil die weißen aber weiter vorne stehen, darf Weiß zwei opfern, damit der dritte durchläuft.' },
      { type: 'exercise', title: 'Der Durchbruch', prompt: 'Weiß am Zug. Erzwinge einen Freibauern.', fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1', line: ['b6', 'axb6', 'c6', 'bxc6', 'a6'], hint: 'Beginne in der Mitte.', explain: 'Schlägt Schwarz mit dem a-Bauern, folgt c6. Schlägt er mit dem c-Bauern, folgt a6. Einer kommt immer durch.' },
      { type: 'text', title: 'Türme und Freibauern', fen: '6k1/5ppp/8/8/P7/8/5PPP/1R4K1 w - - 0 1', arrows: [['b1', 'a1']], text: 'Ein Turm gehört hinter den Freibauern. Mit jedem Schritt des Bauern wird der Turm stärker, der verteidigende dagegen schwächer.' },
      { type: 'puzzles', title: 'Praxis: Vorgerückte Bauern', prompt: 'Weit vorgerückte Bauern entscheiden.', theme: 'advancedPawn' },
    ],
    summary: ['Ein Durchbruch beginnt oft mit dem mittleren Bauern.', 'Türme gehören hinter Freibauern.', 'Je weiter vorne, desto gefährlicher.'],
  },
  {
    id: 'bauernketten', cat: 'bauernstrukturen', title: 'Bauernketten und Isolani',
    intro: 'Die Bauernstruktur verrät, wo gespielt wird.',
    steps: [
      { type: 'text', title: 'Greife die Basis an', fen: 'rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3', marks: ['d4'], arrows: [['c7', 'c5']], text: 'Eine Kette ist so stark wie ihr hinterster Bauer. Hier stützt d4 den Bauern e5. Schwarz greift deshalb mit ...c5 an, nicht an der Spitze.' },
      { type: 'exercise', title: 'Der richtige Hebel', prompt: 'Schwarz am Zug. Greife die Basis der weißen Kette an.', fen: 'rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3', line: ['c5'], hint: 'Die Basis steht auf d4.', explain: 'Mit c5 beginnt das typische Gegenspiel der Französischen Verteidigung.' },
      { type: 'text', title: 'Der Isolani', fen: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 1', marks: ['d4', 'd5'], text: 'Der Bauer d4 hat keine Nachbarn und kann nicht von Bauern gedeckt werden. Dafür gibt er Raum und die Felder c5 und e5. Mit Isolani spielt man auf Angriff, gegen ihn auf Tausch und das Blockadefeld d5.' },
      { type: 'exercise', title: 'Blockiere', prompt: 'Schwarz am Zug. Besetze das wichtigste Feld vor dem Isolani.', fen: 'r1bq1rk1/1p2bppp/p1n1pn2/8/P2P4/2NB1N2/1P3PPP/R1BQ1RK1 b - - 0 1', line: ['Nd5'], hint: 'Das Blockadefeld liegt direkt vor dem Bauern.', explain: 'Der Springer auf d5 hält den Isolani auf und steht selbst hervorragend.' },
      { type: 'play', title: 'Praxis: Mit Isolani spielen', prompt: 'Spiele aktiv mit Weiß. Remis oder Sieg zählt.', fen: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 1', goal: 'draw' },
    ],
    summary: ['Ketten an der Basis angreifen.', 'Mit Isolani aktiv spielen, gegen ihn tauschen.', 'Das Feld vor einem schwachen Bauern gehört einem Springer.'],
  },
  {
    id: 'gute-laeufer', cat: 'figurenaktivitaet', title: 'Gute und schlechte Läufer',
    intro: 'Zwei Läufer auf dem Brett können völlig unterschiedlich viel wert sein.',
    steps: [
      { type: 'text', title: 'Eigene Bauern im Weg', fen: '6k1/1b3p2/p3p1p1/1p1pP2p/3P1P1P/2PB2P1/PP6/6K1 w - - 0 1', marks: ['b7'], text: 'Der schwarze Läufer steht hinter Bauern auf seiner eigenen Farbe und hat keine Ziele. Der weiße greift genau diese Bauern an. Stelle deine Bauern nach Möglichkeit auf die andere Farbe als deinen Läufer.' },
      { type: 'exercise', title: 'Befreie den Läufer', prompt: 'Weiß am Zug. Entwickle den Läufer c1, bevor e3 ihn einsperrt.', fen: 'rnbqkb1r/ppp1pppp/5n2/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 3', line: ['Bf4'], accept: ['Bg5'], hint: 'Das Londoner System beginnt genau mit dieser Idee.', explain: 'Außerhalb der Bauernkette bleibt der Läufer aktiv. Danach kommt e3 ohne Nachteil.' },
      { type: 'exercise', title: 'Lange Diagonale', prompt: 'Weiß am Zug. Dame und Läufer arbeiten zusammen. Matt in einem Zug.', fen: '5rk1/5ppp/8/8/3Q4/8/1B3PPP/6K1 w - - 0 1', line: ['Qxg7#'], hint: 'Der Läufer b2 schaut durch die Dame hindurch.', explain: 'Der Läufer deckt die Dame über die ganze Diagonale. Eine offene Diagonale zum König ist Gold wert.' },
      { type: 'puzzles', title: 'Praxis: Läuferendspiele', prompt: 'Nutze den besseren Läufer.', theme: 'bishopEndgame' },
    ],
    summary: ['Bauern auf die Gegenfarbe des eigenen Läufers stellen.', 'Läufer vor die Bauernkette entwickeln.', 'Lange Diagonalen zeigen oft auf den König.'],
  },
  {
    id: 'koenig-im-zentrum', cat: 'koenigssicherheit', title: 'Der König in der Mitte',
    intro: 'Bleibt der König zu lange im Zentrum, reichen wenige Figuren für einen Angriff.',
    steps: [
      { type: 'text', title: 'Rochiere rechtzeitig', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 5', arrows: [['e8', 'g8']], text: 'Solange das Zentrum geschlossen ist, hast du etwas Zeit. Öffnet sich die e- oder d-Linie, wird es sofort gefährlich. Faustregel: bis zum zehnten Zug rochieren.' },
      { type: 'exercise', title: 'Fange den König', prompt: 'Weiß am Zug. Der König steht auf der offenen e-Linie. Gewinne die Dame.', fen: '4k2r/ppp2ppp/8/4q3/8/3B4/PPP2PPP/R4RK1 w k - 0 1', line: ['Rfe1'], accept: ['Rae1'], hint: 'Dame und König stehen auf derselben Linie.', explain: 'Die Dame ist gefesselt und geht für den Turm verloren. Mit rechtzeitiger Rochade wäre das nicht passiert.' },
      { type: 'text', title: 'Der Bauernschild', fen: '5rk1/5ppp/8/8/8/8/5PPP/5RK1 w - - 0 1', marks: ['f7', 'g7', 'h7', 'f2', 'g2', 'h2'], text: 'Die drei Bauern vor dem rochierten König sind sein Schild. Jeder Zug mit ihnen schafft Schwächen. Ein Schritt mit dem h-Bauern als Luftloch ist in Ordnung, zwei oder drei Bauernzüge laden zum Angriff ein.' },
      { type: 'exercise', title: 'Schwacher Schild', prompt: 'Weiß am Zug. Der Bauer g7 ist nach g6 gezogen. Nutze die schwachen Felder. Matt in einem Zug.', fen: '5rk1/5p1p/5BpQ/8/8/8/5PPP/6K1 w - - 0 1', line: ['Qg7#'], hint: 'Die Felder g7 und h8 sind unverteidigt.', explain: 'Ohne den Bauern auf g7 und ohne eigenen Läufer sind die dunklen Felder um den König offen.' },
      { type: 'puzzles', title: 'Praxis: Entblößter König', prompt: 'Nutze offene Könige aus.', theme: 'kingsideAttack' },
    ],
    summary: ['Bis etwa Zug zehn rochieren.', 'Den Bauernschild möglichst nicht bewegen.', 'Offene Linien zum König sind gefährlicher als fehlende Bauern.'],
  },
]
