"""Eigene 2D-Umrisse der Schachfiguren auf einer Zeichenfläche von 100 x 100 Einheiten, y nach unten.

Eine Figur ist eine Liste von Teilen, von hinten nach vorn. Ein Teil ist ein geschlossener Umriss. Mit M50 beginnende
Umrisse beschreiben nur die rechte Hälfte und werden an x = 50 gespiegelt. cut: Kerben, die aus dem Teil herausgenommen werden.
"""
import re
import numpy as np
from PIL import Image, ImageDraw


def path(d, n=40):
    """Punkte eines SVG-Pfads mit M, L, H, V, C, Z (auch klein geschrieben)."""
    tok = re.findall(r'[MLHVCZmlhvcz]|-?\d*\.?\d+', d); out = []; p = np.zeros(2); i = 0; k = 'M'
    num = lambda: float(tok[i])
    while i < len(tok):
        if tok[i].isalpha(): k = tok[i]; i += 1
        if k in 'Zz': continue
        rel = p if k.islower() else np.zeros(2); u = k.upper()
        if u in 'ML': p = rel + [float(tok[i]), float(tok[i + 1])]; i += 2; out.append(p); k = {'M': 'L', 'm': 'l'}.get(k, k)
        elif u == 'H': p = np.array([rel[0] + num(), p[1]]); i += 1; out.append(p)
        elif u == 'V': p = np.array([p[0], rel[1] + num()]); i += 1; out.append(p)
        else:
            a, b, c = (rel + [float(tok[i + j]), float(tok[i + j + 1])] for j in (0, 2, 4)); i += 6
            t = np.linspace(0, 1, n)[1:, None]; out.extend((1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3 * c); p = c
    return np.array(out)


def outline(d):
    q = path(d)
    return np.vstack([q, (q * [-1, 1] + [100, 0])[::-1]]) if d.startswith('M50 ') else q


def ball(x, y, r):
    a = np.linspace(0, 2 * np.pi, 120, endpoint=False); return np.stack([x + r * np.cos(a), y + r * np.sin(a)], 1)


def mirror(q): return q * [-1, 1] + [100, 0]


FOOT = ['M50 71.5H64.5C69 71.5 72.500 75 73 81H50', 'M50 79.5H75C78.200 79.500 80 81.400 80 84V86.800C80 89.400 78.400 91 75.800 91H50']
SMALL = ['M50 74H61.500C65.500 74 68.500 77.500 69 82.500H50', 'M50 81H70.500C73.500 81 75 82.700 75 85V87.200C75 89.600 73.500 91 71 91H50']
BAND = ['M50 64H64C64.300 67.500 65 70 67 73H50', 'M50 59.500H70.500C73.700 59.500 75.300 61.200 75.300 63.300C75.300 65.500 73.700 67.200 70.500 67.200H50']

# Pferdekopf nach links. Die Mähne liegt als eigenes Teil darüber.
HEAD = 'M30.500 74.500C30.500 65 35.500 58.500 43 53.500C48 50.200 51 47.300 51.500 42.500C46.500 47 41 47.800 36 48.800C32 49.700 30.800 52.500 28 55.200C24.800 58.200 19.800 57.600 16.500 54.300C12.800 50.600 12.300 46.200 15 41.800C18.400 36.300 22.300 32.800 23.900 27C25.300 21.900 29 18.900 33.800 16.600L34.600 8C34.800 6.400 36.600 5.800 37.700 7L44.300 14C63.500 14.300 79.500 29.500 80.500 52C80.900 61 77.500 68.500 71.500 74.500Z'
MANE = 'M41 15.800L44.300 14C63.500 14.300 79.500 29.500 80.500 52C80.900 61 77.500 68.500 71.500 74.500H60.500C66 66 67.500 57 65.500 48.500C62.700 38 55.500 29.700 45.500 25.500C44 21.500 42.500 18.500 41 15.800Z'

PIECES = {
    'P': [*[dict(d=x) for x in ['M50 46H56.500C57 58 59.500 67 65.500 76H50', *SMALL, 'M50 42.800H60.500C65 42.800 66.800 44.700 66.800 46.800C66.800 49 65 50.900 60.500 50.900H50']], dict(q=ball(50, 30.500, 14))],
    'R': [dict(d='M50 39H63.500C63.500 52 65 64 68.500 73H50'), *[dict(d=x) for x in FOOT], dict(d='M50 13.500H55.600C56.700 13.500 57.400 14.200 57.400 15.300V21.500H63.600V15.300C63.600 14.200 64.300 13.500 65.400 13.500H75.800C77.200 13.500 78 14.400 77.900 15.700L77 28C76.600 33.500 73 37 67.500 37H50'), dict(d='M50 35.500H67.500C70.700 35.500 72.300 37.200 72.300 39.200C72.300 41.300 70.700 43 67.500 43H50')],
    'B': [dict(d='M50 57H58C58.500 64 61.500 69.500 67 73H50'), *[dict(d=x) for x in FOOT], dict(d='M50 15.500C58.500 21.500 69 32.500 69 44C69 50 66 54.500 62 57.500H50', cut=[('M53.800 43.500L69.500 20', 2.300)]), dict(q=ball(50, 12, 5.600)), dict(d='M50 54.500H63.500C67.500 54.500 69.500 56.400 69.500 58.700C69.500 61 67.500 63 63.500 63H50')],
    'N': [dict(d=HEAD, cut=[('M14 50C18 51 21.500 50.500 25 48.500', 1), ('M43 27.500C49.500 31.500 50.500 38 45.500 43', 1)]), dict(d=MANE, cut=[('M54 30C58.500 29 62.500 26.500 66.500 21', 1.100), ('M61.500 38.500C66.500 38 71.500 35.500 76 30.500', 1.100), ('M65.500 48.500C70.500 48.800 76 47 81 43.500', 1.100), ('M66.300 58.500C70.800 59.500 76 59 81.500 57', 1.100)]), *[dict(d=x) for x in FOOT]],
    'Q': [dict(d='M50 17.500L58 44.500L67.300 20L71.300 47.500L85.500 30L74.500 62H50'), *[dict(q=q) for x, y in [(85.700, 26.500), (67.900, 16.600)] for q in (ball(x, y, 5.300), mirror(ball(x, y, 5.300)))], dict(q=ball(50, 13, 5.600)), dict(d=BAND[0]), *[dict(d=x) for x in FOOT], dict(d=BAND[1])],
    'K': [dict(d='M50 4H54.300C55.700 4 56.500 5.200 56.100 6.500L54.500 11.300L59.600 9.700C60.900 9.300 62.100 10.100 62.100 11.500V16.300C62.100 17.700 60.900 18.500 59.600 18.100L54.500 16.500L55.800 30H50'), dict(q=path('M50 63C50 44 56 25 70 25C80.500 25 88 31.800 88 41.500C88 51 80 57 75.500 63Z')), dict(q=mirror(path('M50 63C50 44 56 25 70 25C80.500 25 88 31.800 88 41.500C88 51 80 57 75.500 63Z'))), dict(d='M50 26.500C56 33 59.500 40 59.500 47.500C59.500 54 57.500 59 55 63H50'), dict(d=BAND[0]), *[dict(d=x) for x in FOOT], dict(d=BAND[1])],
}
# Augen und Nüster liegen als Punkte obenauf: Mitte, Halbachsen, Drehung in Grad.
MARKS = {'N': [(35.200, 27.600, 3.300, 2.350, -32), (18.400, 45.400, 1.500, 1.050, -40)]}


def mask(part, size, k=3):
    """Deckkraft eines Teils zwischen 0 und 1 auf size x size Bildpunkten."""
    s = size * k / 100; q = part['q'] if 'q' in part else outline(part['d']); im = Image.new('L', (size * k, size * k)); dr = ImageDraw.Draw(im); dr.polygon([tuple(p) for p in q * s], fill=255)
    for d, r in part.get('cut', []):
        l = path(d) * s; dr.line([tuple(p) for p in l], fill=0, width=round(2 * r * s))
        for x, y in l: dr.ellipse([x - r * s, y - r * s, x + r * s, y + r * s], fill=0)
    return np.asarray(im.resize((size, size), Image.BOX), np.float32) / 255
