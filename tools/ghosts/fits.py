"""Finds the mechanisms of the seven puzzles in their photos.  python tools/ghosts/fits.py <name> ...
A mechanism is a set of axes with one cut each, a cone (half-angle w, tip p out along the axis; w = 90 degrees is a flat cut),
turned by r and moved by c in the body, and turns that were made before the body was shaped (pre: axis, angle a).
First many starts with the camera held (`search`), then all photos together with a free profile for the cut (`Fit`)."""
import sys; sys.path.insert(0, 'tools/ghosts')
from photos import *
OUT = 'fit-out/ghosts/'
EDGE = [nrm(v) for v in itertools.product((1, 0, -1), repeat=3) if sum(map(abs, v)) == 2]
G20 = group(DODECA)
def model(axes, pre=(), flat=False):
    A = T(axes)
    def go(x, P, n):
        R = rots(x['r']).transpose(1, 2); B = len(R); a = A[None] @ R; P = P[None] - x['c'][:, None]; n = n[None].expand(B, -1, 3); room = None; w = x['w'] if 'w' in x else torch.full((B,), math.pi / 2, device=DEV); tip = (1 - 1 / torch.tan(w)) / 2 ** .5 if axes is EDGE else x['p']   # a copter's cones run through the middles of the faces a regular cube would have
        def cut(js): k = a[:, js]; return cone_room(k * tip[:, None, None], k, w[:, None].expand(-1, len(js)), P, n)
        for m in reversed(range(len(pre))):
            g, d = cut([pre[m]]); room = d[..., 0] if room is None else torch.minimum(room, d[..., 0]); M = rots(a[:, pre[m]] * x['a'][:, m, None]); i = g[..., :1] < 0; P = torch.where(i, P @ M, P); n = torch.where(i, n @ M, n)
        d = cut(list(range(len(axes))))[1].min(2).values; return d if room is None else torch.minimum(room, d)
    return go
def lines(ph, body, m, x, path):
    lab, xy, w, (H, W) = ph.level(700, 0); hit, face, _, edge, _, _, _, P = shoot(dict(body=body, cuts=[]), ph.cam, xy); n = torch.stack([gap(s, P)[1] for s in body]).gather(0, face[None, :, None].expand(1, len(P), 3))[0]
    with torch.no_grad(): room = m({k: T(np.asarray(v, np.float32))[None] for k, v in x.items()}, P, n)[0]
    im = cv2.resize(ph.raw, (W, H), interpolation=cv2.INTER_AREA); o = im.copy(); o[((room < .01) & hit).reshape(H, W).cpu().numpy()] = (255, 0, 255); o[w.cpu().numpy() < .5] //= 2; cv2.imwrite(path, np.hstack([im, o]))
rv = lambda R: Rn.from_matrix(R).as_rotvec()
def apart(x, y, G): return min(np.degrees(np.linalg.norm(rv(Rn.from_rotvec(x['r']).as_matrix().T @ Rn.from_rotvec(y['r']).as_matrix() @ g))) for g in G) / 5 + np.linalg.norm(x['c'] - y['c']) / .06
def best_of(got, G, k):
    out = []
    for g in got:
        if all(apart(g[1], o[1], G) > 1 for o in out): out.append(g)
        if len(out) == k: break
    return out
show = lambda x: {k: np.round(v, 3).tolist() for k, v in x.items()}
def find(name, ph, body, axes, start, dark, G, frozen=(), chunk=24, sizes=(80, 130), b=.05):
    """Coarse from every start, then the best different ones finer. What is in `frozen` keeps its start value."""
    N = len(start['r']); hold = {k: v[0] for k, v in start.items() if k in frozen}; free = {k: v for k, v in start.items() if k not in frozen}; m0 = model(axes)
    m = lambda x, P, n: m0({**x, **{k: T(np.asarray(v, np.float32))[None].expand(len(next(iter(x.values()))), *np.shape(v)) for k, v in hold.items()}}, P, n)
    a = search(ph, body, m, free, dark=dark, steps=45, size=sizes[0], blur=2.2, soft=.04, b=b, lr=.03, keep=N, chunk=chunk); full = lambda t: (t[0], {**hold, **t[1]}); top = best_of([full(t) for t in a], G, 24); print(name, 'coarse', [round(t[0], 3) for t in top[:12]], flush=True)
    q = search(ph, body, m, {k: np.stack([t[1][k] for t in top]) for k in free}, dark=dark, steps=70, size=sizes[1], blur=1.6, soft=.02, b=b, lr=.01, keep=24, chunk=12); q = best_of([full(t) for t in q], G, 4)
    for t in q: print('  ', round(t[0], 3), show(t[1]), flush=True)
    np.save(OUT + name + '0.npy', np.array(q, dtype=object), allow_pickle=True); lines(ph, body, m0, q[0][1], OUT + name + '0.png'); return q
