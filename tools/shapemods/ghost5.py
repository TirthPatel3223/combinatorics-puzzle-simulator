"""Fits Ge's Ghost Square-5 Plus: python tools/shapemods/ghost5.py -> fit-out/bigsq/ghost.json, ghost.png
One half of the solved cube is turned about the slice's axis, so each half has its own axis. Three photos are fitted, the
fourth (white plastic) is only looked at. Cube coordinates: the cube is [-1, 1]^3; the first photo shows -x, +z and +y."""
import sys, itertools; sys.path.insert(0, 'tools/shapemods')
from bigsq import *
TURN = {0: 0, 2: 1, 1: 2, 3: 3}  # quarter turns of the camera round the cube, photo by photo
SHOT = {0: [(434, 295), (100, 207), (695, 183), (374, 100), (438, 712), (122, 600), (692, 572)], 1: [(436, 320), (90, 183), (722, 178), (392, 66), (422, 732), (100, 583), (700, 560)],
        2: [(510, 297), (120, 217), (710, 163), (345, 97), (512, 716), (135, 625), (702, 530)], 3: [(465, 450), (62, 240), (735, 205), (372, 42), (455, 770), (130, 560), (660, 585)]}
def quarter(p, k):
    x, y, z = p
    for _ in range(k): x, z = z, -x  # -x,+z  ->  +z,+x
    return (x, y, z)
def shot(i):
    im = cv2.imread(IN + f'ghost/0{i}.jpg'); h, w = im.shape[:2]; p = dict(image=im, file=f'ghost/0{i}.jpg', centre=(w / 2, h / 2), size=(w, h), f0=2600); a = im.astype(float); hi = a.max(2)
    p['dark'] = np.clip((hi - 135) / 60, 0, 1) if i == 3 else np.clip((150 - hi) / 70, 0, 1)
    pts = [quarter(c, TURN[i]) for c in CORNERS]; p['cam'], e = pose_from(np.array(SHOT[i], float), pts, (w, h), 2600, centre=p['centre']); print('photo', i, 'pose off by %.1f px' % e, flush=True)
    face = shoot(View(p['cam'], (w, h), 1, p['centre']), BOX, [])[0]; p['mask'] = (cv2.erode((face >= 0).astype(np.uint8), np.ones((9, 9))) > 0).astype(float); return p
PATTERN = [30, 15, 30, 15]
def cuts_from(k):
    """The cuts between 0 and 180 degrees if the wedges start with number k of the pattern."""
    out = []; t = 0
    while t < 180: t += PATTERN[k % 4]; out.append(t); k += 1
    return [q for q in out if q < 180]
def walls(x, kinds):
    """x: rotation vector, centre, h, twist. kinds: the first wedge of (half 0 top, bottom, half 1 top, bottom)."""
    R = Rot.from_rotvec(x[:3]).as_matrix(); c = np.array(x[3:6]); h, tw = x[6], x[7]; s, a0 = R @ [1, 0, 0], R @ [0, 1, 0]; pl = lambda n, d=0.: ('plane', tuple(n), float(np.dot(n, c) + d))
    w = [pl(s)]
    for half, side in ((0, 1), (1, -1)):
        a = Rot.from_rotvec(s * tw * half).apply(a0); b = np.cross(a, s); at = len(w); cut = lambda t: pl(np.cos(t * D) * s + np.sin(t * D) * b)
        w += [(pl(a, h), [(0, side)]), (pl(a, -h), [(0, side)])]
        for lev, sg, k in ((at, 1, kinds[2 * half]), (at + 1, -1, kinds[2 * half + 1])): w += [(cut(t), [(0, side), (lev, sg)]) for t in cuts_from(k)]
        w += [(cut(t), [(0, side), (at, -1), (at + 1, 1)]) for t in (60, 120)]
    return w
unit_ = lambda v: np.asarray(v, float) / np.linalg.norm(v)
def start(sign, p1=(-.5, 1, 1), p4=(.3, -1, -1), p2=(-1, -1, .2), p3=(1, .65, -.05)):
    a, b = unit_(np.subtract(p1, p4)), unit_(np.subtract(p3, p2)); s = unit_(np.cross(a, b)) * sign; a = unit_(a - s * (a @ s)); R = np.stack([s, a, np.cross(s, a)], 1)
    b = unit_(b - s * (b @ s)); tw = np.arctan2(np.dot(np.cross(a, b), s), a @ b); return np.r_[Rot.from_matrix(R).as_rotvec(), (np.add(p1, p4) + np.add(p2, p3)) / 4, .33, tw]
FOUND = [.2047, 1.8753, .9281, -.0059, -.0107, -.0048, .345, 1.3896, .0257, .0236], (1, 0, 1, 0)  # by `search`
def search():
    """Which half is turned, and which wedge each layer starts with, by trying all."""
    ph = [shot(i) for i in (0, 1, 2)]; best = None; RIM[0] = .02
    def cost(x, kinds, step=6, blur=2.5): return float((np.concatenate([Fit(lambda y: (BOX, walls(y, kinds), .045), x, [p]).residual(np.r_[x, p['cam']], step, blur, 0.) for p in ph]) ** 2).sum())
    for sign in (1, -1):
        x = start(sign); kinds = [0, 0, 0, 0]
        for _ in range(3):
            for i in range(4): kinds[i] = min(range(4), key=lambda k: cost(x, kinds[:i] + [k] + kinds[i + 1:]))
            f = Fit(lambda y: (BOX, walls(y, tuple(kinds)), .045), x, ph); f.run(((6, 4),), verbose=False, nfev=8); x = f.x0
        print('half on side', sign, kinds, 'cost %.3f' % cost(x, kinds), np.round(x, 4).tolist(), flush=True)
def build(y, i=0): RIM[0] = y[9]; return BOX, walls(y, FOUND[1]), y[8]
if __name__ == '__main__':
    if sys.argv[1:] == ['search']: search(); sys.exit()
    ph = [shot(i) for i in (0, 1, 2)]; f = Fit(build, FOUND[0], ph); f.run(((3, 1.2),), nfev=7)
    f.build = build; finish('ghost', f, 'rx ry rz cx cy cz h twist border rim'.split()); j = json.load(open(OUT + 'ghost.json')); j['exact'] = f.x0.tolist(); json.dump(j, open(OUT + 'ghost.json', 'w')); print('twist %.2f deg' % (f.x0[7] / D))
