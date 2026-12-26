"""Fits of the Megaminx family.  python tools/remold/minxes.py <name> ..."""
import itertools
import sys; sys.path.insert(0, 'tools/remold')
from skewbs import *
from scipy.spatial.transform import Rotation as Rn
body = [('plane', n, 1.) for n in DODECA]; G60 = group(DODECA); O3 = (0, 0, 0)
off = lambda m, ox, oy: [None if p is None else (p[0] - ox, p[1] - oy) for p in m]
# marks: P0, AB, BC, CA, A next to AB, A next to CA, B next to BC, B next to AB, C next to CA, C next to BC
D = {
 'gmm': off([(345, 1120), (350, 828), (605, 1275), (122, 1258), (155, 835), (20, 1075), (775, 1065), (625, 835), (240, 1495), (540, 1500)], 0, 800),
 'cur': off([(1160, 1020), (1155, 1342), (1405, 945), (925, 948), (910, 1415), None, (1550, 1200), (1395, 1430), (1035, 822), (1330, 825)], 800, 800),
 'bub1': off([(1062, 878), (1105, 1135), (1205, 790), (825, 866), (905, 1250), (725, 1085), (1350, 965), (1290, 1160), (855, 760), (1100, 722)], 700, 700),
 'bub2': off([(1825, 895), (1828, 1178), (1985, 850), (1573, 848), (1600, 1250), (1415, 1045), None, (1980, 1250), (1612, 738), (1895, 738)], 1400, 700),
 'bai1': [(355, 490), (605, 352), (350, 665), (145, 345), (525, 85), (225, 85), (560, 605), (692, 420), (20, 418), (150, 595)],
 'bai2': off([(1050, 515), (1300, 365), (1045, 678), (838, 362), (1215, 92), (915, 92), (1262, 612), (1395, 432), (712, 430), (842, 605)], 700, 0),
 'bai3': off([(915, 870), (910, 655), (1090, 965), (740, 965), (720, 650), (617, 830), (1175, 830), (1085, 665), (790, 1130), (1010, 1130)], 600, 600),
 'kil': off([(1795, 290), (1775, 30), (1984, 406), (1567, 408), (1545, 30), (1420, 235), (2070, 245), (1945, 32), (1611, 605), (1887, 605)], 1400, 0)}
G1 = [(490, 799), (797, 545), (505, 970), (160, 580), (668, 203), (285, 203), (830, 870), (972, 615), (30, 650), (250, 898)]
G2 = off([(1540, 772), (1895, 525), (1545, 965), (1195, 560), (1700, 122), (1300, 185), (1830, 855), (1983, 570), (1030, 670), (1250, 910)], 1000, 0)
def dod(key, tile=700, **k): S = tile / 600; return dodeca_photo(key, [None if m is None else (m[0] / S, m[1] / S) for m in (D[key])], **k)
def cones(R, w, p=0.): return [('cone', (T(n) @ R.T) * p, T(n) @ R.T, w) for n in DODECA]
PLAN = ((150, 2.5, .025, 50), (260, 1.2, .012, 50))
def ico():
    V = [nrm(p) for p, _ in verts(DODECA)]  # unused: icosahedron corners are the dodecahedron's face directions
    I = [np.array(d) for d in DODECA]; adj = lambda a, b: abs(I[a] @ I[b] - 5 ** -.5) < 1e-6; faces = [nrm(p) for p, _ in verts(DODECA)]; h = max(I[0] @ np.array(f) for f in faces)
    T0 = 0; M0 = next(j for j in range(12) if adj(0, j)); L0, R0 = [j for j in range(12) if adj(j, T0) and adj(j, M0)]; ph = []
    for k, m in (('ico2', off([(1200, 160), (1200, 612), (822, 380), (1580, 380), (985, 13), (1422, 13), (982, 746), (1425, 746)], 800, 0)), ('ico1', [(580, 155), (500, 612), (137, 300), (782, 455), (260, 15), (630, 125), (130, 690), (520, 752)])):
        best = None
        for L, R in ((L0, R0), (R0, L0)):
            f = lambda a, b, no: next(j for j in range(12) if adj(j, a) and adj(j, b) and j != no); ids = [T0, M0, L, R, f(T0, L, M0), f(T0, R, M0), f(M0, L, T0), f(M0, R, T0)]
            p = Photo(ROOT + PHOTOS[k][0], PHOTOS[k][1], blank=[(0, 0, 0, 0)]); e = p.pose([I[j] / h for j in ids], place(k, m, 800))
            if best is None or e < best[0]: best = (e, p)
        print(k, best[0]); ph.append(best[1])
    b = [('plane', f, 1.) for f in faces]; f = Fit(lambda x: dict(body=b, cuts=[('plane', d, x['c']) for d in DODECA]), dict(c=.75), ph, border=.04, own=True); f.run(((150, 3, .03, 50), (300, 1, .01, 50)), lr=dict(c=.01)); f.save('icosaminx')
