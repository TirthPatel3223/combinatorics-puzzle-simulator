"""Fits of the Skewb family.  python tools/remold/skewbs.py <name> ..."""
import sys, json, itertools, numpy as np, torch; sys.path.insert(0, 'tools/remold')
from fit import *; from shapes import *; from views import raw, place, PHOTOS, ROOT
S3 = 3 ** -.5
CV = [(1, 1, 1), (-1, 1, 1), (-1, 1, -1), (1, 1, -1), (1, -1, 1), (-1, -1, 1), (1, -1, -1)]   # near top, left, back, right, near bottom, bottom left, bottom right
def photo(key, marks, pts, **k):
    p = Photo(ROOT + PHOTOS[key][0], PHOTOS[key][1], **k); ok = [i for i, m in enumerate(marks) if m is not None]
    e = p.pose([pts[i] for i in ok], place(key, [marks[i] for i in ok])); print(key, 'marks off by', round(e, 1), 'px of', p.S, flush=True); return p
def dodeca_pts(order=1):
    """P0, the three edges' far ends and the other corners of faces A, B, C that meet at P0."""
    V = verts(DODECA); P0, f = V[0]; A, B, C = f; n = np.array(DODECA)
    if np.linalg.det(n[[A, B, C]]) * order < 0: B, C = C, B
    at = lambda *s: next(p for p, g in V if set(s) <= set(g) and not np.allclose(p, P0))
    ring = lambda F, p, q: next(v for v, g in V if F in g and abs(np.linalg.norm(v - p) - np.linalg.norm(P0 - at(A, B))) < 1e-4 and not np.allclose(v, P0) and not np.allclose(v, q))
    ab, bc, ca = at(A, B), at(B, C), at(C, A); return [P0, ab, bc, ca, ring(A, ab, P0), ring(A, ca, P0), ring(B, bc, P0), ring(B, ab, P0), ring(C, ca, P0), ring(C, bc, P0)]
def dodeca_photo(key, marks, **k):
    best = None
    for o in (1, -1):
        p = Photo(ROOT + PHOTOS[key][0], PHOTOS[key][1], **k); e = p.pose([q for q, m in zip(dodeca_pts(o), marks) if m], place(key, [m for m in marks if m]))
        if best is None or e < best[0]: best = (e, p)
    print(key, 'marks off by', round(best[0], 1), 'px of', best[1].S, flush=True); return best[1]
def group(ns):
    """Rotations that keep a set of directions."""
    ns = np.asarray(ns, float); out = []; a, b = ns[0], next(n for n in ns[1:] if abs(n @ ns[0]) < .999); F = lambda u, v: np.stack([u, np.cross(u, v) / np.linalg.norm(np.cross(u, v)), np.cross(u, np.cross(u, v)) / np.linalg.norm(np.cross(u, v))], 1); B = F(a, b)
    for c in ns:
        for d in ns:
            if abs(c @ d - a @ b) > 1e-6: continue
            R = F(c, d) @ B.T
            if all(np.min(np.linalg.norm(ns - R @ n, axis=1)) < 1e-6 for n in ns): out.append(R)
    return out
def spin(fit, i, G):
    """The puzzle looks different from its several sides: the best of its body's turns for photo i."""
    from scipy.spatial.transform import Rotation as Rn; p = fit.photos[i]; c = p.cam.clone(); got = []
    for R in G:
        q = c.clone(); q[:3] = torch.tensor((Rn.from_rotvec(c[:3].cpu().numpy()) * Rn.from_matrix(R)).as_rotvec().astype(np.float32), device=DEV)
        with torch.no_grad(): got.append((fit.loss(i, 160, 1.5, .015, cam=q)[0].item(), q))
    got.sort(key=lambda t: t[0]); p.cam = got[0][1]; print('  turns', [round(g[0], 4) for g in got[:6]], flush=True)
cube = [('plane', n, 1.) for n in CUBE]
diag = lambda R=None, c=None: [('plane', (R @ T(n)) if R is not None else n, 0. if c is None else (R @ T(n) if R is not None else T(n)) @ c) for n in DIAG]
def fisher():
    p = photo('fisher1', [(293, 205), (5, 125), (240, 15), (520, 95), (295, 550), (15, 450), (513, 430)], CV)
    # square cuts on +z: the Skewb's cube is turned 45 degrees about z
    f = Fit(lambda x: dict(body=cube, cuts=diag(about((0, 0, 1), x['a']))), dict(a=np.pi / 4), [p], border=.012); f.run(free=[], prior=0); f.run(((260, 1, .01, 80), (360, .7, .008, 60)), free=['a']); f.save('fisher')
