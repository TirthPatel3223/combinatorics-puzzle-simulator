"""The puzzles outside the Square-1 family: python tools/shapemods/fits2.py <name>..."""
import sys; sys.path.insert(0, 'tools/shapemods')
from fits import *
def silhouette(p, level=235):
    """Stickerless puzzles: only the grooves are dark; the white background counts as a half tone, so the outline is fitted too."""
    im = p['image'].min(2); bg = (im > level).astype(np.uint8); n, lab = cv2.connectedComponents(bg); keep = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); m = np.isin(lab, keep[keep > 0])
    p['dark'] = np.where(m, .5, p['dark']); p['outside'] = .5; p['edges'] = False; return p
Q0 = unit((-1, -1, -1)); QP = [Q0] + [unit(v) for v in ((5, -1, -1), (-1, 5, -1), (-1, -1, 5))]
def pyramonx():
    def build(x):
        t, d = x[:2]; return [('plane', (-1, 0, 0), t), ('plane', (0, -1, 0), t), ('plane', (0, 0, -1), t), ('plane', tuple(-Q0), (2 - 3 * t) / 3 ** .5)], [('plane', tuple(q), d) for q in QP], x[2]
    t = .4167; O = (-t, -t, -t); X, Y, Z = [tuple(np.array(O) + 2 * np.eye(3)[i]) for i in range(3)]; g = 1 / .62
    a = photo('zepuzzles-pyramonx-07.jpg', (80, 120, 920, 860), np.array([(311, 97), (75, 510), (541, 510), (306, 372)]) * g - (80, 120), [X, Y, Z, tuple(-Q0 * (2 - 3 * t) / 3 ** .5)], f0=2500)
    b = photo('zepuzzles-pyramonx-08.jpg', (80, 120, 920, 860), np.array([(309, 102), (72, 480), (552, 480), (305, 292)]) * g - (80, 120), [X, Z, Y, O], f0=2500)
    f = Fit(build, [t, .1443, .04], [a, b]); f.run(PLAN); finish('pyramonx', f, 't d border'.split())
def slim():
    n = [(np.cos(a * D), np.sin(a * D), 0.) for a in (-90, 30, 150)]
    def build(x): return [('plane', v, 1.) for v in n] + [('plane', (0, 0, 1), x[0]), ('plane', (0, 0, -1), x[0])], [('plane', v, c) for v in n for c in (0., -1.)], x[1]
    r = 3 ** .5; h = .606; g = 1 / .6889; ph = []
    for name, m, kw in (('more/slim-1.jpg', [(393, 93), (264, 340), (545, 354), (425, 93), (561, 322)], {}), ('zeal-slim-pyraminx-01.jpg', [(396, 81), (264, 347), (549, 362), (438, 90), (583, 325)], {})):
        p = photo(name, (360, 100, 860, 560), np.array(m) * g - (360, 100), [(0, 2, h), (-r, -1, h), (r, -1, h), (0, 2, -h), (r, -1, -h)], f0=1500); im = p['image'].astype(float); hsv = cv2.cvtColor(p['image'], cv2.COLOR_BGR2HSV)
        if 'more' in name: p['dark'] = ((hsv[..., 0] > 85) & (hsv[..., 0] < 105) & (hsv[..., 1] > 120)).astype(float)
        else: p['dark'] = (hsv[..., 1] < 60).astype(float); p['outside'] = 1.
        p['mask'][:, :75] = 0; p['mask'][:300, :150] = 0; ph.append(p)
    f = Fit(build, [h, .07], ph); f.run(PLAN); finish('slim', f, 'half border'.split())
