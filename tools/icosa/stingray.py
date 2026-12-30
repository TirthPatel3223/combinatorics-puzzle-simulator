"""ball.py for VeryPuzzle's Big Stingray group (nos. 64, 67, 68, 81, 82, 83): the same fit, with their colour fields and extra cuts.

  python tools/icosa/stingray.py fit vp81-1 ...      pose and cut angles -> fit-out/stingray/<photo>.json and .png
  python tools/icosa/stingray.py flat vp68-4 f [n]   the photo unrolled round the n-th best seen axis of a kind, with the model's cuts
  python tools/icosa/stingray.py start vp81-1 ...    poses for layover.py"""
import sys, os, json, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ball
from geom import V, F, E, G, rot, unit
ball.OUT, ball.PHOTOS = 'fit-out/stingray', 'dev-assets/stingray/photos/'
# eight of the twenty axes are a cube's corners
F6 = np.array([f for f in F if np.ptp(np.abs(f)) < 1e-6]); F7 = np.array([f for f in F if np.abs(F6 @ f - 1).min() > 1e-6])
near = lambda A, B: [(a, b) for a in A for b in B if .7 < a @ b < .999]
ball.FIELDS.update(kite=unit(np.array([v + f for v in V for f in F if v @ f > .7])), rhomb=E, ico=F, seven=F7)
ball.MODELS.update({'81': ('kite', [(F, 17), (E, 15)]), '82': ('rhomb', [(F, 17), (E, 15)]), '83': ('ico', [(F, 17), (E, 15)]), '67': ('dod', [(F, 27)]), '68': ('seven', [(F, 27)]), '64': ('id', [(E, 24)]), '62': ('id', [(E, 24)])})
_carried = ball.carried
def carried(name):
    if name == '64': return [(c, 0, [(a, 0) for a, _ in caps]) for c, k, caps in _carried('85') if k == 1]
    if name == '82': return [(rot(e, np.pi / 2) @ f, 0, [(e, 1)]) for e in E for f in F if f @ e > .9]
    if name == '83': return [(rot(f, np.pi / 3) @ e, 1, [(f, 0)]) for f in F for e in E if f @ e > .9]
    if name == '67': return [(rot(f, np.pi / 3) @ g, 0, [(f, 0)]) for f, g in near(F, F)]
    if name == '68': return [(rot(f, np.pi / 3) @ g, 0, [(f, 0)]) for f, g in near(F6, F7)]
    return _carried(name)
ball.carried = carried
# ---- a second fit, for puzzles whose stickers do not fill their field: only where `tint` knows the colour, by the grooves' darkness
RINGS = {}      # no. 68, per photo: the axis every seven-part face is lined up with
def labels(name, P):
    """Colour field of every point, and where stickers fill it."""
    if name in ('82', '83'):
        A, r = ((E, 15), (F, 17))[name == '83']; f = (P @ A.T).argmax(1); return f, (P @ F.T).max(1) > np.cos(np.radians(17)) if name == '83' else ((P @ A.T).max(1) > np.cos(np.radians(15))) | ((P @ F.T).max(1) > np.cos(np.radians(17)))
    c = P @ F7.T; return c.argmax(1), (c.max(1) > np.cos(np.radians(26))) & (c.max(1) < np.cos(np.radians(13)))
def three(key, pts, axes):
    """A pose from three axes seen at these pixels."""
    from scipy.optimize import least_squares
    im = ball.load(key); h, w = im.shape[:2]; best = None
    for t in range(60):
        r0 = np.random.default_rng(t).normal(size=3) * 2
        def res(x):
            P, disc, _, _ = ball.rays(np.array(pts, float), [w / 2, h / 2, max(h, w) / 2 * .98, 5, 0, 0]); return (P @ ball.rv(x) - axes).ravel()
        o = least_squares(res, r0)
        if best is None or o.cost < best.cost: best = o
    return best.cost, ball.rv(best.x), [w / 2, h / 2, max(h, w) / 2 * .98, 5., 0., 0.]
def refine(key, R, cam, degs, w=(.02, .014), steps=((200, 1.2, 0, 12), (320, .7, 1, 10)), save=True):
    """Camera and cut angles from the pixels `labels` speaks for."""
    from scipy.optimize import least_squares
    name = key[2:].split('-')[0]; im = ball.load(key); degs = np.array(degs, float); u = np.array([4, 4, cam[2] * .03, cam[3] * .3, .1, .1]); nd = len(degs)
    for W, soft, cuts, n in steps:
        q, I, xy, s = ball.grid(im, W); R0, cam0, d0, w0 = R, np.array(cam), degs, w
        def split(x): return R0 @ ball.rv(x[:3] * .1).T, np.maximum(cam0 + x[3:9] * u, [-1e9, -1e9, 1, 1.8, -.3, -.3]), d0 + x[9:9 + nd] * 1.5 * cuts, (np.clip(w0[0] * np.exp(x[-2]), .008, .03), np.clip(w0[1] * np.exp(x[-1]), .004, .03))
        def look(x):
            R, cam, dg, (wc, we) = split(x); g, sil, f, K = ball.shade(R, cam, dg, wc, we, key, xy, soft / s); P, *_ = ball.rays(xy, cam); f2, on = labels(name, P @ R); return R, cam, g, sil, f2, on
        def res(x):
            R, cam, g, sil, f, on = look(x); on = on & (sil > .5); C1, C2 = ball.colours(g, sil * on, f, 40, I); col = (1 - g)[:, None] * C1[f] + g[:, None] * C2[f]
            out = np.where(on[:, None], col - I, 0) ; edge = np.where((sil > .02) & (sil < .98), 1 - sil, 0)[:, None] * (1 - I) * .5; return np.r_[out.ravel(), edge.ravel(), x * .02 * np.sqrt(len(I) / 1e3)]
        o = least_squares(res, np.zeros(11 + nd), method='trf', max_nfev=n, diff_step=1e-3); R, cam, degs, w = split(o.x)
    r = dict(photo=key, R=R.tolist(), cam=list(map(float, cam)), degs=degs.tolist(), w=list(map(float, w)), loss=o.cost / len(I)); json.dump(r, open(f'{ball.OUT}/{key}.json', 'w'), indent=1)
    q, I, xy, s = ball.grid(im, 900); g, sil, f, K = ball.shade(R, cam, degs, .004, .003, key, xy, .5 / s); h, W = q.shape[:2]; ov = q.copy(); ov[(g.reshape(h, W) > .5) & (sil.reshape(h, W) > .5)] = (255, 0, 255); cv2.imwrite(f'{ball.OUT}/{key}.png', np.hstack([q, ov]))
    print(key, 'loss %.5f' % r['loss'], 'degs', np.round(degs, 2), 'w', np.round(np.degrees(w), 2), 'cam', np.round(cam, 2), flush=True)
