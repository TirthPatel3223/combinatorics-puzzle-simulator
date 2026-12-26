"""Fits of the Pyraminx family.  python tools/remold/pyras.py <name> ..."""
import sys; sys.path.insert(0, 'tools/remold')
from skewbs import *
from scipy.spatial.transform import Rotation as Rn
from minxes import distinct as _d, cone_room, lines_of as _l
C = [np.array(c) for c in TETRA]; body = [('plane', tuple(-c), 1.) for c in C]; G12 = group([tuple(c) for c in C])
def tet(key, m, tile=500, **k):
    """Marks: top, front, right, left corner. The puzzle's faces are 1 from its middle, its corners 3."""
    p = Photo(ROOT + PHOTOS[key][0], PHOTOS[key][1], **k); e = p.pose([3 * C[i] for i, q in zip((0, 2, 1, 3), m) if q], place(key, [q for q in m if q], tile)); print(key, 'off by', round(e, 1), 'px of', p.S, flush=True); return p
o = lambda m, x, y: [None if q is None else (q[0] - x, q[1] - y) for q in m]
def crop(p, m, pad=.06):
    """Leaves out everything away from the puzzle (boxes, a second puzzle)."""
    q = np.array([p.project(np.array([3 * c]))[0] for c in C]) - p.box[:2]; w = np.zeros_like(p.weight); hull = cv2.convexHull(q.astype(np.float32))[:, 0]; c = hull.mean(0); hull = c + (hull - c) * (1 + 2 * pad); cv2.fillPoly(w, [hull.astype(np.int32)], 1); p.weight = w; p.c = {}; return p
MIR = {'mir4': o([(1757, 1043), (1743, 1457), (1937, 1308), (1562, 1300)], 1500, 1000), 'mir3': o([(1175, 1070), (1112, 1452), (1385, 1372), (1028, 1362)], 1000, 1000), 'mir1': o([(358, 1070), (363, 1282), (435, 1198), (272, 1215)], 0, 1000)}
LEF = {'lef1': o([(1382, 616), (1377, 852), (1463, 740), (1273, 742)], 1000, 500), 'lef2': o([(1862, 609), (1857, 845), (1960, 762), (1762, 750)], 1500, 500)}
def tight(p):
    """The same photo cut down to the puzzle, so its picture is large enough to fit."""
    q = np.array([p.project(np.array([3 * c]))[0] for c in C]); lo, hi = q.min(0), q.max(0); s = (hi - lo).max() * .08; b = (int(max(0, lo[0] - s)), int(max(0, lo[1] - s)), int(hi[0] + s), int(hi[1] + s)); return b
def load(M):
    ph = []
    for k, m in M.items(): p = tet(k, m); PHOTOS[k + '_'] = [PHOTOS[k][0], tight(p)]; r = Photo(ROOT + PHOTOS[k][0], PHOTOS[k + '_'][1]); r.pose([3 * C[i] for i in (0, 2, 1, 3)], place(k, m, 500)); ph.append(crop(r, m))
    return ph
def mirror():
    ph = load(MIR); f = Fit(lambda x: dict(body=body, cuts=[('plane', tuple(c), x['h'][i]) for i, c in enumerate(C)]), dict(h=[-.2, -.2, -.2, -.2]), ph[:1], border=.05, own=True)
    def model(x, P, n): q = T(np.array(C))[None].expand(len(x['h']), 4, 3); return plane_room(q, x['h'], P[None], n[None])[1].min(2).values
    dark = lambda l: ((.4 - l[..., 0]) / .25).clamp(0, 1); rng = np.random.default_rng(0); got = search(ph[0], body, model, dict(h=rng.uniform(-.8, .8, (400, 4))), dark=dark, b=.05); print([(round(a, 3), np.round(b['h'], 3).tolist()) for a, b in got[:5]], flush=True)
    f = Fit(lambda x: dict(body=body, cuts=[('plane', tuple(c), x['h'][i]) for i, c in enumerate(C)]), dict(h=got[0][1]['h']), ph, border=.05, own=True)
    for i in (1, 2): spin(f, i, G12)
    f.run(((150, 2., .02, 50), (260, 1.2, .012, 50)), lr=dict(h=.006)); f.save('pmirror')
