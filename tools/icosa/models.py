"""Cut models with free proportions, and the photos they are fitted to (see fit.py)."""
import numpy as np, torch
from geom import V, F, E, R_V, PHI, unit
DEV = 'cuda' if torch.cuda.is_available() else 'cpu'; T = lambda x: torch.tensor(np.asarray(x), dtype=torch.float32, device=DEV)
tV, tF, tE = T(V), T(F), T(E)
class Model:
    """params: name -> (lowest, highest). shell(th) -> normals (B,K,3), distances (B,K). cuts(th) -> list of cut families."""
    def __init__(self, params, shell, cuts, radius, w=(.03, .03), width=60): self.params, self._s, self._c, self.radius, self.w, self.width = params, shell, cuts, radius, w, width; self.names = list(params)
    def p(self, th): return {n: th[:, i] for i, n in enumerate(self.names)}
    def shell(self, th):
        B = th.shape[0]; parts = self._s(self.p(th), B); return torch.cat([a.expand(B, -1, 3) for a, _ in parts], 1), torch.cat([d for _, d in parts], 1)
    def cuts(self, th): return self._c(self.p(th), th.shape[0])
one = lambda B, n, v=1.: torch.full((B, n), v, device=DEV)
ico = lambda p, B: [(tF[None], one(B, 20))]
ax = lambda A, B: A if A.dim() == 3 else A[None].expand(B, -1, 3)
def planes(A, B, h): return dict(kind='plane', axes=ax(A, B), h=h if torch.is_tensor(h) else torch.full((B,), float(h), device=DEV))
MODELS = {
 'icosaminx': Model({'h': (.65, 1.05)}, ico, lambda p, B: [planes(tV, B, p['h'])], R_V),
 'icosamate': Model({'h': (0., .1)}, ico, lambda p, B: [planes(tV, B, p['h'])], R_V),
 'astrominx': Model({'h': (.05, .4)}, ico, lambda p, B: [planes(tV, B, p['h'])], R_V),
 'dogic': Model({'h': (.75, 1.1)}, ico, lambda p, B: [planes(tV, B, p['h'])], R_V),
 'fti': Model({'h': (.4, .95)}, ico, lambda p, B: [planes(tF, B, p['h'])], R_V),
}
PHOTOS = {}
def ph(key, model, file, **k): PHOTOS[key] = dict(model=model, file=file, **k)
for i in (2, 3): ph(f'icosaminx{i}', 'icosaminx', f'museum/1633-0{i}.jpg')
for i in (1, 4): ph(f'icosamate{i}', 'icosamate', f'museum/1743-0{i}.jpg')
ph('astrominx1', 'astrominx', 'museum/6677-01.jpg')
for i in (3, 5, 11): ph(f'dogic{i}', 'dogic', f'museum/9133-{i:02d}.jpg')
for i in (1, 3, 4, 5): ph(f'radiolarian{i}', 'fti', f'museum/1746-0{i}.jpg')
for i in (1, 5, 6): ph(f'eitan{i}', 'fti', f'museum/1844-0{i}.jpg')
# ---------------------------------------------------------------- other solids and round cuts
def cone(A, B, w, t): return dict(kind='cone', axes=ax(A, B), w=w, t=t)
def sphere(A, B, c, r): return dict(kind='sphere', axes=ax(A, B), c=c, r=r)
def tico(p, B): return [(tF[None], one(B, 20)), (tV[None], p['p'][:, None].expand(B, 12))]
R_T = 1.1
# truncated icosidodecahedron: the point at equal distance from the three mirrors
def _tid():
    v = V[0]; e = max(E, key=lambda x: x @ v); f = max(F, key=lambda x: x @ v + 1.001 * (x @ e)); m = [np.cross(v, e), np.cross(e, f), np.cross(f, v)]; m = np.array([unit(x * np.sign(x @ (v + e + f))) for x in m]); q = np.linalg.solve(m, np.ones(3)); return q @ v, q @ f, q @ e, np.linalg.norm(q)
