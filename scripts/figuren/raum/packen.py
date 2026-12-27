"""Figuren und Bretter als WebP ins Projekt legen. python packen.py quelle ziel(public)"""
import sys, os
from PIL import Image
q, z = sys.argv[1], sys.argv[2]; NAME = {'rochade': 'klub'}
for s in ('rochade', 'staunton', 'messing', 'marmor'):
    if not os.path.isdir(f'{q}/{s}') or len([f for f in os.listdir(f'{q}/{s}') if f.endswith('.png') and 'roh' not in f]) < 12: continue
    d = f'{z}/pieces/{NAME.get(s, s)}'; os.makedirs(d, exist_ok=True)
    for f in os.listdir(d): os.remove(f'{d}/{f}')
    n = 0
    for f in os.listdir(f'{q}/{s}'):
        if f.endswith('.png'): p = f'{d}/{f[:-4]}.webp'; Image.open(f'{q}/{s}/{f}').save(p, quality=88, alpha_quality=92, method=6); n += os.path.getsize(p)
    print(s, n // 1024, 'KB')
os.makedirs(f'{z}/boards', exist_ok=True)
for f in sorted(os.listdir(f'{q}/boards')) if os.path.isdir(f'{q}/boards') else []:
    if not f.endswith('.png'): continue
    i = Image.open(f'{q}/boards/{f}').convert('RGB'); p = f'{z}/boards/{f[:-4]}.webp'; i.save(p, quality=84, method=6); i.resize((320, 320), Image.LANCZOS).save(p[:-5] + '-klein.webp', quality=80, method=6); print(f, os.path.getsize(p) // 1024, 'KB', os.path.getsize(p[:-5] + '-klein.webp') // 1024, 'KB')
