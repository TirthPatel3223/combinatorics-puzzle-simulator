"""Lays the meshes of chunk 14's cubes over their photos with layover.py's camera fit and score, one at a time:
  ONLY=<ids> npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/layover.gen.ts
  python tools/bandaged/stops_layover.py [part of an id or photo ...]
Photos lie in dev-assets/hk-chunk14/photos/. Sheets (real | model | blend | outlines) and scores.json go to fit-out/hk-chunk14/."""
import json, os, sys
sys.path.insert(0, 'tools/bandaged')
import photos, photos_joined

# layover.py reads a name with a slash from dev-assets/siamese23/.
AT = '../hk-chunk14/photos/'
# Museum photos: the one with the blue face and its signs, then the one from the other side (Edge-Road is numbered one on: its 01 is the box).
ROAD = {'belt': ('06319', 1, 2), 'corner': ('06321', 1, 2), 'edge': ('06324', 2, 3)}
# Where the viewer stands and which way is up, in the model's axes: blue, orange and yellow; white, red and green.
FRONT, BACK = ((0.5, 0.5, 1), (0, 1, 0)), ((-1, -0.6, -1), (0, -1, 0))
MINE = [(f'evgeniy-{k}-road-cube', AT + f'road/{n}-0{i}.jpg', None, 0, 0, dict(at=at, hollow=1)) for k, (n, *two) in ROAD.items() for i, at in zip(two, (FRONT, BACK))]
MINE += [('tomz-constrained-180-hybrid', AT + f'hyb180/{n}.jpg', None, -40, 25) for n in (33595, 33596)]
# The museum's unboxed Ultimate from both sides: white, blue and orange; yellow, red and green.
MINE += [('tomz-constrained-cube-ultimate', AT + f'constrained/1691-0{i}.jpg', None, 0, 0, dict(at=at)) for i, at in ((5, ((1, 1, 1), (0, 0, 1))), (6, ((-1, -1, -1), (0, 0, -1))))]
MINE += [('okamoto-latch-cube-3', AT + f'latch4/kk-{n}.jpg', None, -45, 28, dict(swap={})) for n in (26176, 26177)]

photos.P[:] = MINE
photos_joined.J[:] = []
# A sign's bar is the colour of the plastic: counted apart, every lit bit of black plastic would pass for bar ink.
for k in ROAD:
    photos.SAME[f'evgeniy-{k}-road-cube'] = {6: -1}
# The darker rims of the latched faces are a shade of their colour; the black face's rim (11) passes for plastic.
photos.SAME['okamoto-latch-cube-3'] = {6: -1, 8: 0, 10: 2, 11: -1, 13: 5}
import layover

layover.OUT = 'fit-out/hk-chunk14/'
file = layover.OUT + 'scores.json'
os.makedirs(layover.OUT, exist_ok=True)
layover.OLD = {r['key']: r for r in json.load(open(file))} if os.path.exists(file) else {}
rows = {r['n']: r for r in (json.load(open(file)) if os.path.exists(file) else [])}
for i, p in enumerate(layover.P):
    if sys.argv[1:] and not any(a in p[0] + ' ' + p[1] for a in sys.argv[1:]):
        continue
    r = rows[i] = layover.one(i)
    json.dump([rows[k] for k in sorted(rows)], open(file, 'w'))
    print(f"{r['n']:2d} {r['name']:32s} {r['photo'][-22:]:22s} dice {r['right']:.3f} wrong {r['wrong']:.3f} outline {r['outline']:.3f}", flush=True)
