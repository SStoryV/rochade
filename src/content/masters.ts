export interface MasterGame {
  id: string; title: string; white: string; black: string; place: string; year: number; hero: 'w' | 'b'
  /** Mattpartie, Angriff ... für die Gliederung der Übersicht. */
  group: 'angriff' | 'opfer' | 'strategie' | 'endspiel'
  moves: string
  /** Ab diesem Zug rät der Nutzer mit. */
  from: number
  about: string
  /** Schlüssel "12w" oder "12b": Text zum gespielten Zug. */
  notes: Record<string, string>
  end: string
}
export const MG_GROUPS = [
  { id: 'angriff', title: 'Angriff auf den König', text: 'Entwicklung, offene Linien und das Finale' },
  { id: 'opfer', title: 'Berühmte Opfer', text: 'Ein Zug, der alles auf den Kopf stellt' },
  { id: 'strategie', title: 'Strategie', text: 'Schwache Felder, starke Springer und offene Linien' },
  { id: 'endspiel', title: 'Endspiel und Umwandlung', text: 'Kleine Vorteile sicher nach Hause bringen' },
] as const

/** Zugfolgen aus öffentlichen Partiesammlungen. Die Erläuterungen sind eigene Texte, geprüft mit scripts/verify-masters.mjs. */
export const MASTERS: MasterGame[] = [
  {
    id: 'morphy-oper', group: 'angriff', title: 'Die Opernpartie', white: 'Paul Morphy', black: 'Herzog von Braunschweig und Graf Isouard', place: 'Paris', year: 1858, hero: 'w', from: 7,
    about: 'Morphy spielt in einer Loge der Pariser Oper gegen zwei Gegner, die sich beraten. Kaum eine Partie zeigt klarer, was ein Vorsprung in der Entwicklung wert ist.',
    moves: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
    notes: { '7w': 'Ein Doppelangriff auf f7 und b7. Schwarz kann nur eines davon halten.', '8w': 'Morphy lässt den Bauern b7 stehen. Stockfish würde ihn nehmen, doch nach Qxb7 Qb4+ kommen die Damen vom Brett. Morphy will angreifen und entwickelt lieber.', '10w': 'Zwei Bauern und offene Linien gegen den König in der Mitte sind den Springer wert.', '12w': 'Der König verlässt die Mitte, und der Turm steht sofort auf der offenen Linie gegen den gefesselten Springer.', '13w': 'Der Turm schlägt den wichtigsten Verteidiger. Der zweite Turm rückt mit Tempo nach, während die Figuren am Königsflügel noch schlafen.', '16w': 'Das Damenopfer zwingt den Springer von d7 weg und öffnet die d-Linie.' },
    end: 'Turm und Läufer setzen matt. Jede weiße Figur hat mitgespielt, während Turm und Läufer am schwarzen Königsflügel nie gezogen haben.',
  },
  {
    id: 'unsterbliche', group: 'opfer', title: 'Die Unsterbliche', white: 'Adolf Anderssen', black: 'Lionel Kieseritzky', place: 'London', year: 1851, hero: 'w', from: 16,
    about: 'Eine freie Partie am Rand des Londoner Turniers. Anderssen gibt einen Läufer, beide Türme und die Dame. Nach heutigem Maß waren nicht alle Züge die besten, das Schlussbild ist trotzdem unvergessen.',
    moves: 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#',
    notes: { '11w': 'Weiß lässt den Läufer auf b5 stehen und jagt lieber die Dame.', '14b': 'Weiß droht, mit Bxf4 die Dame zu fangen. Der Springer räumt das Feld f6 und steht wieder am Anfang.', '17w': 'Der Springer steht mitten im Lager und greift die Dame an. Der Bauer b2 und die Türme sind Anderssen egal.', '18w': 'Berühmt, aber nicht der stärkste Zug. Die Dame darf beide Türme holen und ist danach weit weg vom König.', '19w': 'Der Bauer schneidet die schwarze Dame von der Verteidigung auf g7 ab.', '22w': 'Der Springer g8 war der letzte Verteidiger von e7. Das Damenopfer lenkt ihn ab.' },
    end: 'Drei Leichtfiguren setzen matt, während Schwarz fast alle Figuren noch auf dem Brett hat.',
  },
  {
    id: 'immergruene', group: 'opfer', title: 'Die Immergrüne', white: 'Adolf Anderssen', black: 'Jean Dufresne', place: 'Berlin', year: 1852, hero: 'w', from: 8,
    about: 'Ein Evans-Gambit, in dem Weiß alles auf die offene e-Linie setzt. Anderssen gewinnt mit einem Abzug, den man einmal gesehen haben muss.',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#',
    notes: { '9w': 'Weiß kümmert sich nicht um den Bauern d3, sondern gewinnt Raum und Zeit.', '11w': 'Der Läufer nimmt e7 und f8 ins Visier. Der schwarze König kommt nicht mehr weg.', '17w': 'Der Springer opfert sich, damit die e-Linie gegen den König aufgeht. Noch stärker war Ng3 mit Angriff auf die Dame.', '19w': 'Der stille Zug, für den die Partie berühmt ist. Der letzte Turm kommt ins Spiel, obwohl f3 hängt und auf g2 Matt droht. Objektiv konnte Schwarz sich noch halten, Qxf3 verliert aber.', '20w': 'Jetzt fällt der Verteidiger auf e7.', '21w': 'Das Damenopfer zieht den König auf die d-Linie. Der Läufer zieht ab und gibt zugleich mit dem Turm Schach.' },
    end: 'Schwarz stand selbst einen Zug vor dem Matt auf g2. Weiß war schneller.',
  },
  {
    id: 'paulsen-morphy', group: 'opfer', title: 'Dame gegen Läufer', white: 'Louis Paulsen', black: 'Paul Morphy', place: 'New York', year: 1857, hero: 'b', from: 11,
    about: 'Eine Partie aus dem Finale des amerikanischen Kongresses. Weiß verpasst d2-d4 und spielt fast ohne Damenflügel. Morphy nutzt das mit einem Damenopfer.',
    moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bc5 O-O O-O Nxe5 Re8 Nxc6 dxc6 Bc4 b5 Be2 Nxe4 Nxe4 Rxe4 Bf3 Re6 c3 Qd3 b4 Bb6 a4 bxa4 Qxa4 Bd7 Ra2 Rae8 Qa6 Qxf3 gxf3 Rg6+ Kh1 Bh3 Rd1 Bg2+ Kg1 Bxf3+ Kf1 Bg2+ Kg1 Bh3+ Kh1 Bxf2 Qf1 Bxf1 Rxf1 Re2 Ra1 Rh6 d4 Be3',
    notes: { '12b': 'Die Dame blockiert den Bauern d2. Damit bleibt der Läufer c1 eingesperrt.', '16b': 'Der zweite Turm kommt, und auf e1 wird es gefährlich. Weiß muss an die Grundreihe denken.', '17b': 'Die Dame geht für einen Läufer. Danach steht der König auf g1 allein gegen Turm und Läufer.', '19b': 'Droht Bg2+ und danach Bxf3 mit Matt. Die weißen Figuren am Damenflügel sehen nur zu.', '24b': 'Morphy nimmt auch f2 mit. Es gab noch schnellere Wege, dieser genügt.' },
    end: 'Weiß gab auf. Gegen die Drohungen auf der h-Linie und der zweiten Reihe hilft nichts mehr.',
  },
  {
    id: 'steinitz-bardeleben', group: 'angriff', title: 'Der Turm auf der siebten Reihe', white: 'Wilhelm Steinitz', black: 'Curt von Bardeleben', place: 'Hastings', year: 1895, hero: 'w', from: 14,
    about: 'Der schwarze König bleibt einen Zug zu lange in der Mitte. Steinitz öffnet die Linien und lässt einen Turm auf der siebten Reihe stehen, den niemand schlagen darf.',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 d5 exd5 Nxd5 O-O Be6 Bg5 Be7 Bxd5 Bxd5 Nxd5 Qxd5 Bxe7 Nxe7 Re1 f6 Qe2 Qd7 Rac1 c6 d5 cxd5 Nd4 Kf7 Ne6 Rhc8 Qg4 g6 Ng5+ Ke8 Rxe7+ Kf8 Rf7+ Kg8 Rg7+ Kh8 Rxh7+',
    notes: { '14w': 'Der Springer e7 ist gefesselt. Rochiert Schwarz, geht er verloren. Der König muss in der Mitte bleiben.', '17w': 'Ein Bauer für ein Feld. Der Springer bekommt d4 und von dort e6.', '19w': 'Der Springer auf e6 beherrscht die ganze schwarze Stellung.', '20w': 'Droht, auf g7 einzudringen. Zieht der Springer später weg, greift die Dame zugleich d7 an.', '22w': 'Der Turm hängt, doch nach Kxe7 gewinnt Qb4+ mit entscheidendem Angriff. Nimmt die Dame, fällt der Turm c8 mit Schach.', '24w': 'Der Turm bleibt einfach stehen. Weder König noch Dame dürfen ihn nehmen.' },
    end: 'Schwarz verließ das Brett. Steinitz zeigte den Zuschauern das Matt, das auf Kg8 folgt: Rg7+ Kh8 Qh4+ Kxg7 Qh7+ und die Dame jagt den König bis zum Matt auf d6.',
  },
  {
    id: 'zukertort-blackburne', group: 'opfer', title: 'Die Dame, die keiner nehmen darf', white: 'Johannes Zukertort', black: 'Joseph Blackburne', place: 'London', year: 1883, hero: 'w', from: 18,
    about: 'Weiß baut ruhig ein Bauernzentrum auf und verwandelt es in einen Angriff. Der Höhepunkt ist ein stilles Damenopfer auf b4.',
    moves: 'c4 e6 e3 Nf6 Nf3 b6 Be2 Bb7 O-O d5 d4 Bd6 Nc3 O-O b3 Nbd7 Bb2 Qe7 Nb5 Ne4 Nxd6 cxd6 Nd2 Ndf6 f3 Nxd2 Qxd2 dxc4 Bxc4 d5 Bd3 Rfc8 Rae1 Rc7 e4 Rac8 e5 Ne8 f4 g6 Re3 f5 exf6 Nxf6 f5 Ne4 Bxe4 dxe4 fxg6 Rc2 gxh7+ Kh8 d5+ e5 Qb4 R8c5 Rf8+ Kxh7 Qxe4+ Kg7 Bxe5+ Kxf8 Bg7+ Kg8 Qxe7',
    notes: { '18w': 'Schwarz verdoppelt auf der c-Linie, Weiß setzt auf Zentrum und Königsflügel.', '21w': 'Der Turm geht über die dritte Reihe zum König.', '23w': 'Die Linien am Königsflügel gehen auf, ehe Schwarz auf c2 eindringt.', '25w': 'Weiß lässt die Gabel auf c2 zu. Die Bauern vor dem König sind wichtiger.', '27w': 'Der Läufer b2 bekommt die lange Diagonale.', '28w': 'Nimmt Schwarz die Dame, folgt Bxe5+ mit Mattangriff. Die Dame e7 muss f8 und e5 zugleich bewachen und ist damit überlastet.', '29w': 'Noch ein Opfer. Nach Qxf8 gewinnt Bxe5+, nach Kxh7 steht der König im Freien.' },
    end: 'Weiß behält Dame und Läufer gegen zwei Türme und einen Läufer, und der schwarze König steht offen. Schwarz gab auf.',
  },
  {
    id: 'lasker-bauer', group: 'opfer', title: 'Das doppelte Läuferopfer', white: 'Emanuel Lasker', black: 'Johann Bauer', place: 'Amsterdam', year: 1889, hero: 'w', from: 11,
    about: 'Beide Läufer zeigen auf den schwarzen König. Lasker opfert erst den einen auf h7, dann den anderen auf g7. Das Muster trägt bis heute seinen Namen.',
    moves: 'f4 d5 e3 Nf6 b3 e6 Bb2 Be7 Bd3 b6 Nf3 Bb7 Nc3 Nbd7 O-O O-O Ne2 c5 Ng3 Qc7 Ne5 Nxe5 Bxe5 Qc6 Qe2 a6 Nh5 Nxh5 Bxh7+ Kxh7 Qxh5+ Kg8 Bxg7 Kxg7 Qg4+ Kh7 Rf3 e5 Rh3+ Qh6 Rxh6+ Kxh6 Qd7 Bf6 Qxb7 Kg7 Rf1 Rab8 Qd7 Rfd8 Qg4+ Kf8 fxe5 Bg7 e6 Rb7 Qg6 f6 Rxf6+ Bxf6 Qxf6+ Ke8 Qh8+ Ke7 Qg7+ Kxe6 Qxb7 Rd6 Qxa6 d4 exd4 cxd4 h4 d3 Qxd3',
    notes: { '14w': 'Der Springer lockt den letzten Verteidiger von h7 weg.', '15w': 'Der erste Läufer. Nach Kxh7 kommt die Dame mit Schach nach h5.', '17w': 'Der zweite Läufer nimmt dem König den letzten Bauern. Lehnt Schwarz ab, steht der König trotzdem ohne Deckung.', '19w': 'Der Turm schwenkt über die dritte Reihe zur h-Linie. Schwarz muss die Dame geben.', '22w': 'Der stille Gewinnzug. Die Dame greift beide Läufer an, und einer geht verloren.', '30w': 'Auch hier entscheidet ein Opfer auf der f-Linie, diesmal als Übergang ins gewonnene Endspiel.' },
    end: 'Dame und mehrere Bauern gegen einen Turm: Der Rest ist einfache Technik, Schwarz gab auf.',
  },
  {
    id: 'pillsbury-lasker', group: 'strategie', title: 'Turmopfer für einen Springer am Rand', white: 'Harry Nelson Pillsbury', black: 'Emanuel Lasker', place: 'Nürnberg', year: 1896, hero: 'w', from: 18,
    about: 'Schwarz verteidigt mit seinen Springern am Damenflügel. Pillsbury gibt einen Turm, um den Verteidiger zu entfernen, und bricht dann in der Mitte durch.',
    moves: 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 dxc5 Nc6 a3 Nxc5 b4 Nd7 Bd3 a5 b5 Ncb8 Nf3 Nc5 Be3 Nbd7 O-O g6 Ne2 Be7 Qe1 Nb6 Nfd4 Bd7 Qf2 Nba4 Rab1 h5 b6 Nxd3 cxd3 Bxa3 f5 gxf5 Nf4 h4 Ra1 Be7 Rxa4 Bxa4 Ndxe6 fxe6 Nxe6 Bd7 Nxd8 Rxd8 Bc5 Rc8 Bxe7 Kxe7 Qe3 Rc6 Qg5+ Kf7 Rc1 Rxc1+ Qxc1 Rc8 Qe1 h3 gxh3 Rg8+ Kf2 a4 Qb4 Rg6 Kf3 a3 Qxa3 Rxb6 Qc5 Re6 Qc7 Ke7 Kf4 b6 h4 Rc6 Qb8 Be8 Kxf5 Rh6 Qc7+ Kf8 Qd8 b5 e6 Rh7 Ke5 b4 Qd6+',
    notes: { '21w': 'Ein Bauernopfer öffnet die Diagonale und schafft das Feld f4 für den Springer.', '24w': 'Der Springer a4 hielt c5 und b6. Ohne ihn fehlt Schwarz ein Verteidiger der schwarzen Felder.', '25w': 'Ein Springer opfert sich auf e6. Schlägt Schwarz, nimmt der zweite wieder und greift die Dame an.', '27w': 'Weiß hat die Dame gewonnen, und der schwarze König bleibt offen.', '31w': 'Die Dame dringt ein, solange die schwarzen Figuren noch nicht zusammenspielen.', '45w': 'Im Endspiel hilft der weiße König selbst mit.' },
    end: 'Die Dame gewinnt gegen Turm und Läufer, weil der Bauer e6 nicht aufzuhalten ist.',
  },
  {
    id: 'rotlewi-rubinstein', group: 'opfer', title: 'Rubinsteins Unsterbliche', white: 'Georg Rotlewi', black: 'Akiba Rubinstein', place: 'Lodz', year: 1907, hero: 'b', from: 15,
    about: 'Weiß verliert in der Eröffnung zwei Tempi. Rubinstein nutzt sie für beide Läufer und beide Türme und opfert dann fast alles.',
    moves: 'd4 d5 Nf3 e6 e3 c5 c4 Nc6 Nc3 Nf6 dxc5 Bxc5 a3 a6 b4 Bd6 Bb2 O-O Qd2 Qe7 Bd3 dxc4 Bxc4 b5 Bd3 Rd8 Qe2 Bb7 O-O Ne5 Nxe5 Bxe5 f4 Bc7 e4 Rac8 e5 Bb6+ Kh1 Ng4 Be4 Qh4 g3 Rxc3 gxh4 Rd2 Qxd2 Bxe4+ Qg2 Rh3',
    notes: { '15b': 'Der Springer löst sich auf, und der Läufer steht danach auf e5 mit Blick auf h2.', '19b': 'Das Schach zwingt den König in die Ecke, wo ihn der andere Läufer erreicht.', '20b': 'Nimmt die Dame den Springer, schlägt der Turm auf d3 und Schwarz gewinnt Material.', '22b': 'Die Dame hängt, und Rubinstein nimmt trotzdem den Springer. Jede Annahme verliert.', '23b': 'Noch ein Turm. Die Dame soll von der Diagonale nach e4 weg.', '25b': 'Der letzte stille Zug. Gegen das Matt auf h2 gibt es keine Verteidigung.' },
    end: 'Weiß gab auf. Schwarz hat Dame und Turm geopfert, und vier Figuren zielen auf den König.',
  },
  {
    id: 'rubinstein-salwe', group: 'strategie', title: 'Das schwache Feld c5', white: 'Akiba Rubinstein', black: 'Georg Salwe', place: 'Lodz', year: 1908, hero: 'w', from: 10,
    about: 'Schwarz hat zwei Bauern auf c6 und d5, die nicht vorrücken können. Rubinstein besetzt die Felder davor und gewinnt ohne ein einziges Abenteuer.',
    moves: 'd4 d5 Nf3 c5 c4 e6 cxd5 exd5 Nc3 Nf6 g3 Nc6 Bg2 cxd4 Nxd4 Qb6 Nxc6 bxc6 O-O Be7 Na4 Qb5 Be3 O-O Rc1 Bg4 f3 Be6 Bc5 Rfe8 Rf2 Nd7 Bxe7 Rxe7 Qd4 Ree8 Bf1 Rec8 e3 Qb7 Nc5 Nxc5 Rxc5 Rc7 Rfc2 Qb6 b4 a6 Ra5 Rb8 a3 Ra7 Rxc6 Qxc6 Qxa7 Ra8 Qc5 Qb7 Kf2 h5 Be2 g6 Qd6 Qc8 Rc5 Qb7 h4 a5 Rc7 Qb8 b5 a4 b6 Ra5 b7',
    notes: { '11w': 'Der Springer nimmt c5 ins Visier und hält den Bauern c6 fest.', '15w': 'Weiß tauscht die Läufer, die auf schwarzen Feldern stehen. Danach verteidigt niemand mehr c5.', '18w': 'Die Dame steht im Zentrum unangreifbar.', '22w': 'Der Turm steht vor dem Bauern, den er belagert.', '25w': 'Ein zweites Ziel. Schwarz muss nun a6 und c6 bewachen.', '27w': 'Die Belagerung zahlt sich aus. Nimmt die Dame, fällt der Turm a7.', '37w': 'Der Freibauer entscheidet, weil alle schwarzen Figuren gebunden sind.' },
    end: 'Der Bauer auf b7 kostet Schwarz entscheidendes Material. Eine Musterpartie gegen rückständige Bauern.',
  },
  {
    id: 'reti-tartakower', group: 'angriff', title: 'Matt in elf Zügen', white: 'Richard Réti', black: 'Savielly Tartakower', place: 'Wien', year: 1910, hero: 'w', from: 7,
    about: 'Eine Kurzpartie mit einem Motiv, das in vielen Aufgaben vorkommt: Damenopfer, Doppelschach, Matt.',
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#',
    notes: { '8w': 'Weiß lässt den Springer hängen. Der Turm steht nun hinter dem Läufer auf der d-Linie.', '9w': 'Das Damenopfer zieht den König auf die d-Linie.', '10w': 'Doppelschach durch Läufer und Turm. Dagegen hilft nur ein Königszug.' },
    end: 'Matt durch den Läufer, gedeckt vom Turm. Auf Ke8 wäre Rd8 matt gewesen.',
  },
  {
    id: 'levitsky-marshall', group: 'opfer', title: 'Die Dame auf g3', white: 'Stepan Lewizki', black: 'Frank Marshall', place: 'Breslau', year: 1912, hero: 'b', from: 13,
    about: 'Marshall sammelt Figuren am Königsflügel. Der letzte Zug der Partie gehört zu den schönsten, die je gespielt wurden.',
    moves: 'e4 e6 d4 d5 Nc3 c5 Nf3 Nc6 exd5 exd5 Be2 Nf6 O-O Be7 Bg5 O-O dxc5 Be6 Nd4 Bxc5 Nxe6 fxe6 Bg4 Qd6 Bh3 Rae8 Qd2 Bb4 Bxf6 Rxf6 Rad1 Qc5 Qe2 Bxc3 bxc3 Qxc3 Rxd5 Nd4 Qh5 Ref8 Re5 Rh6 Qg5 Rxh3 Rc5 Qg3',
    notes: { '14b': 'Der Läufer fesselt den Springer, der den Bauern d5 angreift.', '17b': 'Schwarz verdirbt die weißen Bauern und holt sich c3.', '19b': 'Der Springer kommt mit Angriff auf die Dame ins Zentrum. Der Turm auf d5 darf stehen bleiben.', '20b': 'Alle schweren Figuren zielen jetzt auf f2.', '22b': 'Nimmt Weiß den Turm, gewinnt die Gabel auf f3 die Dame.', '23b': 'Die Dame kann auf drei Arten geschlagen werden. hxg3 und fxg3 enden im Matt, Qxg3 verliert nach Ne2+ eine Figur.' },
    end: 'Weiß gab auf. Auch ohne zu schlagen ist das Matt auf h2 nicht zu verhindern.',
  },
  {
    id: 'lasker-capablanca', group: 'strategie', title: 'Der Springer auf e6', white: 'Emanuel Lasker', black: 'José Raúl Capablanca', place: 'Sankt Petersburg', year: 1914, hero: 'w', from: 12,
    about: 'Lasker braucht einen Sieg und wählt trotzdem die Abtauschvariante ohne Damen. Ein Springer auf e6 schnürt Capablanca langsam ein.',
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 d4 exd4 Qxd4 Qxd4 Nxd4 Bd6 Nc3 Ne7 O-O O-O f4 Re8 Nb3 f6 f5 b6 Bf4 Bb7 Bxd6 cxd6 Nd4 Rad8 Ne6 Rd7 Rad1 Nc8 Rf2 b5 Rfd2 Rde7 b4 Kf7 a3 Ba8 Kf2 Ra7 g4 h6 Rd3 a5 h4 axb4 axb4 Rae7 Kf3 Rg8 Kf4 g6 Rg3 g5+ Kf3 Nb6 hxg5 hxg5 Rh3 Rd7 Kg3 Ke8 Rdh1 Bb7 e5 dxe5 Ne4 Nd5 N6c5 Bc8 Nxd7 Bxd7 Rh7 Rf8 Ra1 Kd8 Ra8+ Bc8 Nc5',
    notes: { '12w': 'Der Vorstoß überlässt Schwarz das Feld e5, sperrt aber den Läufer c8 ein und bereitet e6 vor.', '16w': 'Der Springer steht im Herz der schwarzen Stellung und lässt sich nicht vertreiben.', '23w': 'Nun folgt der Angriff am Königsflügel, wo Weiß mehr Raum hat.', '35w': 'Ein Bauer für das Feld e4. Der zweite Springer greift ein.', '37w': 'Beide Springer greifen an, die Qualität ist nicht mehr zu halten.' },
    end: 'Schwarz ist auf den letzten Reihen gefesselt und verliert weiteres Material. Lasker gewann später auch das Turnier.',
  },
  {
    id: 'capablanca-marshall', group: 'strategie', title: 'Ruhe im Marshall-Angriff', white: 'José Raúl Capablanca', black: 'Frank Marshall', place: 'New York', year: 1918, hero: 'w', from: 14,
    about: 'Marshall opfert einen Bauern für einen Angriff, der heute seinen Namen trägt. Capablanca verteidigt sich am Brett Zug für Zug und gewinnt am anderen Flügel.',
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 Nf6 Re1 Bd6 h3 Ng4 Qf3 Qh4 d4 Nxf2 Re2 Bg4 hxg4 Bh2+ Kf1 Bg3 Rxf2 Qh1+ Ke2 Bxf2 Bd2 Bh4 Qh3 Rae8+ Kd3 Qf1+ Kc2 Bf2 Qf3 Qg1 Bd5 c5 dxc5 Bxc5 b4 Bd6 a4 a5 axb5 axb4 Ra6 bxc3 Nxc3 Bb4 b6 Bxc3 Bxc3 h6 b7 Re3 Bxf7+',
    notes: { '14w': 'Die Dame verteidigt und greift zugleich a8 an.', '15w': 'Weiß gibt nichts freiwillig, sondern öffnet dem Läufer c1 den Weg.', '19w': 'Der Turm schlägt den Springer. Danach läuft der König über e2 aus der Gefahr.', '23w': 'Der König geht zum Damenflügel, wo Weiß stärker ist.', '26w': 'Der Läufer steht auf d5 überragend. Jetzt ist der schwarze Angriff vorbei.', '28w': 'Die Bauern am Damenflügel laufen los.', '35w': 'Ein Schritt vor der Umwandlung.', '36w': 'Der Abschluss: Nach Rxf7 wird der Bauer mit Schach zur Dame.' },
    end: 'Schwarz gab auf. Nach der Umwandlung auf b8 ist das Matt in wenigen Zügen erzwungen.',
  },
  {
    id: 'bogoljubow-aljechin', group: 'endspiel', title: 'Der Bauer läuft durch', white: 'Efim Bogoljubow', black: 'Alexander Aljechin', place: 'Hastings', year: 1922, hero: 'b', from: 18,
    about: 'Aljechin spielt auf dem ganzen Brett. Zwischen Zug 29 und 32 lässt er beide Türme und die Dame schlagen und bekommt dafür einen Bauern, den niemand mehr aufhält.',
    moves: 'd4 f5 c4 Nf6 g3 e6 Bg2 Bb4+ Bd2 Bxd2+ Nxd2 Nc6 Ngf3 O-O O-O d6 Qb3 Kh8 Qc3 e5 e3 a5 b3 Qe8 a3 Qh5 h4 Ng4 Ng5 Bd7 f3 Nf6 f4 e4 Rfd1 h6 Nh3 d5 Nf1 Ne7 a4 Nc6 Rd2 Nb4 Bh1 Qe8 Rg2 dxc4 bxc4 Bxa4 Nf2 Bd7 Nd2 b5 Nd1 Nd3 Rxa5 b4 Rxa8 bxc3 Rxe8 c2 Rxf8+ Kh7 Nf2 c1=Q+ Nf1 Ne1 Rh2 Qxc4 Rb8 Bb5 Rxb5 Qxb5 g4 Nf3+ Bxf3 exf3 gxf5 Qe2 d5 Kg8 h5 Kh7 e4 Nxe4 Nxe4 Qxe4 d6 cxd6 f6 gxf6 Rd2 Qe2 Rxe2 fxe2 Kf2 exf1=Q+ Kxf1 Kg7 Kf2 Kf7 Ke3 Ke6 Ke4 d5+',
    notes: { '19b': 'Schwarz greift die Mitte an, sobald Weiß sich am Königsflügel festgelegt hat.', '27b': 'Der Bauer räumt den Weg für die Springer und den Bauern b.', '28b': 'Ein Springer im Herz der weißen Stellung.', '29b': 'Schwarz lässt den Turm a8 hängen. Der Bauer greift die Dame an und ist wichtiger.', '30b': 'Dame gegen Turm, dafür steht der Bauer auf c3.', '31b': 'Der Bauer ist nicht mehr aufzuhalten.', '47b': 'Die Dame opfert sich für eine neue Umwandlung.', '49b': 'Wieder eine Umwandlung, die Schwarz einen Springer bringt.' },
    end: 'Es bleibt ein gewonnenes Bauernendspiel. Der Freibauer entscheidet.',
  },
  {
    id: 'saemisch-nimzowitsch', group: 'strategie', title: 'Die Zugzwangpartie', white: 'Friedrich Sämisch', black: 'Aaron Nimzowitsch', place: 'Kopenhagen', year: 1923, hero: 'b', from: 14,
    about: 'Weiß hat eine Figur mehr und kann sich nicht rühren. Nimzowitsch beendet die Partie mit einem kleinen Bauernzug.',
    moves: 'd4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 Nc3 O-O O-O d5 Ne5 c6 cxd5 cxd5 Bf4 a6 Rc1 b5 Qb3 Nc6 Nxc6 Bxc6 h3 Qd7 Kh2 Nh5 Bd2 f5 Qd1 b4 Nb1 Bb5 Rg1 Bd6 e4 fxe4 Qxh5 Rxf2 Qg5 Raf8 Kh1 R8f5 Qe3 Bd3 Rce1 h6',
    notes: { '17b': 'Schwarz vertreibt den Springer auf die Grundreihe.', '18b': 'Der Läufer bekommt die Diagonale nach f1.', '20b': 'Schwarz lässt den Springer h5 stehen. Dafür öffnen sich die f-Linie und das Zentrum.', '21b': 'Der Turm auf der zweiten Reihe lähmt die weiße Stellung.', '23b': 'Die Dame hat kaum noch Felder.', '24b': 'Der Läufer sperrt die Dame ein und nimmt weitere Felder.', '25b': 'Ein stiller Wartezug. Jeder weiße Zug, der noch möglich ist, verschlechtert die Stellung.' },
    end: 'Weiß gab auf. Seitdem trägt die Partie den Beinamen Unsterbliche Zugzwangpartie.',
  },
  {
    id: 'capablanca-tartakower', group: 'endspiel', title: 'Der König marschiert', white: 'José Raúl Capablanca', black: 'Savielly Tartakower', place: 'New York', year: 1924, hero: 'w', from: 27,
    about: 'Das vielleicht bekannteste Turmendspiel. Capablanca gibt zwei Bauern her, damit König und Freibauer nach vorne kommen.',
    moves: 'd4 e6 Nf3 f5 c4 Nf6 Bg5 Be7 Nc3 O-O e3 b6 Bd3 Bb7 O-O Qe8 Qe2 Ne4 Bxe7 Nxc3 bxc3 Qxe7 a4 Bxf3 Qxf3 Nc6 Rfb1 Rae8 Qh3 Rf6 f4 Na5 Qf3 d6 Re1 Qd7 e4 fxe4 Qxe4 g6 g3 Kf8 Kg2 Rf7 h4 d5 cxd5 exd5 Qxe8+ Qxe8 Rxe8+ Kxe8 h5 Rf6 hxg6 hxg6 Rh1 Kf8 Rh7 Rc6 g4 Nc4 g5 Ne3+ Kf3 Nf5 Bxf5 gxf5 Kg3 Rxc3+ Kh4 Rf3 g6 Rxf4+ Kg5 Re4 Kf6 Kg8 Rg7+ Kh8 Rxc7 Re8 Kxf5 Re4 Kf6 Rf4+ Ke5 Rg4 g7+ Kg8 Rxa7 Rg1 Kxd5 Rc1 Kd6 Rc2 d5 Rc1 Rc7 Ra1 Kc6 Rxa4 d6',
    notes: { '27w': 'Weiß öffnet die h-Linie für den Turm.', '30w': 'Ein Turm auf der siebten Reihe schränkt König und Bauern ein.', '34w': 'Weiß tauscht und bekommt einen gedeckten Freibauern.', '35w': 'Der entscheidende Einfall. Weiß lässt c3 mit Schach fallen, damit der König nach h4 und g5 kommt.', '37w': 'Der Bauer rückt vor, auch f4 darf fallen.', '39w': 'Der König steht vor seinem Bauern und droht mit dem Turm auf der Grundreihe. Der schwarze f-Bauer schützt ihn sogar vor Schachs.', '41w': 'Jetzt sammelt Weiß die Bauern wieder ein.' },
    end: 'König, Turm und zwei Freibauern sind zu viel. Aktive Figuren waren wichtiger als Bauern.',
  },
  {
    id: 'reti-aljechin', group: 'angriff', title: 'Der Turm auf e3', white: 'Richard Réti', black: 'Alexander Aljechin', place: 'Baden-Baden', year: 1925, hero: 'b', from: 20,
    about: 'Aus einer ruhigen Stellung heraus bietet Aljechin seinen Turm an. Die Kombination dahinter ist über zehn Züge lang.',
    moves: 'g3 e5 Nf3 e4 Nd4 d5 d3 exd3 Qxd3 Nf6 Bg2 Bb4+ Bd2 Bxd2+ Nxd2 O-O c4 Na6 cxd5 Nb4 Qc4 Nbxd5 N2b3 c6 O-O Re8 Rfd1 Bg4 Rd2 Qc8 Nc5 Bh3 Bf3 Bg4 Bg2 Bh3 Bf3 Bg4 Bh1 h5 b4 a6 Rc1 h4 a4 hxg3 hxg3 Qc7 b5 axb5 axb5 Re3 Nf3 cxb5 Qxb5 Nc3 Qxb7 Qxb7 Nxb7 Nxe2+ Kh2 Ne4 Rc4 Nxf2 Bg2 Be6 Rcc2 Ng4+ Kh3 Ne5+ Kh2 Rxf3 Rxe2 Ng4+ Kh3 Ne3+ Kh2 Nxc2 Bxf3 Nd4 Rf2 Nxf3+ Rxf3 Bd5',
    notes: { '20b': 'Weiß weicht der Zugwiederholung aus. Schwarz antwortet mit dem h-Bauern.', '26b': 'Der Turm droht auf g3 zu schlagen. fxe3 verliert, weil die Dame auf g3 eindringt.', '28b': 'Ein Springer auf c3 greift Dame und e2 an.', '31b': 'Keine Zeit zum Zurückschlagen. Der zweite Springer greift f2 und den Turm an.', '33b': 'Der Läufer weicht aus und greift den Turm an.', '36b': 'Der Turm nimmt den Springer, weil die Abzugsschachs alles zurückholen.', '42b': 'Am Ende der langen Kombination hängt der Springer auf b7.' },
    end: 'Turm und Springer stehen zugleich im Angriff. Weiß verliert eine Figur und gab auf.',
  },
  {
    id: 'aljechin-nimzowitsch', group: 'strategie', title: 'Aljechins Geschütz', white: 'Alexander Aljechin', black: 'Aaron Nimzowitsch', place: 'San Remo', year: 1930, hero: 'w', from: 15,
    about: 'Weiß stellt zwei Türme und dahinter die Dame auf die c-Linie. Seitdem heißt diese Aufstellung Aljechins Geschütz.',
    moves: 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 Bd2 Ne7 Nb5 Bxd2+ Qxd2 O-O c3 b6 f4 Ba6 Nf3 Qd7 a4 Nbc6 b4 cxb4 cxb4 Bb7 Nd6 f5 a5 Nc8 Nxb7 Qxb7 a6 Qf7 Bb5 N8e7 O-O h6 Rfc1 Rfc8 Rc2 Qe8 Rac1 Rab8 Qe3 Rc7 Rc3 Qd7 R1c2 Kf8 Qc1 Rbc8 Ba4 b5 Bxb5 Ke8 Ba4 Kd8 h4 h5 Kh2 g6 g3',
    notes: { '15w': 'Weiß gewinnt Raum am Damenflügel und droht den Bauern weiter vorzurücken.', '17w': 'Der Bauer greift die Dame an, sichert das Feld b7 und bleibt bis zum Schluss ein Stachel.', '18w': 'Die Fesselung auf c6 wird zum Thema der Partie.', '21w': 'Der Turm macht Platz für den zweiten.', '26w': 'Die Dame steht hinter beiden Türmen. Der Druck auf c6 ist nun am größten.', '27w': 'Droht b5. Schwarz muss einen Bauern geben, um Zeit zu gewinnen.', '30w': 'Weiß wartet. Schwarz hat bald nur noch Bauernzüge.' },
    end: 'Schwarz ist im Zugzwang: Sobald die Bauernzüge ausgehen, kostet jeder Figurenzug Material. Er gab auf.',
  },
  {
    id: 'aljechin-lasker', group: 'angriff', title: 'Springer auf f5', white: 'Alexander Aljechin', black: 'Emanuel Lasker', place: 'Zürich', year: 1934, hero: 'w', from: 14,
    about: 'Lasker ist 65 Jahre alt und spielt zum ersten Mal seit Jahren wieder ein Turnier. Aljechin bestraft einen einzigen unvorsichtigen Moment.',
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bg5 Nbd7 e3 O-O Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7 Ne4 N5f6 Ng3 e5 O-O exd4 Nf5 Qd8 N3xd4 Ne5 Bb3 Bxf5 Nxf5 Qb6 Qd6 Ned7 Rfd1 Rad8 Qg3 g6 Qg5 Kh8 Nd6 Kg7 e4 Ng8 Rd3 f6 Nf5+ Kh8 Qxg6',
    notes: { '14w': 'Der Springer springt mit Tempo auf die Dame nach f5, sein bestes Angriffsfeld.', '17w': 'Weiß behält einen Springer auf f5. Schwarz hat keinen Läufer mehr, der ihn vertreibt.', '18w': 'Die Dame dringt ein und greift den Springer e5 an.', '20w': 'Von g3 droht sofort Matt auf g7.', '22w': 'Der Springer nimmt f7 aufs Korn.', '24w': 'Der Turm geht über die dritte Reihe zur h-Linie.', '26w': 'Das Damenopfer. Auf hxg6 folgt Rh3+ mit Matt.' },
    end: 'Schwarz gab auf. Gegen Matt auf g7 und auf der h-Linie zugleich hilft nichts.',
  },
  {
    id: 'botwinnik-capablanca', group: 'opfer', title: 'Der Läufer auf a3', white: 'Michail Botwinnik', black: 'José Raúl Capablanca', place: 'Amsterdam', year: 1938, hero: 'w', from: 17,
    about: 'Weiß überlässt Schwarz einen Bauern am Damenflügel und spielt e3-e4-e5. Im Finale opfert Botwinnik beide Leichtfiguren für einen Bauern.',
    moves: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 d5 a3 Bxc3+ bxc3 c5 cxd5 exd5 Bd3 O-O Ne2 b6 O-O Ba6 Bxa6 Nxa6 Bb2 Qd7 a4 Rfe8 Qd3 c4 Qc2 Nb8 Rae1 Nc6 Ng3 Na5 f3 Nb3 e4 Qxa4 e5 Nd7 Qf2 g6 f4 f5 exf6 Nxf6 f5 Rxe1 Rxe1 Re8 Re6 Rxe6 fxe6 Kg7 Qf4 Qe8 Qe5 Qe7 Ba3 Qxa3 Nh5+ gxh5 Qg5+ Kf8 Qxf6+ Kg8 e7 Qc1+ Kf2 Qc2+ Kg3 Qd3+ Kh4 Qe4+ Kxh5 Qe2+ Kh4 Qe4+ g4 Qe1+ Kh5',
    notes: { '18w': 'Weiß bereitet e4 vor. Der Bauer a4 ist dafür ein kleiner Preis.', '20w': 'Der Springer muss weg, und die Dame auf a4 ist weit vom König entfernt.', '24w': 'Die Linien zum König gehen auf.', '26w': 'Der Turm lässt sich tauschen und hinterlässt einen starken Freibauern auf e6.', '30w': 'Der Läufer opfert sich, um die Dame von e7 wegzulocken.', '31w': 'Jetzt der Springer. Nach gxh5 kommt die Dame mit Schach nach g5.', '34w': 'Der Bauer steht vor der Umwandlung. Schwarz hat nur noch Schachs.', '37w': 'Der König läuft ihnen entgegen und entkommt auf der h-Linie.' },
    end: 'Schwarz gehen die Schachs aus, der Bauer wird zur Dame.',
  },
  {
    id: 'byrne-fischer', group: 'opfer', title: 'Die Partie des Jahrhunderts', white: 'Donald Byrne', black: 'Robert James Fischer', place: 'New York', year: 1956, hero: 'b', from: 11,
    about: 'Fischer ist 13 Jahre alt. Er lässt seine Dame stehen und bekommt dafür eine Figurenmaschine, die Weiß Stück für Stück zerlegt.',
    moves: 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1 h3 Rxa2 Kh2 Nxf2 Re1 Rxe1 Qd8+ Bf8 Nxe1 Bd5 Nf3 Ne4 Qb8 b5 h4 h5 Ne5 Kg7 Kg1 Bc5+ Kf1 Ng3+ Ke1 Bb4+ Kd1 Bb3+ Kc1 Ne2+ Kb1 Nc3+ Kc1 Rc2#',
    notes: { '11b': 'Der Springer kann nicht genommen werden: Nach Nxa4 Nxe4 hängen Dame und Läufer.', '13b': 'Die e-Linie geht auf, solange der weiße König noch in der Mitte steht.', '15b': 'Nimmt den Bauern und greift den Turm d1 an. Nach Qxc3 kommt Rfe8 mit starkem Druck auf der e-Linie.', '16b': 'Das Schach mit dem Turm zwingt den König nach f1.', '17b': 'Der berühmteste Zug der Partie. Schwarz gibt die Dame, nimmt Weiß sie nicht, wird es noch schlimmer.', '19b': 'Die Windmühle beginnt: Springer und Läufer sammeln mit Abzugsschachs Material.', '24b': 'Der Turm greift die Dame an und ist selbst gedeckt.', '25b': 'Schwarz hat für die Dame Turm, zwei Läufer und einen Bauern, und alles greift an.', '35b': 'Von hier an ist jeder Zug ein Schach.' },
    end: 'Matt durch Turm, Springer und beide Läufer. Die weiße Dame stand zuletzt abseits auf b8.',
  },
  {
    id: 'petrosjan-spasski', group: 'opfer', title: 'Die Dame nach h8', white: 'Tigran Petrosjan', black: 'Boris Spasski', place: 'Moskau, Weltmeisterschaft', year: 1966, hero: 'w', from: 20,
    about: 'Petrosjan war für seine Verteidigung bekannt. In der zehnten Partie des Titelkampfs opfert er zweimal die Qualität und am Ende die Dame.',
    moves: 'Nf3 Nf6 g3 g6 c4 Bg7 Bg2 O-O O-O Nc6 Nc3 d6 d4 a6 d5 Na5 Nd2 c5 Qc2 e5 b3 Ng4 e4 f5 exf5 gxf5 Nd1 b5 f3 e4 Bb2 exf3 Bxf3 Bxb2 Qxb2 Ne5 Be2 f4 gxf4 Bh3 Ne3 Bxf1 Rxf1 Ng6 Bg4 Nxf4 Rxf4 Rxf4 Be6+ Rf7 Ne4 Qh4 Nxd6 Qg5+ Kh1 Ra7 Bxf7+ Rxf7 Qh8+',
    notes: { '21w': 'Weiß gibt den Turm für den Läufer. Danach sind die weißen Felder schwach und der Springer a5 steht im Abseits.', '23w': 'Der Läufer geht über g4 nach e6.', '24w': 'Die zweite Qualität. Danach kommt der Läufer mit Schach nach e6.', '25w': 'Das Schach fesselt den Turm auf f7.', '27w': 'Der Springer greift den gefesselten Turm noch einmal an.', '30w': 'Der Schlusspunkt. Nach Kxh8 gibt der Springer auf f7 Schach und gewinnt die Dame auf g5 zurück.' },
    end: 'Weiß bleibt eine Figur im Vorteil. Schwarz gab auf.',
  },
  {
    id: 'tal-hecht', group: 'opfer', title: 'Dame gegen Bauer', white: 'Michail Tal', black: 'Hans-Joachim Hecht', place: 'Varna', year: 1962, hero: 'w', from: 17,
    about: 'Tal lässt seine Dame schlagen und nimmt stattdessen mit dem Bauern weiter. Das Ergebnis ist ein besseres Endspiel, das er genau zu Ende spielt.',
    moves: 'd4 Nf6 c4 e6 Nf3 b6 Nc3 Bb4 Bg5 Bb7 e3 h6 Bh4 Bxc3+ bxc3 d6 Nd2 e5 f3 Qe7 e4 Nbd7 Bd3 Nf8 c5 dxc5 dxe5 Qxe5 Qa4+ c6 O-O Ng6 Nc4 Qe6 e5 b5 exf6 bxa4 fxg7 Rg8 Bf5 Nxh4 Bxe6 Ba6 Nd6+ Ke7 Bc4 Rxg7 g3 Kxd6 Bxa6 Nf5 Rab1 f6 Rfd1+ Ke7 Re1+ Kd6 Kf2 c4 g4 Ne7 Rb7 Rag8 Bxc4 Nd5 Bxd5 cxd5 Rb4 Rc8 Rxa4 Rxc3 Ra6+ Kc5 Rxf6 h5 h3 hxg4 hxg4 Rh7 g5 Rh5 Rf5 Rc2+ Kg3 Kc4 Ree5 d4 g6 Rh1 Rc5+ Kd3 Rxc2 Kxc2 Kf4 Rg1 Rg5',
    notes: { '18w': 'Weiß öffnet die Mitte, obwohl die Dame auf a4 angegriffen werden kann.', '19w': 'Tal lässt die Dame stehen und nimmt den Springer.', '20w': 'Der Bauer greift den Turm an und steht eine Reihe vor der Umwandlung.', '21w': 'Noch eine Figur geht in die Drohung. Nimmt die Dame, folgt Nd6 mit Gabel.', '24w': 'Mehrere weiße Figuren hängen, doch Schwarz kann nur eine davon nehmen.', '36w': 'Weiß hat einen Bauern mehr und die aktiveren Türme.' },
    end: 'Der g-Bauer entscheidet das Turmendspiel. Schwarz gab auf.',
  },
  {
    id: 'tal-larsen', group: 'angriff', title: 'Springeropfer auf d5', white: 'Michail Tal', black: 'Bent Larsen', place: 'Bled, Kandidatenkampf', year: 1965, hero: 'w', from: 14,
    about: 'Die Entscheidungspartie des Zweikampfs. Tal opfert einen Springer ohne sofortigen Gewinn, nur für offene Linien und Zeit.',
    moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e6 Nc3 d6 Be3 Nf6 f4 Be7 Qf3 O-O O-O-O Qc7 Ndb5 Qb8 g4 a6 Nd4 Nxd4 Bxd4 b5 g5 Nd7 Bd3 b4 Nd5 exd5 exd5 f5 Rde1 Rf7 h4 Bb7 Bxf5 Rxf5 Rxe7 Ne5 Qe4 Qf8 fxe5 Rf4 Qe3 Rf3 Qe2 Qxe7 Qxf3 dxe5 Re1 Rd8 Rxe5 Qd6 Qf4 Rf8 Qe4 b3 axb3 Rf1+ Kd2 Qb4+ c3 Qd6 Bc5 Qxc5 Re8+ Rf8 Qe6+ Kh8 Qf7',
    notes: { '16w': 'Der Springer öffnet die e-Linie und die Diagonale nach h7. Objektiv kann Schwarz sich verteidigen, am Brett ist das schwer.', '18w': 'Der Turm nimmt die offene Linie. Weiß drängt nichts.', '20w': 'Der Läufer holt den Bauern, der die Stellung zusammenhält.', '21w': 'Der Turm holt den Läufer zurück und steht auf der siebten Reihe. Für den Springer hat Weiß zwei Bauern.', '26w': 'Weiß hat das Material zurück und behält den Angriff.', '34w': 'Der Läufer lenkt die Dame von e5 und f8 ab.', '37w': 'Der Turm f8 ist gefesselt, und auf g7 und f8 droht Matt.' },
    end: 'Schwarz gab auf. Tal gewann damit den Zweikampf.',
  },
  {
    id: 'fischer-myagmarsuren', group: 'angriff', title: 'Königsindischer Angriff', white: 'Robert James Fischer', black: 'Lchamsürengiin Mjagmarsuren', place: 'Sousse', year: 1967, hero: 'w', from: 16,
    about: 'Beide Seiten stürmen auf ihrem Flügel. Fischer sammelt Figuren am Königsflügel und findet am Ende ein Matt mit Damenopfer.',
    moves: 'e4 e6 d3 d5 Nd2 Nf6 g3 c5 Bg2 Nc6 Ngf3 Be7 O-O O-O e5 Nd7 Re1 b5 Nf1 b4 h4 a5 Bf4 a4 a3 bxa3 bxa3 Na5 Ne3 Ba6 Bh3 d4 Nf1 Nb6 Ng5 Nd5 Bd2 Bxg5 Bxg5 Qd7 Qh5 Rfc8 Nd2 Nc3 Bf6 Qe8 Ne4 g6 Qg5 Nxe4 Rxe4 c4 h5 cxd3 Rh4 Ra7 Bg2 dxc2 Qh6 Qf8 Qxh7+',
    notes: { '16w': 'Der Läufer schaut auf e6 und macht das Feld für später frei.', '18w': 'Der Springer lädt zum Tausch ein. Danach fehlt Schwarz der Läufer für die schwarzen Felder.', '21w': 'Die Dame steht neben dem König, dem niemand zu Hilfe kommt.', '23w': 'Nimmt Schwarz den Läufer, steht nach exf6 der Bauer neben dem König und auf g7 droht Matt.', '27w': 'Der h-Bauer reißt die Stellung auf.', '29w': 'Ein ruhiger Zug mitten im Angriff. Vom Feld g2 aus erreicht der Läufer am Ende e4.', '31w': 'Das Damenopfer: Kxh7 hxg6+ Kxg6 Be4 ist matt.' },
    end: 'Schwarz gab auf. Der freie Bauer auf c2 kam einen Zug zu spät.',
  },
  {
    id: 'fischer-spasski', group: 'strategie', title: 'Die sechste Partie', white: 'Robert James Fischer', black: 'Boris Spasski', place: 'Reykjavík, Weltmeisterschaft', year: 1972, hero: 'w', from: 14,
    about: 'Fischer spielt überraschend das Damengambit. Druck gegen die hängenden Bauern geht über in einen Angriff auf den König. Am Ende applaudierte auch Spasski.',
    moves: 'c4 e6 Nf3 d5 d4 Nf6 Nc3 Be7 Bg5 O-O e3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5 Rc1 Be6 Qa4 c5 Qa3 Rc8 Bb5 a6 dxc5 bxc5 O-O Ra7 Be2 Nd7 Nd4 Qf8 Nxe6 fxe6 e4 d4 f4 Qe7 e5 Rb8 Bc4 Kh8 Qh3 Nf8 b3 a5 f5 exf5 Rxf5 Nh7 Rcf1 Qd8 Qg3 Re7 h4 Rbb7 e6 Rbc7 Qe5 Qe8 a4 Qd8 R1f2 Qe8 R2f3 Qd8 Bd3 Qe8 Qe4 Nf6 Rxf6 gxf6 Rxf6 Kg8 Bc4 Kh8 Qf4',
    notes: { '14w': 'Der Läufer stört die schwarze Entwicklung und provoziert a6.', '18w': 'Der Springer nutzt die Fesselung des Bauern c5 an die Dame.', '20w': 'Weiß greift die Mitte an. Nach d4 sind die schwarzen Bauern fest und die weißen Felder frei.', '23w': 'Der Läufer hat nun die beste Diagonale auf dem Brett.', '26w': 'Weiß öffnet die f-Linie.', '31w': 'Der Freibauer e6 bindet alle schwarzen Figuren.', '33w': 'Fischer wartet und verbessert jede Figur, bevor er zuschlägt.', '37w': 'Dame und Läufer zielen auf h7.', '38w': 'Das Qualitätsopfer reißt den Königsflügel auf.' },
    end: 'Schwarz gab auf. Gegen die Drohungen auf der f-Linie und gegen h6 gibt es keine Verteidigung.',
  },
  {
    id: 'karpow-kasparow', group: 'strategie', title: 'Der Springer auf d3', white: 'Anatoli Karpow', black: 'Garri Kasparow', place: 'Moskau, Weltmeisterschaft', year: 1985, hero: 'b', from: 10,
    about: 'Kasparow opfert einen Bauern und bekommt einen Springer auf d3, der die weiße Stellung lähmt. Die 16. Partie des Titelkampfs.',
    moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nb5 d6 c4 Nf6 N1c3 a6 Na3 d5 cxd5 exd5 exd5 Nb4 Be2 Bc5 O-O O-O Bf3 Bf5 Bg5 Re8 Qd2 b5 Rad1 Nd3 Nab1 h6 Bh4 b4 Na4 Bd6 Bg3 Rc8 b3 g5 Bxd6 Qxd6 g3 Nd7 Bg2 Qf6 a3 a5 axb4 axb4 Qa2 Bg6 d6 g4 Qd2 Kg7 f3 Qxd6 fxg4 Qd4+ Kh1 Nf6 Rf4 Ne4 Qxd3 Nf2+ Rxf2 Bxd3 Rfd2 Qe3 Rxd3 Rc1 Nb2 Qf2 Nd2 Rxd1+ Nxd1 Re1+',
    notes: { '11b': 'Schwarz holt den Bauern d5 nicht zurück, sondern entwickelt sich schnell.', '13b': 'Der Läufer kontrolliert d3 und bereitet dieses Feld für den Springer vor.', '16b': 'Der Springer steht im weißen Lager und nimmt Türmen, Dame und Springern die Felder.', '18b': 'Der letzte brauchbare weiße Springer muss an den Rand.', '21b': 'Der Bauer nimmt dem weißen Läufer die Felder f4 und h4.', '28b': 'Der Bauer engt den weißen Königsflügel ein und erschwert den Zug f3.', '33b': 'Springer und Dame dringen gemeinsam ein.', '34b': 'Weiß gibt die Dame, um den Springer loszuwerden. Es reicht nicht.', '40b': 'Die weißen Figuren auf der Grundreihe verteidigen sich nicht mehr gegenseitig.' },
    end: 'Weiß gab auf. Der Springer auf d3 stand 18 Züge lang dort.',
  },
  {
    id: 'kasparow-topalow', group: 'opfer', title: 'Die Königsjagd', white: 'Garri Kasparow', black: 'Wesselin Topalow', place: 'Wijk aan Zee', year: 1999, hero: 'w', from: 20,
    about: 'Zwei Turmopfer treiben den schwarzen König von a7 bis nach e1. Kaum eine Partie der neueren Zeit wurde so oft nachgespielt.',
    moves: 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7 Bh6 Bxh6 Qxh6 Bb7 a3 e5 O-O-O Qe7 Kb1 a6 Nc1 O-O-O Nb3 exd4 Rxd4 c5 Rd1 Nb6 g3 Kb8 Na5 Ba8 Bh3 d5 Qf4+ Ka7 Rhe1 d4 Nd5 Nbxd5 exd5 Qd6 Rxd4 cxd4 Re7+ Kb6 Qxd4+ Kxa5 b4+ Ka4 Qc3 Qxd5 Ra7 Bb7 Rxb7 Qc4 Qxf6 Kxa3 Qxa6+ Kxb4 c3+ Kxc3 Qa1+ Kd2 Qb2+ Kd1 Bf1 Rd2 Rd7 Rxd7 Bxc4 bxc4 Qxh8 Rd3 Qa8 c3 Qa4+ Ke1 f4 f5 Kc1 Rd2 Qa7',
    notes: { '22w': 'Der Springer öffnet die e-Linie für den Turm.', '24w': 'Der erste Turm. Nimmt Schwarz nicht, bleibt die Stellung spielbar. Topalow nimmt.', '25w': 'Der zweite Turm darf nicht geschlagen werden, sonst folgt Qxd4+ mit Mattangriff.', '27w': 'Der König wird aus seiner Stellung gezogen.', '28w': 'Ein stiller Zug. Es droht Matt auf b3.', '33w': 'Noch ein Bauer, damit die Dame mit Schach auf a1 erscheint.', '36w': 'Der Läufer greift ein und bedroht die Dame. Nimmt sie ihn, entscheidet der Angriff auf den König.', '37w': 'Der Turm lenkt den Verteidiger ab, danach gewinnt Weiß Dame und Turm.' },
    end: 'Der König hat das ganze Brett überquert. Schwarz gab auf.',
  },
]
/** Halbzug zu einem Schlüssel wie "12b". */
export const plyOf = (key: string) => (parseInt(key) - 1) * 2 + (key.endsWith('b') ? 1 : 0)
export const keyOf = (ply: number) => `${(ply >> 1) + 1}${ply % 2 ? 'b' : 'w'}`
export const resultOf = (g: MasterGame) => (g.hero === 'w' ? '1-0' : '0-1')
