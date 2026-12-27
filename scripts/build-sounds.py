"""Baut public/sounds/holz.wav und src/sound/takes.json aus den Aufnahmen in scripts/klang. Braucht ffmpeg und numpy.
Herkunft und Lizenzen stehen in scripts/klang/HERKUNFT.md. Hier wird nur geschnitten, gemischt und gepegelt, nichts künstlich erzeugt."""
import json, os, subprocess, wave
import numpy as np

R = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{ROOT}/scripts/klang/{name}', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)

def highpass(x, f):
    """Nimmt Rumpeln und Gleichanteil weg, ohne den Holzkörper zu berühren."""
    n = len(x) + R; s = np.fft.rfft(x, n); w = np.fft.rfftfreq(n, 1 / R); return np.fft.irfft(s * (w ** 4 / (w ** 4 + f ** 4)), n)[:len(x)]

def speed(x, k):
    """Schwerere (k < 1) oder leichtere Figur: dieselbe Aufnahme etwas langsamer oder schneller."""
    if k == 1: return x
    n = int(len(x) / k); s = np.fft.rfft(x); m = np.zeros(n // 2 + 1, complex); c = min(len(s), len(m)); m[:c] = s[:c]; return np.fft.irfft(m, n) * n / len(x)

def trim(x, length, lead=0.0015, floor=0.06, fade=0.045):
    """Beginnt direkt vor dem Anschlag und klingt weich aus, damit weder Verzögerung noch Knacken entsteht."""
    first = int(np.argmax(np.abs(x) > np.abs(x).max() * floor)); a = max(0, first - int(lead * R)); y = x[a:a + int(length * R)].copy()
    i = min(int(0.0008 * R), len(y)); y[:i] *= np.linspace(0, 1, i); f = min(int(fade * R), len(y)); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; return y

def short(x):
    """Klingt schneller aus, wie ein mit der Hand gedämpfter Holzstab."""
    return x * np.exp(-np.arange(len(x)) / R / 0.2)

def tame(x, top=0.89):
    """Fängt nur die einzelne Spitze des Anschlags weich ab, höchstens 3 dB. Der Klang selbst bleibt unverändert."""
    w = int(0.0015 * R); env = np.array([np.abs(x[max(0, i - w):i + w]).max() for i in range(len(x))]); g = np.minimum(1, top / np.maximum(env, 1e-9)); k = np.hanning(2 * w + 1); return (x * np.convolve(np.pad(g, w, mode='edge'), k / k.sum(), 'valid')).clip(-0.93, 0.93)

def unit(x):
    return x / np.abs(x).max()

def mix(*parts):
    """(Aufnahme, Lautstärke, Beginn in Sekunden)"""
    n = max(int(t * R) + len(x) for x, _, t in parts); out = np.zeros(n)
    for x, g, t in parts: i = int(t * R); out[i:i + len(x)] += x * g
    return out

def loud(x):
    """Lautester 40-ms-Abschnitt in Dezibel: So laut wirkt ein kurzer Schlag."""
    w = int(0.04 * R); return 10 * np.log10(np.convolve(x ** 2, np.ones(w) / w).max() + 1e-12)

SPRITE = highpass(load('schachfiguren.mp3'), 55)
cut = lambda a, b: SPRITE[int(a * R):int(b * R)]
SET = [unit(trim(cut(a, b), 0.19)) for a, b in ((4.5, 4.8), (4.95, 5.25), (5.4, 5.7), (5.85, 6.15), (7.65, 7.86), (7.87, 8.12))]
SET += [unit(trim(cut(a, b), 0.17, 0.001, 0.3)) for a, b in ((6.395, 6.62), (6.86, 7.08), (7.31, 7.52))]
DOUBLE = [unit(trim(cut(a, b), 0.27)) for a, b in ((6.3, 6.65), (6.75, 7.1), (7.2, 7.55))]
TOUCH, SLIDE = unit(trim(highpass(load('beruehren.flac'), 55), 0.12)), unit(trim(highpass(load('gleiten.flac'), 90), 0.17, fade=0.1))
BAR = {n: unit(short(trim(load(f'marimba-{n}.mp3'), 0.75, fade=0.4))) for n in ('E3', 'A3', 'C4', 'E4', 'G4', 'A4', 'C5', 'E5', 'G5')}
a, b, c, d, e, f, g, h, i = SET

# Ereignis: Zielpegel in Dezibel und die Fassungen
KINDS = {
    'move': (-21, SET),
    'lift': (-31, [TOUCH, speed(TOUCH, 1.12), mix((SLIDE, .5, 0), (TOUCH, .6, .03))]),
    'capture': (-18.8, [*DOUBLE, mix((speed(g, 1.1), .5, 0), (speed(a, .93), 1, .075)), mix((speed(e, 1.08), .55, 0), (speed(d, .92), 1, .085)), mix((speed(h, 1.06), .5, 0), (speed(b, .94), 1, .066))]),
    'castle': (-20, [mix((a, .9, 0), (SLIDE, .07, .07), (e, .85, .215)), mix((d, .9, 0), (SLIDE, .06, .075), (f, .9, .23)), mix((b, .85, 0), (SLIDE, .07, .06), (c, .9, .205))]),
    'check': (-19.8, [mix((x, 1, 0), (BAR['A4'], .09, .05), (BAR['E5'], .04, .06)) for x in (speed(a, .95), speed(d, .95), speed(b, .96))]),
    'mate': (-18.5, [mix((speed(a, .88), 1, 0), (speed(d, .8), .5, .34), (speed(c, .84), .3, .47), (speed(f, .88), .17, .555), (speed(e, .9), .1, .61), (BAR['A3'], .11, .06), (BAR['E3'], .12, .36))]),
    'promote': (-20, [mix((a, .8, 0), (BAR['G4'], .12, .1), (BAR['C5'], .12, .22))]),
    'start': (-21.5, [mix((c, .5, 0), (e, .7, .14), (d, .55, .24), (a, .9, .43))]),
    'win': (-21, [mix((BAR['C4'], .8, 0), (BAR['E4'], .8, .13), (BAR['G4'], .8, .26), (BAR['C5'], 1, .41))]),
    'lose': (-22, [mix((BAR['A3'], .9, 0), (BAR['E3'], 1, .28))]),
    'end': (-22, [mix((BAR['G4'], .8, 0), (BAR['C4'], .9, .22))]),
    'low': (-22, [mix((speed(e, 1.25), .8, 0), (speed(f, 1.25), 1, .16))]),
    'good': (-22.5, [mix((BAR['E4'], .8, 0), (BAR['A4'], 1, .11))]),
    'bad': (-22, [mix((speed(c, .72), 1, 0), (speed(f, .68), .8, .13))]),
    'grossartig': (-22, [mix((BAR['C5'], .8, 0), (BAR['G5'], .9, .12))]),
    'brillant': (-21.5, [mix((BAR['G4'], .7, 0), (BAR['C5'], .75, .1), (BAR['E5'], .8, .2), (BAR['G5'], .9, .31))]),
    'tap': (-34, [speed(TOUCH, 1.25), speed(TOUCH, 1.35)]),
}

parts, index, at = [], {}, 0
for k, (level, takes) in KINDS.items():
    index[k] = []
    for x in takes:
        y = x * 10 ** ((level - loud(x)) / 20); top = np.abs(y).max()
        if top > 1.257: raise SystemExit(f'{k}: Spitze {top:.2f} zu hoch, Pegel senken')
        if top > 0.89: y = tame(y)
        index[k].append([at, len(y)]); parts += [y, np.zeros(441)]; at += len(y) + 441
pcm = np.round(np.concatenate(parts) * 32767 + np.random.default_rng(1).triangular(-1, 0, 1, at) * (np.abs(np.concatenate(parts)) > 0)).clip(-32768, 32767).astype('<i2')
with wave.open(f'{ROOT}/public/sounds/holz.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes(pcm.tobytes())
with open(f'{ROOT}/src/sound/takes.json', 'w') as o: json.dump({'rate': R, 'total': at, 'takes': index}, o)
print(f'{sum(map(len, index.values()))} Fassungen, {at / R:.1f} s, {len(pcm) * 2 // 1024} KB')