TID = _tid()
tid = lambda p, B: [(tF[None], one(B, 20)), (tV[None], one(B, 12, TID[0] / TID[1])), (tE[None], one(B, 30, TID[2] / TID[1]))]
rt = lambda p, B: [(tE[None], one(B, 30))]
NEXT = [(v, f, g) for v in V for i, f in enumerate(F) for g in F[i + 1:] if f @ v > .7 and g @ v > .7 and f @ g > .7]   # the 60 triangles round the five-fold corners
def pentakis(p, B):
    v, f, g = [T(np.array([t[i] for t in NEXT])) for i in range(3)]; a = p['a'][:, None, None] * v[None]; n = torch.cross(f[None] - a, g[None] - a, dim=-1); n = n / n.norm(dim=-1, keepdim=True); d = (n * f[None]).sum(-1); s = torch.sign(d); return [(n * s[..., None], d * s)]
# two discs an edge: axes tilted by `tilt` from a corner towards its neighbours
VV = [(a, b) for a in V for b in V if .4 < a @ b < .5]; vA = T(np.array([a for a, _ in VV])); vB = T(unit(np.array([b - (a @ b) * a for a, b in VV])))
def discs(p, B): t = p['tilt'][:, None, None]; return torch.cos(t) * vA[None] + torch.sin(t) * vB[None]
def cap(kind, A):
    """One round cut per axis: a cone or a ball."""
    return ({'w': (.2, .9), 't': (-1., .6)}, lambda p, B: [cone(A, B, p['w'], p['t'])]) if kind == 'cone' else ({'c': (.6, 3.), 'r': (.4, 2.4)}, lambda p, B: [sphere(A, B, p['c'], p['r'])])
def add(name, params, shell, cuts, R, w=(.03, .03), width=60): MODELS[name] = Model(params, shell, cuts, R, w, width)
add('soccer', {'p': (1., 1.07), 'h': (.72, .97)}, tico, lambda p, B: [planes(tF, B, p['h'])], R_T, width=80)
add('tuttminx', {'p': (1., 1.07), 'hf': (.8, .97), 'hv': (.8, .99)}, tico, lambda p, B: [planes(tF, B, p['hf']), planes(tV, B, p['hv'])], R_T, width=100)
add('tuttcone', {'p': (1., 1.07), 'wf': (.3, .9), 'tf': (-.8, .8), 'wv': (.2, .9), 'tv': (-.8, .8)}, tico, lambda p, B: [cone(tF, B, p['wf'], p['tf']), cone(tV, B, p['wv'], p['tv'])], R_T, width=110)
add('hexe', {'a': (.95, 1.04), 'wf': (.25, 1.1), 'tf': (-.8, .75), 'wv': (.25, 1.1), 'tv': (-.8, .75)}, pentakis, lambda p, B: [cone(tF, B, p['wf'], p['tf']), cone(tV, B, p['wv'], p['tv'])], 1.1, width=160)
add('tid', {'wf': (.15, .7), 'tf': (-.8, .8), 'wv': (.3, .9), 'tv': (-.8, .8), 'we': (.1, .6), 'te': (-.8, .8)}, tid, lambda p, B: [cone(tF, B, p['wf'], p['tf']), cone(tV, B, p['wv'], p['tv']), cone(tE, B, p['we'], p['te'])], TID[3] / TID[1], width=230)
for kind in ('cone', 'ball'):
    a, b = cap(kind, tE); add(f'edge-{kind}', a, ico, b, R_V, width=90); add(f'rt-{kind}', a, rt, b, 1.1756, width=100)
    a, b = cap(kind, tF); add(f'face-{kind}', a, ico, b, R_V, width=70)
add('d1', {'tilt': (.2, .45), 'w': (.15, .6), 't': (-.8, .8), 'h': (.8, 1.15)}, ico, lambda p, B: [cone(discs(p, B), B, p['w'], p['t']), planes(tV, B, p['h'])], R_V, width=180)
mu = lambda k, n, i: f'museum/{n}-{i:02d}.jpg'
for i in (1, 2): ph(f'soccer{i}', 'soccer', mu(0, 12829, i))
for i in (3, 5, 6): ph(f'tutt{i}', 'tuttminx', mu(0, 1557, i))
for i in (8,): ph(f'newtutt{i}', 'tuttcone', mu(0, 1557, i))
for i in (1, 2): ph(f'voidtutt{i}', 'tuttcone', mu(0, 3689, i))
ph('hexe2', 'hexe', 'photos/zepuzzles-hexecontaminx-02.jpg', crop=[160, 170, 840, 860])
ph('tid1', 'tid', mu(0, 6762, 1)); ph('voidtid1', 'tid', mu(0, 5583, 1)); ph('voidtid3', 'tid', mu(0, 5583, 3))
for i in (1, 2): ph(f'leaf{i}', 'edge-cone', mu(0, 8740, i))
for i in (9, 13, 3): ph(f'clover{i}', 'face-ball', mu(0, 10158, i))
for i in (1, 2, 10): ph(f'd1-{i}', 'd1', mu(0, 6137, i))
ph('xj1', 'rt-cone', mu(0, 13310, 1)); ph('xjplain1', 'rt-cone', mu(0, 13309, 1))

