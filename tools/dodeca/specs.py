"""What each puzzle is made of, for the fits: solid, cuts, free sizes with start, range and step."""
from model import *
from model import _norm
def make(cuts, free, solid=None, faces=12, R=1.26, **more):
    """free: {name: (start, low, high)}; border and rim are added."""
    free = {**free, 'border': (.02, .004, .09), 'rim': (.03, .004, .12)}; names = list(free); i = {k: j for j, k in enumerate(names)}
    solid = solid or (lambda p: (F[None].expand(p.shape[0], -1, -1), torch.ones(p.shape[0], 12, device=DEV)))
    return dict(names=names, i=i, init=[v[0] for v in free.values()], lo=[v[1] for v in free.values()], hi=[v[2] for v in free.values()], step=[1.] * len(names), solid=solid, faces=faces, R=R, cuts=lambda p: cuts(lambda k: p[:, i[k], None, None]), **more)
flat = lambda A, d0, lo, hi: lambda: make(lambda q: [('plane', A, (q('d'),))], {'d': (d0, lo, hi)})
# a ball round the axis at c with radius r is described by where it meets the axis (d) and its bend b = 1/r
def bent(A, d0, lo, hi, b0=.3, b=(.02, 1.6)):
    """Ball cut: d = height at which it crosses the axis, b = 1/radius, positive = centre outside."""
    def cuts(q): r = 1 / q('b'); return [('ball', A, (q('d')[..., :] + r, r))]
    return lambda: make(cuts, {'d': (d0, lo, hi), 'b': (b0, *b)})
def coned(A, a0, t0=0.):
    return lambda: make(lambda q: [('cone', A, (q('t'), q('a')))], {'a': (a0, .15, 1.45), 't': (t0, -1.6, .9)})
SPECS = {
    'crystal': flat(F, .45, .2, .7), 'star1': flat(V, .75, .4, 1.1), 'star2': flat(F, .2, -.1, .5),
    'rediminx-ball': bent(V, .7, .2, 1.1), 'rediminx-cone': coned(V, .6), 'rediminx-plane': flat(V, .75, .4, 1.1),
    'curvystar-ball': bent(F, .3, -.8, .6), 'curvystar-cone': coned(F, .9),
    'rex-ball': bent(V, .6, .0, 1.1), 'rex-cone': coned(V, .9),
    'heli-ball': bent(EDGE, .7, .2, 1.05), 'heli-cone': coned(EDGE, .7), 'petal-ball': bent(EDGE, .8, .2, 1.05), 'petal-cone': coned(EDGE, .5),
}
# ---- free axes: 60 images of one direction, given by its place in the frame of one face
_n, _v = F[1], None
def _frame():
    """Face F: its middle, the direction to one of its corners, and across."""
    vs = V[(V @ F[1]) > .7]; v = vs[torch.argmax(vs[:, 1])]; a = v - (v @ F[1]) * F[1]; a = a / a.norm(); return F[1], a, torch.linalg.cross(F[1], a)
N1, A1, B1 = _frame()
def sixty(q):
    """polar angle p from the face's middle and turn w from the line to its corner (both free) -> (B,60,3)"""
    p, w = q('p')[:, 0, 0], q('w')[:, 0, 0]; u = torch.cos(p)[:, None] * N1 + torch.sin(p)[:, None] * (torch.cos(w)[:, None] * A1 + torch.sin(w)[:, None] * B1); return orbit(u)
def andromeda(kind):
    def cuts(q):
        A = sixty(q)
        if kind == 'cone': return [('cone', A, (q('t'), q('a')))]
        r = 1 / q('b'); return [('ball', A, (q('d') + r, r))]
    ax = {'p': (.35, .1, .65), 'w': (.5, 0., 1.2566)}
    return lambda: make(cuts, {**ax, **({'a': (.4, .2, .9), 't': (0., -.8, .5)} if kind == 'cone' else {'d': (.85, .6, 1.05), 'b': (.3, .05, 1.2)})})
def clover(kind):
    e = EDGE[(EDGE @ F[1]) > .8][0]; vs = V[(V @ e) > .9]; along = vs[0] - (vs[0] @ e) * e; along = along / along.norm()
    def cuts(q):
        w = q('w')[:, 0, 0]; A = orbit(torch.cos(w)[:, None] * e + torch.sin(w)[:, None] * along)
        if kind == 'cone': return [('cone', A, (q('t'), q('a')))]
        r = 1 / q('b'); return [('ball', A, (q('d') + r, r))]
    return lambda: make(cuts, {'w': (.18, .05, .33), **({'a': (.3, .12, .6), 't': (0., -.8, .5)} if kind == 'cone' else {'d': (.95, .6, 1.12), 'b': (.4, .05, 2.)})})
