"""Fits of the five Skewb and minx cores in other solids (src/remold/solids.ts).  python tools/remold/solids.py <name> ...
Corners of the bodies were marked by eye, in tiles of the size given with them (dev-assets/chunk23/grid.py draws the same tiles)."""
import os, sys, json, itertools, numpy as np, torch; torch.set_num_threads(1); sys.path.insert(0, 'tools/remold')
from scipy.spatial.transform import Rotation as Rn
from fit import *; from shapes import *; from views import place, PHOTOS; from skewbs import group, spin, CV, cube, diag
def photo(key, marks, pts, tile, **k):
    p = Photo('dev-assets/' + PHOTOS[key][0], PHOTOS[key][1], **k); ok = [i for i, m in enumerate(marks) if m is not None]
    e = p.pose([pts[i] for i in ok], place(key, [marks[i] for i in ok], tile)); print(key, 'marks off by', round(e, 1), 'px of', p.S, flush=True); return p
def plan(q): return ((150, 2.5, .03, 50), (240, 1.2, .012, 50)) if q else ((180, 2, .02, 50), (300, 1, .01, 60))

ICO = [nrm(sum(np.array(DODECA[i]) for i in t)) for t in itertools.combinations(range(12), 3) if all(np.dot(DODECA[a], DODECA[b]) > .4 for a, b in itertools.combinations(t, 2))]
def ico_pts():
    """The corner in the middle, the five round it, clockwise as seen, and the two below: G between B and D, H between B and C."""
    V = [np.array(v) for v, _ in verts(ICO)]; A = V[0]; a = A / np.linalg.norm(A); R = [v for v in V if .3 < v @ a / np.linalg.norm(v) < .6]; u = R[0] - a * (R[0] @ a); u /= np.linalg.norm(u); w = np.cross(a, u); R.sort(key=lambda v: -np.arctan2(v @ w, v @ u))
    D, E_, F, C, B = R; low = [v for v in V if -.6 < v @ a / np.linalg.norm(v) < -.3]; by = lambda p, q: min(low, key=lambda v: np.linalg.norm(v - p) + np.linalg.norm(v - q)); return [A, B, D, E_, F, C, by(B, D), by(B, C)]
ICM = {'icd1': [(590, 350), (137, 630), (192, 118), (665, 45), (922, 465), (615, 850), (60, 430), (280, 822)], 'icd2': [(640, 370), (185, 700), (185, 165), (650, 32), (955, 438), (700, 868), (40, 490), (315, 877)],
       'icd3': [(680, 375), (250, 728), (178, 190), (625, 20), (962, 405), (755, 858), (38, 538), (343, 892)], 'icd4': [(685, 395), (200, 770), (165, 188), (645, 45), (970, 450), (720, 900), (30, 540), (322, 915)]}
def skew(x, P, n): q = T(DIAG) @ rots(x['r']).transpose(1, 2); return plane_room(q, (q @ x['c'][:, :, None])[..., 0], P[None], n[None])[1].min(2).values
def ico():
    ph = [photo(k, m, ico_pts(), 1000) for k, m in ICM.items()]; body = [('plane', n, 1.) for n in ICO]; rng = np.random.default_rng(1); N = 1024
    got = search(ph[0], body, skew, dict(r=Rn.random(N, random_state=1).as_rotvec(), c=rng.uniform(-.03, .03, (N, 3))), dark=lambda l: ((.3 - l[..., 0]) / .2).clamp(0, 1), steps=70, size=100, rim=.09, b=.035)
    print([(round(a, 3), np.round(b['r'], 3).tolist(), np.round(b['c'], 3).tolist()) for a, b in got[:5]], flush=True)
    f = Fit(lambda x: dict(body=body, cuts=diag(rot(x['r']), x['c'])), dict(r=got[0][1]['r'], c=got[0][1]['c']), ph, border=.05, own=True); G60 = group(DODECA)
    for i in (1, 2, 3): spin(f, i, G60)
    f.run(plan(0), lr=dict(r=.01)); f.save('ico'); print(np.round(rot(f.x['r']).cpu().numpy() @ np.array(DIAG).T, 3).T)

