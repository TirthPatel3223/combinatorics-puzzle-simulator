"""Lays the app's FINAL meshes over the photos: python tools/shapemods/layover.py [name...]  (after layover.gen.ts and the fits)
Cameras come from the fits; where the app uses a rounder number than the fit did, only the camera is fitted again to the app's number.
Writes fit-out/shapemods/layover/<name>.png (photo, model, sticker borders on the photo) and scores.json."""
import sys, json, os; sys.path.insert(0, 'tools/shapemods')
import numpy as np, cv2
import fits, fits2, ghost0, trace
from trace import *
OUT = 'fit-out/shapemods/layover/'; os.makedirs(OUT, exist_ok=True); IN = 'fit-out/shapemods/'
# name of the app's puzzle -> [(function that loads the photo, its result file)], and the app's numbers where they differ from the fit
R2 = 2 ** .5
PUZZLES = {
 'calvins-mirror-square-1': [(fits.mirror_sq1, 'mirror-sq1')], 'lee-mirror-square-2': [(fits.mirror_sq2, 'mirror-sq2')],
 'lee-square-2-shift-cube': [(fits.shift, 'shift-colour'), (fits.shift, 'shift-silver')], 'lee-square-2-barrel': [(fits.barrel, 'barrel')],
 'calvins-mirror-2-layer-super-square-1': [(fits.super_sq1, 'super-sq1')], 'calvins-mirror-2-layer-cheese': [(fits.cheese, 'cheese')],
 'slim-pyraminx': [(fits2.slim, 'slim', [.606, .062])], 'pyramonx': [(fits2.pyramonx, 'pyramonx', [5 / 12, .25 / 3 ** .5, .037])],
 'qiyi-corner-mastermorphix': [(fits2.corner, 'corner', [5, 0, .0175])], 'mfjs-container-cube': [(fits2.container, 'container', [R2, -.007])],
 'pillowed-hexaminx': [(fits2.hexaminx, 'hexaminx')], 'qiyi-ivy-mastermorphix': [(fits2.ivy, 'ivy')],
 'zepuzzles-ghost-square-0': [(None, 'ghost0')], 'golden-dodecahedron': [(None, 'golden')]}

def load(fn, name):
    """The photos and model of a fit, with its cameras, without fitting again."""
    got = {}; J = json.load(open(IN + name + '.json')); keep = Fit.run, fits.finish, fits2.finish
    if fn is None:
        if name == 'ghost0':
            ph = ghost0.crops(); marked = ph[1]['cam'].copy(); print('marked', np.round(marked, 2), 'fitted', np.round(J['cams'][1], 2)); im = ph[3]['image'].astype(float); ph[3]['dark'] = np.clip((im[..., 0] - im[..., 2] + 20) / 100, 0, 1); m = ph[3]['mask']; m[250:, :75] = 0; m[270:, 240:] = 0
            ph[0]['mask'][:75, :110] = 0; ph[2]['mask'][:80, 310:] = 0; ph[1]['outside'] = 1.; ph[1]['mask'][:75, :110] = 0; f = Fit(lambda x: (*ghost0.geometry(x), x[9]), list(J['x'].values()), ph)
        else:
            import golden
            p = fits.photo('tony-fisher-golden-dodecahedron-00.jpg', (170, 70, 720, 610), np.zeros((4, 2)), np.zeros((4, 3)), blank=[(0, 230, 550, 300)], start=np.array(J['cams'][0])); f = Fit(lambda x: (*golden.geometry(x[:7]), x[7]), list(J['x'].values()), [p])
    else:
        Fit.run = lambda self, *a, **k: self.x0
        def fin(n, f, names): got[n] = Fit(f.build, f.x0, f.photos)
        fits.finish = fits2.finish = fin; fn.__globals__['finish'] = fin
        fn(); Fit.run, fits.finish, fits2.finish = keep; f = got[name]
    f.x0 = np.array(list(J['x'].values()))
    for p, c in zip(f.photos, J['cams']): p['cam'] = np.array(c); p['f0'] = c[6]
    if name == 'ghost0':
        # The fit lost the camera of the second photo: found again from its marked corners, with the measurements held.
        p = f.photos[1]; p['cam'] = marked; p['f0'] = 1500; g = Fit(f.build, f.x0, [p], free=[]); g.run(((3, 1.4), (2, .8)), verbose=False)
    return f