# ---- cube axes
_c = lambda l: T([list(_norm(v)) for v in l])
CF = _c([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]); CV = _c([(a, b, c) for a in (1, -1) for b in (1, -1) for c in (1, -1)])
CE = _c([(a, b, 0) for a in (1, -1) for b in (1, -1)] + [(a, 0, b) for a in (1, -1) for b in (1, -1)] + [(0, a, b) for a in (1, -1) for b in (1, -1)])
def comet():
    """Rhombic dodecahedron (faces at 1) with its six pointed corners cut off at t."""
    n = torch.cat([CE, CF])
    def solid(p): B = p.shape[0]; return n[None].expand(B, -1, -1), torch.cat([torch.ones(B, 12, device=DEV), p[:, 1:2].expand(-1, 6)], 1)
    return make(lambda q: [('plane', CE, (q('d'),))], {'d': (.8, .5, .98), 't': (1.2, 1.05, 1.41)}, solid, 18, 1.25, shape='comet')
def ballof(axes_faces, cuts, free): return make(cuts, free, faces=len(axes_faces), R=1., ball=True, shape='ball' if axes_faces is F else 'cubeball', face=lambda P: (P @ axes_faces.T).argmax(-1))
def heliball(kind):
    def cuts(q): return [('plane', CE, (q('d'),))] if kind == 'plane' else [('cone', CE, (q('t'), q('a')))]
    return lambda: ballof(CF, cuts, {'d': (.7, .4, .95)})
SPECS.update({'andro-cone': andromeda('cone'), 'andro-ball': andromeda('ball'), 'clover-cone': clover('cone'), 'clover-ball': clover('ball'), 'comet': comet, 'heliball': heliball('plane'),
              'bauball': lambda: ballof(F, lambda q: [('plane', V, (q('d'),))], {'d': (.6, .3, .95)})})

def andro2(kind):
    """The caps end near the middle of the face: k = 1 means exactly there."""
    def cuts(q):
        A = sixty(q); p = q('p')
        if kind == 'ball': c = q('c'); return [('ball', A, (c, torch.sqrt(c * c - 2 * c * torch.cos(p) + 1) * q('k')))]
        t = q('t'); return [('cone', A, (t, torch.atan2(torch.sin(p), torch.cos(p) - t) * q('k')))]
    return lambda: make(cuts, {'p': (.41, .3, .5), 'w': (.6, 0., 1.2566), 'k': (.98, .85, 1.08), **({'c': (1.5, 1.05, 2.6)} if kind == 'ball' else {'t': (0., -.8, .6)})})
SPECS.update({'andro2-ball': andro2('ball'), 'andro2-cone': andro2('cone')})
ACOS3 = math.acos(1 / 3)
def comet2():
    """Comet with the neighbours' cuts carried round each face by the jumbling angle. On every face: lines parallel to its four
    sides, and the same lines turned by +-70.53 degrees; a turned line only counts beyond the side line it was next to."""
    s = comet(); base = s['cuts']; s['face18'] = True
    n = CE; tri = []
    for f in range(12):
        for j in range(12):
            if abs(float(n[f] @ n[j]) - .5) < 1e-4:
                for sg in (1, -1): tri.append((f, j, rot(n[f].tolist(), sg * ACOS3) @ n[j]))
    keep = [(f, j, m) for f, j, m in tri if (n @ m).max() < .999]
    FF = torch.tensor([k[0] for k in keep], device=DEV); JJ = torch.tensor([k[1] for k in keep], device=DEV); M = torch.stack([k[2] for k in keep])
    s['cuts'] = lambda p: base(p) + [('plane', M, (p[:, 0, None, None],))]
    def mask(kind, dist, P, par, face):
        if dist.shape[-1] == 12: return dist
        # on its own face only, and only where the point lies beyond the side line j
        own = face[..., None] == FF; beyond = torch.einsum('bpi,mi->bpm', P, n[JJ]) > par[:, 0, None, None]; return dist.masked_fill(~(own & beyond), 9.)
    s['mask'] = mask; return s
SPECS['comet2'] = comet2
SPECS['evg-pose'] = bent(V, 1.05, .9, 1.2, 1.5, (.8, 3.))
SPECS['mega'] = flat(F, .68, .55, .85)

RV, ZV = .763932, 1.
def evg():
    """Curvy Megaminx: flat layers at h with a ridge running round, a tube of radius r at distance q from the axis and height z."""
    return make(lambda q: [('knob', F, (q('h'), q('r'), q('q'), q('z')))], {'h': (.72, .66, .78), 'r': (.08, .03, .16), 'q': (.875, .8, .95), 'z': (.71, .6, .78)})