def kinks(name, ph, body, axes, x, dark, rounds=3, angles=(-40, -27, -15, 15, 27, 40), b=.04, frozen=(), more=.006, score=None):
    """Adds turns made before the shaping, one at a time, as long as they help."""
    x = {k: v for k, v in x.items()}; x.setdefault('a', np.zeros(0)); pre = []; ang = np.radians(angles); B = len(ang)
    def run(q, st, **k):
        hold = {f: st[f] for f in frozen}; m0 = model(axes, q); return [(c, {**{f: v[0] for f, v in hold.items()}, **y}) for c, y in search(ph, body, lambda x, P, n: m0({**x, **{f: T(np.asarray(v[:1], np.float32)).expand(len(x['r']), *np.shape(v)[1:]) for f, v in hold.items()}}, P, n), {f: v for f, v in st.items() if f not in frozen}, dark=dark, **k)]
    if score is None: score = run([], {k: np.asarray(v)[None] for k, v in x.items() if k != 'a'}, steps=60, size=130, blur=1.6, soft=.02, b=b, lr=.008, keep=1)[0][0]
    print(name, 'without', round(score, 4), flush=True)
    for r in range(rounds):
        res = []
        for at in ([0, len(pre)] if pre else [0]):
            for j in range(len(axes)):
                q = pre[:at] + [j] + pre[at:]; st = {k: np.repeat(np.asarray(v)[None], B, 0) for k, v in x.items() if k != 'a'}; st['a'] = np.stack([np.insert(x['a'], at, v) for v in ang]); g = run(q, st, steps=22, size=75, blur=2., soft=.035, b=b, lr=.03, keep=1, chunk=B); res.append((g[0][0], q, g[0][1]))
        res.sort(key=lambda t: -t[0]); fine = [(lambda g: (g[0][0], q, g[0][1]))(run(q, {k: np.asarray(v)[None] for k, v in y.items()}, steps=60, size=130, blur=1.6, soft=.02, b=b, lr=.008, keep=1)) for _, q, y in res[:4]]; fine.sort(key=lambda t: -t[0]); c, q, y = fine[0]
        print(name, 'round', r, [(round(t[0], 3), t[1]) for t in res[:5]], 'finer', [(round(t[0], 4), t[1], np.degrees(t[2]['a']).round(1).tolist()) for t in fine], flush=True)
        if c < score + more: break
        score, pre, x = c, q, y; json.dump(dict(pre=pre, x={k: np.asarray(v).tolist() for k, v in x.items()}, score=float(c)), open(OUT + name + '1.json', 'w')); lines(ph, body, model(axes, pre), x, OUT + name + '1.png')
    return pre, x, score
def random(N, c=0., w=None, p=(0., 0.), turn=True, seed=0):
    g = np.random.default_rng(seed); s = dict(r=Rn.random(N, random_state=seed).as_rotvec() if turn else np.full((N, 3), 1e-4), c=np.zeros((N, 3)), p=g.uniform(*p, N) if p[0] != p[1] else np.full(N, p[0]))
    if c: v = g.normal(size=(N, 3)); s['c'] = v / np.linalg.norm(v, axis=1)[:, None] * c * g.uniform(0, 1, (N, 1)) ** (1 / 3)
    if w: s['w'] = np.radians(g.uniform(*w, N))
    return s
plastic = lambda l: ((.5 - l[..., 0]) / .3).clamp(0, 1)
def blank(p, *polys):
    for q in polys: cv2.fillPoly(p.weight, [np.array([(x * p.S / 1000, y * p.S / 1000) for x, y in q], np.int32)], 0)
    p.c = {}; return p
