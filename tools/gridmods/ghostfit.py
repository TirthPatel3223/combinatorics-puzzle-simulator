"""Fits Manqube's ghosts (an NxNxN tilted inside a solid, its layers at angles of their own) to several photos at once.
  python tools/gridmods/ghostfit.py <hex3|bip3|bip4|oct3|oct4|dod4|ico4> [photos to leave out of the fit, a,b]   or: cameras, to check the marked corners alone
1. A camera for every photo from marked corners of the body (which corner is which only up to the body's symmetry).
2. The main axis: its cuts are whole planes, so the plastic, summed over planes across a direction, has peaks there.
3. The angle of every layer and the middle of its grid: the same sums within one layer.
4. The layers stacked along any of the grid's three axes: a groove line that holds for one photo by chance does not hold for the next.
5. Which of the body's symmetries takes each other photo to the first, the angles scanned again each time; then everything refined together.
   Photos left out are placed last, on the finished shape.
With fit-out/ghosts21/<kind>-start.json (an earlier result) it goes on from there: steps 2 to 4 are left out.
Lengths are in units of the body in BODIES. Pictures and numbers go to fit-out/ghosts21/."""
import itertools, json, math, os, sys, time
import numpy as np, torch, cv2
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation as Rn
torch.set_num_threads(6); torch.set_default_device('cuda' if torch.cuda.is_available() else 'cpu')
PH, OUT = 'dev-assets/ghosts21/photos', 'fit-out/ghosts21'
os.makedirs(OUT, exist_ok=True)
PHI = (1 + 5 ** .5) / 2
LENS = .3   # log of the focal length in picture widths: the photos that settle it by themselves give 0.1 to 0.6, as a phone does; the others are held near that
ring = lambda n, r, y, a0=0: [[r * math.sin(a0 + 2 * math.pi * k / n), y, r * math.cos(a0 + 2 * math.pi * k / n)] for k in range(n)]
def icosa():
    v = []
    for a, b in itertools.product((1, -1), (PHI, -PHI)): v += [[0, a, b], [a, b, 0], [b, 0, a]]
    return np.array(v, float)
def dodeca():
    v = [list(p) for p in itertools.product((1, -1), repeat=3)]
    for a, b in itertools.product((1 / PHI, -1 / PHI), (PHI, -PHI)): v += [[0, a, b], [a, b, 0], [b, 0, a]]
    return np.array(v, float)
def unit(v, r):  # scaled to an inradius
    h = ConvexHull(v); return v * r / -h.equations[:, 3].max()
BODIES = {'prism': np.array(ring(6, 2 / 3 ** .5, 1, math.pi / 6) + ring(6, 2 / 3 ** .5, -1, math.pi / 6)), 'dipyramid': np.array([[0, 1, 0]] + ring(6, 1.4, 0, math.pi / 6) + [[0, -1, 0]]),
          'octa': 3 ** .5 * np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, -1, 0]], float), 'dodeca': unit(dodeca(), 1), 'icosa': unit(icosa(), 1)}