def bubble():
    ph = [dod('cur', 800), dod('bub1'), dod('bub2')]; ph[2].weight[:200, :int(.17 * ph[2].weight.shape[1])] = 0; L = [.70, .76, .82, .88, .94, 1.0]; J = [i for i in range(12)]
    def build(x, disc): return dict(body=body, cuts=[('turned', O3, n, L, x['h']) for n in DODECA], discs=[(j, x['disc'], .5) for j in J] if disc else [])
    f = Fit(lambda x: build(x, False), dict(h=[.77, .74, .70, .66, .645, .67]), ph[:1], border=.03, own=True); f.run(((130, 3, .03, 60), (260, 1.2, .012, 60)), lr=dict(h=.006)); f.save('curvy')
    x = {k: v.cpu().numpy() for k, v in f.x.items()}; x['disc'] = .33; g = Fit(lambda x: build(x, True), x, ph[1:], border=.03, own=True); g.run(((160, 2, .02, 40), (260, 1.2, .012, 50)), lr=dict(h=.002)); g.save('bubble')
def bai():
    ph = [dod('bai3', 600), dod('bai1'), dod('bai2')]; best = None
    pole = 0; R36 = Rn.from_rotvec(np.array(DODECA[pole]) * np.pi / 5).as_matrix()
    def build(x): R = T(R36); return dict(body=body, cuts=cones(R, x['w'], x['p']))
    L = [.55, .7, .85, 1.0]   # free profile of the cut, to tell a cone from a ball or a plane
    def build(x): R = T(R36); return dict(body=body, cuts=[('turned', O3, T(n) @ R.T, L, x['h']) for n in DODECA])
    f = Fit(build, dict(h=[.57, .73, .88, 1.04]), ph, border=.03, own=True)
    for i in range(3): spin(f, i, G60)
    f.run(((150, 2.5, .025, 50), (260, 1.2, .012, 50)), lr=dict(h=.01)); f.save('bai')
def kil():
    ph = [dod('kil', blank=[(0, 0, 0, 0)])]; w = np.arctan(G)
    f = Fit(lambda x: dict(body=body, cuts=[('cone', x['c'], n, x['w']) for n in DODECA]), dict(c=(0, 0, 0), w=w), ph, border=.05, own=True); f.run(((120, 3, .04, 60), (180, 2, .02, 60), (300, 1, .012, 60)), lr=dict(c=.01), free=['c']); f.save('kil')
def ahsoka():
    p = Photo(ROOT + PHOTOS['aho'][0], PHOTOS['aho'][1]); S = p.S; cx, cy, r = [v * S / 700 for v in (341, 354, 326)]; h, w = p.raw.shape[:2]; f0 = 1.7; d = np.exp(f0) / (r * 2 / S); d = np.sqrt(d * d + 1); x, y = cx * 2 / S - w / S, h / S - cy * 2 / S
    p.cam = torch.tensor([0, 0, 0, x * d / np.exp(f0), y * d / np.exp(f0), d, f0], dtype=torch.float32, device=DEV); ball = [('ball', O3, 1.)]
    def model(x, P, n): q = T(DODECA) @ rots(x['r']).transpose(1, 2); return plane_room(q, x['c'][:, None].expand(-1, 12), P[None], n[None])[1].min(2).values
    # the clear plastic: bluish and darker than the stickers, without the pink and black lines
    dark = lambda l: ((-l[..., 2] - .06) / .1).clamp(0, 1) * ((l[..., 1] < .12) & (l[..., 1] > -.05)).float(); N = 512
    got = search(p, ball, model, dict(r=Rn.random(N, random_state=0).as_rotvec(), c=np.random.default_rng(0).uniform(.45, .7, N)), dark=dark, b=.04); print([(round(a, 3), np.round(b['r'], 3).tolist(), round(float(b['c']), 3)) for a, b in got[:4]])
    f = Fit(lambda x: dict(body=ball, cuts=[('plane', T(n) @ rot(x['r']).T, x['c']) for n in DODECA]), dict(r=got[0][1]['r'], c=got[0][1]['c']), [p], border=.04, rim=.001, own=True); f.run(((200, 2, .02, 50), (320, 1, .01, 50)), cams=False); f.save('ahsoka')