def lefun():
    ph = load(LEF); dark = lambda l: ((.45 - l[..., 0]) / .3).clamp(0, 1); blue = lambda l: ((-l[..., 2] - .12) / .15).clamp(0, 1); rng = np.random.default_rng(0); N = 3000
    def model(x, P, n): q = T(np.array(C)) @ rots(x['r']).transpose(1, 2); return plane_room(q, (q @ x['c'][:, :, None])[..., 0] + x['d'], P[None], n[None])[1].min(2).values
    got = search(ph[0], body, model, dict(r=Rn.random(N, random_state=1).as_rotvec(), c=rng.uniform(-.2, .2, (N, 3)), d=rng.uniform(-.2, .2, (N, 1))), dark=blue, b=.05, steps=70, keep=N, size=100); print([(round(a, 3), {k: np.round(v, 2).tolist() for k, v in b.items()}) for a, b in got[:4]], flush=True)
    def turned(x, P, n):
        q = T(np.array(C)) @ rots(x['r']).transpose(1, 2); d = (q @ x['c'][:, :, None])[..., 0] + x['d']; u = q[:, 0]; a, g = plane_room(q[:, :1], d[:, :1], P[None], n[None]); M = rots(-u * x['a'][:, None]).transpose(1, 2); inn = a[..., 0:1] > 0; P2 = torch.where(inn, P[None] @ M, P[None]); n2 = torch.where(inn, n[None] @ M, n[None]); return torch.minimum(g[..., 0], plane_room(q, d, P2, n2)[1].min(2).values)
    g2 = search(ph[0], body, turned, dict(r=Rn.random(N, random_state=2).as_rotvec(), c=rng.uniform(-.2, .2, (N, 3)), d=rng.uniform(-.2, .2, (N, 1)), a=rng.uniform(-1, 1, N)), dark=blue, b=.05, steps=70, keep=6, size=100); print('turned', [(round(a, 3), {k: np.round(v, 2).tolist() for k, v in b.items()}) for a, b in g2[:4]], flush=True)
    t = g2[0][0] > got[0][0] + .03; x0 = g2[0][1] if t else got[0][1]
    def build(x):
        R = rot(x['r']); ax = [R @ T(c) for c in C]; cuts = [('plane', q, q @ x['c'] + x['d'][0]) for q in ax]; return dict(body=body, cuts=cuts, pre=[(ax[0], x['a'], [(0, 1)])] if t else [])
    f = Fit(build, x0, ph, border=.05, own=True); spin(f, 1, G12); f.run(((150, 2., .02, 50), (260, 1.2, .012, 50)), lr=dict(r=.006, c=.004, a=.006)); f.save('plefun')
def mirror2():
    M = dict(MIR); ph = load(M); rng = np.random.default_rng(0); dark = lambda l: ((.4 - l[..., 0]) / .25).clamp(0, 1)
    def model(x, P, n): q = T(np.array(C))[None].expand(len(x['h']), 4, 3); return plane_room(q, x['h'], P[None], n[None])[1].min(2).values
    import minxes; minxes.body = body; pics = []
    p2 = Photo(ROOT + PHOTOS['mir2'][0], None if PHOTOS['mir2'][1] is None else PHOTOS['mir2'][1]); m2 = o([(1245 - 500, 1078), None, (971, 1450), (518, 1450)], 500, 1000); m2 = [(245, 78), None, (471, 450), (18, 450)]; p2.pose([3 * C[0], 3 * C[2], 3 * C[3]], place('mir2', [m2[0], m2[2], m2[3]], 500)); M['mir2'] = 0; ph.append(p2); w2 = np.zeros_like(p2.weight); cv2.fillPoly(w2, [np.array(place('mir2', [m2[0], m2[2], m2[3]], 500), np.int32)], 1); p2.weight = w2
    for k, p in zip(M, ph): got = search(p, body, model, dict(h=rng.uniform(-1, 1, (300, 4))), dark=dark, b=.05, steps=80, rim=.3); print(k, [(round(a, 3), np.round(b['h'], 3).tolist()) for a, b in got[:300:20][:4]], p.cam.cpu().numpy().round(2).tolist(), flush=True); pics.append(_l(p, dark, model, got[0][1], 'fit-out/remold/tmp.png', 420))
    H = max(q.shape[0] for q in pics); W = max(q.shape[1] for q in pics); pics = [np.pad(q, ((0, H - q.shape[0]), (0, W - q.shape[1]), (0, 0))) for q in pics]; cv2.imwrite('fit-out/remold/mirror2.png', np.vstack([np.hstack(pics[:2]), np.hstack(pics[2:4])]))
def tetpre(pre):
    def model(x, P, n):
        q = T(np.array(C)) @ rots(x['r']).transpose(1, 2); B = len(q); P, n = P[None].expand(B, -1, 3), n[None].expand(B, -1, 3); room = None
        for m in reversed(range(len(pre))):
            j = pre[m]; a, g = plane_room(q[:, j:j + 1], x['d'][:, j:j + 1], P, n); M = rots(-q[:, j] * x['a'][:, m, None]).transpose(1, 2); inn = a[..., 0:1] > 0; room = g[..., 0] if room is None else torch.minimum(room, g[..., 0]); P = torch.where(inn, P @ M, P); n = torch.where(inn, n @ M, n)
        g = plane_room(q, x['d'], P, n)[1].min(2).values; return g if room is None else torch.minimum(room, g)
    return model