GOM = {'gc1': [(478, 372), (45, 195), (480, 38), (895, 180), (498, 932), (95, 700), (858, 672)], 'gc6': [(600, 405), (40, 205), (435, 3), (912, 150), (562, 945), (93, 710), (852, 620)],
       'gc5': [(475, 525), (33, 205), (500, 5), (918, 218), (470, 948), (118, 650), (828, 650)], 'gk4': [(402, 682), (35, 332), (428, 30), (802, 360), (398, 900), (70, 590), (745, 600)]}
GOM['gm1'] = [(610, 515), (80, 235), (435, 8), (902, 235), (505, 938), (62, 645), (780, 645)]
def ghost(x): R = rot(x['r']); q = R @ T(DIAG[0]); return dict(body=cube, cuts=diag(R, x['c'] if 'c' in x else T([0., 0., 0.])), pre=[(q, x['a'], [(0, 1)])])
def ghostroom(x, P, n):
    q = T(DIAG) @ rots(x['r']).transpose(1, 2); d = (q @ x['c'][:, :, None])[..., 0] if 'c' in x else torch.zeros(q.shape[:2], device=DEV); u = q[:, 0]; a, g = plane_room(q[:, :1], d[:, :1], P[None], n[None]); inn = a[..., 0] > 0; M = rots(-u * x['a'][:, None]).transpose(1, 2); P2 = torch.where(inn[..., None], P[None] @ M, P[None]); n2 = torch.where(inn[..., None], n[None] @ M, n[None]); return torch.minimum(g[..., 0], plane_room(q, d, P2, n2)[1].min(2).values)
light = lambda l: ((l[..., 0] - .45) / .2).clamp(0, 1)
GOLDEN = ['gc1', 'gc6', 'gc5', 'gk4']
GROOVE = dict(gc1=None, gc5=light, gc6=light, gk4=None, gm1=None)
def goldsearch():
    """Each photo alone, with the Skewb in the middle of the cube and with it anywhere; then the best on every other photo."""
    ph = {k: photo(k, m, CV, 950) for k, m in GOM.items()}; N = 4096; G24 = group(CUBE); keep = []
    for k, p in ph.items():
        for off in (0, 1):
            rng = np.random.default_rng(3); st = dict(r=Rn.random(N, random_state=4).as_rotvec(), a=rng.uniform(.1, 1.05, N))
            if off: st['c'] = rng.uniform(-.1, .1, (N, 3))
            got = search(p, cube, ghostroom, st, dark=GROOVE[k], steps=90, size=100, chunk=128); e, b = got[0]; keep.append((k, off, e, b)); print(k, 'free' if off else 'centred', round(e, 3), {q: np.round(v, 3).tolist() for q, v in b.items()}, [round(g[0], 3) for g in got], flush=True)
    fang = dict(r=np.array([-0.402, -0.873, 0.6905]), a=np.radians(27.7)); keep.append(('fangcun', 0, 0, fang))
    for k0, off, e, b in keep:
        row = []
        for k, p in ph.items():
            c = p.cam.clone(); f = Fit(ghost, b, [p], border=.05, own=True); spin(f, 0, G24); f.run(((150, 2.5, .03, 40),), free=[], verbose=False); m = f.each[0]; p.cam = c; row.append(round(m, 4))
        print('from', k0, off, 'on', dict(zip(ph, row)), flush=True)
    json.dump([(k, o, e, {q: np.asarray(v).tolist() for q, v in b.items()}) for k, o, e, b in keep], open('fit-out/remold/gold-search.json', 'w'))

