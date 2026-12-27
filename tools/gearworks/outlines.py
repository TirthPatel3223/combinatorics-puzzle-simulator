"""Outlines of the pieces, traced from the photos.

A piece is a cone from the centre of the puzzle. Its outline is wanted in the plane at distance 1 along its axis. Every photo shows
each kind of piece several times and from several sides, so the stickers of a face (grown by the plastic rim) are thrown on that
plane from every copy and every image under the symmetries of the piece; the mean, cut at a half, is the outline.

python outlines.py [puzzle ...]   writes fit-out/gearworks/<puzzle>.json and a sheet with the model over each photo.
"""
import sys, json, os, itertools, cv2, numpy as np
from scipy.optimize import minimize
from faces import *
from crazy_pose import rot, sample
OUT = os.path.join(ROOT, 'fit-out', 'gearworks')
unit = lambda v: np.float64(v) / np.linalg.norm(v)
GROUP = []
for p in itertools.permutations(range(3)):
    for sg in itertools.product((1, -1), repeat=3):
        m = np.zeros((3, 3)); m[range(3), p] = sg
        if np.linalg.det(m) > 0: GROUP.append(m)
def frame(axis, toward):
    z = unit(axis); x = np.float64(toward) - np.dot(toward, z) * z; x = unit(x); return np.stack([x, np.cross(z, x), z], 1)

# Kinds of pieces: axis, direction of the x axis, order of the rotational symmetry, mirrored, seeds of their stickers on the face,
# plastic rim round the stickers, radius that is looked at.
GEAR = dict(
 corner=dict(axis=(1, 1, 1), x=(0, 0, 1), fold=3, seeds=[(.85, .85)], rim=.035, r=.95),
 edge=dict(axis=(0, 1, 1), x=(1, 0, 0), fold=6, seeds=[(0, .85)], rim=.035, r=.72))
PUZZLES = {
 'twocube': dict(sym='D2', faces=dict(shop=.5, shopside=1), pieces=dict(
   small=dict(axis=(-1, 1, 1), x=(0, 0, 1), fold=6, seeds=[(-.85, .85)], rim=.032, r=1.1),
   large=dict(axis=(1, 1, 1), x=(0, 0, 1), fold=9, seeds=[(.85, .85)], rim=.032, r=1.6))),
 'speed': dict(sym='D4', pieces=dict(GEAR, centre=dict(axis=(0, 0, 1), x=(1, 0, 0), fold=4, seeds=[(0, 0)], rim=.03, r=.3))),
 'extreme': dict(sym='D4', pieces=dict(
   corner=dict(GEAR['corner'], rim=.03), edge=dict(GEAR['edge'], rim=.03, r=.62),
   bracket=dict(axis=(0, 0, 1), x=(1, 0, 0), fold=1, seeds=[(0, .4)], rim=.02, r=.75, flat=True),
   centre=dict(axis=(0, 0, 1), x=(1, 0, 0), fold=4, seeds=[(0, 0)], rim=.03, r=.3))),
 'timur': dict(sym='D4', pieces=dict(
   corner=dict(axis=(1, 1, 1), x=(0, 0, 1), fold=3, seeds=[(.8, .8), (.72, .72)], rim=.02, r=.8),
   edge=dict(axis=(0, 1, 1), x=(1, 0, 0), fold=8, seeds=[(0, .85)], rim=.02, r=.72),
   trapezoid=dict(axis=(0, 0, 1), x=(1, 0, 0), fold=1, seeds=[(.42, .42)], rim=.016, r=.8, flat=True),
   kite=dict(axis=(0, 0, 1), x=(1, 0, 0), fold=1, seeds=[(.2, .2)], rim=.01, r=.6, flat=True),
   triangle=dict(axis=(0, 0, 1), x=(1, 0, 0), fold=1, seeds=[(0, .3)], rim=.01, r=.6, flat=True))),
 'crazy': dict(sym='1', pieces=dict(
   corner=dict(axis=(1, 1, 1), x=(0, 0, 1), fold=3, rim=.022, r=1.0), edge=dict(axis=(0, 1, 1), x=(1, 0, 0), fold=6, rim=.022, r=.75),
   centre=dict(axis=(0, 0, 1), x=(1, 0, 0), fold=4, rim=.022, r=.95))),
}
RT = rot((1, 1, 1), 60)
THIRDS = [np.eye(3), rot((1, 1, 1), 120), rot((1, 1, 1), 240)]
HALF = [np.eye(3), 2 * np.outer(unit((1, -1, 0)), unit((1, -1, 0))) - np.eye(3)]

