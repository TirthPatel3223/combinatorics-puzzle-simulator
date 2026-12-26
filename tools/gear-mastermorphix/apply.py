"""Stage 5: scale the fit to the real height (3.25 in = 82.55 mm) and write its numbers into src/gear3/render/morphix.ts"""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from shapely.geometry import Polygon
from geom import *
from photos import OUT, ROOT
from sketches import SK, outline
q = json.load(open(f'{OUT}/model.json')); s = q['surf']
u = np.random.default_rng(0).normal(size=(400000, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; P = u * surface(u, s)[:, None]
q['scale'] = float(82.55 / 30 / np.mean([(P @ d).max() + (P @ -d).max() for d in TET])); json.dump(q, open(f'{OUT}/model.json', 'w'), indent=1)
F = os.path.join(ROOT, 'src/gear3/render/morphix.ts'); t = open(F, encoding='utf8').read(); fmt = lambda v, n=4: (f'{v:.{n}f}'.rstrip('0').rstrip('.') or '0').replace('-0', '-0')


def put(block, vals):
    global t
    a = t.index(block); b = t.index('}', a); x = t[a:b]
    for k, v in vals.items():
        x, n = re.subn(rf'(\b{k}: )-?[\d.]+', lambda m: m.group(1) + fmt(v), x)
        assert n == 1, (block, k)
    t = t[:a] + x + t[b:]


S = q['shapes']
for k, v in S.items(): assert Polygon(outline(*SK[k](v), n_edge=8, n_arc=8)).is_valid, k
put('  gear: {', S['gear']); put('  plate: {', S['plate']); put('  tri: {', S['tri']); put('  bracket: {', S['brk'])
tip = {k: v for k, v in S['tip'].items() if k != 'b1'}; tip['outer'] = tip.pop('b2'); put('  tip: {', tip)
t = re.sub(r'pillow: \{.*?\} as PillowSpec', f"pillow: {{ cap: {fmt(s[0])}, blend: {fmt(s[1])}, c: [{', '.join(fmt(x, 5) for x in s[2:])}], scale: {fmt(q['scale'] / raw_surface(N0[None], s)[0])} }} as PillowSpec", t)
open(F, 'w', encoding='utf8', newline='').write(t)
v = np.array([[-1, 1, 1], [1, 1, 1], [0, 0, 1], [0, 1, 1.]]); v /= np.linalg.norm(v, axis=1)[:, None]
print('scale', q['scale'], 'radius at face middle, tip, edge middle, gear', surface(v, s) * q['scale'], 'edge length mm', 2 * (P @ np.array([S2 / 2, S2 / 2, 0])).max() * q['scale'] * 30)