RD = [nrm(v) for v in itertools.product((-1, 0, 1), repeat=3) if sum(map(abs, v)) == 2]
# The four-sided corner in the middle; then top, right, bottom, left; then the three-sided ones between top and right, right and bottom, bottom and left, left and top.
RP = [np.array(v, float) * 2 ** .5 for v in ((0, 0, 1), (0, 1, 0), (1, 0, 0), (0, -1, 0), (-1, 0, 0), (.5, .5, .5), (.5, -.5, .5), (-.5, -.5, .5), (-.5, .5, .5))]
RHM = {'rhd1': [(480, 275), (455, 20), (930, 480), (460, 965), (5, 500), (748, 142), (772, 665), (172, 672), (213, 125)], 'rhd3': [(414, 260), (552, 18), (935, 570), (355, 940), None, (765, 155), (682, 740), (100, 597), (228, 90)]}
KILO = float(np.arctan(G))
def cones(R): return [('cone', (0., 0., 0.), R @ T(n), KILO) for n in DODECA]
def kilo(x, P, n):
    a = T(DODECA) @ rots(x['r']).transpose(1, 2); h = P[None] @ a.transpose(1, 2); L = P.norm(dim=1)[None, :, None]; l = (L * L - h * h).clamp(min=1e-6).sqrt(); g = l * np.cos(KILO) - h * np.sin(KILO)
    na = n[None] @ a.transpose(1, 2); pn = (P * n).sum(1)[None, :, None]; m = (pn - h * na) / l * np.cos(KILO) - na * np.sin(KILO); r = g.abs() / (1 - m * m).clamp(min=.02).sqrt(); three = torch.sigmoid(-g / .02).sum(2); return torch.minimum(r.min(2).values, (three - 2.3).clamp(min=0) * .2)
def white(l): c = (l[..., 1] ** 2 + l[..., 2] ** 2).sqrt(); return torch.maximum(((l[..., 0] - .66) / .15).clamp(0, 1) * ((.14 - c) / .06).clamp(0, 1), ((.12 - l[..., 0]) / .05).clamp(0, 1))
def rhombic():
    ph = [photo(k, m, RP, 1000) for k, m in RHM.items()]; body = [('plane', n, 1.) for n in RD]; N = 768; out = []
    for p in ph:
        got = search(p, body, kilo, dict(r=Rn.random(N, random_state=1).as_rotvec()), dark=white, chunk=48, steps=60, size=90, rim=.06, b=.045); out.append(got); print([(round(a, 3), np.round(b['r'], 3).tolist(), np.round(np.sort((Rn.from_rotvec(b['r']).as_matrix() @ np.array(DODECA).T).max(1)), 3).tolist()) for a, b in got[:4]], flush=True)
    json.dump([[(a, b['r'].tolist()) for a, b in g] for g in out], open('fit-out/remold/rhombic-search.json', 'w'))

def rhomcheck():
    """The Kilominx shares a three-fold axis and its mirror planes with the body: turned by 37.76 degrees about (1, 1, 1). A free fit from there."""
    ph = [photo(k, m, RP, 1000) for k, m in RHM.items()]; body = [('plane', n, 1.) for n in RD]; R0 = Rn.from_rotvec(np.radians(37.761) * np.array(nrm((1, 1, 1))))
    f = Fit(lambda x: dict(body=body, cuts=cones(rot(x['r']))), dict(r=R0.as_rotvec()), ph, border=.06, own=True)
    for i in (0, 1): spin(f, i, group(CUBE))
    f.run(plan(1), lr=dict(r=.004)); f.save('rhombic'); print('off by', np.degrees((R0.inv() * Rn.from_rotvec(f.x['r'].cpu().numpy())).magnitude()))

def rhomscan():
    """How far round the shared three-fold axis? The fit's error at fixed angles, the cameras free."""
    body = [('plane', n, 1.) for n in RD]; a = np.array(nrm((1, 1, 1)))
    ph = [photo(k, m, RP, 1000) for k, m in RHM.items()]
    for deg in (34, 36, 37.761, 39, 40.3, 42, 44.478, 47):
        R = rot(T(np.radians(deg) * a)); f = Fit(lambda x: dict(body=body, cuts=cones(R)), dict(z=0.), ph, border=.06, own=True); c = [p.cam.clone() for p in ph]
        for i in (0, 1): spin(f, i, group(CUBE))
        f.run(plan(1), verbose=False); print('angle', deg, 'error', np.round(f.each, 4).tolist(), flush=True)
        for p, q in zip(ph, c): p.cam = q