SPECS['evg'] = evg
SNUB_P, SNUB_W = .405611, .228746   # snub dodecahedron: corner of the small pentagon, turned 13.1064 degrees
def andro3(kind, hand=1):
    def cuts(q):
        o = torch.ones_like(q('a')); A = sixty(lambda k: {'p': SNUB_P, 'w': hand * SNUB_W}[k] * o)
        if kind == 'cone': return [('cone', A, (q('t'), q('a')))]
        c = q('t'); return [('ball', A, (c, q('a')))]
    return lambda: make(cuts, {'a': (.385, .3, .45), 't': (0., -.5, .4)} if kind == 'cone' else {'a': (.8, .3, 1.6), 't': (1.5, 1., 2.4)})
SPECS.update({'andro3-cone': andro3('cone'), 'andro3-ball': andro3('ball')})
SPECS['none'] = flat(F, 1.6, 1.5, 1.7)
SPECS['andro4-cone'] = andro3('cone', -1)
def comet3():
    """Comet with cuts bent into balls, and on every face the four cuts carried there by a jumbling turn."""
    s = comet2(); n = CE; own = []
    for f in range(12):
        for j in range(12):
            if abs(float(n[f] @ n[j]) - .5) < 1e-4:
                for sg in (1, -1):
                    m = rot(n[f].tolist(), sg * ACOS3) @ n[j]
                    if float((n @ m).max()) < .999: own.append((f, j, m))
    FF = torch.tensor([k[0] for k in own], device=DEV); J = torch.tensor([k[1] for k in own], device=DEV); M = torch.stack([k[2] for k in own])
    def cuts(q): r = 1 / q('b'); c = q('d') + r; return [('ball', CE, (c, r)), ('ball', M, (c, r))]
    def solid(p): B = p.shape[0]; k = torch.cat([CE, CF]); return k[None].expand(B, -1, -1), torch.cat([torch.ones(B, 12, device=DEV), p[:, 2:3].expand(-1, 6)], 1)
    r = make(cuts, {'d': (.7, .4, .95), 'b': (.4, .02, 1.6), 't': (1.17, 1.05, 1.35)}, solid, 18, 1.25, shape='comet')
    def mask(kind, dist, P, par, face):
        if dist.shape[-1] == 12: return dist
        rr = 1 / par[:, 1, None, None]; c = par[:, 0, None, None] + rr; inside = (P[:, :, None] - n[J][None, None] * c[..., None]).norm(dim=-1) < rr; return dist.masked_fill(~((face[..., None] == FF) & inside), 9.)
    r['mask'] = mask; return r
SPECS['comet3'] = comet3

# ---- Hanoiminx: four domed hexagons (F R L D), four flat triangles opposite (B DL DR U)
_k = math.sqrt(8) / 3; _az = lambda a, y: (_k * math.sin(math.radians(a)), y, _k * math.cos(math.radians(a)))
HX = _c([_az(0, 1 / 3), _az(120, 1 / 3), _az(240, 1 / 3), (0, -1, 0)])
def hanoi():
    n = torch.cat([HX, -HX])
    def domes(p): B = p.shape[0]; one = torch.ones(B, 4, device=DEV); return n[None].expand(B, -1, -1), torch.cat([one, one * p[:, 0:1]], 1), torch.cat([one / p[:, 1:2], one * 0], 1)
    r = make(lambda q: [('plane', HX, (q('dh'),)), ('plane', -HX, (q('dt'),))], {'t': (1.35, .9, 1.9), 'b': (.5, .1, .85), 'dh': (.7, .3, .95), 'dt': (.95, .4, 1.6)}, None, 8, 1.5, shape='hanoi'); r['domes'] = domes; r['solid'] = lambda p: domes(p)[:2]; return r
SPECS['hanoi'] = hanoi

# ---- windows: dark where a point lies within six caps, those of its own face and of all five neighbours
def windowed(planes, hole, lo, hi):
    s = make(lambda q: [('plane', F, (q("d") * k,)) for k in planes], {"d": (lo[0], lo[1], hi)})
    def mask(kind, dist, P, par, face): return dist.masked_fill((((P @ F.T) > hole).sum(-1) >= 6)[..., None], 0.)
    s['mask'] = mask; return s
SPECS['mpent'] = lambda: windowed((1, -1), 1 - 2 / math.sqrt(5), (.1056, .09), .12)
SPECS['pent'] = lambda: windowed((1,), .145, (.0, -.002), .002)