def skewskewb():
    M = {'skew1': [(337, 152), (28, 63), None, (576, 73), (309, 548), (17, 410), (537, 417)], 'skew2': [(305, 292), (13, 138), (249, 24), (527, 131), (288, 593), (20, 443), (509, 421)], 'skew3': [(345, 248), (15, 115), None, (590, 80), (345, 590), (25, 440), None]}
    ph = [photo(k, m, CV) for k, m in M.items()]; from scipy.spatial.transform import Rotation as Rn; G24 = group(CUBE)
    def model(x, P, n): q = T(DIAG) @ rots(x['r']).transpose(1, 2); return plane_room(q, (q @ x['c'][:, :, None])[..., 0], P[None], n[None])[1].min(2).values
    rng = np.random.default_rng(1); N = 1536; got = search(ph[1], cube, model, dict(r=Rn.random(N, random_state=1).as_rotvec(), c=rng.uniform(-.15, .15, (N, 3))), dark=lambda l: ((.38 - l[..., 0]) / .2).clamp(0, 1), steps=90); print([(round(a, 3), np.round(b['c'], 3).tolist(), np.round(np.sort(np.abs(Rn.from_rotvec(b['r']).as_matrix() @ np.array(DIAG).T).T, 1), 2).tolist()) for a, b in got[:3]], flush=True)
    f = Fit(lambda x: dict(body=cube, cuts=diag(rot(x['r']), x['c'])), dict(r=got[0][1]['r'], c=got[0][1]['c']), ph, border=.05, own=True)
    for i in (0, 2): spin(f, i, G24)
    f.run(((180, 2, .02, 60), (300, 1, .01, 60)), lr=dict(r=.01)); f.save('skewskewb'); print(np.round(rot(f.x['r']).cpu().numpy() @ np.array(DIAG).T, 3).T)
def mirror():
    M = {'mirror1': [(347, 187), (25, 97), (283, 18), (593, 97), (320, 585), (18, 450), (550, 440)], 'mirror2': [(365, 180), (22, 90), (255, 22), (592, 100), (330, 588), (12, 445), (550, 455)]}
    ph = [photo(k, m, CV, blank=[(440, 105, 468, 510)] if k == 'mirror1' else []) for k, m in M.items()]
    def model(x, P, n): q = T(DIAG)[None].expand(len(x['c']), 4, 3); return plane_room(q, (q @ x['c'][:, :, None])[..., 0], P[None], n[None])[1].min(2).values
    rng = np.random.default_rng(0); two = []
    for p, dark in zip(ph, (lambda l: ((l[..., 0] - .3) / .5).clamp(0, 1), lambda l: ((l[..., 1] - .15) / .3).clamp(0, 1))): got = search(p, cube, model, dict(c=rng.uniform(-.35, .35, (256, 3))), dark=dark); print([(round(a, 3), np.round(b['c'], 3).tolist()) for a, b in got[:4]], flush=True); two.append(got[0][1]['c'])
    f = Fit(lambda x: dict(body=cube, cuts=diag(None, x['c'])), dict(c=two[0]), ph, border=.04, own=True); spin(f, 1, group(CUBE)); f.run(lr=dict(c=.01)); f.save('mirror')
def ghost():
    M = {'ghost1': [(315, 255), (15, 148), (245, 27), (540, 125), (312, 595), (25, 480), (525, 460)], 'ghost2': [(270, 270), (23, 145), (297, 32), (545, 140), (290, 597), (50, 480), (548, 465)]}
    ph = [photo(k, m, CV) for k, m in M.items()]; from scipy.spatial.transform import Rotation as Rn; got = []
    def build(x):
        R = rot(x['r']); q = R @ T(DIAG[0]); c = x['c']; cuts = diag(R, c); return dict(body=cube, cuts=cuts, pre=[(q, x['a'], [(0, 1)])] if 'a' in x else [])
    def model(x, P, n):
        q = T(DIAG) @ rots(x['r']).transpose(1, 2); d = (q @ x['c'][:, :, None])[..., 0]; u = q[:, 0]; a, g = plane_room(q[:, :1], d[:, :1], P[None], n[None]); inn = a[..., 0] > 0; M = rots(-u * x['a'][:, None]).transpose(1, 2); P2 = torch.where(inn[..., None], P[None] @ M, P[None]); n2 = torch.where(inn[..., None], n[None] @ M, n[None]); return torch.minimum(g[..., 0], plane_room(q, d, P2, n2)[1].min(2).values)
    rng = np.random.default_rng(0); N = 4096; got = search(ph[0], cube, model, dict(r=Rn.random(N, random_state=2).as_rotvec(), c=rng.uniform(-.2, .2, (N, 3)), a=rng.uniform(-1.05, 1.05, N)))
    print([(round(a, 3), {k: np.round(v, 2).tolist() for k, v in b.items()}) for a, b in got], flush=True)
    f = Fit(build, got[0][1], ph, border=.05, own=True); f.run(lr=dict(r=.01, c=.01, a=.01)); f.save('ghost')
def sail():
    M = {'sail1': [(375, 185), (38, 130), None, (570, 90), (365, 565), (40, 500), (565, 460)], 'sail2': [(350, 185), (12, 120), None, (560, 80), (345, 572), (15, 495), (555, 455)]}
    ph = [photo(k, m, CV) for k, m in M.items()]; f = Fit(lambda x: dict(body=cube, cuts=diag()), {}, ph, border=.04, own=True); f.run(); f.save('sail')