def container():
    s2 = 2 ** .5; q = [unit((s2, 0, -1)), unit((s2, 0, 1)), unit((0, s2, -1)), unit((0, s2, 1))]
    def build(x): return [('plane', n, 1.) for n in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0))] + [('plane', (0, 0, 1), x[0]), ('plane', (0, 0, -1), x[0])], [('plane', tuple(v), 0.) for v in q], x[1]
    g = 1 / .6889; h = s2
    p = photo('mfjs-container-cube-00.jpg', (460, 160, 780, 590), np.array([(422, 131), (522, 168), (330, 170), (428, 214), (428, 392), (330, 340), (521, 340), (373, 282), (479, 282)]) * g - (460, 160), [(-1, 1, h), (1, 1, h), (-1, -1, h), (1, -1, h), (1, -1, -h), (-1, -1, -h), (1, 1, -h), (0, -1, 0), (1, 0, 0)], dark=(70, 170)); silhouette(p, 240)
    f = Fit(build, [h, .02], [p]); f.run(PLAN); finish('container', f, 'height border'.split())
T4 = [unit(v) for v in ((1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1))]
def dome(R): return [('ball', tuple(-(R - 1) * n), R) for n in T4]
def tip(R, i):
    """The vertex opposite face i, on the ray -T4[i]."""
    n = T4[(i + 1) % 4]; u = -T4[i]; b = u @ n * (R - 1); return u * (-b + np.sqrt(b * b - (R - 1) ** 2 + R * R))
def corner():
    """Grooves cross at sharp points, on a face or on a ridge between two faces: those give the cameras, pixels the rest."""
    def build(x): return dome(x[0]), [('plane', tuple(-n), x[1]) for n in T4], x[2]
    def meet(x, name):
        if name[0] == 'V': return tip(x[0], int(name[1]))
        body, walls, _ = build(x); s = [(body if c == 'f' else walls)[int(i)] for c, i in zip(name[::2], name[1::2])]; V = [tip(x[0], i) for i in range(4)]
        f = [int(i) for c, i in zip(name[::2], name[1::2]) if c == 'f']; q = np.sum([V[i] for i in range(4) if i not in f], 0); q = q / np.linalg.norm(q) * 1.2
        return least_squares(lambda q: [gdist(k, q[None])[0][0] for k in s], q).x
    A = dict(V1=(290, 35), V2=(30, 335), V3=(395, 465), f0w2w3=(232, 185), f0w1w3=(133, 300), f0w1w2=(270, 330), f0f3w2=(200, 93), f0f1w2=(283, 455), f0f2w3=(330, 118), f0f1w3=(90, 388), f0f3w1=(65, 262), f0f2w1=(390, 345))
    B = dict(V1=(210, 42), V2=(125, 472), V3=(455, 372), f0w2w3=(268, 194), f0w1w3=(240, 352), f0w1w2=(362, 322), f0f3w2=(180, 127), f0f3w1=(130, 357), f0f2w3=(290, 107), f0f2w1=(420, 287), f0f1w3=(220, 472), f0f1w2=(400, 417), f3w0w2=(125, 187), f3w0w1=(88, 332))
    C = dict(V1=(228, 41), V2=(190, 467), V3=(460, 359), f0w2w3=(300, 187), f0w1w3=(283, 347), f0w1w2=(388, 313), f0f3w2=(212, 124), f0f3w1=(195, 354), f0f2w3=(308, 99), f0f2w1=(428, 274), f0f1w3=(275, 464), f0f1w2=(420, 399), f3w0w2=(148, 176), f3w0w1=(132, 344), f3w1w2=(75, 301))
    k = 371 / 500; k = 350 / 500; R0 = 3.; x0 = [R0, .05]; ph = []
    for name, crop, m, blank in (('qiyi-corner-mastermorphix-00.jpg', (500, 190, 820, 560), A, [(0, 0, 32, 290), (118, 155, 170, 210)]), ('more/corner-1.jpg', (340, 130, 690, 510), B, ()), ('more/corner-2.jpg', (340, 130, 690, 510), C, ())):
        p = silhouette(photo(name, crop, np.array(list(m.values())) * k, [meet([*x0, 0], n) for n in m], dark=(50, 110), blank=blank), 240); p['m'] = m; p['f0'] = 1500.; ph.append(p)
    def res(v):
        out = []
        P = {}
        for i, p in enumerate(ph):
            c = v[2 + 7 * i:9 + 7 * i]; pts = [P.setdefault(n, meet([v[0], v[1], 0], n)) for n in p['m']]
            out += [(View(c, p['image'].shape[1::-1], 10 ** 6, p['centre']).project(pts) - np.array(list(p['m'].values())) * k).ravel(), [c[6] / 1500 * 4 - 4]]
        return np.concatenate(out)
    xs = np.r_[.3, .05, np.tile([.05, .05, .05, .1, .1, .5, 100], 3)]
    r = least_squares(res, np.r_[x0, np.concatenate([p['cam'] for p in ph])], x_scale=xs, loss='soft_l1', f_scale=3, max_nfev=60)
    print('crossings: dome %.3f cut %.4f' % tuple(r.x[:2]), 'off by', [round(float(np.sqrt(np.mean(q ** 2))), 2) for q in np.split(res(r.x), np.cumsum([2 * len(p['m']) + 1 for p in ph])[:-1])])
    for i, p in enumerate(ph): p['cam'] = r.x[2 + 7 * i:9 + 7 * i]
    f = Fit(build, [*r.x[:2], .025], ph); f.run(((3, 1.6), (2, .8))); finish('corner', f, 'dome cut border'.split())