def barrel():
    U = frame(DODECA[0], DODECA[next(j for j in range(1, 12) if np.dot(DODECA[0], DODECA[j]) > 0)]); ax = [tuple(U @ np.array(n)) for n in DODECA]; w = np.arctan(G); ph = []   # side axes of the upper ring at azimuth 0, 72, ...: the gaps of the top face
    pt = lambda k, y: (np.sin(np.radians(36 * k)), y, np.cos(np.radians(36 * k))); H = .8
    M = {'bar1': ([(222, 190), (495, 145), (415, 55), (187, 30), (25, 92), (340, 572), (65, 515)], [(0, 1), (2, 1), (4, 1), (6, 1), (8, 1), (1, -1), (-1, -1)]),
         'bar3': (off([(1545, 312), (1365, 30), (1235, 140), (1262, 358), (1415, 505), (1765, 205)], 1200, 0), [(0, 1), (2, 1), (4, 1), (6, 1), (8, 1), (1, -1)]),
         'bar4': (off([(415, 825), (185, 625), (25, 810), (108, 1020), (300, 1090), (570, 790)], 0, 600), [(0, 1), (2, 1), (4, 1), (6, 1), (8, 1), (1, -1)]),
         'bar2': (off([(883, 187), (1095, 110), (950, 38), (740, 45), (640, 130)], 600, 0), [(0, 1), (2, 1), (4, 1), (6, 1), (8, 1)])}
    for k, (m, a) in M.items():
        best = None
        for s in (1, -1):
            for e in ((1, 3, -1, -3) if len(a) == 6 else (1,)):
                p = Photo(ROOT + PHOTOS[k][0], PHOTOS[k][1]); r = p.pose([pt(s * i * (1 if j < 5 else e), y * H) for j, (i, y) in enumerate(a)], place(k, m), tries=16)
                if best is None or r < best[0]: best = (r, p)
        print(k, best[0], 'px of', best[1].S, 'zoom', best[1].cam[5:].tolist(), flush=True); ph.append(best[1])
    for p in (ph[0], ph[3]): p.weight[:int(.7 * p.weight.shape[0]), :int(.085 * p.weight.shape[1])] = 0
    def b(x, far=0): return dict(body=[('cyl', O3, (0, 1, 0), 1.), ('plane', (0, 1, 0), x['h']), ('plane', (0, -1, 0), x['h'])], cuts=[('cone', O3, n, w) for n in ax], by='piece')
    f = Fit(b, dict(h=H), [ph[0], ph[1]], border=.05, own=True); f.run(((150, 2.5, .025, 50), (260, 1.2, .012, 40)), lr=dict(h=.01), f_prior=.3); f.save('barrel'); g = Fit(b, dict(h=f.x['h'].item()), ph[2:], border=.05, own=True); g.run(((150, 2.5, .025, 50),), free=[], f_prior=.3); g.save('barrel2')
def cone_room(q, a, w, P, n):
    """Along-surface distance to cones: apexes q and axes a (B, k, 3), half-angles w (B, k)."""
    v = P[:, :, None] - q[:, None]; h = (v * a[:, None]).sum(3); r = v - h[..., None] * a[:, None]; l = r.norm(dim=3) + 1e-6; c, s = torch.cos(w)[:, None], torch.sin(w)[:, None]; g = l * c - h * s
    nn = ((r / l[..., None] * c[..., None] - a[:, None] * s[..., None]) * n[:, :, None]).sum(3); return g, g.abs() / (1 - nn * nn).clamp(min=1e-3).sqrt()
