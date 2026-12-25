"""Colour schemes from the fitted photos: python tools/gem/colours.py fit-out/gem/e.json
Every photo gives the colours of the faces it shows. Two photos of one puzzle are joined by the rotation (never a
mirror image) under which the faces they share have the same colours."""
import sys, os, json, colorsys, itertools
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import proto, fit
def name(n):
    out = ''
    for ax, a, b in ((1, 'U', 'D'), (2, 'F', 'B'), (0, 'R', 'L')):
        if abs(n[ax]) > 1e-9: c = a if n[ax] > 0 else b; out += c if abs(n[ax]) > .7 else c.lower()
    return out
def lab(c):
    import cv2; return cv2.cvtColor(np.uint8([[c]]), cv2.COLOR_RGB2LAB)[0, 0].astype(float)
def diff(a, b):
    a, b = lab(a), lab(b); return float(np.hypot(.35 * (a[0] - b[0]), np.hypot(*(a[1:] - b[1:]))))
if __name__ != "__main__": sys.argv = sys.argv[:1]
J = {}
for f in sys.argv[1:]: J.update({k: v for k, v in json.load(open(f)).items() if v.get('dice', 0) > .8})
for g in (range(1, 11) if __name__ == "__main__" else ()):
    solid = [n for n, d in proto.model(g, **fit.DEF.get(g, {}))['solid']]; names = [name(n) for n in solid]
    G = proto.TGROUP if g in (5, 8) else proto.GROUP; key = lambda v: tuple(np.round(v, 4) + 0.); idx = {key(n): i for i, n in enumerate(solid)}
    perms = [[idx[key(M @ n)] for n in solid] for M in G]
    views = sorted([(k, {int(i): c for i, c in v['colours'].items()}) for k, v in J.items() if v['gem'] == g], key=lambda x: -len(x[1]))
    if not views: continue
    print(f'\nGem {g}: ' + ', '.join(f'{k} {len(c)} faces' for k, c in views)); total = {i: [(views[0][0], c)] for i, c in views[0][1].items()}; left = views[1:]
    while left:
        cand = []
        for k, col in left:
            best = []
            for p in perms:
                both = [(p[i], c) for i, c in col.items() if p[i] in total]
                best.append((sum(max(-60, 30 - min(diff(c, t[1]) for t in total[i])) for i, c in both), len(both), p))
            best.sort(key=lambda x: -x[0]); cand.append((best[0][0] - best[1][0], best[0], k, col, best[1][0]))
        cand.sort(key=lambda x: (-(x[1][1] >= 2), -x[1][0])); gap, (far, n, p), k, col, nxt = cand[0]; left = [v for v in left if v[0] != k]
        if n < 2 or far < 25: print(f'  {k}: not joined (best {far:.0f} on {n} faces): ' + ' '.join(f"{names[i]}:#{'%02x%02x%02x' % tuple(c)}" for i, c in col.items())); continue
        print(f'  {k}: joined on {n} faces, score {far:.0f}, next best {nxt:.0f}')
        for i, c in col.items(): total.setdefault(p[i], []).append((k, c))
    for i in range(len(solid)):
        print('   ', f'{names[i]:4}', '  '.join(f"{k}:#{'%02x%02x%02x' % tuple(c)}" for k, c in total.get(i, [])) or '-- not seen')
