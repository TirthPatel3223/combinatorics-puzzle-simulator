"""Finds the camera of a photo of a dodecahedron from its outline, then tries the 60 ways the solid can stand in it and keeps those
whose grooves match best.  python tools/remold/find.py <photo key> <puzzle> <tile> x,y x,y ...   (outline corners, in tiles of that size)
Uses fit-out/remold/mesh/<puzzle>.<$MESH or right>.bin; writes the best camera to layover.json under the photo's key."""
import sys, os, json, numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import layover as L
key, puzzle, tile, *pts = sys.argv[1:]; FRAME = 'minx' if '--app' not in pts else ''; pts = np.array([[float(v) for v in p.split(',')] for p in pts if ',' in p]) / float(tile)
im, _ = L.raw(key); h, w = im.shape[:2]; S = 200; k = S / max(h, w); H, W = round(h * k), round(w * k); mask = np.zeros((H, W), np.uint8); cv2.fillPoly(mask, [np.round(pts * S * 16).astype(np.int32)], 1, shift=4); target = L.G(mask, 1.5)
def turns():
    out = [np.eye(3)]; D = L.DOD
    gen = [Rn.from_rotvec(d * 2 * np.pi / 5 * i).as_matrix() for d in D for i in range(1, 5)]
    while len(out) < 60:
        for a in list(out):
            for g in gen:
                m = a @ g
                if min(np.abs(m - o).max() for o in out) > 1e-6: out.append(m)
    return out[:60]
def outline(seed):
    m = L.Mesh(puzzle, os.environ.get('MESH', 'right')); v = L.View(m, FRAME, im.shape[:2]); T = v.P; hull = __import__('scipy.spatial', fromlist=['ConvexHull']).ConvexHull(T[::7]); P = T[::7][hull.vertices]
    c0 = pts.mean(0) * 2 - [w / max(h, w), h / max(h, w)]; r0 = np.sqrt(mask.sum() / np.pi) * 2 / S; f = 1.7; d = np.exp(f) / r0 * 1.05
    def sil(c): q = P @ Rn.from_rotvec(c[:3]).as_matrix().T + [c[3], c[4], -c[5]]; g = np.exp(c[6]) / np.maximum(-q[:, 2], .1); p = np.stack([(q[:, 0] * g + w / max(h, w)) * S / 2, (h / max(h, w) - q[:, 1] * g) * S / 2], 1); a = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(a, cv2.convexHull(np.round(p * 16).astype(np.int32)), 1, shift=4); return a
    c = np.r_[Rn.random(random_state=seed).as_rotvec(), c0[0] * d / np.exp(f), -c0[1] * d / np.exp(f), d, f]; st = np.array([.1, .1, .1, .05, .05, .15, .05]); best = 9
    for scale in (1, .5, .25, .1): best, e = L.nm(lambda e: float(((L.G(sil(L.near(c, e)), 1.5) - target) ** 2).mean()) + 1e-4 * abs(c[6] + e[5] + e[6] - 1.6), np.zeros(7), st * scale, 250); c = L.near(c, e)
    return best, c
def grooves(a):
    c, fine = a; m = L.Mesh(puzzle, os.environ.get('MESH', 'right')); v = L.View(m, FRAME, im.shape[:2]); s = 320; p = cv2.resize(im, None, fx=s / max(h, w), fy=s / max(h, w), interpolation=cv2.INTER_AREA); l = cv2.cvtColor(p.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)[..., 0]; big = cv2.erode(cv2.resize(mask, (l.shape[1], l.shape[0])), np.ones((7, 7))) > 0; HH = L.hat(l) * big; HH = np.minimum(HH / np.percentile(HH[big], 95), 1.5); sg = 1.2 if fine else 2.2; GH = L.G(HH, sg)
    v.aim(c)
    def loss(e): own = v.see(L.near(c, e), s)[1]; q = L.G(L.seams(own[:l.shape[0], :l.shape[1]]), sg) * big; return -float((q * GH).sum() / np.sqrt((q * q).sum() * (GH * GH).sum() + 1e-9))
    f, e = L.nm(loss, np.zeros(7), np.array([.03, .03, .03, .02, .02, .05, .02]) * (.5 if fine else 1), 120 if fine else 45); return f, L.near(c, e)
if __name__ == '__main__':
    L.raster(np.zeros((3, 3)), np.zeros(1, np.int64), 4, 4)
    with ProcessPoolExecutor(8) as ex:
        got = sorted(ex.map(outline, range(24)), key=lambda t: t[0]); print('outline', [round(g[0] * 1e3, 2) for g in got[:6]]); c = got[0][1]
        jobs = [(np.r_[(Rn.from_rotvec(c[:3]) * Rn.from_matrix(t)).as_rotvec(), c[3:]], False) for t in turns()]
        s = sorted(ex.map(grooves, jobs), key=lambda t: t[0]); print('grooves', [round(-g[0], 3) for g in s[:8]])
        s = sorted(ex.map(grooves, [(g[1], True) for g in s[:4]]), key=lambda t: t[0]); print('fine', [round(-g[0], 3) for g in s])
    U = json.load(open(HERE + '/layover.json')); U[key] = {**U.get(key, {}), 'puzzle': puzzle, 'cam': [round(float(x), 5) for x in s[0][1]], **({'frame': FRAME} if FRAME else {})}
    open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(a)}: {json.dumps(b)}' for a, b in U.items()) + '\n}\n')