def surf(s):
    k = s['kind']; return ('plane', tuple(s['n']), s['d']) if k == 'plane' else ('ball', tuple(s['c']), s['r']) if k == 'ball' else ('cyl', tuple(s['q']), tuple(s['a']), s['r'])
def way(s):
    return np.asarray(s[1], float) if s[0] == 'plane' else unit(s[1]) if s[0] == 'ball' else np.asarray(s[2], float)
def frame(fb, fw, ab, aw):
    """The rotation and shift that take the fit's body and walls to the app's."""
    plain = [w[0] if isinstance(w[0], tuple) else w for w in fw]; F = [(s, 0) for s in fb] + [(s, 1) for s in plain]; A = [(s, 0) for s in ab] + [(s, 1) for s in aw]; best = None
    i, j = next((i, j) for i in range(len(F)) for j in range(i + 1, len(F)) if abs(way(F[i][0]) @ way(F[j][0])) < .95)
    basis = lambda u, v: np.stack([u, unit(v - v @ u * u), np.cross(u, unit(v - v @ u * u))], 1)
    f1, f2 = way(F[i][0]), way(F[j][0])
    for a, ka in A:
        for b, kb in A:
            if ka != F[i][1] or kb != F[j][1] or a[0] != F[i][0][0] or b[0] != F[j][0][0]: continue
            for sa in (1, -1) if ka or a[0] == 'cyl' else (1,):
                for sb in (1, -1) if kb or b[0] == 'cyl' else (1,):
                    u, v = way(a) * sa, way(b) * sb
                    if abs(u @ v - f1 @ f2) > .03: continue
                    R = basis(u, v) @ basis(f1, f2).T; t = np.zeros(3)
                    for _ in range(2):
                        M, y, cost = [], [], 0.
                        for s, k in F:
                            n = R @ way(s); opt = []
                            for q, kq in A:
                                if kq != k or q[0] != s[0]: continue
                                for sg in (1, -1) if k or s[0] == 'cyl' else (1,):
                                    m = way(q) * sg; d = np.linalg.norm(m - n)
                                    if s[0] == 'plane': rows = [(n, q[2] * sg - s[2])]
                                    else: rows = list(zip(np.eye(3), np.asarray(q[1], float) - R @ np.asarray(s[1], float))) if s[0] == 'ball' else [(e, e @ (np.asarray(q[1], float) - R @ np.asarray(s[1], float))) for e in np.linalg.svd(np.array([n]))[2][1:]]
                                    opt.append((d + sum(abs(e @ t - g) for e, g in rows), rows))
                            c, rows = min(opt, key=lambda o: o[0]); cost += min(c, .5)
                            for e, g in rows: M.append(e); y.append(g)
                        if _ == 0: t = np.linalg.lstsq(np.array(M), np.array(y), rcond=None)[0]
                    if best is None or cost < best[0]: best = (cost, R, t)
    return best