def to_face(w, crazy):
    """Coordinates on the face of the photos for directions w (…, 3), from whichever face they meet."""
    if not crazy:
        # turn the dominant axis to the front; the faces are alike under every rotation of the cube
        x = np.zeros(w.shape[:-1]); y = np.zeros_like(x); done = np.zeros(x.shape, bool)
        return x, y, done
    x = np.zeros(w.shape[:-1]); y = np.zeros_like(x); done = np.zeros(x.shape, bool)
    for t in THIRDS:
        for h in HALF:
            v = w @ (t @ h).T; ok = ~done & (v[..., 2] >= np.abs(v[..., :2]).max(-1) - 1e-12)
            x[ok] = -v[ok][:, 0] / v[ok][:, 2]; y[ok] = -v[ok][:, 1] / v[ok][:, 2]; done |= ok     # the photos are half a turn round
    return x, y, done

def components(m, seeds):
    b = (m > .5).astype(np.uint8); n, lab = cv2.connectedComponents(b, connectivity=4); k = N / (2 * SPAN); own = np.zeros_like(b)
    for x, y in seeds:
        i, j = int((SPAN - y) * k), int((x + SPAN) * k); l = lab[i, j]
        if l == 0:
            I, J = np.where(b); q = np.argmin((I - i) ** 2 + (J - j) ** 2); l = lab[I[q], J[q]]
        cs, _ = cv2.findContours((lab == l).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(own, cs, -1, 1, -1)
    return own.astype(bool)
def grow(own, r):
    k = N / (2 * SPAN); d = cv2.distanceTransform((~own).astype(np.uint8), cv2.DIST_L2, 5) - cv2.distanceTransform(own.astype(np.uint8), cv2.DIST_L2, 5)
    return np.clip(.5 - (d - r * k), 0, 1)

RES = 900
def trace(H, r, smooth=.007):
    """Longest contour of H at a half, as a smooth closed polygon in plane units."""
    big = cv2.resize(cv2.GaussianBlur(H.astype(np.float32), (0, 0), 1.6), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    cs, _ = cv2.findContours((big > .5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)[:, 0].astype(float)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(np.r_[c, c[:1]], axis=0).T))]; u = 2 * r / (2 * len(H))
    n = int(s[-1] * u / .002); t = np.linspace(0, s[-1], n, endpoint=False)
    p = np.stack([np.interp(t, s, np.r_[c[:, i], c[:1, i]]) for i in (0, 1)], 1)
    f = np.exp(-.5 * (np.fft.fftfreq(n, d=.002) * 2 * np.pi * smooth) ** 2)
    p = np.stack([np.fft.ifft(np.fft.fft(p[:, i]) * f).real for i in (0, 1)], 1)
    return np.stack([(p[:, 0] + .5) * u - r, r - (p[:, 1] + .5) * u], 1)

def simplify(p, eps=.0009):
    q = cv2.approxPolyDP((p * 1e4).round().astype(np.int32).reshape(-1, 1, 2), eps * 1e4, True)[:, 0] / 1e4
    return q

def once(name, p, F, U, V, near):
    """Every copy of a piece of the Crazy cube on the plane of its axis, looked up once in the photos."""
    num = np.zeros(U.shape, np.float32); den = np.zeros_like(num); d = np.stack([U, V, np.ones_like(U)], -1) @ F.T
    A = np.stack([v for _, v in near]); own = np.argmax(A @ unit(p['axis'])); mine = np.argmax(d @ A.T, -1) == own; seen = {}
    for g in GROUP: seen.setdefault(int(np.argmax(A @ (g @ unit(p['axis'])))), g)
    for g in seen.values():
        x, y, ok = to_face(d @ g.T @ RT.T, True); w = ok & (np.maximum(abs(x), abs(y)) < .95)
        num += np.float32(sample(C[name], x, y) * w * mine); den += w
    return num, den