def lefun2(key='lef1', free=True, seed=0):
    ph = load({key: LEF[key]}); dark = (lambda l: ((-l[..., 2] - .12) / .15).clamp(0, 1)) if key == 'lef1' else (lambda l: ((.3 - l[..., 0]) / .2).clamp(0, 1)); rng = np.random.default_rng(seed); N = 2400
    st = lambda N, m: dict(r=Rn.random(N, random_state=int(rng.integers(1e6))).as_rotvec(), d=np.repeat(rng.uniform(-.3, .3, (N, 1)), 4, 1) + rng.uniform(-.1, .1, (N, 4)), a=rng.uniform(-1, 1, (N, m)))
    best = []
    for pre in ([0], [0, 1], [1, 0, 1], [0, 1, 2]):
        g = search(ph[0], body, tetpre(pre), st(N, len(pre)), dark=dark, b=.05, steps=45, size=80, blur=2, keep=40, chunk=300, rim=.2); g = search(ph[0], body, tetpre(pre), {k: np.stack([t[1][k] for t in g]) for k in g[0][1]}, dark=dark, b=.05, steps=80, size=140, blur=1.6, soft=.02, lr=.012, keep=40, rim=.17); best.append((g[0][0], pre, g[0][1])); print(key, pre, [(round(a, 3), {k: np.round(v, 2).tolist() for k, v in b.items()}) for a, b in g[:3]], flush=True)
    best.sort(key=lambda t: -t[0]); json.dump([(c, p, {k: v.tolist() for k, v in x.items()}) for c, p, x in best], open(f'fit-out/remold/lefun-{key}.json', 'w')); import minxes; minxes.body = body
    cv2.imwrite(f'fit-out/remold/lefun-{key}.png', np.vstack([_l(ph[0], dark, tetpre(p), x, 'fit-out/remold/tmp.png', 520) for _, p, x in best[:2]]))
def lb(): lefun2('lef2')
def try_views(build, x, first, others, name, plan=((150, 1.8, .02, 40), (260, 1.1, .012, 50)), lr={}):
    """Fits every photo from each of the 12 sides with the shape held, keeps the best side, then fits all together."""
    out = [first]
    for p in others:
        got = []; c0 = p.cam.clone()
        for g in G12:
            q = c0.clone(); q[:3] = torch.tensor((Rn.from_rotvec(c0[:3].cpu().numpy()) * Rn.from_matrix(g)).as_rotvec().astype(np.float32), device=DEV); p.cam = q; f = Fit(build, x, [p], border=.05); f.run(((110, 2, .025, 22),), free=[], verbose=False); got.append((f.each[0], p.cam.clone()))
        got.sort(key=lambda t: t[0]); p.cam = got[0][1]; print('  sides', [round(t[0], 4) for t in got[:5]], flush=True); out.append(p)
    f = Fit(build, x, out, border=.05, own=True); f.run(plan, lr=lr); f.save(name); return f
def mirror3():
    ph = load(MIR); p2 = Photo(ROOT + PHOTOS['mir2'][0]); m = [(245, 74), (474, 452), (15, 452)]; p2.pose([3 * C[0], 3 * C[2], 3 * C[3]], place('mir2', m, 500)); w = np.zeros_like(p2.weight); cv2.fillPoly(w, [np.array(place('mir2', m, 500), np.int32)], 1); p2.weight = w
    try_views(lambda x: dict(body=body, cuts=[('plane', tuple(c), x['h'][i]) for i, c in enumerate(C)]), dict(h=[-.2, -.352, -.135, -.211]), ph[0], [ph[1], p2, ph[2]], 'pmirror', lr=dict(h=.003))
def lefun3():
    c, pre, x = [t for t in json.load(open('fit-out/remold/lefun-lef1.json')) if t[1] == [0]][0]; ph = load(LEF)
    def build(x): R = rot(x['r']); ax = [R @ T(c) for c in C]; return dict(body=body, cuts=[('plane', q, x['d'][i]) for i, q in enumerate(ax)], pre=[(ax[0], x['a'][0], [(0, 1)])])
    f = try_views(build, x, ph[0], ph[1:], 'plefun', lr=dict(r=.004, d=.003, a=.004)); print('turned by', np.degrees(f.x['a'].cpu().numpy()))
if __name__ == '__main__':
    for n in sys.argv[1:]: globals()[n]()