def photo_of(k):
    p = shot(k); M = {'hexa016': [((640, 310), (800, 310), (1000, 300), (1000, 530), (640, 530))], 'hexa102': [((655, 395), (1000, 395), (1000, 530), (655, 530)), ((485, 250), (500, 250), (500, 285), (485, 285))], 'hexa053': [((750, 0), (1000, 0), (1000, 300), (860, 260), (760, 160), (735, 60))], 'hexa014': [((700, 150), (800, 110), (1000, 110), (1000, 530), (740, 530), (755, 340), (700, 270))], 'hexa140': [((705, 110), (1000, 110), (1000, 230), (815, 230), (760, 240), (705, 180))], 'hexa020': [((0, 420), (1000, 420), (1000, 530), (0, 530))], 'hexa098': [((650, 190), (1000, 190), (1000, 530), (740, 530), (700, 290)), ((670, 0), (1000, 0), (1000, 200), (735, 160), (670, 60))], 'hexa010': [((280, 195), (312, 195), (322, 212), (331, 230), (334, 300), (336, 335), (325, 352), (321, 372), (280, 372)), ((680, 250), (1000, 250), (1000, 440), (740, 370))]}
    return blank(p, *M.get(k, []))
def mega(): p = photo_of('mega1'); find('mega', p, DODB, DODECA, random(360, c=.35, w=(45, 80), p=(0, .4), turn=False), plastic, [np.eye(3)], frozen=('r',))
def kilo(way=1):
    """The twelve axes stand in a cube in two ways, a quarter turn apart: `way` 0 or 1."""
    p = photo_of('kilo2'); s = random(240, c=.4, w=(56, 61), turn=False); s['r'][:] = (1e-4, 0, way * math.pi / 2); find(f'kilo{way}_', p, CUBB, DODECA, s, plastic, [np.eye(3)], frozen=('r', 'p'), b=.1)
def cmirror(): p = photo_of('cmi1'); violet = lambda l: ((-l[..., 2] - .12) / .25).clamp(0, 1); find('cmirror', p, CUBB, EDGE, random(240, c=.4, w=(40, 52), turn=False), violet, [np.eye(3)], frozen=('r', 'p'))
def hexa(): p = photo_of('hexa102'); find('hexa', p, CUBB, DODECA, random(900, w=(35, 70), p=(-.2, .4)), lambda l: ((.42 - l[..., 0]) / .25).clamp(0, 1), G60, frozen=('c',))
def hexak(k=0): t = np.load(OUT + 'hexa0.npy', allow_pickle=True)[k]; kinks('hexa', photo_of('hexa102'), CUBB, DODECA, t[1], lambda l: ((.42 - l[..., 0]) / .25).clamp(0, 1), frozen=('c',))
def cghost(): p = blank(photo_of('cgh2')); find('cghost', p, CUBB, EDGE, random(700, w=(42, 48)), plastic, G24, frozen=('c', 'p'))
def near(name, k, n, dr, dc, w):
    """Starts round one that was found before."""
    x = np.load(OUT + name + '0.npy', allow_pickle=True)[k][1]; g = np.random.default_rng(1); return dict(r=x['r'] + dr * g.normal(size=(n, 3)), c=x['c'] + dc * g.normal(size=(n, 3)), p=np.zeros(n), w=np.radians(g.uniform(*w, n)))
def cghostn(): find('cghost', photo_of('cgh2'), CUBB, EDGE, near('cghost', 0, 60, .1, 0, (50, 62)), plastic, G24, frozen=('c', 'p'))
def cmirrorn(): violet = lambda l: ((-l[..., 2] - .12) / .25).clamp(0, 1); find('cmirror', photo_of('cmi1'), CUBB, EDGE, near('cmirror', 0, 40, 0, .04, (50, 62)), violet, [np.eye(3)], frozen=('r', 'p'))
def cghostk(k=0): cmirrorn(); cghostn(); t = np.load(OUT + 'cghost0.npy', allow_pickle=True)[k]; kinks('cghost', photo_of('cgh2'), CUBB, EDGE, t[1], plastic, frozen=('c', 'p'))
yellow = lambda l: (l[..., 2] / .5).clamp(0, 1)
def rhomdo(): p = photo_of('rho1'); find('rhomdo', p, TRDB, OCTA[:4], random(500), yellow, G24, frozen=('c', 'p'), b=.04)
def rhomdok(k=0): t = np.load(OUT + 'rhomdo0.npy', allow_pickle=True)[k]; kinks('rhomdo', photo_of('rho1'), TRDB, OCTA, t[1], yellow, frozen=('c', 'p'), angles=(-55, -35, -15, 15, 35, 55))
black = lambda l: ((.3 - l[..., 0]) / .15).clamp(0, 1)
def fto(): p = photo_of('fto6'); find('fto', p, DODB, OCTA, random(700, p=(.1, .5)), black, G24, frozen=('c',), b=.03)
def ftok(k=0): t = np.load(OUT + 'fto0.npy', allow_pickle=True)[k]; kinks('fto', photo_of('fto6'), DODB, OCTA, t[1], black, frozen=('c',), b=.03)
# ------------------------------------------------------------------------------------------------ all photos together
SETS = {   # photos, body, its rotations, axes, where the profile's points lie (None: flat cuts)
 'mega': (['mega1', 'mega2', 'mega3'], DODB, G60, DODECA, [.35, .6, .85, 1.1]),
 'kilo': (['kilo1', 'kilo2', 'kilo3', 'kilo4'], CUBB, G24, DODECA, [.4, .7, 1., 1.3]),
 'hexa': (['hexa102', 'hexa016', 'hexa020', 'hexa140', 'hexa014', 'hexa010', 'hexa053'], CUBB, G24, DODECA, [.35, .6, .85, 1.1]),
 'cghost': (['cgh2', 'cgh1', 'cgh3'], CUBB, G24, EDGE, [.35, .65, .95, 1.25]),
 'cmirror': (['cmi1', 'cmi2', 'cmi3'], CUBB, G24, EDGE, [.35, .65, .95, 1.25]),
 'rhomdo': (['rho1', 'rho2', 'rho3'], TRDB, group([n for n in TRD if n[2] != 0]) , OCTA, None),
 'fto': (['fto6', 'fto4', 'fto5', 'fto3', 'fto1', 'fto2'], DODB, G60, OCTA, None)}