def run(key):
    P = PUZZLES[key]; crazy = key == 'crazy'
    fs = [f for f in FACES[key] if P.get('faces', {}).get(f['id'], 1)]
    ops = SYM[P['sym']]
    pics = [load(f, P['sym'], not crazy) for f in fs]
    W = sum(o(s) * P.get('faces', {}).get(f['id'], 1) for f, (c, m, s) in zip(fs, pics) for o in ops) + 1e-6
    M = sum(o(m) * o(s) * P.get('faces', {}).get(f['id'], 1) for f, (c, m, s) in zip(fs, pics) for o in ops) / W
    if key == 'twocube':          # the orange face is a quarter turn round from the white one
        c, m, s = pics[1]; g = [o(np.rot90(m)) for o in ops]; M = sum(g) / 4; W = np.ones_like(M)
    X, Y = grid(); res = {}
    if crazy:
        import crazy_parts
        Q = np.load(os.path.join(OUT, 'crazy.npy')); M = Q.mean(0); lab, who = crazy_parts.label(M); global C; C = {}
        for name, p in P['pieces'].items():
            own = np.zeros((N, N), np.uint8)
            for l, w in who.items():
                if w[1] == name:
                    cs, _ = cv2.findContours((lab == l).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(own, cs, -1, 1, -1)
            C[name] = grow(own.astype(bool), p['rim'])
        near = {name: [(kind, v / np.linalg.norm(v)) for kind, v in crazy_parts.AX if kind == name] for name in P['pieces']}
    for name, p in P['pieces'].items():
        r = p['r']; a = (np.arange(RES) + .5) / RES * 2 * r - r; U, V = np.meshgrid(a, -a); F = frame(p['axis'], p['x'])
        if not crazy:
            own = components(M, p['seeds']); R = grow(own, p['rim'])
        else:
            R = None
        if crazy: base = once(name, p, F, U, V, near[name])
        num = np.zeros((RES, RES)); den = np.zeros((RES, RES))
        for k in range(p['fold']):
            t = 2 * np.pi * k / p['fold']
            for mir in ((1, -1) if not p.get('flat') else (1,)):
                u = np.cos(t) * U - np.sin(t) * V * mir; v = np.sin(t) * U + np.cos(t) * V * mir
                d = np.stack([u, v, np.ones_like(u)], -1) @ F.T
                if crazy:
                    k1 = RES / (2 * r); mx, my = np.float32((u + r) * k1 - .5), np.float32((r - v) * k1 - .5)
                    num += cv2.remap(base[0], mx, my, cv2.INTER_LINEAR); den += cv2.remap(base[1], mx, my, cv2.INTER_LINEAR)
                else:
                    if name in ('corner', 'large', 'small'):    # any of the three faces, by thirds of a turn
                        ax = np.float64(p['axis']); q = np.stack([d[..., 0] * ax[0], d[..., 1] * ax[1], d[..., 2] * ax[2]], -1)
                        q = q / ax[0] ** 0; i = np.argmax(q, -1)[..., None]
                        z = np.take_along_axis(q, i, -1)[..., 0]; x1 = np.take_along_axis(q, (i + 1) % 3, -1)[..., 0]; y1 = np.take_along_axis(q, (i + 2) % 3, -1)[..., 0]
                        x, y = x1 / z * ax[0], y1 / z
                    elif name == 'edge':
                        z = np.maximum(d[..., 1], d[..., 2]); x, y = d[..., 0] / z, np.minimum(d[..., 1], d[..., 2]) / z
                    else: x, y = d[..., 0] / d[..., 2], d[..., 1] / d[..., 2]
                    w = np.maximum(abs(x), abs(y)) < .955
                    num += sample(R, x, y) * w; den += w
        H = num / np.maximum(den, 1e-6)
        H[(U ** 2 + V ** 2) > (r * .985) ** 2] = 0
        miss = (den < .5).astype(np.uint8)
        if miss.any():
            _, lab = cv2.distanceTransformWithLabels(miss, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
            val = np.zeros(lab.max() + 1); val[lab[miss == 0]] = H[miss == 0]; H = val[lab]
        poly = trace(H, r); res[name] = dict(points=simplify(poly).tolist(), axis=p['axis'], x=p['x'], rim=p['rim'])
        big = (np.clip(H, 0, 1) * 255).astype(np.uint8); big = cv2.cvtColor(big, cv2.COLOR_GRAY2BGR)
        q = np.float64(res[name]['points']); cv2.polylines(big, [np.int32(np.stack([(q[:, 0] + r) / (2 * r) * RES, (r - q[:, 1]) / (2 * r) * RES], 1))], True, (0, 0, 255), 2)
        res[name]['_pic'] = big
        print(key, name, len(res[name]['points']))
    cv2.imwrite(os.path.join(OUT, f'outline-{key}.png'), np.hstack([cv2.resize(v.pop('_pic'), (450, 450), interpolation=cv2.INTER_AREA) for v in res.values()]))
    json.dump(dict(pieces=res, quads={f['id']: [[float(a) for a in q] for q in f['at']] for f in fs}), open(os.path.join(OUT, key + '.json'), 'w'))
if __name__ == '__main__':
    for k in sys.argv[1:]: run(k)