def again(key):
    r = json.load(open(f'{ball.OUT}/{key}.json')); refine(key, np.array(r['R']), r['cam'], [d for _, d in ball.model_of(key)[1]])
def hand(key, middle, five):
    """A start by eye, in parts of the photo's width and height: a pentagon's middle and the middles of the five hexagons round it, clockwise."""
    import seven
    from scipy.spatial.transform import Rotation
    im = ball.load(key); h, w = im.shape[:2]; x, y, r = seven.outline(im); v = V[0]; f = [a for a in F if a @ v > .7]; t = unit(f[0] - f[0] @ v * v); u = np.cross(v, t); f.sort(key=lambda a: -np.arctan2(a @ u, a @ t)); best = None
    for D in (3., 4., 6.):
        cam = np.array([x, y, r * np.sqrt(1 - 1 / D ** 2), D, 0, 0]); L = np.array([seven.lift((a * w, b * h), cam) for a, b in (middle, *five)]); R, e = Rotation.align_vectors(L, np.array([v, *f]))
        if best is None or e < best[0]: best = e, R.as_matrix(), cam
    print(key, 'by eye: rms %.3f D %.1f' % (best[0], best[2][3])); refine(key, best[1], best[2], [d for _, d in ball.model_of(key)[1]])
HAND = {'vp81-2': ((.545, .495), ((.429, .186), (.775, .312), (.761, .678), (.402, .784), (.197, .472))),
        'vp83-1': ((.722, .309), ((.606, .067), (.94, .215), (.885, .606), (.531, .639), (.353, .278))),
        'vp83-2': ((.735, .32), ((.585, .06), (.925, .26), (.885, .62), (.537, .64), (.345, .28))),
        'vp83-3': ((.753, .368), ((.61, .085), (.945, .27), (.895, .66), (.558, .69), (.368, .335)))}
def app_frame():
    """The app's axes in the photo tools' frame, by the rotation layover.py uses, and the eight hexagons at a cube's corners (stingrays.ts)."""
    d = json.load(open(f'{ball.OUT}/frame.json')); A, Fa, Ea = (np.array(d[k]) for k in 'VFE'); near5 = lambda X: min(range(12), key=lambda i: abs(X[i] @ X[0] - 5 ** -.5))
    def fr(a, b): c = unit(np.cross(a, b)); return np.stack([a, np.cross(c, a), c], 1)
    M = fr(V[0], V[near5(V)]) @ fr(A[0], A[near5(A)]).T; sq = [e for e in Ea if abs(e @ Ea[0]) < 1e-6 or e @ Ea[0] > .999]
    return M, [f for f in Fa if all(abs(abs(f @ e) - 3 ** -.5) < 1e-6 for e in sq)]
def as_app(key, R):
    """The pose of the two balls that do not look alike all sixty ways round, so that the app's model lies as the real one does."""
    M, cube = app_frame()
    if key.startswith('vp68'): return R @ M.T          # seven.py works in the app's frame
    if not key.startswith('vp67'): return R
    real = [F[i] for i in (1, 3, 6, 8, 11, 13, 16, 18)]  # read off the arrows on photos 1 and 2; F[1] has only losers beside it
    g = next(g for g in G if g @ M @ cube[0] @ F[1] > .999 and all(max(g @ M @ c @ r for r in real) > .999 for c in cube)); return R @ g
if __name__ == '__main__':
    os.makedirs(ball.OUT, exist_ok=True); what, *a = sys.argv[1:]
    if what == 'fit': [ball.fit(k) for k in a]
    elif what == 'hand': [hand(k, *HAND[k]) for k in a]
    elif what == 'again': [again(k) for k in a]
    elif what == 'start':
        from scipy.spatial.transform import Rotation; os.makedirs(ball.OUT + '/plain', exist_ok=True); os.makedirs('fit-out/icosa', exist_ok=True)
        for k in a: cv2.imwrite(f'{ball.OUT}/plain/{k}.png', ball.load(k)); r = json.load(open(f'{ball.OUT}/{k}.json')); json.dump([*Rotation.from_matrix(as_app(k, np.array(r['R']))).as_rotvec(), *r['cam']], open(f'fit-out/icosa/start-{k}.json', 'w'))