def render(mesh, p, cam, R, t, k=2, pieces=False):
    """1 on stickers or coloured plastic, 0 on black plastic, -1 beside the puzzle."""
    h, w = p['dark'].shape; vw = View(cam, (w, h), 1, p.get('centre')); polys, depth, tone, owner = [], [], [], []
    for num, b in enumerate(mesh):
        if not b['i']: continue
        q = (np.array(b['p']).reshape(-1, 3) - t) @ R; c = q @ vw.R.T + vw.t; xy = vw.project(q); T = np.array(b['i']).reshape(-1, 3); P = xy[T]
        area = (P[:, 1, 0] - P[:, 0, 0]) * (P[:, 2, 1] - P[:, 0, 1]) - (P[:, 1, 1] - P[:, 0, 1]) * (P[:, 2, 0] - P[:, 0, 0]); on = area < 0
        polys.append(P[on]); owner.append(np.full(on.sum(), num)); depth.append(1 / c[T][on][:, :, 2]); tone.append((np.array(b['c'])[T[on][:, 0]] >= 0).astype(int))
    polys, depth, tone, owner = map(np.concatenate, (polys, depth, tone, owner)); H, W = h * k, w * k; im = np.zeros((H, W), np.uint8); who = np.zeros((H, W), np.int32); Z = np.zeros((H, W))
    q = (polys + .5) * k - .5; lo = np.ceil(q.min(1)).astype(int); hi = np.floor(q.max(1)).astype(int)
    for (a, b, c), (x0, y0), (x1, y1), z, v, o in zip(q, lo, hi, depth, tone, owner):
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, W - 1), min(y1, H - 1)
        if x0 > x1 or y0 > y1: continue
        D = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(D) < 1e-9: continue
        x, y = np.arange(x0, x1 + 1) - a[0], (np.arange(y0, y1 + 1) - a[1])[:, None]; m = (x * (c[1] - a[1]) - y * (c[0] - a[0])) / D; n = (y * (b[0] - a[0]) - x * (b[1] - a[1])) / D
        # 1/depth is linear over the picture
        d = z[0] + m * (z[1] - z[0]) + n * (z[2] - z[0]); V = Z[y0:y1 + 1, x0:x1 + 1]; ok = (m >= -1e-6) & (n >= -1e-6) & (m + n <= 1 + 1e-6) & (d > V); V[ok] = d[ok]; im[y0:y1 + 1, x0:x1 + 1][ok] = 1 + v; who[y0:y1 + 1, x0:x1 + 1][ok] = 1 + o
    if pieces: return who[::k, ::k]
    return cv2.resize((im == 2).astype(np.float32), (w, h), interpolation=cv2.INTER_AREA), cv2.resize((im > 0).astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)

dice = lambda a, b: 2 * (a & b).sum() / max(1, a.sum() + b.sum())
def outline(p):
    """The puzzle's outline in the photo: whatever is not background, joined to the middle."""
    im = p['image'].min(2); bg = im > 238; n, lab = cv2.connectedComponents(bg.astype(np.uint8)); rim = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); return ~np.isin(lab, rim[rim > 0])

def score(name):
    M = json.load(open(IN + 'mesh/' + name + '.json')); ab, aw = [surf(s) for s in M['body']], [surf(s) for s in M['cuts']]; rows, out = [], []
    for fn, res, *own in PUZZLES[name]:
        f = load(fn, res)
        if own: f = Fit(f.build, own[0], f.photos, free=[]); f.run(((3, 1.4), (2, .8)), verbose=False)
        body, walls, border = f.build(f.x0); cost, R, t = frame(body, walls, ab, aw)
        for n, p in enumerate(f.photos):
            ok = p['mask'] > .5; got = []; pics = []
            for kind in ('right', 'wrong'):
                if not M[kind]: got.append(None); continue
                s, solid = render(M[kind], p, p['cam'], R, t); a = p['dark'] < .5
                if p.get('outside') == .5: a = p['dark'] < .4  # the background counts as half dark there
                if not p.get('edges', True) or name == 'mfjs-container-cube': a = a & (solid > .5)
                on = ok & (solid > .5); got.append(dice((s > .5) & on, a & on)); pics.append((s, solid, a))
            s, solid, a = pics[0]; o = p['image'].copy(); e = cv2.Canny((255 * (s > .5)).astype(np.uint8), 50, 150); o[e > 0] = (0, 0, 255); g = cv2.cvtColor((255 * np.where(solid > .5, s, .6)).astype(np.uint8), cv2.COLOR_GRAY2BGR); rows.append(np.hstack([p['image'], g, o]))
            out.append(dict(photo=f'{res}#{n + 1}', right=round(float(got[0]), 3), wrong=None if got[1] is None else round(float(got[1]), 3), frame=round(cost, 3), used=round(float(ok.mean()), 2)))
    W = max(r.shape[1] for r in rows); cv2.imwrite(OUT + name + '.png', np.vstack([np.pad(r, ((0, 0), (0, W - r.shape[1]), (0, 0)), constant_values=255) for r in rows])); return out