add('ajclover', {'c': (1.0, 1.3), 'r': (.74, .815)}, ico, lambda p, B: [sphere(tF, B, p['c'], p['r'])], R_V, width=70)
add('ajclover-cone', {'w': (.6, 1.2), 't': (.1, .7)}, ico, lambda p, B: [cone(tF, B, p['w'], p['t'])], R_V, width=70)
for k, v in PHOTOS.items():
    if k.startswith('clover'): v['model'] = 'ajclover'
# Cones given by the angle at which they meet a ball of the solid's radius R, and their half angle
def cone2(A, B, a, w, R): return dict(kind='cone', axes=ax(A, B), w=w, t=R * torch.cos(a) - R * torch.sin(a) / torch.tan(w))
_r = TID[3] / TID[1]; _an = {k: float(np.arccos(x / TID[3])) for k, x in zip('vfe', TID)}
add('tid', {n: r for k in 'fve' for n, r in ((f'a{k}', (_an[k] + .01, _an[k] + .17)), (f'w{k}', (_an[k] - .1, _an[k] + .45)))}, tid,
    lambda p, B: [cone2(tF, B, p['af'], p['wf'], _r), cone2(tV, B, p['av'], p['wv'], _r), cone2(tE, B, p['ae'], p['we'], _r)], _r, width=230)
for i in (5, 6): ph(f'icosaix{i}', 'fti', mu(0, 2608, i))
ph('astrominx2', 'astrominx', mu(0, 6677, 2)); ph('astrominx3', 'astrominx', mu(0, 6677, 3))
for i in (8, 9, 10): ph(f'petalplus{i}', 'edge-cone', mu(0, 12938, i))
ph('xj2', 'rt-cone', mu(0, 13309, 2)); ph('speed13', 'tuttcone', mu(0, 1557, 13))
ph('hexe3', 'hexe', 'photos/zepuzzles-hexecontaminx-04.jpg', crop=[60, 320, 480, 760])
add('petal', {'w': (.7, 1.15), 't': (.35, .75)}, ico, lambda p, B: [cone(tE, B, p['w'], p['t'])], R_V, width=90)
_h = 'photos/shengshou-%d-layer-helicopter-icosahedron-0%d.jpg'
def marked(key, model, file, pts, sx, sy, m=12):
    """A photo with a busy background: the corners of the puzzle's outline, read off a sheet at scale sx, sy."""
    q = np.array(pts, float) * [sx, sy]; a, b = np.floor(q.min(0) - m).astype(int), np.ceil(q.max(0) + m).astype(int); a = np.maximum(a, 0)
    ph(key, model, file, crop=[int(a[0]), int(a[1]), int(b[0]), int(b[1])], hull=(q - a).tolist())
marked('heli3-7', 'petal', _h % (3, 7), [(180, 305), (440, 282), (632, 428), (525, 620), (265, 655), (85, 497)], 790 / 700, 1086 / 700)
marked('heli3-4', 'petal', _h % (3, 4), [(180, 333), (317, 418), (322, 578), (180, 662), (47, 578), (43, 418)], 790 / 700, 763 / 700)
marked('heli5-6', 'petal', _h % (5, 6), [(368, 172), (522, 228), (612, 465), (360, 618), (118, 460), (218, 225)], 790 / 700, 949 / 700)
marked('heli5-3', 'petal', _h % (5, 3), [(172, 183), (310, 262), (310, 397), (178, 493), (42, 398), (38, 262)], 800 / 700, 800 / 700)
def marked_px(key, model, file, hull, x0, y0, s, m=14):
    """The same with the outline in pixels of an enlarged crop: photo = (x0, y0) + p / s. Returns the way from there to the photo as cropped."""
    q = np.array(hull, float) / s + [x0, y0]; a, b = np.maximum(np.floor(q.min(0) - m), 0).astype(int), np.ceil(q.max(0) + m).astype(int)
    ph(key, model, file, crop=[int(a[0]), int(a[1]), int(b[0]), int(b[1])], hull=(q - a).tolist()); return lambda p: np.array(p, float) / s + [x0, y0] - a
