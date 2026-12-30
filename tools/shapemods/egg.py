"""Fits Ji's Ghost Square Golden Egg to its photo: python tools/shapemods/egg.py [starts] -> fit-out/bigsq/egg.json
The body is two half ellipsoids that share a round section of radius 1; the cuts are a Square-1's with one half turned about the
slice's axis. There are no stickers to trace, so points were marked by hand on the grooves; the outline comes from the photo."""
import sys, os, json; sys.path.insert(0, 'tools/shapemods')
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
OUT = 'fit-out/bigsq/'; D = np.pi / 180
# Marked on an enlargement: the photo's x is (x + 150) / 1.6, its y is y / 1.6. Names: half (r, l), layer (+, -, none), cut in degrees or h.
M = {
 'slice': [(660,165),(610,240),(570,310),(525,380),(490,460),(455,580),(430,655),(402,830),(425,915)],
 'r+h': [(460,585),(520,610),(590,636),(680,663),(800,702),(900,717),(1000,726),(1080,724),(1160,705),(1210,680)],
 'r-h': [(425,735),(500,765),(570,790),(640,812),(740,833),(850,850),(950,857),(1030,853),(1110,830)],
 'r+30': [(742,110),(743,200),(735,300),(722,420),(705,540),(683,660)], 'r+120': [(800,105),(860,118),(920,137),(975,160)],
 'r-30': [(640,812),(630,860),(610,910),(580,955)],
 'l+h': [(490,92),(550,100),(610,112),(680,130),(430,80),(370,82),(310,92)], 'l-h': [(570,35),(640,47),(700,60),(755,74)],
 'l+30': [(485,90),(445,160),(415,250),(397,350),(393,430),(397,530),(410,620)], 'l+90': [(130,455),(190,520),(260,575),(330,620),(400,652)], 'l+120': [(110,640),(170,662),(240,672),(320,673),(400,668)]}