def kanyon():
    """Black all over: the outline is compared, and the grooves are drawn on the photo and measured from its marks (kanyon.py)."""
    import kanyon as K
    from PIL import Image
    name = 'kanyon-ghost-square-1'; M = json.load(open(IN + 'mesh/' + name + '.json')); J = json.load(open(IN + 'kanyon.json')); body, walls = K.geometry(list(J['x'].values())); D = 'dev-assets/shapemods15/'
    cost, R, t = frame(body, walls, [surf(s) for s in M['body']], [surf(s) for s in M['cuts']]); rows, out = [], []
    for n, (im, crop) in enumerate(((cv2.imread(D + 'kanyon-ghost-sq-1-54mm-00.jpg'), (120, 410, 390, 800)), (np.array(Image.open(D + 'kanyon-ghost-sq-1-54mm-01.webp').convert('RGB'))[..., ::-1].copy(), (150, 1060, 170, 1010)))):
        y0, y1, x0, x1 = crop; hh, ww = im.shape[:2]; im = im[y0:y1, x0:x1]; c = K_centre[n]; p = dict(dark=np.zeros(im.shape[:2]), centre=(c[0] - (x0 - K_crop[n][0]), c[1] - (y0 - K_crop[n][1]))); got = []
        dark = (im.max(2) < 150).astype(np.uint8); nn, lab, st, _ = cv2.connectedComponentsWithStats(dark); photo = lab == 1 + np.argmax(st[1:, 4]); photo = cv2.morphologyEx(photo.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25))) > 0
        for kind in ('right', 'wrong'): who = render(M[kind], p, np.array(J['cams'][n]), R, t, pieces=True); got.append(who)
        who = got[0]; e = (who != np.roll(who, 1, 0)) | (who != np.roll(who, 1, 1)); lit = np.clip(im.astype(float) * 2, 0, 255).astype(np.uint8); o = lit.copy(); o[e] = (0, 0, 255); row = np.hstack([lit, o]); rows.append(cv2.resize(row, (int(row.shape[1] * 600 / row.shape[0]), 600)))
        out.append(dict(photo=f'kanyon#{n + 1}', outline=round(float(dice(who > 0, photo)), 3), frame=round(cost, 3)))
    W = max(r.shape[1] for r in rows); cv2.imwrite(OUT + name + '.png', np.vstack([np.pad(r, ((0, 0), (0, W - r.shape[1]), (0, 0)), constant_values=255) for r in rows])); return out
K_crop = [(400, 130), (180, 160)]; K_centre = [(400 - 400, 300 - 130), (603 - 180, 603 - 160)]
if __name__ == '__main__':
    import subprocess
    names = sys.argv[1:] or [*PUZZLES, 'kanyon-ghost-square-1']
    if len(names) == 1: r = kanyon() if names[0].startswith('kanyon') else score(names[0]); json.dump(r, open(OUT + names[0] + '.json', 'w')); print(names[0], *[json.dumps(q) for q in r], sep='\n  ')
    else:
        env = dict(os.environ, OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1')
        for i in range(0, len(names), 8): [r.wait() for r in [subprocess.Popen([sys.executable, __file__, n], env=env) for n in names[i:i + 8]]]
