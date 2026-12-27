#!/usr/bin/python3
"""Prüft die iPhone-Fassung in WebKitGTK mit dauerhaftem Speicher: abgebrochener Download, Start ohne Server, harter Abbruch mitten in der Partie.
WebKit ist die Technik von Safari, aber kein Safari und kein iPhone. Braucht python3-gi, gir1.2-webkit2-4.1 und xvfb.
Aufruf: python3 e2e/webkit_neustart.py"""
import json, os, shutil, subprocess, sys, tempfile, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HELP = '''const z=(m)=>new Promise(r=>setTimeout(r,m)),until=async(f,w,ms=20000)=>{for(const t=Date.now();Date.now()-t<ms;){const x=await f();if(x)return x;await z(60)}throw new Error('Zeitüberschreitung: '+w)},
tap=async(s,t)=>{(await until(()=>[...document.querySelectorAll(s)].find(x=>x.textContent.includes(t)&&x.offsetParent),t)).click();await z(150)},text=(t)=>document.body.innerText.includes(t),
sq=(s)=>{const b=document.querySelector('.board').getBoundingClientRect(),q=b.width/8,x=b.x+(s.charCodeAt(0)-96.5)*q,y=b.y+(8.5-+s[1])*q,e=document.elementFromPoint(x,y);for(const k of['pointerdown','pointerup'])e.dispatchEvent(new PointerEvent(k,{bubbles:true,clientX:x,clientY:y,pointerId:1,isPrimary:true,button:0,buttons:k==='pointerdown'?1:0}))},fen=()=>document.querySelector('.board')?.dataset.fen;
'''

def view(url, data, code):
    """Kindprozess: ein Fenster mit festem Datenordner führt das Skript aus und bleibt offen, bis es beendet wird."""
    import gi
    gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
    from gi.repository import Gtk, WebKit2
    v = WebKit2.WebView.new_with_context(WebKit2.WebContext.new_with_website_data_manager(WebKit2.WebsiteDataManager(base_data_directory=data + '/d', base_cache_directory=data + '/c')))
    w = Gtk.Window(); w.set_default_size(390, 760); w.add(v); w.show_all(); v.load_uri(url); state = {'on': False}
    def got(o, r):
        try: print('ERGEBNIS ' + o.call_async_javascript_function_finish(r).to_string(), flush=True)
        except Exception as e: print('FEHLER ' + str(e).split('\n')[0], flush=True)
    def load(o, e):
        if e == WebKit2.LoadEvent.FINISHED and not state['on']: state['on'] = True; v.call_async_javascript_function(HELP + code, -1, None, None, None, None, got)
    v.connect('load-changed', load); Gtk.main()

if len(sys.argv) > 3: view(*sys.argv[1:4]); sys.exit()

root, cut, hits = Path(__file__).resolve().parent.parent / 'dist-iphone', [True], []
class H(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2'}
    def do_GET(self):
        self.path = self.path.replace('/rochade/', '/', 1); hits.append(self.path)
        self.send_error(503) if cut[0] and 'puzzles.json' in self.path else super().do_GET()
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(('127.0.0.1', 0), partial(H, directory=str(root))); threading.Thread(target=srv.serve_forever, daemon=True).start()
url, data = f'http://127.0.0.1:{srv.server_port}/rochade/', tempfile.mkdtemp()
disp = f':{90 + os.getpid() % 9}'; x = subprocess.Popen(['Xvfb', disp, '-screen', '0', '800x900x24'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
env = {**os.environ, 'DISPLAY': disp, 'WEBKIT_DISABLE_COMPOSITING_MODE': '1', 'WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS': '1'}
def run(code):
    """Startet das Programm neu und bricht es nach dem Ergebnis hart ab, ohne jedes Ereignis zum Beenden."""
    p = subprocess.Popen([sys.executable, __file__, url, data, code], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, env=env, start_new_session=True); t = threading.Timer(60, lambda: os.killpg(p.pid, 9)); t.start()
    try:
        for l in p.stdout:
            if l.startswith('FEHLER'): raise SystemExit(l.strip())
            if l.startswith('ERGEBNIS '): return l[9:].strip()
        raise SystemExit('FEHLER Fenster beendet')
    finally: t.cancel(); os.killpg(p.pid, 9) if p.poll() is None else None; p.wait()
STATE = "await tap('.tabs a','Mehr');await tap('main a','Einstellungen');return await until(()=>({'Offline bereit':'bereit','Offline noch nicht bereit':'fehlt'})[document.querySelector('p.lead[role=status]')?.textContent.trim()]||'','Offline-Anzeige',40000)"
code = 1
try:
    assert run(STATE) == 'fehlt', 'unvollständiger Download gilt als bereit'
    cut[0] = False; hits.clear(); assert run(STATE) == 'bereit', 'zweiter Anlauf'
    again = [h for h in hits if 'wasm' in h or 'explorer' in h]; assert not again and any('puzzles' in h for h in hits), f'schon Geladenes kam noch einmal: {again}'
    print('ok     webkit: abgebrochener Download geht dort weiter, wo er war')
    srv.shutdown(); srv.server_close()
    f = run("await tap('.tabs a','Spielen');await tap('.botgrid button','Mika');await tap('.seg button','Weiß');await tap('button','Partie starten');await until(fen,'Brett');document.querySelector('main').scrollTo(0,0);await z(200);sq('e2');await z(80);sq('e4');const r=await until(()=>/ w .* 2$/.test(fen())&&fen(),'Gegenzug',30000);await z(1000);return r")
    g = run("await tap('button','Weiterspielen');await until(fen,'Brett');return fen()"); assert f == g, f'nach hartem Abbruch: {g} statt {f}'
    assert run(STATE) == 'bereit', 'offline nach Neustart'
    print('ok     webkit: Start ohne Server, harter Abbruch mitten in der Partie, Stand vollständig'); code = 0
except (AssertionError, SystemExit) as e: print('FEHLER', e)
finally: x.terminate(); shutil.rmtree(data, ignore_errors=True)
sys.exit(code)