def ghost_model(pre, layers=1):
    """Megaminx mechanism turned by r in the body, cones (w, p); `pre`: axes turned before shaping, last made first undone."""
    def model(x, P, n):
        R = rots(x['r']).transpose(1, 2); B = len(R); a = T(DODECA)[None] @ R; P, n = P[None].expand(B, -1, 3), n[None].expand(B, -1, 3); room = None
        def cut(js, i): q = a[:, js] * x['p'][:, i, None, None]; return cone_room(q, a[:, js], x['w'][:, i, None].expand(-1, len(js)), P, n)
        for m in reversed(range(len(pre))):
            j, i = pre[m]; g, d = cut([j], i); room = d[..., 0] if room is None else torch.minimum(room, d[..., 0]); M = rots(a[:, j] * x['a'][:, m, None]); inn = g[..., 0:1] < 0; P = torch.where(inn, P @ M, P); n = torch.where(inn, n @ M, n)
        for i in range(layers): d = cut(list(range(12)), i)[1].min(2).values; room = d if room is None else torch.minimum(room, d)
        return room
    return model
def ghostmega():
    ph = dod('gmm', 800); N = 240; rng = np.random.default_rng(0); R = Rn.random(N, random_state=0).as_rotvec(); got = search(ph, body, ghost_model([]), dict(r=R, w=np.full((N, 1), .85), p=np.zeros((N, 1))), chunk=60, steps=90, size=100, dark=lambda l: ((.5 - l[..., 0]) / .3).clamp(0, 1)); print([(round(a, 3), np.round(b['r'], 2).tolist(), np.round(b['w'], 3).tolist(), np.round(b['p'], 3).tolist()) for a, b in got[:5]], flush=True)
    np.save('fit-out/remold/ghostmega0.npy', got[:8], allow_pickle=True)
def same(a, b):
    """Angle between two orientations of the mechanism, up to its own 60 turns."""
    A, B = Rn.from_rotvec(a).as_matrix(), Rn.from_rotvec(b).as_matrix(); return min(np.degrees(np.arccos(np.clip((np.trace(A.T @ B @ g) - 1) / 2, -1, 1))) for g in G60)
def distinct(got, k, tol=4):
    out = []
    for g in got:
        if all(same(g[1]['r'], o[1]['r']) > tol for o in out): out.append(g)
        if len(out) == k: break
    return out
def lines_of(ph, dark, model, x, path, size=420):
    """The photo with the model's grooves drawn on it."""
    lab, xy, w, (H, W) = ph.level(size, 0); hit, face, _, edge, _, _, _, P = shoot(dict(body=body, cuts=[]), ph.cam, xy); n = torch.stack([gap(s, P)[1] for s in body]).gather(0, face[None, :, None].expand(1, len(P), 3))[0]
    with torch.no_grad(): room = model({k: T(v)[None] for k, v in x.items()}, P, n)[0]
    im = cv2.resize(ph.raw, (W, H), interpolation=cv2.INTER_AREA); m = ((room < .012) & hit).reshape(H, W).cpu().numpy(); o = im.copy(); o[m] = (255, 0, 255); cv2.imwrite(path, np.hstack([im, o])); return np.hstack([im, o])
def ghostwide():
    ph = dod('gmm', 800); dark = lambda l: ((.5 - l[..., 0]) / .3).clamp(0, 1); N = 1800; rng = np.random.default_rng(1); R = Rn.random(N, random_state=1).as_rotvec(); got = []
    a = search(ph, body, ghost_model([]), dict(r=R, w=rng.uniform(1.6, 2.2, (N, 1)), p=rng.uniform(.7, 1.0, (N, 1))), chunk=90, steps=45, size=70, blur=2.2, soft=.05, b=.05, lr=.03, dark=dark, keep=1800); top = distinct(a, 40); print([round(t[0], 3) for t in top], flush=True)
    b = search(ph, body, ghost_model([]), {k: np.stack([t[1][k] for t in top]) for k in ('r', 'w', 'p')}, steps=80, size=120, blur=1.6, soft=.02, b=.04, lr=.01, dark=dark, keep=40, chunk=20); b = distinct(b, 6); print([(round(t[0], 3), {k: np.round(v, 3).tolist() for k, v in t[1].items()}) for t in b], flush=True); np.save('fit-out/remold/ghostmega0.npy', b, allow_pickle=True)
    cv2.imwrite('fit-out/remold/ghostwide.png', np.vstack([lines_of(ph, dark, ghost_model([]), t[1], 'fit-out/remold/tmp.png', 560) for t in b[:3]]))