SETS['rhomdo'] = SETS['rhomdo'][:2] + ([R for R in SETS['rhomdo'][2] if all(min(np.linalg.norm(R @ np.array(n) - np.array(m)) for m in TRD) < 1e-6 for n in TRD)],) + SETS['rhomdo'][3:]
def start_of(name, k):
    """The best of the kinks, or start k of the search."""
    if k == -2:   # what hunt.py found, without turns of less than 3 degrees: they are slack
        d = json.load(open(OUT + name + 'h.json')); x = {q: np.array(v) for q, v in d['x'].items()}; real = [i for i in range(len(d['pre'])) if abs(x['a'][i]) > .05]; return [d['pre'][i] for i in real], {**x, 'a': x['a'][real]}
    if k < 0: d = json.load(open(OUT + name + '1.json')); return d['pre'], {q: np.array(v) for q, v in d['x'].items()}
    return [], np.load(OUT + name + '0.npy', allow_pickle=True)[k][1]
def builder(name, pre):
    keys, body, G, axes, L = SETS[name]
    def build(x):
        R = rot(x['r']); a = [R @ T(n) for n in axes]; c = x['c']
        cuts = [('plane', n, x['p'] + n @ c) for n in a] if L is None else [('turned', c, n, L, x['h']) for n in a]; side = 1 if L is None else -1
        out = dict(body=body, cuts=cuts); 
        if pre:   # turns about the mechanism's middle: only without an offset
            out['pre'] = [(a[j], x['a'][m], [(j, side)]) for m, j in enumerate(pre)]
        if name == 'kilo': out['void'] = lambda S: (~S).sum(0) < 3
        if name in ('cghost', 'cmirror'):   # a piece lies in one layer, or in two or three that meet at a corner: not in two on opposite sides of a face
            Q = torch.tensor(np.abs(np.array(EDGE) @ np.array(EDGE).T) < 1e-6, device=DEV).float()
            def void(S): I = (~S).float(); return (I.sum(0) < .5) | (((Q @ I) * I).sum(0) > .5)
            out['void'] = void
        return out
    return build