def pyramid(h): return [np.array(p, float) for p in ((0, h, 0), (1, 0, 1), (1, 0, -1), (-1, 0, -1), (-1, 0, 1))]
TWM = {'pyr1': [(440, 18), (298, 905), (908, 770), None, (22, 672)], 'pyr2': [(472, 3), (232, 945), (945, 728), None, (2, 520)], 'pyr3': [(492, 485), (915, 945), (945, 38), (33, 5), (5, 915)], 'pyr4': [(150, 512), (710, 945), (385, 440), (608, 3), (800, 465)]}
def tower():
    H = 95 / 42.5; ph = [photo(k, TWM[k], pyramid(H), 950) for k in ('pyr1', 'pyr4')]; s = 2 ** -.5
    def build(x):
        h, m = x['h'], x['m']; w = (1 + h * h).sqrt(); body = [('plane', torch.stack([h * a, T(1.), h * b]) / w, h / w) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0))] + [('plane', (0, -1, 0), 0.)]
        return dict(body=body, cuts=[('plane', nrm((2 ** .5 * a, 1, 2 ** .5 * b)), m / 3 ** .5) for a, b in ((s, s), (s, -s), (-s, -s), (-s, s))])
    f = Fit(build, dict(h=H, m=.62), ph, border=.04, own=True); f.run(plan(0), lr=dict(h=.004, m=.008)); f.save('tower'); f.x['m'] = f.x['m'].detach(); print(f.each)

# Octahedron: the corner in front, then the four round it, clockwise from the upper left.
OP = [np.array(v, float) * 3 ** .5 for v in ((0, 0, 1), (-1, 0, 0), (0, 1, 0), (1, 0, 0), (0, -1, 0))]
OCM = {'ocd3': [(680, 535), (18, 400), (607, 22), (950, 592), (420, 980)], 'ocd4': [(808, 580), (33, 30), (790, 38), (772, 852), (20, 965)], 'ocm1': [(705, 625), (20, 135), (850, 18), (930, 800), (165, 975)], 'ocm2': [(512, 605), (22, 45), (979, 22), (972, 945), (65, 967)]}
def octa():
    """First plain cones round the twelve axes, then a free curve in their place."""
    ph = [photo(k, m, OP, 1000) for k, m in OCM.items()]; body = [('plane', n, 1.) for n in OCTA]; D = T(DODECA); L = np.array([0, .3, .6, .9, 1.2, 1.5], np.float32); out = []
    def cone(x): l = T([0., 3.]); return dict(body=body, cuts=[('turned', (0., 0., 0.), d, np.array([0, 3.], np.float32), x['t'] + l / torch.tan(x['w'])) for d in D])
    for w in (42, 48, 54):
        for t in (0., .25):
            c = ph[0].cam.clone(); f = Fit(cone, dict(w=np.radians(w), t=t), [ph[0]], border=.03, own=True); spin(f, 0, group(CUBE)); f.run(((120, 3, .03, 40), (180, 1.6, .015, 40)), lr=dict(w=.01, t=.01), verbose=False); out.append((f.each[0], f.x['w'].item(), f.x['t'].item(), ph[0].cam)); print(w, t, '->', np.round([out[-1][0], np.degrees(out[-1][1]), out[-1][2]], 4).tolist(), flush=True); ph[0].cam = c
    e, w, t, cam = min(out, key=lambda q: q[0]); ph[0].cam = cam
    f = Fit(cone, dict(w=w, t=t), ph, border=.03, own=True)
    for i in (1, 2, 3): spin(f, i, group(CUBE))
    f.run(plan(1), lr=dict(w=.005, t=.005)); f.save('octa-cone'); print('cone', np.degrees(f.x['w'].item()), f.x['t'].item())
    g = Fit(lambda x: dict(body=body, cuts=[('turned', (0., 0., 0.), d, L, x['v']) for d in D]), dict(v=f.x['t'].item() + L / np.tan(f.x['w'].item())), ph, border=.03, own=True); g.b, g.r = f.b, f.r; g.run(plan(1), lr=dict(v=.006)); g.save('octa')