def ghostlocal(poly=((215, 215), (240, 110), (400, 85), (455, 110), (465, 330), (430, 365), (300, 345), (180, 262)), N=1500):
    ph = dod('gmm', 800); full = ph.weight.copy(); m = np.zeros_like(full); cv2.fillPoly(m, [np.array([(x * ph.S / 560, y * ph.S / 560) for x, y in poly], np.int32)], 1); ph.weight = m; ph.c = {}; dark = lambda l: ((.5 - l[..., 0]) / .3).clamp(0, 1); rng = np.random.default_rng(3)
    a = search(ph, body, ghost_model([]), dict(r=Rn.random(N, random_state=3).as_rotvec(), w=rng.uniform(.8, 1.15, (N, 1)), p=np.zeros((N, 1))), chunk=100, steps=50, size=90, blur=2.2, soft=.04, b=.04, lr=.03, dark=dark, keep=N); top = distinct(a, 30); print([round(t[0], 3) for t in top], flush=True)
    b = search(ph, body, ghost_model([]), {k: np.stack([t[1][k] for t in top]) for k in ('r', 'w', 'p')}, steps=80, size=140, blur=1.6, soft=.02, b=.03, lr=.01, dark=dark, keep=30, chunk=15); b = distinct(b, 6); print([(round(t[0], 3), {k: np.round(v, 3).tolist() for k, v in t[1].items()}) for t in b], flush=True); np.save('fit-out/remold/ghostmega0.npy', b, allow_pickle=True)
    cv2.imwrite('fit-out/remold/ghostwide.png', np.vstack([lines_of(ph, dark, ghost_model([]), t[1], 'fit-out/remold/tmp.png', 560) for t in b[:3]]))
def ghostmega2(name='gmm', out='ghostmega', layers=1, rounds=5, base=None, start=0):
    """Adds turns made before shaping one at a time: each axis, first or last in the order, several angles."""
    import time; ph = base[0] if base else dod(name, 800); dark = base[1] if base else lambda l: ((.5 - l[..., 0]) / .3).clamp(0, 1); state = np.load(f'fit-out/remold/{out}0.npy', allow_pickle=True)[start][1]; pre = []; out = out + (str(start) if start else ''); x = dict(r=state['r'], w=state['w'], p=state['p'], a=np.zeros(0)); score = 0; t0 = time.time()
    ang = np.radians([-33, -24, -15, -7, 7, 15, 24, 33])
    for k in range(rounds):
        res = []
        for i in range(layers):
            for at in ([0, len(pre)] if pre else [0]):
                for j in range(12):
                    q = pre[:at] + [(j, i)] + pre[at:]; B = len(ang); st = dict(r=np.repeat(x['r'][None], B, 0), w=np.repeat(x['w'][None], B, 0), p=np.repeat(x['p'][None], B, 0), a=np.stack([np.insert(x['a'], at, v) for v in ang])); got = search(ph, body, ghost_model(q, layers), st, dark=dark, steps=26, size=90, lr=.015, keep=1); res.append((got[0][0], q, got[0][1]))
        res.sort(key=lambda t: -t[0]); fine = []
        for _, q, y in res[:4]: g = search(ph, body, ghost_model(q, layers), {k: v[None] for k, v in y.items()}, dark=dark, steps=60, size=130, blur=1.8, soft=.02, b=.03, lr=.008); fine.append((g[0][0], q, g[0][1]))
        fine.sort(key=lambda t: -t[0]); c, q, y = fine[0]; got = [(c, y)]; print('round', k, [(round(r[0], 3), r[1]) for r in res[:4]], 'refined', [round(t[0], 3) for t in fine], q, {k: np.round(v, 3).tolist() for k, v in y.items()}, round(time.time() - t0), flush=True)
        if c < score + .006: break
        score = c; pre = q; x = got[0][1]; json.dump(dict(pre=pre, x={k: v.tolist() for k, v in x.items()}, score=c), open(f'fit-out/remold/{out}1.json', 'w'))
    lines_of(ph, dark, ghost_model(pre, layers), x, f'fit-out/remold/{out}1.png', 700)
def ghostfine(pre=None, tag=''):
    d = json.load(open('fit-out/remold/ghostmega1.json')); x = d['x']; pre = [p[0] for p in d['pre']] if pre is None else pre; a0 = {p[0]: v for p, v in zip(d['pre'], x['a'])}; ph = dod('gmm', 800); L = [.45, .65, .85, 1.05]; w, p = x['w'][0], x['p'][0]
    def build(y):
        R = rot(y['r']); ax = [R @ T(n) for n in DODECA]; return dict(body=body, cuts=[('turned', O3, a, L, y['h']) for a in ax], pre=[(ax[j], y['a'][i], [(j, -1)]) for i, j in enumerate(pre)])
    f = Fit(build, dict(r=x['r'], h=[l / np.tan(w) + p for l in L], a=[a0.get(j, 0.) for j in pre]), [ph], border=.03, own=True); f.run(((120, 2.5, .03, 50), (220, 1.2, .012, 50), (360, .8, .008, 30)), lr=dict(r=.004, h=.004, a=.01)); f.save('ghostmega' + tag); print(pre, 'loss', f.each, 'degrees', np.degrees(f.x['a'].cpu().numpy()).round(1))
