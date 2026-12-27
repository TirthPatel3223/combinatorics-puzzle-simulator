"""
Joint fit: one set of outlines for all shells, one camera per photo, by Gauss-Newton on blurred sticker masks.

    python fit.py <in.json> <out.json> <what> <blur px> <steps> [photo,photo..]
what: letters c (cameras), p (play of single gears), k (read the colours again), s (shell shapes, rims), o (outlines)
"""
import copy, json, os, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model import *  # noqa
from photos import *  # noqa
from PIL import Image

HOLD = set(filter(None, os.environ.get('HOLD', '').split(',')))   # photos whose camera is fitted but which do not shape the outlines
WORK = int(os.environ.get("WORK", 420))   # the longer side of the working picture
STEP = {'cam': [2e-3] * 3 + [4e-3] * 3 + [1e-2] + [1e-2] * 2, 'spin': 1e-2, 'out': 2e-3, 'shape': 4e-3, 'rim': 2e-3}
FREE = dict(octa=['e', 'rnd'], rhom=['e', 'rnd'], hexa=['c', 'e', 'rnd'], tetd=['c', 'e', 'rnd'], pris=['c', 'e', 'rnd'], dipy=['tilt', 'e', 'rnd'], tetr=['c', 'kf', 'qf', 'ks', 'kw', 'qs', 'e', 'rnd'])
PSTEP = dict(rnd=2e-3, e=2e-3, c=4e-3, tilt=.3, kf=5e-3, ks=5e-3, kw=5e-3, qf=1e-3, qs=1e-3)
PRIOR = dict(rnd=.03, e=.03, c=.2, tilt=8, kf=.3, ks=.3, kw=.3, qf=.05, qs=.05)
_photo = {}
cv2.setNumThreads(1)
SIL = {k: np.array(v, float) for k, v in json.load(open(os.path.join(OUT, 'sil.json'))).items()}
WSIL = .5


_shells = {}


def Shell(name, k, _new=Shell):
    key = (name, tuple(sorted(k.items())))
    if key not in _shells:
        if len(_shells) > 40: _shells.clear()
        _shells[key] = _new(name, k)
    return _shells[key]


