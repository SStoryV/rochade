"""Szenen als WebP ins Projekt legen. python kunst.py bilder ziel(public/art)"""
import sys, os
from PIL import Image
q, z = sys.argv[1], sys.argv[2]; n = 0
for f in sorted(os.listdir(q)):
    if not f.endswith('.png'): continue
    i = Image.open(f'{q}/{f}').convert('RGBA'); p = f'{z}/{f[:-4]}.webp'; i.save(p, quality=84, alpha_quality=88, method=6); k = os.path.getsize(p); n += k; print(f, i.size, k // 1024, 'KB')
print('zusammen', n // 1024, 'KB')