def gf1(): ghostfine([3, 5], 'A')
def gf2(): ghostfine([11, 3, 5], 'B')
def giga_dark(ph, size=0):
    """How much darker a pixel is than what surrounds it: the grooves of a plain grey puzzle."""
    g = cv2.cvtColor(ph.raw, cv2.COLOR_BGR2GRAY); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(ph.S * .02) | 1,) * 2); b = cv2.morphologyEx(cv2.GaussianBlur(g, (0, 0), 1.), cv2.MORPH_CLOSE, k).astype(np.float32); d = np.clip((b - g) / (b * .45 + 6), 0, 1)
    def f(lab): H, W = lab.shape[:2]; return torch.tensor(cv2.resize(d, (W, H), interpolation=cv2.INTER_AREA), device=DEV)
    return f
def gigalocal(key='gig1', poly=((215, 330), (440, 280), (760, 440), (770, 560), (470, 745), (360, 740), (200, 560)), N=1200):
    ph = dodeca_photo(key, [(x * .6, y * .6) for x, y in dict(gig1=G1, gig2=G2)[key]]); full = ph.weight.copy(); dark = giga_dark(ph); m = np.zeros_like(full); cv2.fillPoly(m, [np.array([(x * ph.S / 1000, y * ph.S / 1000) for x, y in poly], np.int32)], 1); ph.weight = m; ph.c = {}; rng = np.random.default_rng(3)
    a = search(ph, body, ghost_model([], 2), dict(r=Rn.random(N, random_state=3).as_rotvec(), w=np.stack([rng.uniform(.75, .95, N), rng.uniform(.95, 1.15, N)], 1), p=np.zeros((N, 2))), chunk=50, steps=45, size=90, blur=2., soft=.03, b=.02, lr=.03, dark=dark, keep=N); top = distinct(a, 24); print([round(t[0], 3) for t in top], flush=True)
    b = search(ph, body, ghost_model([], 2), {k: np.stack([t[1][k] for t in top]) for k in ('r', 'w', 'p')}, steps=80, size=150, blur=1.4, soft=.015, b=.015, lr=.01, dark=dark, keep=24, chunk=12); b = distinct(b, 6); print([(round(t[0], 3), {k: np.round(v, 3).tolist() for k, v in t[1].items()}) for t in b], flush=True); np.save('fit-out/remold/giga0.npy', b, allow_pickle=True)
    cv2.imwrite('fit-out/remold/giga0.png', np.vstack([lines_of(ph, dark, ghost_model([], 2), t[1], 'fit-out/remold/tmp.png', 700) for t in b[:2]]))
def gigapre():
    ph = dodeca_photo('gig1', [(x * .6, y * .6) for x, y in G1]); ph.weight[int(.92 * ph.weight.shape[0]):, int(.73 * ph.weight.shape[1]):] = 0; ghostmega2(out='giga', layers=2, rounds=7, base=(ph, giga_dark(ph)))
def gm2b(): ghostmega2(start=2)
def bubble2():
    ph = [dod('bub1')]; sh = lambda m: None if m is None else (m[0], m[1]); D['bub3'] = B3; ph.append(dod('bub3')); L = [.70, .76, .82, .88, .94, 1.0]; h = json.load(open('fit-out/remold/curvy.json'))['x']['h']
    f = Fit(lambda x: dict(body=body, cuts=[('turned', O3, n, L, x['h']) for n in DODECA], discs=[(j, x['disc'], .5) for j in range(12)]), dict(h=h, disc=.33), ph, border=.03, own=True); f.run(((160, 2, .02, 30), (260, 1.2, .012, 40)), lr=dict(h=.0005, disc=.004)); f.save('bubble')
