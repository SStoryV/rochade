"""Flache Figurensätze mit Materialoberfläche. Umrisse aus umrisse.py, Licht und Glanz werden je Teil aus dem Abstand zum
Rand gerechnet: Kante gerundet, Fläche eben. Kein 3D-Modell, die Figuren bleiben klare Zeichen.

Aufruf: python flach.py <zielordner> [satz …]     Braucht numpy, scipy und Pillow.
"""
import os
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from umrisse import MARKS, PIECES, mask

SIZE, OUT = 960, 320
U = SIZE / 100
YY, XX = np.mgrid[:SIZE, :SIZE].astype(np.float32) / U
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
blur = lambda a, u: nd.gaussian_filter(a, u * U)
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def ramp(stops, v):
    """Farbverlauf: Helligkeit 0 bis 1 wird zu einer Farbe der Rampe."""
    p = [s[0] for s in stops]; c = np.array([rgb(s[1]) for s in stops]); return np.stack([np.interp(v, p, c[:, i]) for i in range(3)], -1)


def normals(m, width, soft=.35, barrel=0.):
    """Flächenrichtung eines Teils. width: Breite der gerundeten Kante, barrel: leichte Wölbung über die ganze Breite."""
    d = nd.distance_transform_edt(m > .5).astype(np.float32) / U; t = np.clip(d / width, 0, 1); h = width * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)); h = blur(h, soft)
    gy, gx = np.gradient(h * U); nx, ny = -gx, -gy
    if barrel:
        xs = np.where(m.max(0) > .5)[0]; a, b = xs[0] / U, xs[-1] / U; nx = nx + barrel * np.clip((XX - (a + b) / 2) / max(1, (b - a) / 2), -1, 1)
    n = np.stack([nx, ny, np.ones_like(nx)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True), d


def metal(n, d, grain):
    """Spiegelung einer Werkstatt: großes Fenster links oben, schmales Licht rechts, dunkler Boden."""
    rx, ry = 2 * n[..., 2] * n[..., 0], 2 * n[..., 2] * n[..., 1]
    v = .47 + .1 * smooth(.5, -.6, ry) - .13 * smooth(.1, .8, ry) - .1 * smooth(.25, .75, rx)
    v += .42 * smooth(.34, .02, np.hypot(rx + .5, ry + .62)) + .26 * smooth(.75, .98, -(rx * .62 + ry * .78)); v += .2 * np.exp(-((rx - .64) / .09) ** 2) * smooth(.75, -.2, ry)
    v += .2 * np.exp(-((rx + .3) / .13) ** 2) - .1 * np.exp(-((rx + .02) / .1) ** 2) + .09 * np.exp(-((rx - .24) / .09) ** 2)
    v -= .24 * smooth(.55, .98, rx * .55 + ry * .84)
    return v + grain * (.4 + .6 * np.clip(d / 3, 0, 1))


def brushed(amount, seed=7):
    g = np.random.default_rng(seed).normal(size=(SIZE, SIZE)).astype(np.float32); g = nd.gaussian_filter(g, (.9, SIZE / 26)); return g / g.std() * amount


def geometry(kind):
    """Alles, was nur von der Form abhängt. Gilt für jeden Satz und wird je Figur einmal gerechnet."""
    ms = [mask(p, SIZE) for p in PIECES[kind]]; whole = np.max(ms, 0); far = lambda m: nd.distance_transform_edt(m < .5).astype(np.float32) / U
    parts = [dict(m=m, far=far(m), fall=np.roll(blur(m, .9), round(.8 * U), 0) * (1 - m), **dict(zip(('n', 'd'), normals(m, 3.1, .32, .3)))) for m in ms]
    return dict(kind=kind, parts=parts, whole=whole, far=far(whole), drop=np.roll(blur(whole, 1.3), round(1.5 * U), 0))


class Layer:
    """Bild mit Deckkraft, auf das Farben gelegt werden."""
    def __init__(self): self.c = np.zeros((SIZE, SIZE, 3), np.float32); self.a = np.zeros((SIZE, SIZE, 1), np.float32)
    def over(self, c, a):
        a = np.asarray(a, np.float32)[..., None]; o = a + self.a * (1 - a); self.c = np.where(o > 1e-4, (c * a + self.c * self.a * (1 - a)) / np.maximum(o, 1e-4), self.c); self.a = o
    def save(self, f):
        q = np.concatenate([self.c * self.a, self.a], -1); r = np.stack([np.asarray(Image.fromarray(q[..., i]).resize((OUT, OUT), Image.LANCZOS)) for i in range(4)], -1); r[..., :3] = np.where(r[..., 3:] > 1e-3, r[..., :3] / np.maximum(r[..., 3:], 1e-3), 0)
        Image.fromarray((r.clip(0, 1) * 255 + .5).astype('uint8'), 'RGBA').save(f, quality=90, alpha_quality=95, method=6)


edge = lambda far, u: smooth(u + .09, u - .09, far)


def draw(g, paint, stroke, line=1.05, inner=.62, shadow=.36, deep=.3, dark=None, light=None):
    """Teile von hinten nach vorn legen. paint(teil, nummer) liefert Farbe und Deckkraft."""
    l = Layer(); l.over(np.zeros(3), g['drop'] * shadow); l.over(rgb(stroke), edge(g['far'], line))
    for i, p in enumerate(g['parts']):
        l.over(rgb(stroke), edge(p['far'], inner) * (g['whole'] > .5) * .92); l.over(np.zeros(3), p['fall'] * deep * g['whole']); c, a = paint(p, i); l.over(c, p['m'] * a)
    for x, y, a, b, r in MARKS.get(g['kind'], []):
        t = np.radians(r); u = ((XX - x) * np.cos(t) + (YY - y) * np.sin(t)) / a; v = (-(XX - x) * np.sin(t) + (YY - y) * np.cos(t)) / b
        if light: l.over(rgb(light), smooth(1.42, 1.3, np.hypot(u - .1 / a, v - .55 / b)) * .75)
        l.over(rgb(dark or stroke), smooth(1.06, .94, np.hypot(u, v)))
    return l


def metallic(stops, stroke, light, grain=.018):
    return lambda g: draw(g, lambda p, i: (ramp(stops, np.clip(metal(p['n'], p['d'], GRAIN * grain), 0, 1)), 1), stroke, light=light)


def lit(n):
    """Mattes Licht von links oben mit einer weichen Kante."""
    k = np.array([-.46, -.62, .64], np.float32); return np.clip(n @ (k / np.linalg.norm(k)), 0, 1)


def wood(stops, stroke, light, gloss):
    """Furnier: Jahresringe laufen senkrecht, jedes Teil ist aus einem anderen Stück geschnitten."""
    def make(g):
        def paint(p, i):
            x = XX + 17 * i + 2.6 * WAVE + 1.1 * np.sin(YY / 13 + i * 2); ring = .5 + .5 * np.sin(x * 1.15 + 2.2 * np.sin(x * .31 + i)); v = np.clip(.5 + .33 * (ring ** 1.7 - .42) + .1 * FIBRE, 0, 1)
            s = lit(p['n']); c = ramp(stops, v) * (.5 + .74 * s)[..., None]; return np.clip(c + gloss * smooth(.86, 1, s)[..., None] * .5, 0, 1), 1
        return draw(g, paint, stroke, light=light)
    return make


def glass(stops, stroke, light, body, tint, lift=0.):
    """Durchscheinend: in der Mitte klar, am Rand dichter, mit hartem Glanz."""
    def make(g):
        def paint(p, i):
            v = np.clip(metal(p['n'], p['d'], 0) + lift, 0, 1); shine = smooth(.74, .98, v); rim = np.exp(-p['d'] / 1.5); ray = .16 * smooth(5, 0, np.abs((XX + YY * .8 + 9 * i) % 46 - 23)); return ramp(stops, np.clip(v + ray, 0, 1)), np.clip(body + tint * rim + shine * .5 + ray, 0, 1)
        return draw(g, paint, stroke, line=.9, inner=.45, shadow=.2, deep=.14, light=light)
    return make


def neon(fill, tube, glow):
    """Leuchtröhre auf dunklem oder hellem Kern."""
    def make(g):
        l = Layer(); l.over(np.zeros(3), g['drop'] * .3); halo = np.exp(-g['far'] / 2.1) * (1 - g['whole']); l.over(rgb(glow), np.clip(halo * .85, 0, 1))
        for i, p in enumerate(g['parts']):
            if i: l.over(rgb(fill), edge(p['far'], .5) * (g['whole'] > .5))
            l.over(rgb(fill), p['m']); d = p['d']; l.over(rgb(glow), p['m'] * np.exp(-((d - 1.3) / 1.7) ** 2) * .62); l.over(rgb(tube), p['m'] * smooth(.35, .75, d) * smooth(2.15, 1.65, d))
        for x, y, a, b, r in MARKS.get(g['kind'], []): t = np.radians(r); q = np.hypot(((XX - x) * np.cos(t) + (YY - y) * np.sin(t)) / a, (-(XX - x) * np.sin(t) + (YY - y) * np.cos(t)) / b); l.over(rgb(glow), smooth(1.7, .9, q) * .5); l.over(rgb(tube), smooth(1.06, .94, q))
        return l
    return make


GRAIN, _w = brushed(1), np.random.default_rng(3).normal(size=(2, SIZE, SIZE)).astype(np.float32)
WAVE, FIBRE = nd.gaussian_filter(_w[0], (SIZE / 5, SIZE / 24)), nd.gaussian_filter(_w[1], (SIZE / 20, 1.1)); WAVE /= WAVE.std(); FIBRE /= FIBRE.std()
SETS = {
    'metall': (metallic([(0, '#39434c'), (.25, '#8a96a0'), (.5, '#cdd6dc'), (.7, '#f1f5f7'), (1, '#ffffff')], '#1d242a', '#ffffff'), metallic([(0, '#050608'), (.28, '#1b2026'), (.5, '#383f47'), (.72, '#6d7782'), (1, '#e4ebf1')], '#07090b', '#8f9ba6')),
    'gold': (metallic([(0, '#6b3f06'), (.25, '#b27817'), (.5, '#e3ac3d'), (.72, '#fbe28d'), (1, '#fffdf0')], '#3d2404', '#fff3c4', .014), metallic([(0, '#0a0503'), (.28, '#25160f'), (.5, '#422a20'), (.72, '#8a5c43'), (1, '#ffdcb5')], '#0b0604', '#c08a5c', .014)),
    'rosegold': (metallic([(0, '#7a4a42'), (.25, '#c08d80'), (.5, '#eec3b4'), (.72, '#fce6dc'), (1, '#ffffff')], '#4a2a25', '#fff6f2', .014), metallic([(0, '#0b0610'), (.28, '#271a33'), (.5, '#443154'), (.72, '#84689a'), (1, '#f1e2ff')], '#0c0711', '#a98cc0', .014)),
    'furnier': (wood([(0, '#d29f62'), (.5, '#efcb95'), (1, '#fae6c0')], '#5a371a', '#fff0d2', .34), wood([(0, '#24120a'), (.5, '#4b291a'), (1, '#754731')], '#170b05', '#a8744f', .26)),
    'glas': (glass([(0, '#6f97ae'), (.35, '#bfdbe9'), (.6, '#eaf6fc'), (1, '#ffffff')], '#3f6175', '#ffffff', .6, .38, .08), glass([(0, '#010304'), (.35, '#0c161c'), (.6, '#223540'), (.8, '#7d9aa9'), (1, '#f4fbff')], '#04080a', '#87a8b8', .74, .24)),
    'neon': (neon('#f3fdff', '#0bb4d6', '#19d5f5'), neon('#150a1d', '#ff8fd0', '#ff2fa0')),
}


def work(job):
    kind, target, names = job; g = geometry(kind)
    for name in names:
        for c, make in zip('wb', SETS[name]): make(g).save(f'{target}/{name}/{c}{kind}.webp')


if __name__ == '__main__':
    from multiprocessing import Pool
    names = sys.argv[2:] or list(SETS)
    for n in names: os.makedirs(f'{sys.argv[1]}/{n}', exist_ok=True)
    with Pool(3) as p: p.map(work, [(k, sys.argv[1], names) for k in 'KQNRBP'], 1)
    print(', '.join(names))