def joint(name, k=-2, lead=1, free=('r', 'c', 'p', 'h', 'a'), plan=((150, 2.5, .025, 40), (240, 1.2, .012, 40), (340, .8, .008, 30)), tag=''):
    keys, body, G, axes, L = SETS[name]; pre, s = start_of(name, k); ph = [photo_of(q) for q in keys]; x = dict(r=s['r'], c=s['c'])
    if L is None: x['p'] = float(s['p'])
    else: tip = (1 - 1 / np.tan(float(s['w']))) / 2 ** .5 if axes is EDGE and k != -2 else float(s['p']); x['h'] = [l / np.tan(float(s['w'])) + tip for l in L]
    if pre: x['a'] = s['a']
    if k == -2:   # cameras as hunt.py turned them
        t = json.load(open(OUT + name + 'h.json'))['turns']
        for q, p in zip(keys, ph):
            if q in t: p.cam = torch.cat([T(rv(rot(p.cam[:3]).cpu().numpy() @ np.array(t[q]).T)), p.cam[3:]])
    if name == 'hexa':   # hands all round: only what lies on the cube counts
        for p in ph:
            H, W = p.raw.shape[:2]; q = Photo.level(p, 600, 0); h = shoot(dict(body=body, cuts=[]), p.cam, q[1])[0].reshape(q[3]).cpu().numpy().astype(np.uint8); p.weight *= cv2.resize(cv2.dilate(h, np.ones((5, 5), np.uint8)), (W, H), interpolation=cv2.INTER_NEAREST); p.c = {}
    b = builder(name, pre); f = Fit(b, x, ph[:lead], border=.04, own=True); no = {'kilo': (), 'mega': ('r',), 'cmirror': ('r',)}.get(name, ('c',)) + (('p',) if name == 'rhomdo' else ()); fr = [q for q in x if q in free and q not in no]; lr = dict(r=.005, c=.005, h=.005, p=.005, a=.01)
    f.run(((130, 2.5, .03, 40), (220, 1.2, .012, 30)), lr=lr, free=fr); g = Fit(b, {q: v.cpu().numpy() for q, v in f.x.items()}, ph, border=float(f.b[0]), rim=float(f.r[0]), own=True)
    for i in range(lead, len(ph)):
        if k != -2 or keys[i] not in t: spin(g, i, G)
    g.run(plan, lr=lr, free=fr); json.dump(dict(pre=pre, keys=keys, x={q: v.cpu().numpy().tolist() for q, v in g.x.items()}, L=L, border=g.b.tolist(), rim=g.r.tolist(), loss=g.each, cams=[p.cam.tolist() for p in ph]), open(OUT + name + tag + '2.json', 'w'), indent=1); g.draw(OUT + name + tag + '2.png', 420)
    if 'a' in g.x: print('  degrees', np.degrees(g.x['a'].cpu().numpy()).round(1).tolist())
    return g
def on_cube(p, wide=5):
    """Hands all round: only what lies on the cube counts."""
    H, W = p.raw.shape[:2]; q = Photo.level(p, 600, 0); h = shoot(dict(body=CUBB, cuts=[]), p.cam, q[1])[0].reshape(q[3]).cpu().numpy().astype(np.uint8); p.weight = p.weight * cv2.resize(cv2.dilate(h, np.ones((wide, wide), np.uint8)), (W, H), interpolation=cv2.INTER_NEAREST); p.c = {}
def cams_hexa():
    """New cameras for two frames, with the finished model held as it is: all 24 seats, each with its own place and field of view."""
    d = json.load(open(OUT + 'hexa2.json')); axes, L = SETS['hexa'][3:]; b = builder('hexa', d['pre']); new = {}
    for k in ('hexa010', 'hexa098'):
        p = photo_of(k); on_cube(p, 9); base = p.cam.clone(); got = []
        def fit(cam, plan):
            p.cam = cam.clone(); f = Fit(b, d['x'], [p], border=.039, own=True); f.run(plan, free=[], verbose=False); return f.each[0], p.cam.clone(), f
        for i, g in enumerate(G24):
            e, c, _ = fit(torch.cat([T(rv(rot(base[:3]).cpu().numpy() @ np.asarray(g, np.float32).T)), base[3:]]), ((150, 2.5, .025, 30),)); got.append((e, i, c))
        got.sort(key=lambda t: t[0]); print(k, 'seats', [(i, round(e, 4)) for e, i, _ in got[:6]], flush=True); fine = []
        for e, i, c in got[:3]: e, c, f = fit(c, ((220, 1.2, .012, 60), (420, .8, .008, 60))); fine.append((e, i, c, f)); print('   seat', i, round(e, 4), 'zoom', np.round(c[5:].tolist(), 2), flush=True)
        e, i, c, f = min(fine, key=lambda t: t[0]); p.cam = c; f.draw(OUT + f'cam_{k}.png', 700); new[k] = c.tolist()
    for k, c in new.items():
        if k in d['keys']: d['cams'][d['keys'].index(k)] = c
        else: d['keys'].append(k); d['cams'].append(c)
    json.dump(d, open(OUT + 'hexa2.json', 'w'), indent=1)
for _n in SETS: globals()['all_' + _n] = (lambda n: lambda k=-2: joint(n, k))(_n)
if __name__ == '__main__':
    import time
    for a in sys.argv[1:]:
        t = time.time(); n, *v = a.split(':'); globals()[n](*map(int, v)); print(a, 'took', round(time.time() - t), 's', flush=True)