def crop_of(name, *_):
    """The working picture around the puzzle: (pixels float, scale, offset, size). It never changes during a fit."""
    shape, f, _ = PHOTOS[name]
    if name not in _photo: _photo[name] = np.asarray(Image.open(os.path.join(DIR, f)).convert('RGB'))
    im = _photo[name]; size = (im.shape[1], im.shape[0]); P = SIL[name]; m = .04 * np.ptp(P, 0).max()
    lo = np.floor(np.maximum(P.min(0) - m, 0)).astype(int); hi = np.ceil(np.minimum(P.max(0) + m, size)).astype(int)
    c = im[lo[1]:hi[1], lo[0]:hi[0]]; s = WORK / max(c.shape[:2])
    c = cv2.resize(c, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    return c.astype(np.float32), s, lo, size


def fill(img, P, s, lo, v=255):
    q = np.round(((P - lo) * s - .5) * 256).astype(np.int32); cv2.fillPoly(img, [q], v, cv2.LINE_AA, 8)


def dense(xy, step=.06):
    out = []
    for a, b in zip(xy, np.roll(xy, -1, 0)):
        n = max(int(np.hypot(*(b - a)) / step), 1); out += [a + (b - a) * k / n for k in range(n)]
    return np.array(out)


def home(shape, K, SH, RI, faces, only=None):
    """The stickers of the solved puzzle as lists of points in space: [(kind, place, face, points)]."""
    sh = Shell(shape, SH[shape])
    return [(k, v, i, lift(sh, i, xy if sh.flat else dense(xy))) for i, L in stickers(sh, K, RI[shape], ROUND, faces, only=only).items() for k, v, xy in L]


def pose(S, play):
    """Play of a real puzzle: each of the nine layers may sit a little turned (play[0:9]), and each gear (play[place])."""
    out = []; R = {}
    for k, v, i, X in S:
        key = (k == 'gear', v)
        if key not in R:
            m = cv2.Rodrigues(np.array([play['layers'][3 * a + v[a] + 1] for a in range(3)]))[0]
            if k == 'gear' and play.get(v): m = m @ cv2.Rodrigues(unit(v) * play[v])[0]
            R[key] = m.T
        out.append((k, v, i, X @ R[key]))
    return out


def load_play(d): return {**{tuple(map(int, k.split(','))): v for k, v in d.items() if k != 'layers'}, 'layers': list(d.get('layers', [0.0] * 9))}
def save_play(d): return {(k if k == 'layers' else ','.join(map(str, k))): v for k, v in d.items()}


def solid(name, play, K, SH, RI, faces, only=None): return pose(home(PHOTOS[name][0], K, SH, RI, faces, only), play)


def draw(cam, S, crop):
    _, s, lo, size = crop; m = np.zeros(crop[0].shape[:2], np.uint8)
    for *_, X in S:
        q = project(cam, X, size); x, y = q.T
        if x @ np.roll(y, -1) - y @ np.roll(x, -1) < 0: fill(m, q, s, lo)   # outlines run counter-clockwise seen from outside
    return m.astype(np.float32) / 255


def colours(name, cam, spin, K, SH, RI):
    """Black and the sticker colours of the photo, read where the model expects stickers."""
    crop = crop_of(name); im = crop[0]; shape = PHOTOS[name][0]; faces = visible(cam, Shell(shape, SH[shape]), .12); S = solid(name, spin, K, SH, RI, faces); cols = {}
    hull = np.zeros(im.shape[:2], np.uint8); fill(hull, SIL[name], crop[1], crop[2]); lum = im.max(2); inn = hull > 200; black = np.median(im[inn & (lum <= np.percentile(lum[inn], 12))], 0)
    for i in faces:
        m = draw(cam, [q for q in S if q[2] == i], crop); core = cv2.erode(m, np.ones((7, 7))) > .9
        if core.sum() < 60: continue
        px = im[core]; far = np.linalg.norm(px - black, axis=1); px = px[far > .5 * np.percentile(far, 80)]; col = np.median(px, 0)
        if np.linalg.norm(col - black) > 25: cols[i] = [int(x) for x in col]
    return dict(black=[int(x) for x in black], cols=cols)


def target(name, C):
    """Soft sticker mask of the photo: every pixel lies on the line from black to the sticker colour it is nearest to."""
    crop = crop_of(name); im = crop[0]; h, w = im.shape[:2]; black = np.array(C['black'], np.float32); hull = np.zeros((h, w), np.uint8); fill(hull, SIL[name], crop[1], crop[2])
    best = np.full((h, w), 1e9, np.float32); alpha = np.zeros((h, w), np.float32); q = im - black
    for c in C['cols'].values():
        d = np.array(c, np.float32) - black; t = q @ d / (d @ d); e = np.linalg.norm(q - np.clip(t, 0, 1.6)[..., None] * d, axis=2) ; e = e + 4 * np.maximum(.5 - t, 0)
        k = e < best; best[k] = e[k]; alpha[k] = t[k]
    # the backdrop shows through the notches along the silhouette: it says nothing about stickers
    out = hull < 128; bg = np.median(im[out], 0) if out.sum() > 200 else np.full(3, 235.0); like = cv2.GaussianBlur(np.linalg.norm(im - cv2.GaussianBlur(np.where(out[..., None], im, bg), (0, 0), 25), axis=2), (0, 0), .7) < 34
    n_, lab = cv2.connectedComponents((like | out).astype(np.uint8), connectivity=4); hit = np.unique(lab[out]); hole = np.isin(lab, hit[hit > 0]) & (hull > 0)
    w = cv2.erode(hull, np.ones((3, 3))).astype(np.float32) / 255; w[cv2.dilate(hole.astype(np.uint8), np.ones((3, 3))) > 0] = 0
    return np.clip((alpha - .2) / .6, 0, 1), w


def edges(name, SH):
    sh = Shell(PHOTOS[name][0], SH[PHOTOS[name][0]]); return sh, [lift(sh, i, sh.edge(i) if sh.flat else dense(sh.edge(i))) for i in range(len(sh.F))]


def outer(name, cam, E, crop):
    sh, L = E; _, s, lo, size = crop; a = np.zeros(crop[0].shape[:2], np.uint8)
    fill(a, cv2.convexHull(np.concatenate([project(cam, L[i], size) for i in visible(cam, sh, 0)]).astype(np.float32))[:, 0], s, lo); return a.astype(np.float32) / 255


_setup = {}


def setup(name, C, blur):
    key = (name, json.dumps(C, sort_keys=True), blur)
    if key not in _setup: _setup[key] = _make(name, C, blur)
    return _setup[key]


def _make(name, C, blur):
    crop = crop_of(name); al, wt = target(name, C); b = np.zeros(wt.shape, np.uint8); fill(b, SIL[name], crop[1], crop[2]); b = b.astype(np.float32) / 255
    g = lambda q: cv2.GaussianBlur(q, (0, 0), blur)[::2, ::2].ravel()
    return crop, al, wt, lambda m, a: np.r_[g((np.minimum(m, 1) - al) * wt), WSIL * g(a - b)]


def job(a):
    name, cam, spin, K, SH, RI, C, what, blur = a
    shape = PHOTOS[name][0]; crop, al, wt, res = setup(name, C, blur); faces = visible(cam, Shell(shape, SH[shape]), .06); sol = lambda **k: solid(name, **{**dict(play=spin, K=K, SH=SH, RI=RI, faces=faces), **k})
    S0 = sol(); E0 = edges(name, SH); part = {k: draw(cam, [q for q in S0 if q[0] == k], crop) for k in ('gear', 'corner', 'block', 'base')}; m0 = sum(part.values()); a0 = outer(name, cam, E0, crop)
    r0 = res(m0, a0); J, keys = [], []
    if 'c' in what:
        for j in range(9):
            c = list(cam); h = STEP['cam'][j] * (cam[5] / 6 if 3 <= j < 6 else 1); c[j] += h; J.append((res(draw(c, S0, crop), outer(name, c, E0, crop)) - r0) / h); keys.append(('cam', name, j))
        if 'p' in what:
            H0 = home(shape, K, SH, RI, faces)
            for v in spin:
                if v == 'layers':
                    for j in range(9): q = {**spin, 'layers': list(spin['layers'])}; q['layers'][j] += .004; J.append((res(draw(cam, pose(H0, q), crop), a0) - r0) / .004); keys.append(('layer', name, j))
                else: q = {**spin, v: spin[v] + STEP['spin']}; G1 = [x for x in H0 if x[0] == 'gear']; J.append((res(m0 - part['gear'] + draw(cam, pose(G1, q), crop), a0) - r0) / STEP['spin']); keys.append(('spin', name, v))
    if name not in HOLD:
        if 's' in what:
            for k in FREE[shape]:
                T = copy.deepcopy(SH); T[shape][k] += PSTEP[k]; J.append((res(draw(cam, sol(SH=T), crop), outer(name, cam, edges(name, T), crop)) - r0) / PSTEP[k]); keys.append(('shape', shape, k))
            R = dict(RI); R[shape] += STEP['rim']; J.append((res(draw(cam, sol(RI=R), crop), a0) - r0) / STEP['rim']); keys.append(('rim', shape))
        if 'o' in what:
            for p in K:
                for k in K[p]:
                    Q = copy.deepcopy(K); Q[p][k] += STEP['out']; J.append((res(m0 - part[p] + draw(cam, sol(K=Q, only=p), crop), a0) - r0) / STEP['out']); keys.append(('out', p, k))
    n = wt.sum() / 4; J = np.array(J).reshape(len(keys), -1)
    return name, keys, J @ J.T / n, J @ r0 / n


def cost(a):
    name, cam, spin, K, SH, RI, C, what, blur = a
    crop, al, wt, res = setup(name, C, blur); S = solid(name, spin, K, SH, RI, visible(cam, Shell(PHOTOS[name][0], SH[PHOTOS[name][0]]), .06)); m = np.minimum(draw(cam, S, crop), 1); r = res(m, outer(name, cam, edges(name, SH), crop)); m = m * wt
    return float(r @ r / (wt.sum() / 4)), float(2 * np.minimum(m, al * wt).sum() / (m.sum() + (al * wt).sum()))


def paint(a): return colours(*a)


def gears_seen(name, cam, SH):
    shape = PHOTOS[name][0]; sh = Shell(shape, SH[shape]); R = cv2.Rodrigues(np.asarray(cam[:3], float))[0]; eye = -R.T @ np.asarray(cam[3:6]); out = []
    for v, _ in PLACES['gear']:
        u = unit(v); X = u * sh.radius(u[None])[0]
        if u @ unit(eye - X) > .35: out.append(v)
    return out


def main():
    src, dst, what, blur, steps = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), int(sys.argv[5]); names = sys.argv[6].split(',') if len(sys.argv) > 6 else list(PHOTOS)
    S = json.load(open(os.path.join(OUT, src))) if src != '-' else dict(cams=json.load(open(os.path.join(OUT, 'cams0.json'))), K=OUTLINES, SH=SHAPES, RI=RIM, spin={})
    names = [n for n in names if n in S['cams']]
    for n, c in S['cams'].items(): S['cams'][n] = list(c) + [0.0] * (9 - len(c))
    for sh in S['SH']: S['SH'][sh].setdefault('e', S['RI'][sh]); S['SH'][sh].setdefault('rnd', .012)
    cams, K, SH, RI = S['cams'], S['K'], S['SH'], S['RI']; spin = {n: load_play(S['spin'].get(n, {})) for n in cams}
    for n in names:
        for v in gears_seen(n, cams[n], SH): spin[n].setdefault(v, 0.0)
    lam = 1e-3; t0 = time.time()
    with ProcessPoolExecutor(int(os.environ.get('PROCS', 12))) as ex:
        C = {n: S.get('cols', {}).get(n) for n in names}
        if 'k' in what or not all(C.values()): C = dict(zip(names, ex.map(paint, [(n, cams[n], spin[n], K, SH, RI) for n in names])))
        args = lambda c, sp, k, s, r: [(n, c[n], sp[n], k, s, r, C[n], what, blur) for n in names]
        cur = list(ex.map(cost, args(cams, spin, K, SH, RI)))
        for it in range(steps):
            jobs = list(ex.map(job, args(cams, spin, K, SH, RI))); keys = []
            for j in jobs: keys += [k for k in j[1] if k not in keys]
            ix = {k: i for i, k in enumerate(keys)}; H = np.zeros((len(keys),) * 2); g = np.zeros(len(keys))
            for _, ks, h, b in jobs:
                q = [ix[k] for k in ks]; H[np.ix_(q, q)] += h; g[q] += b
            for k, i in ix.items():   # gentle priors
                if k[0] == 'cam' and k[2] == 6: H[i, i] += .004; g[i] += .004 * (cams[k[1]][6] - .4)
                if k[0] == 'cam' and k[2] > 6: H[i, i] += .2; g[i] += .2 * cams[k[1]][k[2]]
                if k[0] == 'spin': w = 1 / .12 ** 2; H[i, i] += w * .002; g[i] += w * .002 * spin[k[1]][k[2]]
                if k[0] == 'layer': w = .0004 / .03 ** 2; H[i, i] += w; g[i] += w * spin[k[1]]['layers'][k[2]]
                if k[0] == 'shape': H[i, i] += .001 / PRIOR[k[2]] ** 2
                if k[0] == 'out': H[i, i] += .02
            for _ in range(6):
                dx = -np.linalg.solve(H + lam * np.diag(np.diag(H) + 1e-9), g)
                c2, sp2, K2, SH2, RI2 = map(copy.deepcopy, (cams, spin, K, SH, RI))
                for k, i in ix.items():
                    if k[0] == 'cam': c2[k[1]][k[2]] += dx[i]
                    elif k[0] == 'spin': sp2[k[1]][k[2]] += np.clip(dx[i], -.1, .1)
                    elif k[0] == 'layer': sp2[k[1]]['layers'][k[2]] += np.clip(dx[i], -.03, .03)
                    elif k[0] == 'shape': SH2[k[1]][k[2]] += np.clip(dx[i], -10 * PSTEP[k[2]], 10 * PSTEP[k[2]])
                    elif k[0] == 'rim': RI2[k[1]] = float(np.clip(RI2[k[1]] + dx[i], .008, .06))
                    else: K2[k[1]][k[2]] = float(max(K2[k[1]][k[2]] + np.clip(dx[i], -.03, .03), .004 if k[2][-1] == 'r' and len(k[2]) == 2 else -9))
                for q in SH2.values(): q['rnd'] = float(np.clip(q['rnd'], .003, .05))
                try: new = list(ex.map(cost, args(c2, sp2, K2, SH2, RI2)))
                except Exception as e: lam *= 6; print('  !', type(e).__name__, str(e)[:80]); continue
                if sum(x[0] for x in new) < sum(x[0] for x in cur): cams, spin, K, SH, RI, cur = c2, sp2, K2, SH2, RI2, new; lam = max(lam / 4, 1e-4); break
                print('  no', f'{lam:.0e}', round(sum(x[0] for x in new) - sum(x[0] for x in cur), 5), max(((abs(d), k) for k, d in zip(keys, dx)))) if os.environ.get('LOUD') else None; lam *= 6
            else: break
            if it % 3 == 2 or it == steps - 1: print(f'{it:2d} cost {sum(x[0] for x in cur):.4f} dice ' + ' '.join(f'{n}:{x[1]:.3f}' for n, x in zip(names, cur)) + f'  {time.time() - t0:.0f}s', flush=True)
    S = dict(cams=cams, K=K, SH=SH, RI=RI, spin={n: save_play(d) for n, d in spin.items()}, cols={**S.get('cols', {}), **C})
    json.dump(S, open(os.path.join(OUT, dst), 'w'), indent=1); print(json.dumps(SH), json.dumps(RI))


if __name__ == '__main__': main()