def barrel3():
    from scipy.optimize import least_squares
    U = frame(DODECA[0], DODECA[next(j for j in range(1, 12) if np.dot(DODECA[0], DODECA[j]) > 0)]); ax = [tuple(U @ np.array(n)) for n in DODECA]; w = np.arctan(G); H = .86; ph = {}
    pt = lambda k, y: (np.sin(np.radians(36 * k)), y, np.cos(np.radians(36 * k))); jobs = {'bar1': ([(222, 190), (495, 145), (415, 55), (187, 30), (25, 92), (340, 572), (65, 515)], [0, 2, 4, 6, 8, 1, -1]), 'bar3': (off([(1550, 312), (1370, 33), (1234, 138), (1258, 362), (1415, 508)], 1200, 0), [0, 2, 4, 6, 8]), 'bar4': (off([(415, 825), (185, 625), (25, 810), (108, 1020), (300, 1090)], 0, 600), [0, 2, 4, 6, 8]), 'bar2': (off([(883, 187), (1095, 110), (950, 38), (740, 45), (640, 130)], 600, 0), [0, 2, 4, 6, 8])}
    for k, (m, a) in jobs.items():
        p = Photo(ROOT + PHOTOS[k][0], PHOTOS[k][1]); q2 = p.norm(place(k, m)); best = None; P = np.array([pt(i, H if j < 5 else -H) for j, i in enumerate(a)])
        def res(c): q = Rn.from_rotvec(c[:3]).apply(P) + [c[3], c[4], -c[5]]; return np.r_[((q[:, :2] / -np.minimum(q[:, 2:], -.3) * np.exp(c[6])) - q2).ravel(), .5 * (c[6] - 1.35)]
        for t in range(24):
            r = least_squares(res, np.r_[Rn.random(random_state=t).as_rotvec(), 0, 0, 6, 1.35], max_nfev=120); below = Rn.from_rotvec(r.x[:3]).apply([0, 1, 0]) @ np.array([-r.x[3], -r.x[4], r.x[5]]) < 0
            if not below and (best is None or r.cost < best.cost): best = r
        p.cam = torch.tensor(best.x.astype(np.float32), device=DEV); print(k, 'off by', round(np.sqrt(np.mean(best.fun[:-1] ** 2)) * p.S / 2, 1), 'px of', p.S, np.round(best.x, 2).tolist(), flush=True); ph[k] = p
    for k in ('bar1', 'bar2'): p = ph[k]; p.weight[:int(.7 * p.weight.shape[0]), :int(.085 * p.weight.shape[1])] = 0
    b = lambda x: dict(body=[('cyl', O3, (0, 1, 0), 1.), ('plane', (0, 1, 0), x['h']), ('plane', (0, -1, 0), x['h'])], cuts=[('cone', O3, n, w) for n in ax], by='piece'); PL = ((110, 3, .035, 40), (200, 1.6, .015, 40))
    f = Fit(b, dict(h=H), [ph['bar1'], ph['bar3']], border=.05, own=True); f.run(PL, lr=dict(h=.006), f_prior=.1); f.save('barrel'); g = Fit(b, dict(h=f.x['h'].item()), [ph['bar2'], ph['bar4']], border=.05, own=True); g.run(PL, free=[], f_prior=.1); g.save('barrel2')
B3 = [(363, 188), (392, 437), (510, 108), (128, 163), (207, 552), (28, 385), (640, 285), (578, 490), (160, 55), (388, 30)]
def gigatriples():
    """A real Gigaminx can only have odd turns on faces that share no pieces: three at most, each with an outer and an inner layer."""
    ph = dodeca_photo('gig1', [(x * .6, y * .6) for x, y in G1]); ph.weight[int(.92 * ph.weight.shape[0]):, int(.73 * ph.weight.shape[1]):] = 0; dark = giga_dark(ph)
    d = json.load(open('fit-out/remold/giga1.json'))['x']; D12 = np.array(DODECA); A = D12 @ D12.T > .4; rng = np.random.default_rng(5); B = 40; res = []
    for t in itertools.combinations(range(12), 3):
        if any(A[a, b] for a, b in itertools.combinations(t, 2)): continue
        pre = [(j, i) for j in t for i in (0, 1)]; st = dict(r=np.repeat([[.862, -2.012, .866]], B, 0), w=np.repeat([[.94, 1.073]], B, 0), p=np.repeat([[.11, .079]], B, 0), a=rng.uniform(-.63, .63, (B, 6)))
        g = search(ph, body, ghost_model(pre, 2), st, dark=dark, steps=45, size=90, lr=.03, keep=3, chunk=40); res += [(c, pre, x) for c, x in g[:2]]; print(t, round(g[0][0], 3), flush=True)
    res.sort(key=lambda t: -t[0]); fine = []
    for _, q, y in res[:6]: g = search(ph, body, ghost_model(q, 2), {k: v[None] for k, v in y.items()}, dark=dark, steps=90, size=140, blur=1.7, soft=.018, b=.03, lr=.008); fine.append((g[0][0], q, g[0][1]))
    fine.sort(key=lambda t: -t[0])
    for c, q, x in fine[:4]: print(round(c, 3), q, {k: np.round(v, 3).tolist() for k, v in x.items()}, flush=True)
    c, q, x = fine[0]; json.dump(dict(pre=q, x={k: v.tolist() for k, v in x.items()}, score=c), open('fit-out/remold/giga3.json', 'w')); lines_of(ph, dark, ghost_model(q, 2), x, 'fit-out/remold/giga3.png', 900)
