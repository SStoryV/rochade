"""Umrisse ohne Material ansehen: python vorschau.py aus.png"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from umrisse import MARKS, PIECES, mask
S = 420; row = []
for c, (fill, line) in {'w': (250, 60), 'b': (88, 28)}.items():
    for k in 'KQRBNP':
        im = np.full((S, S), 178.); 
        for p in PIECES[k]:
            m = mask(p, S); o = nd.gaussian_filter(nd.binary_dilation(m > .5, iterations=round(S * .012)).astype(float), .8); im = im * (1 - o) + line * o; im = im * (1 - m) + fill * m
        yy, xx = np.mgrid[:S, :S] / S * 100
        for x, y, a, b, r in MARKS.get(k, []): t = np.radians(r); u = ((xx - x) * np.cos(t) + (yy - y) * np.sin(t)) / a; v = (-(xx - x) * np.sin(t) + (yy - y) * np.cos(t)) / b; im = np.where(u * u + v * v < 1, line, im)
        row.append(im)
Image.fromarray(np.vstack([np.hstack(row[:6]), np.hstack(row[6:])]).clip(0, 255).astype('uint8')).resize((S * 3, S), Image.LANCZOS).save(sys.argv[1])