im = cv2.imread('dev-assets/bigsq/photos/egg/00.jpg'); H, W = im.shape[:2]; C = np.array([W / 2, H / 2])
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); mask = ((hsv[..., 1] > 70) & (hsv[..., 0] < 35)).astype(np.uint8); mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
line = max(cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len)[:, 0].astype(float); line = line[:: len(line) // 90]
pts = np.array([((x + 150) / 1.6, y / 1.6) for k in M for x, y in M[k]]); tag = [k for k in M for _ in M[k]]
# Not used in the fit: a short groove by the rim, and three marks where the groove cannot be told from the glare.
sure = np.array([k != 'r+120' and (k, x) not in (('l+h', 430), ('l+h', 370), ('l+h', 310)) for k in M for x, _ in M[k]])
def value(p, L1, L2):
    q = p / np.array([1., 1., 1.]); L = np.where(q[..., 0] < 0, L1, L2); a = q[..., 0] / L; r = np.sqrt(a * a + q[..., 1] ** 2 + q[..., 2] ** 2); return r
def rays(cam, xy):
    R = Rot.from_rotvec(cam[:3]).as_matrix(); d = np.c_[(xy - C) / cam[6], np.ones(len(xy))]; d /= np.linalg.norm(d, axis=1)[:, None]; return -R.T @ cam[3:6], d @ R
def nearest(o, d, L1, L2):
    """The first point on the egg along each ray, or the point where the ray passes nearest."""
    c = np.linalg.norm(o); t = np.linspace(c - 1.9, c + 1.9, 160); f = value(o + t[None, :, None] * d[:, None], L1, L2); i = f.argmin(1); lo, hi = t[np.maximum(i - 1, 0)], t[np.minimum(i + 1, 159)]
    for _ in range(30):
        a, b = lo + (hi - lo) / 3, hi - (hi - lo) / 3; l = value(o + a[:, None] * d, L1, L2) < value(o + b[:, None] * d, L1, L2); lo, hi = np.where(l, lo, a), np.where(l, b, hi)
    tm = (lo + hi) / 2; m = value(o + tm[:, None] * d, L1, L2); a, b = np.full(len(d), c - 1.9), tm.copy()
    for _ in range(40): h = (a + b) / 2; ins = value(o + h[:, None] * d, L1, L2) < 1; b = np.where(ins, h, b); a = np.where(ins, a, h)
    t = np.where(m < 1, b, tm); return o + t[:, None] * d, m
def frames(x):
    s, up, b = Rot.from_rotvec(x[:3]).as_matrix().T; out = {}
    for k, tw in (('r', 0.), ('l', x[7])): a = Rot.from_rotvec(s * tw).apply(up); out[k] = (a, np.cross(a, s))
    return s, out
def surface(x, k):
    """The plane n.p = d of a marked cut."""
    s, fr = frames(x); c = x[3:6]
    if k == 'slice': return s, s @ c
    a, b = fr[k[0]]; sg = 1 if k[1] == '+' else -1
    if k[2:] == 'h': return a, a @ c + sg * x[6]
    t = float(k[2:]) * D; n = np.cos(t) * s + np.sin(t) * b; return n, n @ c
def res(v):
    """How far each mark lies from its cut, and each point of the outline from the egg's."""
    x, cam = v[:10], v[10:]; o, d = rays(cam, pts); p, _ = nearest(o, d, x[8], x[9]); r = np.zeros(len(pts)); g = np.array([p[:, 0] / np.where(p[:, 0] < 0, x[8], x[9]) ** 2, p[:, 1], p[:, 2]]).T; g /= np.linalg.norm(g, axis=1)[:, None]
    for k in M:
        i = [j for j, q in enumerate(tag) if q == k]; n, e = surface(x, k); r[i] = (p[i] @ n - e) / np.sqrt(np.maximum(1 - (g[i] @ n) ** 2, .05))
    o, d = rays(cam, line); m = nearest(o, d, x[8], x[9])[1] - 1
    return r, m
def begin(g, f):
    """A random start: the marks near both poles say roughly where the layers' axes point; which end of the egg is nearer is open."""
    u = lambda v: np.array(v, float) / np.linalg.norm(v)
    e = u([.93, .36, g.uniform(-1.6, 1.6)]) * g.choice([1, -1]); y = u(np.cross([0, 0, 1], e)); R = np.stack([e, y, np.cross(e, y)], 1)  # camera <- body
    pr, pl = u([.19, -.86, -g.uniform(.1, .9)]), u([-.52, .34, -g.uniform(.4, 1.1)]); s = u(np.cross(pr, pl)); a = u(pr - s * (pr @ s)); l = u(pl - s * (pl @ s)); s = s if g.random() < .5 else -s
    F = R.T @ np.stack([s, a, np.cross(s, a)], 1); return np.r_[Rot.from_matrix(F).as_rotvec(), 0, 0, 0, .25, np.arctan2(np.cross(a, l) @ s, a @ l), 1.3, 1.3, Rot.from_matrix(R).as_rotvec(), 0, 0, f / 290, f]
SCALE = np.r_[np.full(6, .1), np.full(7, .1), .2, .2, 1, 500]
def fit(v, free, n, weight):
    """Fits the numbers `free` of v to the outline and to the marks that are sure. `weight` ties the focal length to 2000."""
    free = np.array(free)
    def full(u): w = v.copy(); w[free] = u; return w
    def g(u): w = full(u); r, m = res(w); return np.r_[r[sure] * 300, m * 300, weight * np.log(max(w[16], 1) / 2000), .3 * w[3:6]]
    r = least_squares(g, v[free], x_scale=SCALE[free], loss='soft_l1', f_scale=2, max_nfev=n); return r.cost, full(r.x)
if __name__ == '__main__':
    # 1. Random starts with the focal length held: left free it runs away to a very short one. 2. All free. 3. The twist, about -90, held there.
    g = np.random.default_rng(3); runs = []
    for _ in range(int(sys.argv[1]) if len(sys.argv) > 1 else 6): runs.append(fit(begin(g, 1500), range(16), 40, 0))
    runs.sort(key=lambda q: q[0]); print('best starts', [round(float(q[0]), 1) for q in runs[:5]], flush=True)
    c, v = fit(runs[0][1], range(17), 80, 3); print('twist %.1f, cost %.1f' % (v[7] / D, c)); v[7] = -np.pi / 2; c, v = fit(v, [i for i in range(17) if i != 7], 60, 3)
    # Turn the egg about its long axis until the photo's up is up.
    R = Rot.from_rotvec(v[10:13]); up = -R.as_matrix()[1]; T = Rot.from_rotvec([-np.arctan2(up[2], up[1]), 0, 0]); v[:3] = (T * Rot.from_rotvec(v[:3])).as_rotvec(); v[3:6] = T.apply(v[3:6]); v[10:13] = (R * T.inv()).as_rotvec()
    a, m = res(v); print('cost %.1f' % c, 'turned by', np.round(v[:3], 4), 'centre', np.round(v[3:6], 4), 'h %.3f half lengths %.3f %.3f focal %.0f outline %.4f' % (v[6], v[8], v[9], v[16], np.sqrt((m ** 2).mean())))
    print('marks off by', {k: round(float(np.sqrt((a[[i for i, q in enumerate(tag) if q == k and sure[i]]] ** 2).mean())), 3) for k in M if k != 'r+120'}, '| not fitted: r+120', np.round(a[[i for i, q in enumerate(tag) if q == 'r+120']], 3))
    json.dump(dict(x=v[:10].tolist(), cam=v[10:].tolist(), size=[W, H]), open(OUT + 'egg.json', 'w'))