def octafine():
    """The curve only where it comes to the outside; within, it runs flat over the core as in a Megaminx, which no photo shows."""
    J = json.load(open('fit-out/remold/octa-cone.json')); body = [('plane', n, 1.) for n in OCTA]; D = T(DODECA); L = np.array([0, .45, .68, .82, .96, 1.1, 1.25, 1.45], np.float32); w, t = J['x']['w'], J['x']['t']
    ph = [Photo('dev-assets/' + PHOTOS[k][0], PHOTOS[k][1], cam=q['cam']) for k, q in zip(OCM, J['photos'])]; v = t + L[2:] / np.tan(w)
    f = Fit(lambda x: dict(body=body, cuts=[('turned', (0., 0., 0.), d, L, torch.cat([T([.46, .465]), x['v']])) for d in D]), dict(v=v), ph, border=.024, own=True); f.run(((180, 2, .02, 60), (300, 1, .01, 70)), lr=dict(v=.004), prior=.2); f.save('octafine')
    with torch.no_grad():
        im = f.image(0, 300, .01); P = im['P'][im['hit'] & (im['d'].abs() < .05)]; h = P @ D.T; l = (P.norm(dim=1)[:, None] ** 2 - h ** 2).clamp(min=0).sqrt(); c = np.interp(l.cpu().numpy(), L, np.r_[.46, .465, f.x['v'].cpu().numpy()]); on = np.abs(h.cpu().numpy() - c) < .02; print('the curve is seen from', np.round(np.percentile(l.cpu().numpy()[on], [1, 5, 50, 95, 99]), 2).tolist())

def cams():
    """Writes the cameras of the fits to layover.json, turned from the frame of the fits to the app's."""
    p = 'tools/remold/layover.json'; L = json.load(open(p)); ico = np.array(ICO); c, s = 1 / 5 ** .5, 2 / 5 ** .5
    def carry(name, keys, puzzle, M=np.eye(3), mid=(0, 0, 0)):
        """M: the fit's coordinates from the app's; mid: the middle of the body in the fit's."""
        if not os.path.exists(f'fit-out/remold/{name}.json'): return
        for k, q in zip(keys, json.load(open(f'fit-out/remold/{name}.json'))['photos']):
            a = np.array(q['cam']); R = Rn.from_rotvec(a[:3]).as_matrix(); t = np.array([a[3], a[4], -a[5]]) + R @ mid; L[k] = dict(puzzle=puzzle, cam=[round(float(x), 5) for x in (*Rn.from_matrix(R @ M).as_rotvec(), t[0], t[1], -t[2], a[6])], **L.get(k, {}).get('more', {}))
    r = json.load(open('fit-out/remold/ico.json'))['x']['r']; Q = np.array([[-1., 0, 0], [0, 0, 1], [0, 1, 0]]) @ Rn.from_rotvec(r).as_matrix().T
    minx = [(0, 1, 0), (0, -1, 0)] + [(s * np.sin(np.radians(a + (sg < 0) * 36)), sg * c, s * np.cos(np.radians(a + (sg < 0) * 36))) for sg in (1, -1) for a in range(0, 360, 72)]
    app = np.array([nrm(np.sum(t, 0)) for t in itertools.combinations(np.array(minx), 3) if all(a @ b > .4 for a, b in itertools.combinations(t, 2))]); to = app[[int(np.argmax(app @ (Q @ n))) for n in ico]]; M, e = Rn.align_vectors(ico, to); print('icosahedron lines up within', round(float(e), 4), 'and was turned by', round(float(np.degrees((Rn.from_matrix(Q) * M).magnitude())), 2), 'degrees')
    carry('ico', ICM, 'manqube-icosahedron-skewb', M.as_matrix()); carry('octafine', OCM, 'manqube-curvy-octahedron-megaminx'); carry('rhombic', RHM, 'manqube-rhombic-kilominx')
    if os.path.exists('fit-out/remold/tower.json'): carry('tower', ('pyr1', 'pyr4'), 'lee-pyramid-pentahedron-tower-fisher', mid=(0, json.load(open('fit-out/remold/tower.json'))['x']['h'] / 2, 0))
    open(p, 'w', newline='\n').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in L.items()) + '\n}\n')
if __name__ == '__main__':
    for n in sys.argv[1:]: globals()[n]()