BODIES['square'] = BODIES['octa'].copy()   # the same with a height of its own: a square double pyramid
_ = None
# name: body, layers, start height, colours (plastic, sticker), photos: a corner with those round it counter-clockwise (or a face's corners), then others.
P = {
 'hex3': ('prism', 3, 1., {'212456': ([(435,432),(835,375),(833,212),(565,130),(283,158),(157,297)], [(755,845),(450,925),(215,765)]), '212517': ([(495,550),(773,437),(727,222),(467,114),(203,185),(183,395)], [(447,867),(192,745),(675,752)]), '212708': ([(540,435),(787,305),(668,150),(373,97),(125,188),(163,380)], [(497,860),(210,785),(693,710)])}),
 'bip3': ('dipyramid', 3, 1.2, {'215620': ([(445,487),(830,375),(568,85),(215,182),(140,525),(380,768),(713,700)], []), '215642': ([(420,498),(778,543),(640,212),(312,190),(132,470),(268,758),(575,798)], [])}),
 'bip4': ('dipyramid', 4, 1.2, {'044755': ([(317,490),(888,665),(782,205),(383,112),(108,385),(168,778),(537,950)], []), '044845': ([(487,540),(900,482),(680,110),(268,118),(60,475),(258,855),(700,860)], []), '045112': ([(568,480),(910,410),(668,85),(258,145),(103,505),(345,828),(750,780)], [])}),
 'oct3': ('square', 3, .76, {'213518': ([(338,440),(830,232),(282,118),(150,670),(690,828)], []), '213556': ([(472,510),(790,175),(148,183),(178,818),(795,798)], []), '213717': ([(490,90),(872,425),_,(75,382),(467,718)], []),
                          '213733': ([(500,123),(868,555),_,(118,303),(280,720)], []), '213816': ([(552,43),(925,455),_,(78,345),(475,675)], [])}),
 'oct4': ('octa', 4, 1., {'192450': ([(270,550),(912,215),(180,78),(68,762),(730,950)], []), '192618': ([(510,412),(750,98),(185,125),(225,690),(772,650)], []), '192645': ([(130,470),(930,320),(365,78),_,(600,980)], [])}),
 'dod4': ('dodeca', 4, 1., {'115601': ([(635,325),(295,365),(245,680),(530,825),(775,615)], [(670,140),(450,80),(230,220),(132,632),(860,540)]), '115534': ([(685,285),(487,350),(487,725),(760,745),(890,475)], [(645,65),(340,65),(100,490),(255,752)]),
                            '115623': ([(610,490),(270,470),(205,738),(445,910),(690,795)], [(260,245),(520,142),(740,272),(880,410),(860,700),(180,365),(150,635)]), '115640': ([(735,305),(415,408),(410,735),(685,793),(878,545)], [(230,255),(395,68),(680,92),(115,440),(210,705)]),
                            '115722': ([(735,205),(578,75),(283,135),(272,350),(530,405)], [(885,405),(160,590)])}),
 'ico4': ('icosa', 4, 1., {'155743': ([(490,260),(740,138),(420,95),(222,372),(440,640),(782,495)], []), '155800': ([(362,262),(685,140),(390,98),(200,352),(345,615),(665,500)], [(640,635),(800,408)]), '155656': ([(410,280),(712,208),(475,105),(293,315),(378,565),(645,520)], [(803,425),(625,598)])}),
}
def plastic(kind, im):
    """0 on a sticker, 1 on plastic; im is BGR in 0..1."""
    b, g, r = im[..., 0], im[..., 1], im[..., 2]; hi, lo = im.max(-1), im.min(-1); sat = (hi - lo) / (hi + .02)
    v = {'hex3': (sat - .2) / .4, 'bip3': (.52 - hi) / .25, 'bip4': (b - r) / .3 + .5, 'oct3': (b - r) / .3 + .5, 'oct4': (.45 - sat) / .25, 'dod4': (.5 - hi) / .2 , 'ico4': (.36 - g) / .15}[kind]
    return np.clip(v, 0, 1).astype(np.float32)
AWAY = {'oct3': .1}   # how far the grid's middle may lie from the body's; planes through grooves marked by hand show that this one is off centre
def rot(r):
    th = torch.sqrt((r * r).sum(-1) + 1e-12); k = r / th[..., None]; z = torch.zeros_like(th)
    K = torch.stack([z, -k[..., 2], k[..., 1], k[..., 2], z, -k[..., 0], -k[..., 1], k[..., 0], z], -1).reshape(*r.shape[:-1], 3, 3)
    return torch.eye(3) + torch.sin(th)[..., None, None] * K + (1 - torch.cos(th))[..., None, None] * K @ K
def project(c, X, wh):
    """c: turn, shift, log distance, log focal length (in picture widths)."""
    Q = X @ rot(c[:3]).T; z = torch.exp(c[5]) - Q[:, 2]; f = torch.exp(c[6]) * wh[0]
    return torch.stack([f * (Q[:, 0] + c[3]) / z + wh[0] / 2, -f * (Q[:, 1] + c[4]) / z + wh[1] / 2], -1)
def flat(c, X, wh):
    """project without torch, for the marked corners."""
    Q = Rn.from_rotvec(c[:3]).apply(X); z = np.maximum(math.exp(c[5]) - Q[:, 2], .05); f = math.exp(c[6]) * wh[0]
    return np.stack([f * (Q[:, 0] + c[3]) / z + wh[0] / 2, -f * (Q[:, 1] + c[4]) / z + wh[1] / 2], -1)