CROPS = {}
CROPS['hexe2'] = marked_px('hexe2', 'hexe', 'photos/zepuzzles-hexecontaminx-02.jpg', [(410, 45), (650, 93), (795, 270), (850, 528), (705, 745), (465, 862), (215, 772), (38, 598), (48, 328), (180, 130)], 156, 156, 1.28023)
for a, b in (('tuttcone', 'voidtutt'), ('tid', 'voidtid')): m = MODELS[a]; MODELS[b] = Model(m.params, m._s, m._c, m.radius, m.w, m.width); MODELS[b].void = True
PHOTOS['voidtutt1']['model'] = PHOTOS['voidtutt2']['model'] = 'voidtutt'; PHOTOS['voidtid1']['model'] = PHOTOS['voidtid3']['model'] = 'voidtid'
for k in ('tid1', 'voidtid1', 'voidtutt1'): CROPS[k] = lambda p: np.array(p, float) * .35 - .3
PHOTOS['tid1']['hull'] = (np.array([(330, 45), (690, 45), (830, 135), (900, 210), (975, 330), (998, 480), (960, 650), (870, 830), (700, 960), (560, 998), (440, 998), (290, 950), (140, 830), (40, 660), (3, 500), (25, 300), (110, 180), (200, 100)]) * .35).tolist()   # without the grip on top
_m = MODELS['tid']; _q = (TID[0] / TID[1], TID[2] / TID[1])
for _n, _vd in (('tidf', False), ('voidtidf', True)):
    MODELS[_n] = Model({**_m.params, 'dv': (_q[0] - .04, _q[0] + .04), 'de': (_q[1] - .04, _q[1] + .04)}, lambda p, B: [(tF[None], one(B, 20)), (tV[None], p['dv'][:, None].expand(B, 12)), (tE[None], p['de'][:, None].expand(B, 30))], _m._c, _m.radius, _m.w, _m.width); MODELS[_n].void = _vd
PHOTOS['tid1f'] = dict(PHOTOS['tid1'], model='tidf'); PHOTOS['voidtid1f'] = dict(PHOTOS['voidtid1'], model='voidtidf')

# The Speed Tuttminx: a football with a ball scooped out of every face, through the face's corners.
_ed = 0.44064; _RF, _RP = _ed, _ed / 2 / np.sin(np.pi / 5); PENT = 1.02653
def scoops(names):
    def dish(th):
        p = {n: th[:, i] for i, n in enumerate(names)}; B = th.shape[0]
        c = lambda A, d, circ, r: (d + (r * r - circ * circ).clamp_min(1e-4).sqrt())[:, None, None] * A[None]
        return torch.cat([c(tF, 1., _RF, p['rh']), c(tV, PENT, _RP, p['rp'])], 1), torch.cat([p['rh'][:, None].expand(B, 20), p['rp'][:, None].expand(B, 12)], 1)
    return dish
flat_tico = lambda p, B: [(tF[None], one(B, 20)), (tV[None], one(B, 12, PENT))]
_c = {'rh': (.55, 1.6), 'rp': (.55, 1.6), 'wf': (.05, .9), 'tf': (-2.5, .8), 'wv': (.05, .9), 'tv': (-2.5, .8)}
add('dishcone', _c, flat_tico, lambda p, B: [cone(tF, B, p['wf'], p['tf']), cone(tV, B, p['wv'], p['tv'])], R_T, width=110); MODELS['dishcone'].dish = scoops(list(_c))
_c = {'rh': (.55, 1.6), 'rp': (.55, 1.6), 'hf': (.7, 1.), 'hv': (.7, 1.)}
add('dishflat', _c, flat_tico, lambda p, B: [planes(tF, B, p['hf']), planes(tV, B, p['hv'])], R_T, width=110); MODELS['dishflat'].dish = scoops(list(_c))
PHOTOS['speedc'] = dict(PHOTOS['speed13'], model='dishcone'); PHOTOS['speedf'] = dict(PHOTOS['speed13'], model='dishflat')
