"""Writes src/gearworks/outlines.ts from the traced photos: outlines of the plastic on the plane at distance 1 along each piece's axis,
and flat stickers on the face. python export_outlines.py  (after outlines.py, balltrace.py)"""
import json, os, cv2, numpy as np
from faces import *
import outlines as o, motion as mo, hello
from outlines import *
from crazy_pose import rot
DATA = {}
def put(name, pts): DATA[name] = np.round(np.float64(pts), 4)
for k in ('twocube', 'speed', 'extreme', 'timur', 'crazy', 'ball'):
    for n, v in json.load(open(os.path.join(OUT, k + '.json')))['pieces'].items(): put(f'{k}.{n}', v['points'])
k0 = N / (2 * SPAN)
def flat(M, seed, smooth=.005, eps=.0012, hole=False):
    """The sticker at `seed` in face coordinates."""
    b = (cv2.GaussianBlur(np.float32(M), (0, 0), 1.2) > .5).astype(np.uint8); lab = cv2.connectedComponents(b, connectivity=4)[1]; i, j = int((SPAN - seed[1]) * k0), int((seed[0] + SPAN) * k0)
    l = lab[i, j]; assert l, seed
    one = (lab == l).astype(np.float32)
    if not hole:
        cs, _ = cv2.findContours(one.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(one, cs, -1, 1, -1)
    return simplify(trace(one, SPAN, smooth), eps)
def mean(key, sym, ids=None):
    n = d = 0
    for f in FACES[key]:
        if ids and f['id'] not in ids: continue
        c, m, s = load(f, sym)
        for g in SYM[sym]: n = n + g(m) * g(s); d = d + g(s)
    return n / np.maximum(d, 1e-6)
G = mean('geary', 'D4'); put('geary.corner', flat(G, (.8, .8))); put('geary.edge', flat(G, (0, .85)))
star = next(f for f in FACES['geary'] if f['id'] == 'video131'); c, m, s = load(star, 'D4')
S = np.float32(cv2.connectedComponents((m > .5).astype(np.uint8), connectivity=4)[1]); S = (S == S[int(SPAN * k0), int(SPAN * k0)]).astype(np.float32); M6 = 0
yy, xx = np.where(S > 0); cx, cy = xx.mean(), yy.mean()
best = max((float((cv2.warpAffine(S, cv2.getRotationMatrix2D((cx, cy), a, 1), (N, N)) * S[:, ::-1][:, :]).sum()), a) for a in (0,))
for k in range(6): M6 = M6 + cv2.warpAffine(S, np.float32(cv2.getRotationMatrix2D((cx, cy), 60 * k, 1) + np.float64([[0, 0, SPAN * k0 - cx], [0, 0, SPAN * k0 - cy]])), (N, N)) / 6
put('geary.star', flat(M6, (0, 0), .004))
# HelloCube: stickers of the top (alike under every symmetry of a square) and of the sides (two mirrors)
H = {k: np.float32(hello.rect(k)[1]) for k in hello.Q}
top = sum(g(H['top']) for g in SYM['D4']) / 8; side = sum(g(H[k]) for k in ('left',) for g in (lambda a: a, lambda a: a[::-1], lambda a: a[:, ::-1], lambda a: a[::-1, ::-1])) / 4
put('hello.cornerTop', [(.945, .945), (.61, .945), (.505, .505), (.945, .61)]); put('hello.cornerSide', flat(side, (.8, .8), .012, .012)); put('hello.domeSide', flat(side, (0, .85), .006)); put('hello.middle', flat(side, (.8, 0), .004))
# The ring in the middle: a gear of eight teeth round a hole
# Middle edges of the Extreme: a slab between two cones, bitten by the gears that pass.
def region(axis, x, r, n=800):
    a = (np.arange(n) + .5) / n * 2 * r - r; U, V = np.meshgrid(a, -a); d = np.stack([U, V, np.ones_like(U)], -1).reshape(-1, 3) @ frame(axis, x).T; return d / np.linalg.norm(d, axis=1)[:, None], n
K = mo.load('extreme'); D, n = region((1, 0, 1), (0, 1, 0), .8); q = D / np.abs(D).max(1)[:, None]
inner = np.minimum(abs(q[:, 0]), abs(q[:, 2])); keep = (abs(D[:, 1]) < .238 * np.hypot(D[:, 0], D[:, 2]))
near = np.minimum(D[:, 0] / np.maximum(D[:, 2], 1e-3), D[:, 2] / np.maximum(D[:, 0], 1e-3)); keep &= (D[:, 0] > 0) & (D[:, 2] > 0) & (near > .29) & ~((near < .385) & (abs(q[:, 1]) < .11))
hit = np.full(len(D), -1.); nx = np.float64((1, 0, 0))
for t in np.linspace(0, 1, 41):
    for pos, g in mo.copies((0, 1, 1)).items():
        if pos[0]: continue
        for a in (1, -1):                     # relative to the edge, the middle layer goes a quarter turn
            hit = np.maximum(hit, K['edge'].at(D[keep] if False else D, rot(nx, 90 * a * t) @ rot(pos, -300 * a * t) @ g))
swap = np.float64([[0, 0, 1], [0, 1, 0], [1, 0, 0]])
hs = hit.reshape(n, n); both = np.maximum(hs, hs[::-1] * 0 - 1); both = np.maximum(both, hs[:, ::-1]); both = np.maximum(both, both[::-1])
keep2 = keep & (both.ravel() < -.012); put('extreme.middle', simplify(trace(cv2.morphologyEx(np.float32(keep2.reshape(n, n)), cv2.MORPH_OPEN, np.ones((9, 9))), .8, .006), .0012)); cv2.imwrite(os.path.join(OUT, 'middle.png'), np.uint8(np.hstack([keep.reshape(n, n), keep2.reshape(n, n)]) * 255))
# The Timur centre: a small diamond, clear of the tiles that turn past it.
K = mo.load('timur'); D, n = region((0, 0, 1), (1, 0, 0), .4, 500); hit = np.full(len(D), -1.)
for t in np.linspace(0, 1, 31):
    for k, pos, M, on in mo.timur(K, t):
        if k.name in ('kite', 'trapezoid', 'triangle', 'edge'): hit = np.maximum(hit, k.at(D, M))
h = hit.reshape(n, n); h = np.max([np.rot90(h, k) for k in range(4)] + [np.rot90(h[:, ::-1], k) for k in range(4)], 0); u = np.abs(D[:, :2] / D[:, 2:]).sum(1).reshape(n, n)
put('timur.centre', simplify(trace(np.float32((h < -.012) & (u < .24)), .4, .008), .001))
lines = [f"  '{k}': [{','.join(str(int(round(a * 1e4))) for a in v.ravel())}]," for k, v in DATA.items()]
open('../../src/gearworks/outlines.ts', 'w', newline='\n').write('''/**
 * Outlines traced from photos by tools/gearworks (see docs/gearworks.md): x, y, x, y, ... in ten-thousandths of half a cube edge.
 * Plastic outlines lie on the plane at distance 1 along the axis of their piece, stickers of the Geary and HelloCube on the face.
 */
export const OUTLINES = {
''' + '\n'.join(lines) + '\n} as const satisfies Record<string, readonly number[]>;\nexport type OutlineId = keyof typeof OUTLINES;\n')
T = []
for k, v in DATA.items():
    im = np.zeros((230, 230, 3), np.uint8); r = max(abs(v).max() * 1.1, .1); cv2.polylines(im, [np.int32(np.stack([(v[:, 0] + r) / 2 / r * 230, (r - v[:, 1]) / 2 / r * 230], 1))], True, (255, 255, 255), 1); cv2.putText(im, f'{k} {len(v)} {r / 1.1:.2f}', (3, 12), 0, .38, (0, 255, 255)); T.append(im)
while len(T) % 8: T.append(T[0] * 0)
cv2.imwrite(os.path.join(OUT, 'export.png'), np.vstack([np.hstack(T[i:i + 8]) for i in range(0, len(T), 8)]))