def gigapolish():
    ph = dodeca_photo('gig1', [(x * .6, y * .6) for x, y in G1]); ph.weight[int(.92 * ph.weight.shape[0]):, int(.73 * ph.weight.shape[1]):] = 0; dark = giga_dark(ph); d = json.load(open('fit-out/remold/giga3.json')); x = {k: np.array(v, np.float32) for k, v in d['x'].items()}; pre = [tuple(p) for p in d['pre']]
    for r in range(2):
        S = []
        for i in range(6):
            for v in np.linspace(-.63, .63, 22): y = {k: q.copy() for k, q in x.items()}; y['a'][i] = v; S.append(y)
        g = search(ph, body, ghost_model(pre, 2), {k: np.stack([t[k] for t in S]) for k in x}, dark=dark, steps=30, size=120, blur=1.8, soft=.02, b=.03, lr=.008, keep=6, chunk=33); x = {k: np.array(v) for k, v in g[0][1].items()}; print(r, [round(t[0], 4) for t in g], {k: np.round(v, 3).tolist() for k, v in x.items()}, flush=True)
    L = [.35, .55, .75, .95, 1.15]; w, p = x['w'], x['p']; h = [[l / np.tan(w[i]) + p[i] for l in L] for i in (0, 1)]
    def build(y): R = rot(y['r']); ax = [R @ T(n) for n in DODECA]; return dict(body=body, cuts=[('turned', O3, a, L, y['h'][i]) for i in (0, 1) for a in ax], pre=[(ax[j], y['a'][k], [(j + 12 * i, -1)]) for k, (j, i) in enumerate(pre)])
    return ph, pre, x, h, build
def gigafine():
    ph, pre, x, h, build = gigapolish(); f = Fit(build, dict(r=x['r'], h=h, a=-x['a']), [ph], border=.022, own=True)
    for sg in (-1, 1):
        g = Fit(build, dict(r=x['r'], h=h, a=sg * x['a']), [ph], border=.022, own=True); g.run(((150, 1.5, .02, 1),), free=[], cams=False, verbose=False); print('sign', sg, g.each); f = g if sg == -1 or g.each[0] < f.each[0] else f
    f.run(((180, 1.6, .016, 40), (320, 1., .009, 40)), lr=dict(r=.002, h=.002, a=.004)); f.save('gigafine')
def megatriples():
    ph = dod('gmm', 800); dark = lambda l: ((.5 - l[..., 0]) / .3).clamp(0, 1); d = json.load(open('fit-out/remold/ghostmega1.json'))['x']; A = np.array(DODECA) @ np.array(DODECA).T > .4; rng = np.random.default_rng(5); B = 40; res = []
    for t in itertools.combinations(range(12), 3):
        if any(A[a, b] for a, b in itertools.combinations(t, 2)): continue
        pre = [(j, 0) for j in t]; g = search(ph, body, ghost_model(pre, 1), dict(r=np.repeat([d['r']], B, 0), w=np.repeat([d['w']], B, 0), p=np.repeat([d['p']], B, 0), a=rng.uniform(-.63, .63, (B, 3))), dark=dark, steps=45, size=100, lr=.03, keep=2, chunk=40); res.append((round(g[0][0], 3), t, np.degrees(g[0][1]['a']).round(1).tolist()))
    for r in sorted(res, reverse=True)[:6]: print(r, flush=True)
if __name__ == '__main__':
    for n in sys.argv[1:]: globals()[n]()
