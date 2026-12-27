# Herkunft der Klänge

`scripts/build-sounds.py` schneidet, mischt und pegelt diese Dateien zu `public/sounds/holz.wav`. Künstlich erzeugt wird dabei nichts.

| Datei | Quelle | Urheber | Lizenz |
|---|---|---|---|
| `schachfiguren.mp3` | https://github.com/shaack/chess-console, `assets/sounds/chess_console_sounds.mp3` | shaack.com | CC BY 4.0 |
| `beruehren.flac`, `gleiten.flac` | npm-Paket `@fastmotion/sfx`, `sounds/foley/foley-wood-touch.flac` und `foley-wood-slide.flac`, aus https://github.com/wyzowl/sfx-kit | Wyzowl | CC0 1.0 |
| `marimba-*.mp3` | https://github.com/gleitz/midi-js-soundfonts, FluidR3_GM, Marimba | Frank Wen (Fluid R3), Umwandlung Benjamin Gleitzman | CC BY 3.0 US |

Aus `schachfiguren.mp3` werden nur die Holzschläge zwischen Sekunde 4,5 und 8,1 benutzt, nicht die Melodien. Das Projekt nennt keine Aufnahmebedingungen. Für echte Schläge spricht die Messung: Alle neun Schläge haben verschiedene Wellenformen und Spektren, und keiner ist eine Kopie eines anderen.

Änderungen: Tiefen unter etwa 55 Hz entfernt, auf den Anschlag geschnitten, weich ausgeblendet, Lautheit angeglichen, teils langsamer oder schneller abgespielt und zu Schlagen, Rochade, Schach und Matt gemischt. Die Marimba klingt kürzer aus.