def ivy():
    # The balls pass through the corners of the tetrahedron, where the leaves' tips meet.
    rad = lambda x: float(np.linalg.norm(tip(x[0], 1) - x[1] * T4[0]))
    def build(x): return dome(x[0]), [('ball', tuple(x[1] * n), rad(x)) for n in T4], x[2]
    R0 = 2.2; V = [tip(R0, i) for i in range(4)]
    a = photo('qiyi-ivy-mastermorphix-00.jpg', (480, 170, 860, 580), np.array([(540, 75), (62, 695), (807, 910), (420, 545)]) / 2.5, [V[1], V[2], V[3], tuple(T4[0])], dark=(60, 130), blank=[(65, 120, 115, 180), (240, 150, 275, 225)]); silhouette(a, 240)
    f = Fit(build, [R0, 1.2, .045], [a]); f.run(PLAN); finish('ivy', f, 'dome centre border'.split()); print('radius', rad(f.x0))
HA, HB = unit((1, (1 + 5 ** .5) / 2)); HEX = [v for s in (1, -1) for t in (1, -1) for v in ((0, s * HB, t * HA), (s * HA, 0, t * HB), (s * HB, t * HA, 0))]
def hexaminx():
    ax = [tuple(s * np.eye(3)[i]) for i in range(3) for s in (1, -1)]
    def build(x): return [('ball', tuple(-(x[0] - 1) * np.array(n)), x[0]) for n in ax], [('plane', n, x[1]) for n in HEX], x[2]
    R0 = 4.; c = brent(lambda c: 3 * c * c + 2 * (R0 - 1) * c + (R0 - 1) ** 2 - R0 ** 2)
    pts = [(-c, c, c), (-c, -c, c), (c, c, c), (c, -c, c), (-c, c, -c), (c, c, -c)]
    p = photo('tony-traiphum-pillowed-hexaminx-04.jpg', (200, 30, 690, 560), np.array([(300, 425), (310, 930), (845, 290), (830, 800), (65, 160), (570, 50)]) / 1.85, pts, blank=[(155, 220, 235, 320), (280, 315, 365, 370), (370, 350, 450, 455), (0, 235, 490, 270)])
    im = p['image'].astype(float); B, G, R = im[..., 0], im[..., 1], im[..., 2]
    st = ((R > 170) & (G > 70) & (B < 110)) | ((G > R + 40) & (B > 100) & (G > 80)); bg = im.min(2) > 175
    p['dark'] = np.where(bg, .5, 1. - st); p['outside'] = .5
    f = Fit(build, [R0, .68, .05], [p]); f.run(PLAN); finish('hexaminx', f, 'dome cut border'.split())
def brent(f):
    from scipy.optimize import brentq
    return brentq(f, 0, 5)
if __name__ == '__main__':
    if len(sys.argv) == 2: globals()[sys.argv[1]]()
    else:
        import subprocess
        run = [subprocess.Popen([sys.executable, __file__, n]) for n in sys.argv[1:]]; [r.wait() for r in run]
