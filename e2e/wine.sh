#!/bin/bash
# Startet release/Rochade.exe unter Wine und prüft Auslieferung, Speichern, harten Abbruch und zweiten Start.
# Wine ist kein Windows: Fenster, Edge und SmartScreen lassen sich so nicht prüfen. Aufruf: bash e2e/wine.sh [Wine-Ordner]
cd "$(dirname "$0")/.." || exit 1
P=${1:-$(mktemp -d)}; mkdir -p "$P/home"; A=127.0.0.1:47699; D=:$((60 + $$ % 30)); W=(env -i HOME="$P/home" PATH=/usr/bin:/bin DISPLAY=$D LANG=C.UTF-8 WINEPREFIX="$P/prefix" WINEDEBUG=-all)
Xvfb $D -screen 0 1024x768x24 >/dev/null 2>&1 & X=$!; trap 'kill $X 2>/dev/null; "${W[@]}" wineserver -k 2>/dev/null' EXIT; sleep 1
fail() { echo "FEHLER $1"; exit 1; }
up() { "${W[@]}" wine release/Rochade.exe -no-window -addr $A >/dev/null 2>&1 & for _ in $(seq 200); do [ "$(curl -s http://$A/api/ping)" = rochade ] && return; sleep 0.3; done; fail 'startet nicht'; }
down() { "${W[@]}" wineserver -k; sleep 1; }
"${W[@]}" wineboot -i >/dev/null 2>&1; up
curl -sf http://$A/ | grep -q 'id="root"' || fail Startseite
[ "$(curl -s http://$A/engine/stockfish-19-lite.wasm | sha256sum)" = "$(sha256sum < public/engine/stockfish-19-lite.wasm)" ] || fail 'Stockfish unvollständig'
curl -sI http://$A/engine/stockfish-19-lite.wasm | grep -qi 'application/wasm' || fail 'Dateityp der Engine'
[ "$(curl -s -o /dev/null -w '%{http_code}' http://$A/api/state)" = 403 ] || fail 'fremder Zugriff erlaubt'
for n in 1 2; do curl -sf -X PUT -H 'X-Rochade: 1' -d "{\"v\":1,\"savedAt\":$n}" http://$A/api/state || fail Speichern; done
down; up; [ "$(curl -s -H 'X-Rochade: 1' http://$A/api/state)" = '{"v":1,"savedAt":2}' ] || fail 'Stand nach hartem Abbruch'
F=$(find "$P/prefix" -name fortschritt.json | head -1); case "$F" in */AppData/Roaming/Rochade/*) ;; *) fail "Ort der Datei: $F";; esac
down; echo '{"v":1,"sav' > "$F"; up; curl -s -H 'X-Rochade: 1' http://$A/api/state | grep -q '"savedAt":1' || fail 'Rettung aus der Vorgängerdatei'
down; echo 'ok     wine: Start, Auslieferung, Zugriffsschutz, Speichern unter AppData, harter Abbruch, Rettung einer beschädigten Datei'