class Solid:
    def __init__(s, body, n=60):
        s.V0 = BODIES[body]; H = ConvexHull(s.V0 * [1, 1.1, 1]); s.kind = body
        eq = np.round(H.equations, 6); groups = {}
        for t, e in zip(H.simplices, eq): groups.setdefault(tuple(e), []).append(t)
        s.faces = []
        for e, ts in groups.items():
            idx = sorted(set(np.concatenate(ts))); c = s.V0[idx].mean(0); nn = np.array(e[:3]); u = s.V0[idx[0]] - c; u /= np.linalg.norm(u); w = np.cross(nn, u)
            s.faces.append(sorted(idx, key=lambda i: math.atan2((s.V0[i] - c) @ w, (s.V0[i] - c) @ u)))
        bary, tri, face = [], [], []
        for f, idx in enumerate(s.faces):
            for a, b in zip(idx[1:], idx[2:]):
                g = [(i / n, j / n) for i in range(n) for j in range(n - i)]
                bary += [(1 - i - j - 2 / (3 * n), i + 1 / (3 * n), j + 1 / (3 * n)) for i, j in g]; tri += [(idx[0], a, b)] * len(g); face += [f] * len(g)
        s.bary, s.tri, s.face = torch.tensor(bary, dtype=torch.float32), torch.tensor(np.array(tri)), torch.tensor(face)
        # Rotations of the body onto itself.
        s.sym = []
        V = s.V0
        for g in (Rn.create_group({'octa': 'O', 'dodeca': 'I', 'icosa': 'I'}.get(body, 'D6'), axis='Y') if body in ('prism', 'dipyramid') else Rn.create_group({'octa': 'O', 'square': 'O'}.get(body, 'I'))).as_matrix():
            for pre in (np.eye(3),):
                W = V @ (pre @ g).T
                if np.abs(np.linalg.norm(W[:, None] - V[None], axis=-1).min(1)).max() < 1e-5: s.sym.append(g)
        if body in ('dodeca', 'icosa') and len(s.sym) < 60:  # scipy's group stands otherwise: find them from the corners
            s.sym = []; a, b = V[0], V[np.argsort(np.linalg.norm(V - V[0], axis=1))[1]]; A = np.stack([a, b, np.cross(a, b)], 1); e = np.linalg.norm(a - b)
            for p in V:
                for q in V:
                    if abs(np.linalg.norm(p - q) - e) < 1e-6: g = np.stack([p, q, np.cross(p, q)], 1) @ np.linalg.inv(A); s.sym.append(g)
        s.sym = [np.array(g) for g in s.sym]
    def verts(s, h): return torch.tensor(s.V0, dtype=torch.float32) * torch.stack([torch.ones(()), h, torch.ones(())])
    def points(s, h):
        V = s.verts(h); X = (V[s.tri] * s.bary[..., None]).sum(1); n, d, area = [], [], []
        for idx in s.faces: a, b, c = V[idx[0]], V[idx[1]], V[idx[2]]; m = torch.linalg.cross(b - a, c - a); m = m / m.norm(); n.append(m); d.append(m @ a)
        T = V[s.tri]; ar = torch.linalg.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]).norm(dim=1).detach(); return X, torch.stack(n), torch.stack(d), ar
def camera(S, h, seed, more, wh, way=None):
    """way: which corner of the body plays each corner's part, for bodies whose corners differ."""
    V = (S.V0 if way is None else S.V0[way]) * [1, h, 1]; best = None
    def fit(ids, q, starts):
        X = V[ids]; q = np.array(q, float); go = lambda c0, n: least_squares(lambda c: np.r_[(flat(c, X, wh) - q).ravel(), 0, 20 * (c[6] - LENS)], c0, loss='soft_l1', f_scale=8, max_nfev=n)
        return go(min((go(c0, 40) for c0 in starts), key=lambda r: r.cost).x, 300)
    if S.kind == 'prism': ids = list(range(6))
    elif S.kind == 'dodeca': ids = S.faces[0]
    elif S.kind == 'icosa':
        c = V[0]; nb = [i for i in range(12) if 0 < np.linalg.norm(V[i] - c) < 1.3 * np.sort(np.linalg.norm(V - c, axis=1))[1]]; n = c / np.linalg.norm(c); u = V[nb[0]] - n * (V[nb[0]] @ n); u /= np.linalg.norm(u); w = np.cross(n, u); ids = [0] + sorted(nb, key=lambda i: math.atan2(V[i] @ w, V[i] @ u))
    else: ids = [0] + list(range(1, len(V) - 1))
    ok = [i for i, p in enumerate(seed) if p]; ids = [ids[i] for i in ok]; q = [seed[i] for i in ok]; size = np.ptp(np.array(q), 0).max(); n = V[ids].mean(0); n /= np.linalg.norm(n); starts = []
    mid = np.mean(q, 0) - np.array(wh) / 2
    R0 = Rn.align_vectors([[0, 0, 1]], [n])[0]
    for a in range(0, 360, 30):
        for tilt in ((0, 0), (.5, 0), (-.5, 0), (0, .5), (0, -.5), (1, 0), (-1, 0), (0, 1), (0, -1)):
            R = Rn.from_rotvec([*tilt, 0]) * Rn.from_euler('z', a, degrees=True) * R0; d = 2.6 * math.exp(LENS) * wh[0] / size; starts.append(np.r_[R.as_rotvec(), mid[0] * d / math.exp(LENS) / wh[0], -mid[1] * d / math.exp(LENS) / wh[0], math.log(d), LENS])
    err = [np.abs(flat(c, V[ids], wh) - q).sum() for c in starts]
    b = fit(ids, q, [starts[i] for i in np.argsort(err)[:12]])
    for _i in range(2 if more else 0):
        p = flat(b.x, V, wh); R = Rn.from_rotvec(b.x[:3]).as_matrix(); eye = R.T @ np.array([-b.x[3], -b.x[4], math.exp(b.x[5])])
        near = [i for i in range(len(V)) if any(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ (eye - V[f[0]]) > 0 for f in S.faces if i in f)]
        add = [near[int(np.argmin([np.hypot(*(p[i] - m)) for i in near]))] for m in more]; b = fit(ids + add, q + more, [b.x])
    res = b.fun[:-2].reshape(-1, 2); return b.x, np.hypot(*res.T)