def ultimate():
    sub = lambda m, ox, oy: [(x - ox, y - oy) for x, y in m]
    M = {'ult3': sub([(942, 870), (938, 1100), (1110, 780), (735, 790), (745, 1125), (627, 935), (1172, 925), (1080, 1100), (808, 640), (1035, 650)], 600, 600), 'ult4': sub([(1492, 885), (1495, 1128), (1685, 775), (1298, 795), (1325, 1135), (1222, 950), (1782, 940), (1700, 1120), (1390, 650), (1610, 645)], 1200, 600), 'ult1': sub([(1598, 165), (1640, 385), (1650, 75), (1348, 165), (1482, 492), (1308, 375), (1765, 205), (1757, 385), (1330, 75), (1500, 18)], 1200, 0)}
    ph = [dodeca_photo(k, m) for k, m in M.items()]; f = Fit(lambda x: dict(body=[('plane', n, 1.) for n in DODECA], cuts=diag()), {}, ph, border=.05, own=True)
    for i in range(3): spin(f, i, group(DODECA))
    f.run(); f.save('ultimate')
def qmega():
    sub = lambda m, ox, oy: [(x - ox, y - oy) for x, y in m]
    ph = [dodeca_photo('qm2', sub([(290, 1365), (285, 1605), (478, 1318), (110, 1312), (110, 1655), (5, 1490), (578, 1495), (480, 1660), (190, 1213), (400, 1215)], 0, 1200))]
    V = verts(DODECA); F = [p for p, g in V if 0 in g]; n = np.array(DODECA[0]); c = np.mean(F, 0); u = F[0] - c; w = np.cross(n, u); F.sort(key=lambda p: np.arctan2((p - c) @ w, (p - c) @ u)); out = [min((v for v, g in V if 0 not in g), key=lambda v: np.linalg.norm(v - p)) for p in F]
    W = sub([(1455, 745), (1285, 870), (1325, 1085), (1580, 1085), (1625, 870)], 1200, 600); O = sub([(1455, 628), (1200, 835), (1290, 1150), (1650, 1140), (1748, 835)], 1200, 600)
    q = Photo(ROOT + PHOTOS['qm1'][0], PHOTOS['qm1'][1]); print('qm1', round(q.pose(F + out, place('qm1', W + O)), 1)); ph.append(q)
    f = Fit(lambda x: dict(body=[('plane', n, 1.) for n in DODECA], cuts=[('plane', n, x['c']) for n in CUBE]), dict(c=.33), ph, border=.05, own=True)
    for i in range(2): spin(f, i, group(DODECA))
    f.run(); f.save('qmega')
RD = [nrm(v) for v in itertools.product((-1, 0, 1), repeat=3) if sum(map(abs, v)) == 2]
def qdodeca():
    R2 = 2 ** .5; pts = [np.array(v, float) / R2 for v in ((2, 0, 0), (0, 2, 0), (1, 1, 1), (1, 1, -1))]; ph = []   # the face x + y; acute ends first; inscribed radius 1
    top = [np.array(v, float) / R2 for v in ((0, 0, 2), (1, -1, 1))]
    for k, m in (('qd1', [(455, 142), (110, 405), (178, 142), (385, 405)]), ('qd2', [(485, 137), (110, 410), (190, 142), (400, 410)])):
        best = None
        for order in ((0, 1, 2, 3), (0, 1, 3, 2)):
            p = Photo(ROOT + PHOTOS[k][0], PHOTOS[k][1]); e = p.pose([pts[i] for i in order], place(k, m))
            f = Fit(lambda x: dict(body=[('plane', n, 1.) for n in RD], cuts=diag()), {}, [p], border=.05); f.run(((120, 3, .03, 80),), verbose=False)
            if best is None or f.each[0] < best[0]: best = (f.each[0], p, e)
        print(k, best[0], best[2]); ph.append(best[1])
    f = Fit(lambda x: dict(body=[('plane', n, 1.) for n in RD], cuts=diag()), {}, ph, border=.05, own=True); f.run(); f.save('qdodeca')
def xtreme():
    M = {'xt1': [(263, 250), (67, 150), (305, 65), (503, 140), (275, 530), (82, 425), (500, 430)], 'xt2': [(318, 245), (65, 145), (305, 52), (550, 150), (322, 555), (82, 455), (545, 455)], 'xt3': [(280, 215), (23, 110), (312, 5), (575, 110), (292, 580), (40, 480), (575, 485)]}
    ph = [photo(k, m, CV, blank=[(515, 680, 700, 740)] if k != 'xt3' else []) for k, m in M.items()]; pairs = [(a, b) for a, b in itertools.combinations(OCTA, 2) if sum(1 for x, y in zip(a, b) if x * y < 0) == 1]
    def build(x):
        return dict(body=cube, cuts=diag(), notches=[[('plane', tuple(-v for v in a), -x['d']), ('plane', tuple(-v for v in b), -x['d'])] for a, b in pairs])
    f = Fit(build, dict(d=1.3 * S3), ph, border=.05, own=True); f.run(((140, 2.5, .03, 40), (220, 1.2, .012, 40))); f.save('xtreme')
if __name__ == '__main__':
    for n in sys.argv[1:]: globals()[n]()