def look(img, q):
    H, W = img.shape[-2:]; g = torch.stack([(q[:, 0] + .5) / W * 2 - 1, (q[:, 1] + .5) / H * 2 - 1], -1)
    return torch.nn.functional.grid_sample(img[None, None], g[None, None], align_corners=False, padding_mode='border')[0, 0, 0]
def cuts_of(N, u, wide):
    """Positions of the cuts from the middle: u is a layer; the 4-layer ones have 0 and one on either side."""
    return torch.stack([-u, u]) / 2 if N == 3 else torch.stack([-u, 0 * u, u])
class Fit:
    """x: turn of the mechanism 3, middle 3, layer thickness, angles of the N layers, body height, border of cuts, border of edges."""
    def __init__(s, kind, skip=()):
        s.kind = kind; body, s.N, h0, ph = P[kind]; s.fine, s.rough = Solid(body), Solid(body, 34); s.S = s.rough; s.h0 = h0; s.names = [k for k in ph if k not in skip]; s.cams, s.img, s.wh = {}, {}, {}
        for k in ph:
            im = cv2.imread(f'{PH}/{kind}-{k}.jpg'); im = cv2.resize(im, (1000, round(1000 * im.shape[0] / im.shape[1])), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; s.wh[k] = (1000, im.shape[0]); s.img[k] = torch.tensor(cv2.GaussianBlur(plastic(kind, im), (0, 0), 1.)); s.__dict__.setdefault('rgb', {})[k] = im
        hs = np.arange(.7, 1.75, .05) if body in ('prism', 'dipyramid') else [h0]
        tot = [sum((camera(s.S, h, *ph[k], s.wh[k])[1] ** 2).sum() for k in list(ph)[:2]) for h in hs] if len(hs) > 1 else [0]; s.h = float(hs[int(np.argmin(tot))])
        for k in ph: s.cams[k], e = camera(s.S, s.h, *ph[k], s.wh[k]); print(k, 'corners off by', e.round(0), 'px; log f', round(s.cams[k][6], 2), flush=True)
        print('height', round(s.h, 2))
        if body == 'square':   # a marked corner can be a tip or one of the waist: every way that the marks allow is a start
            s.ways = {}
            for k in ph:
                got = [camera(s.S, s.h, *ph[k], s.wh[k], np.linalg.norm((s.S.V0 @ g.T)[:, None] - s.S.V0[None], axis=-1).argmin(1)) for g in s.S.sym]
                s.ways[k] = [c for c, e in got if np.sqrt((e ** 2).mean()) < 14]; print(k, 'ways', len(s.ways[k]), 'off by', sorted(round(float(np.sqrt((e ** 2).mean())), 1) for c, e in got), flush=True)
    def seen(s, k, cam, h, need=.15):
        X, n, d, ar = s.S.points(h); R = rot(cam[:3]); eye = R.T @ torch.stack([-cam[3], -cam[4], torch.exp(cam[5])]); v = eye - X; cos = (v * n[s.S.face]).sum(1) / v.norm(dim=1); on = cos > need
        q = project(cam, X[on], s.wh[k]); f = s.S.face[on]; nn = n[f]; val = look(s.img[k], q)
        out = (d[None] - X[on] @ n.T); c = nn @ n.T; e = torch.where(c.abs() > .999, torch.full_like(c, 9.), out / torch.sqrt((1 - c * c).clamp_min(1e-3))).min(1).values
        return X[on], nn, val, e, (cos[on] * ar[on]).detach()
    def held(s, k, cam, h):
        """How far the body's corners are from the marked ones, in hundredths of the picture: a mark belongs to the nearest corner on the near side."""
        V = s.S.verts(h); q = project(cam, V, s.wh[k]); m = torch.tensor([p for p in P[s.kind][3][k][0] + P[s.kind][3][k][1] if p], dtype=torch.float32); z = (V @ rot(cam[:3]).T)[:, 2]
        d = torch.linalg.norm(q[None] - m[:, None], dim=-1); i = (d.detach() - 60 * z.detach()).argmin(1); e = d[torch.arange(len(m)), i] / 10; return (e * e / (1 + e * e)).mean()
    def grooves(s, x, X, nn):
        """Distance within the face to the nearest cut."""
        R = rot(x[:3]); q = (X - x[3:6]) @ R; m = nn @ R; c = cuts_of(s.N, x[6], 0); flat = lambda v, a: v / torch.sqrt((1 - a * a).clamp_min(.02))
        d = flat((q[:, 1:2] - c[None]).abs().min(1).values, m[:, 1]); layer = (q[:, 1:2] > c[None]).sum(1); t = x[7:7 + s.N][layer]; cs, sn = torch.cos(t), torch.sin(t)
        for a, b in (((cs, sn)), ((-sn, cs))): d = torch.minimum(d, flat(((a * q[:, 0] + b * q[:, 2])[:, None] - c[None]).abs().min(1).values, a * m[:, 0] + b * m[:, 2]))
        return d
    def loss(s, k, x, cam, tau, inner=False):
        X, nn, val, e, w = s.seen(k, cam, x[-3]); d = s.grooves(x, X, nn); p = torch.maximum(torch.sigmoid((torch.exp(x[-2]) - d) / tau), torch.sigmoid((torch.exp(x[-1]) - e) / tau)); 
        if inner: on = e > .06; p, val, w = p[on], val[on], w[on]
        w = w / w.sum(); a, b = p - (p * w).sum(), val - (val * w).sum(); return 1 - (a * b * w).sum() / torch.sqrt((a * a * w).sum() * (b * b * w).sum() + 1e-9)
    # ------------------------------------------------------------------------------------------------ first guess
    def axis(s, k, top=18):
        """Directions whose planes hold the plastic, by sums over planes."""
        cam = torch.tensor(s.cams[k], dtype=torch.float32); X, nn, val, e, w = s.seen(k, cam, torch.tensor(s.h)); on = e > .07; X, nn, val, w = X[on].cpu().numpy(), nn[on].cpu().numpy(), val[on].cpu().numpy(), w[on].cpu().numpy()
        V = s.S.V0 * [1, s.h, 1]; near = np.sort(np.linalg.norm(V[:, None] - V[None], axis=-1), 1)[:, 1].max() * 1.05
        own = [*V, *(V[a] + V[b] for a in range(len(V)) for b in range(a) if np.linalg.norm(V[a] - V[b]) < near), *(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) for f in s.S.faces)]; natural = []
        for v in own:
            if (l := np.linalg.norm(v)) > .05 and all(abs(v @ q) / l < .999 for q in natural): natural.append(v / l)
        i = np.arange(6000) + .5; z = i / 6000; a = math.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(a) * np.sqrt(1 - z * z), np.sin(a) * np.sqrt(1 - z * z), z], 1); D = np.vstack([D, natural]); got = []; rng = np.arange(.34, .5, .02) if s.N == 3 else np.arange(.26, .38, .02)
        B = .02; lo = -2; nb = 200
        for v in D:
            j = ((X @ v - lo) / B).astype(int); m = np.bincount(j, w, nb); pl = np.bincount(j, w * val, nb); f = np.where(m > .01 * m.sum(), pl / np.maximum(m, 1e-9), 0); f = np.convolve(f, [.25, .5, .25], 'same')
            for u in rng:
                sh = int(round(u / B)); c = f + np.roll(f, -sh) if s.N == 3 else f + np.roll(f, -sh) + np.roll(f, -2 * sh)
                at = lo + (np.arange(nb) + .5) * B + u * (.5 if s.N == 3 else 1); c = np.where(np.abs(at) < .05, c, -1); t = int(np.argmax(c)); got.append((c[t] / (s.N - 1), v, u, lo + (t + .5) * B + u * (.5 if s.N == 3 else 1)))
        got.sort(key=lambda g: -g[0]); keep = []
        for v in natural: keep.append(next(g for g in got if abs(g[1] @ v) > .9999))   # a corner, the middle of an edge or square to a side: always tried
        top += len(keep)
        for g in got:
            if all(abs(g[1] @ q[1]) < math.cos(.06) or abs(g[2] - q[2]) > .05 for q in keep): keep.append(g)
            if len(keep) == top: break
        return keep
    def grid(s, k, g):
        """The angles of the layers and the middle of the grid across the main axis."""
        _, v, u, c0 = g; cam = torch.tensor(s.cams[k], dtype=torch.float32); X, nn, val, e, w = [t.cpu().numpy() for t in s.seen(k, cam, torch.tensor(s.h))]; on = e > .06; X, val, w = X[on], val[on], w[on]
        a = np.cross(v, [0, 1, 0] if abs(v[1]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a); b = np.cross(a, v); R = np.stack([a, v, b], 1); y = X @ v - c0; cut = np.array([-u / 2, u / 2] if s.N == 3 else [-u, 0, u]); lay = (y[:, None] > cut).sum(1); far = np.abs(y[:, None] - cut).min(1) > .05
        B = .025; nb = 160; prof = {}
        A = np.radians(np.arange(0, 180, 1.5))
        for l in range(s.N):
            o = (lay == l) & far
            for i, t in enumerate(A):
                j = ((X[o] @ (math.cos(t) * a + math.sin(t) * b) + 2) / B).astype(int); m = np.bincount(j, w[o], nb); pl = np.bincount(j, w[o] * val[o], nb); prof[l, i] = (np.convolve(pl, [.25, .5, .25], 'same'), np.convolve(m, [.25, .5, .25], 'same'))
        half = len(A) // 2; total = w.sum(); C = np.array([(x, z) for x in np.arange(-.06, .07, .02) for z in np.arange(-.06, .07, .02)]); J = np.clip((((C @ np.stack([np.cos(A), np.sin(A)]))[..., None] + cut + 2) / B).astype(int), 0, nb - 1); I = np.arange(len(A))[None, :, None]; S, T = 0, []
        for l in range(s.N):
            pl, m = (np.stack([prof[l, i][q] for i in range(len(A))])[I, J].sum(-1) for q in (0, 1)); q = (pl - .45 * m) / total; q = q[:, :half] + q[:, half:]; S = S + q.max(1); T.append(q.argmax(1))
        best = [(S[i], C[i], [A[t[i]] for t in T]) for i in range(len(C))]
        best.sort(key=lambda t: -t[0]); out = []
        for S, c, T in best:
            if all(np.linalg.norm(c - q[1]) > .07 or max(abs(np.array(T) - q[2])) > .1 for q in out): out.append((S, c, T))
            if len(out) == 4: break
        # The angle t turns the grid's own x axis to cos t a + sin t b.
        return [np.r_[Rn.from_matrix(np.stack([a, v, np.cross(a, v)], 1)).as_rotvec(), c0 * v + c[0] * a + c[1] * b, u, [math.atan2(math.sin(t) * (b @ np.cross(a, v)), math.cos(t)) for t in T], s.h, math.log(.05), math.log(.05)] for _, c, T in out]
    def restack(s, x):
        """The same grid with its layers stacked along any of its axes, as axis() gives them (a layer's own two directions count)."""
        R = Rn.from_rotvec(x[:3]).as_matrix(); out = [R[:, 1]]
        for t in x[7:7 + s.N]:
            for v in (math.cos(t) * R[:, 0] + math.sin(t) * R[:, 2], -math.sin(t) * R[:, 0] + math.cos(t) * R[:, 2]):
                if all(abs(v @ q) < math.cos(.06) for q in out): out.append(v)
        return [(0, v, float(x[6]), float(x[3:6] @ v)) for v in out]
    def rescan(s, x, cams, rounds=2, tau=.012, step=2):
        """Every layer's angle tried right round (a quarter turn), one layer at a time, over all these photos."""
        x = np.array(x, float); T = np.radians(np.arange(0, 90, step))
        with torch.no_grad():
            data = [s.seen(k, torch.tensor(np.array(c), dtype=torch.float32), torch.tensor(float(x[-3]))) for k, c in cams.items()]
            def cost(y):
                y = torch.tensor(y, dtype=torch.float32); tot = 0
                for X, nn, val, e, w in data:
                    p = torch.maximum(torch.sigmoid((torch.exp(y[-2]) - s.grooves(y, X, nn)) / tau), torch.sigmoid((torch.exp(y[-1]) - e) / tau)); w = w / w.sum(); a, b = p - (p * w).sum(), val - (val * w).sum(); tot = tot + 1 - (a * b * w).sum() / torch.sqrt((a * a * w).sum() * (b * b * w).sum() + 1e-9)
                return tot
            for _r in range(rounds):
                for l in range(s.N):
                    ys = [np.r_[x[:7 + l], t, x[8 + l:]] for t in [x[7 + l], *T]]; x = ys[int(torch.stack([cost(y) for y in ys]).argmin())]
        return x
    def refine(s, x, cams, steps, tau, lr=.006, names=None, camlr=.002, fix=()):
        x = torch.tensor(np.array(x), dtype=torch.float32).requires_grad_(); names = names or list(cams); cs = {k: torch.tensor(np.array(cams[k]), dtype=torch.float32).requires_grad_() for k in names}
        o = torch.optim.Adam([{'params': [x], 'lr': lr}, {'params': list(cs.values()), 'lr': camlr}])
        for i in range(steps):
            k = i / max(1, steps - 1); t = tau[0] * (tau[1] / tau[0]) ** k; o.param_groups[0]['lr'] = lr * (1 if k < .6 else .3 if k < .85 else .1); o.param_groups[1]['lr'] = camlr * (1 if k < .6 else .3 if k < .85 else .1)
            L = [s.loss(n, x, cs[n], t) for n in names]; tot = sum(L) + sum(.3 * (cs[n][6] - LENS) ** 2 + .3 * s.held(n, cs[n], x[-3]) for n in names) + 60 * torch.relu(x[3:6].norm() - AWAY.get(s.kind, .03)) ** 2; o.zero_grad(); tot.backward()
            for j in fix: x.grad[j] = 0
            if s.S.kind not in ('prism', 'dipyramid', 'square'): x.grad[-3] = 0
            o.step()
        with torch.no_grad(): L = {n: float(s.loss(n, x, cs[n], tau[1])) for n in names}
        return x.detach().cpu().numpy(), {k: c.detach().cpu().numpy() for k, c in cs.items()}, L
    def panel(s, k, x, cam):
        im = (s.rgb[k] * 255).astype(np.uint8); H, W = im.shape[:2]; X, nn, val, e, w = s.seen(k, torch.tensor(cam), torch.tensor(x[-3]), .05); q = project(torch.tensor(cam), X, s.wh[k]).cpu().numpy(); d = s.grooves(torch.tensor(x), X, nn).cpu().numpy(); p = (d < math.exp(x[-2])) | (e.cpu().numpy() < math.exp(x[-1]))
        a = im.copy()
        for (u, v), z in zip(q.astype(int), d):
            if z < .008 and 0 <= u < W and 0 <= v < H: cv2.circle(a, (int(u), int(v)), 1, (255, 0, 255), -1)
        return np.hstack([im, a])
if __name__ == '__main__':
    if sys.argv[1] == 'cameras':
        for k in P: print('==', k); t0 = time.time(); Fit(k); print(f'{time.time() - t0:.0f}s', flush=True)
        sys.exit()
    kind = sys.argv[1]; hold = sys.argv[2].split(',') if len(sys.argv) > 2 else []; t0 = time.time(); F = Fit(kind); lead = F.names[0]; tries, done = [], []; old = f'{OUT}/{kind}-start.json'
    if os.path.exists(old): d = json.load(open(old)); done = [(0, np.array(d['x']), {lead: np.array(d['cams'][lead])})]
    part = f'{OUT}/{kind}-part.json'   # saved after every photo: a run that was stopped goes on from here
    def keep(): json.dump({'x': x.tolist(), 'cams': {k: np.array(c).tolist() for k, c in cams.items()}}, open(part, 'w'))
    if os.path.exists(part): d = json.load(open(part)); done = [(0, np.array(d['x']), {k: np.array(c) for k, c in d['cams'].items()})]; print('goes on with', list(d['cams']), flush=True)
    for g in [] if done else F.axis(lead):
        for x in F.grid(lead, g): x2, c, L = F.refine(x, {lead: F.cams[lead]}, 30, (.03, .02), .01, camlr=0); tries.append((L[lead], x2, g))
    tries.sort(key=lambda t: t[0]); tries and print('first', [(round(t[0], 3), round(t[2][0], 2), t[1][6].round(2)) for t in tries[:6]], f'{time.time() - t0:.0f}s', flush=True)
    for L0, x, g in tries[:4]: x, c, L = F.refine(x, {lead: F.cams[lead]}, 150, (.02, .008)); done.append((L[lead], x, c))
    seen, more = [], []
    for L0, x, c in done if tries else []:
        for g in F.restack(x):
            if any(abs(g[1] @ v) > math.cos(.05) and abs(g[2] - u) < .03 for v, u in seen): continue
            seen.append((g[1], g[2]))
            for y in F.grid(lead, g)[:2]: y = F.rescan(y, c); y, c2, L = F.refine(y, c, 100, (.02, .008)); more.append((L[lead], y, c2))
    done += more; print('stacked', sorted(round(t[0], 3) for t in more)[:6], f'{time.time() - t0:.0f}s', flush=True)
    done.sort(key=lambda t: t[0]); print('one photo', [round(t[0], 3) for t in done], f'{time.time() - t0:.0f}s', flush=True); L, x, cams = done[0]
    if not os.path.exists(part): x, c, L = F.refine(x, cams, 300, (.05, .008), .008, camlr=.004); cams.update(c); keep(); print('lead alone', L, 'height', x[-3].round(3), flush=True)
    for k in sorted((k for k in F.names[1:] if k not in cams), key=lambda k: k in hold):
        got = []
        def turned(g): c = F.cams[k].copy(); c[:3] = (Rn.from_rotvec(c[:3]) * Rn.from_matrix(g)).as_rotvec(); return c
        for c in F.ways[k] if hasattr(F, 'ways') else map(turned, F.S.sym):
            with torch.no_grad(): got.append((float(F.loss(k, torch.tensor(x), torch.tensor(c, dtype=torch.float32), .03)), c))
        fit = {n: cams[n] for n in cams if n not in hold}; got.sort(key=lambda t: t[0])
        if k in hold: r = min((F.refine(x, {k: c}, 200, (.06, .01), 0, camlr=.006) for _, c in got[:12]), key=lambda r: r[2][k]); cams[k] = r[1][k]; print(k, 'held out', round(r[2][k], 3), flush=True); continue
        rs = []
        for _, c in got[:12]: y = F.rescan(x, {**fit, k: c}, 1, .02, 3); _y, c, _L = F.refine(y, {k: c}, 100, (.06, .015), 0, camlr=.006); y = F.rescan(x, {**fit, **c}, 1, .015, 3); y, c, L = F.refine(y, {**fit, **c}, 120, (.03, .01), .005, camlr=.004); rs.append((sum(L.values()), y, c, L))
        T, x, c, L = min(rs, key=lambda r: r[0]); cams.update(c); keep(); print(k, 'symmetry', [round(t[0], 3) for t in got[:4]], '->', {n: round(v, 3) for n, v in L.items()}, f'{time.time() - t0:.0f}s', flush=True)
    x = F.rescan(x, {n: cams[n] for n in cams if n not in hold})
    F.S = F.fine; fit = [n for n in cams if n not in hold]; x, c, L = F.refine(x, {n: cams[n] for n in fit}, 500, (.03, .006), .005, camlr=.004); cams.update(c)
    for k in hold: r = F.refine(x, {k: cams[k]}, 200, (.03, .006), 0, camlr=.004); cams[k] = r[1][k]; L[k + ' (held out)'] = r[2][k]
    print('loss', {k: round(v, 3) for k, v in L.items()}, f'{time.time() - t0:.0f}s'); R = rot(torch.tensor(x[:3])).cpu().numpy()
    print('axes', R.T.round(3).tolist(), 'middle', x[3:6].round(4), 'u', x[6].round(4), 'angles', np.degrees(x[7:7 + F.N]).round(1), 'height', x[-3].round(3), 'borders', np.exp(x[-2:]).round(4))
    json.dump({'kind': kind, 'x': x.tolist(), 'cams': {k: np.array(c).tolist() for k, c in cams.items()}, 'loss': L}, open(f'{OUT}/{kind}.json', 'w'), indent=1)
    os.remove(part)
    cv2.imwrite(f'{OUT}/{kind}-fit.jpg', np.vstack([cv2.resize(F.panel(k, x, np.array(cams[k], np.float32)), (1600, 800)) for k in cams]))
