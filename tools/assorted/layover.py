"""Lays the app's FINAL meshes over the photos: python tools/assorted/layover.py [id...]  (after layover.gen.ts and fit.py)
Writes fit-out/<id>/layover.png (photo, model, model's lines on the photo) and scores.json there. Dice against the photo:
  outline   the puzzle against the background (hull of what differs from the backdrop)
  stickers  coloured against black, inside the outline (stickered puzzles), and the same for every family of pieces alone
  faces     every visible face by its colour (stickerless ones)
  lines     share of the lines that have one in the other picture within 2 px
`wrong` is the same puzzle with every cut moved by 0.05 of a half edge."""
import sys, json, os; sys.path.insert(0, 'tools/assorted')
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.spatial.transform import Rotation as Rot
from pose import load, auto
# id -> fits that hold its photos' cameras, part of the photos' names, stickerless?
P = {'qiyi-clover-cube': ('clover', '', 0), 'qiyi-clover-cube-plus': ('cloverplus', '', 0), 'four-leaf-clover-plus-6-color': ('cloverplus', '6-color', 0), 'lee-super-clover-plus': ('lee', '', 0),
     'meilong-clover-3x3': ('meilong-plain', '', 1), 'diansheng-corner-turning-3x3': ('diansheng-plain', '', 1), 'limcube-fission-skewb': ('fission', '', 0), 'limcube-rexo-cube': ('rexo', '', 0),
     'limcube-mixup-skewb-prism': ('prism', '', 0), 'mf8-skewby-2x2-octahedron': ('octa', '', 0), 'shattered-eye-cube': ('shattered', '', 0), 'limcube-2x2-maple-leaf-cube': ('maple', '', 0), 'limcube-cakez': ('cakez', '', 0),
     'limcube-superz': ('superz', 'superz', 0), 'limcube-wonderz': ('superz', 'wonderz', 0), 'limcube-ghostz-cube': ('ghost', '', 0), 'limcube-hyperv': ('hyperv', '', 0),
     'limcube-crucis-cube-v1': ('crucis', 'hybrid|v1', 0), 'limcube-crucis-cube-v2': ('crucis', 'hybrid|v2', 0), 'limcube-crucis-cube-v3': ('crucis', 'hybrid|v3', 0), 'limcube-crucis-cube-v4': ('crucis', 'hybrid|v4', 0),
     'limcube-crucis-mixup-cube': ('crucismix', '', 0), 'z-hawkeye-cube': ('ivy-plain', '', 1), 'qiyi-six-spot-cube': ('six', '', 0), 'shengshou-eye-cube': ('eye-plain', '', 1)}
dice = lambda a, b: round(float(2 * (a & b).sum() / max(1, a.sum() + b.sum())), 3)
def render(mesh, cam, size, k, turn):
    """Paint (-1 beside the puzzle) and piece of every pixel at k times the photo's size, far triangles first."""
    w, h = size; polys, z, tag, who = [], [], [], []
    for num, b in enumerate(mesh):
        if not b['i']: continue
        q = turn(np.array(b['p']).reshape(-1, 3)); Q = Rot.from_rotvec(cam[:3]).apply(q); d = np.exp(cam[5]) - Q[:, 2]; f = np.exp(cam[6]) * w
        xy = np.c_[w / 2 + f * (Q[:, 0] / d + cam[3]), h / 2 - f * (Q[:, 1] / d + cam[4])]; T = np.array(b['i']).reshape(-1, 3); p = xy[T]
        on = (p[:, 1, 0] - p[:, 0, 0]) * (p[:, 2, 1] - p[:, 0, 1]) - (p[:, 1, 1] - p[:, 0, 1]) * (p[:, 2, 0] - p[:, 0, 0]) < 0
        polys.append(p[on]); z.append(d[T][on] - .0015 * (np.array(b['c'])[T[on][:, :1]] >= 0)); tag.append(np.array(b['c'])[T[on][:, 0]]); who.append(np.full(on.sum(), num))
    polys, z, tag, who = map(np.concatenate, (polys, z, tag, who)); H, W = h * k, w * k; Z = np.full(H * W, np.inf); best = np.full(H * W, -1); q = (polys + .5) * k - .5
    lo = np.maximum(np.ceil(q.min(1)), 0).astype(int); hi = np.minimum(np.floor(q.max(1)), [W - 1, H - 1]).astype(int); span = (hi - lo + 1).max(1); ok = (hi >= lo).all(1)
    # Triangles of like size together, every pixel of their boxes at once; 1/depth is linear over the picture.
    for t in np.where(ok & (span > 64))[0]:
        (x0, y0), (x1, y1) = lo[t], hi[t]; a, e, f2 = q[t, 0], q[t, 1] - q[t, 0], q[t, 2] - q[t, 0]; D = e[0] * f2[1] - e[1] * f2[0]
        if abs(D) < 1e-9: continue
        X = np.arange(x0, x1 + 1) - a[0]; Y = (np.arange(y0, y1 + 1) - a[1])[:, None]; m, n = (X * f2[1] - Y * f2[0]) / D, (Y * e[0] - X * e[1]) / D; iz = 1 / z[t]; d = 1 / (iz[0] + m * (iz[1] - iz[0]) + n * (iz[2] - iz[0]))
        r, c = np.where((m >= -1e-6) & (n >= -1e-6) & (m + n <= 1 + 1e-6)); at = (r + y0) * W + c + x0; dd = d[r, c]; win = dd < Z[at]; Z[at[win]] = dd[win]; best[at[win]] = t
    side = 1
    while side <= 64:
        ids = np.where(ok & (span <= side) & (span > side // 2))[0]; gy, gx = np.mgrid[:side, :side]; gx, gy = gx.ravel(), gy.ravel()
        for i in range(0, len(ids), max(1, 3000000 // side ** 2)):
            t = ids[i:i + max(1, 3000000 // side ** 2)]; A0, B0, C0 = q[t, 0], q[t, 1], q[t, 2]; x = lo[t, 0:1] + gx; y = lo[t, 1:2] + gy; e, f2 = B0 - A0, C0 - A0; D = e[:, 0] * f2[:, 1] - e[:, 1] * f2[:, 0]; D = np.where(np.abs(D) < 1e-9, np.nan, D)[:, None]; X, Y = x - A0[:, :1], y - A0[:, 1:]
            m, n = (X * f2[:, 1:] - Y * f2[:, :1]) / D, (Y * e[:, :1] - X * e[:, 1:]) / D; iz = 1 / z[t]; d = 1 / (iz[:, :1] + m * (iz[:, 1:2] - iz[:, :1]) + n * (iz[:, 2:] - iz[:, :1])); hit = (m >= -1e-6) & (n >= -1e-6) & (m + n <= 1 + 1e-6) & (x < W) & (y < H)
            r, c = np.where(hit)
            if not len(r): continue
            at = (y[r, c] * W + x[r, c]); dd = d[r, c]; o = np.lexsort((dd, at)); at, dd, tt = at[o], dd[o], t[r[o]]; first = np.r_[True, at[1:] != at[:-1]]; at, dd, tt = at[first], dd[first], tt[first]; win = dd < Z[at]; Z[at[win]] = dd[win]; best[at[win]] = tt[win]
        side *= 2
    on = best >= 0; return np.where(on, tag[best], -2).reshape(H, W), np.where(on, who[best], -1).reshape(H, W)
def hull_of(path, im):
    """The photo's outline, kept: finding it takes a while."""
    os.makedirs('fit-out/assorted/hull', exist_ok=True); f = 'fit-out/assorted/hull/' + path.replace('/', '_') + '.npy'
    if not os.path.exists(f): D = auto(im)[2]; np.save(f, np.zeros((0, 2)) if D is None else D)
    D = np.load(f); return D if len(D) else None
def run(name):
    cv2.setNumThreads(1)
    fit, part, plain = P[name]; own = f'fit-out/assorted/place-{name}.json'; part = '' if os.path.exists(own) else part; J = json.load(open(own if os.path.exists(own) else f'fit-out/assorted/fit-{fit}.json')); M = json.load(open(f'{os.environ.get("MESH", "fit-out/assorted/mesh")}/{name}.json')); C = json.load(open('fit-out/assorted/cams.json')); rows, out = [], []; kinds = np.array(M['kinds'] + [-1] * 400)
    for f, c in J['cams'].items():
        path = f.split('@')[0]
        if part and not any(x in path for x in part.split('|')): continue
        crop = (C[path]['arg'].split('@') + [''])[1] if path in C else (f.split('@') + [''])[1]; im = load(path, [float(x) for x in crop.split(',')] if crop else None); h, w = im.shape[:2]; k = 2 if max(im.shape) < 700 else 1; cam = np.array(c['cam']); G = np.array(c['M']); r = dict(photo=path.split('/')[-1]); keep = None; D = hull_of(path, im); bare = name == 'limcube-cakez'; mono = plain or bare or 'kewbz' in path or 'speedcubeshop.com-qiyi-six' in path
        photo = cv2.medianBlur(im, 3)
        if not mono and c.get('others'):
            # several near places from place.py: the one whose stickers lie best on the photo's
            v = photo.max(2).astype(float); there = np.zeros((h, w), np.uint8)
            if D is not None: cv2.fillPoly(there, [D.round().astype(int)], 1)
            there = there > 0
            def lies(q): t, z = render(M['right'], np.array(q), (w, h), 1, lambda p: p @ G.T); on = z >= 0; return dice((t >= 0) & on, (v >= min(105, .55 * np.median(v[t >= 0]) + 10)) & (there if there.any() else on))
            cam = np.array(max([c['cam']] + c['others'], key=lies))
        for kind in ('right', 'wrong'):
            if not M[kind]: continue
            tag, who = render(M[kind], cam, (w, h), k, lambda p: p @ G.T); tag, who = tag[::k, ::k], who[::k, ::k]; solid = who >= 0
            if kind == 'right':
                ys, xs = np.where(solid); y0, y1, x0, x1 = max(0, ys.min() - 8), min(h, ys.max() + 9), max(0, xs.min() - 8), min(w, xs.max() + 9); box = np.zeros((h, w), bool); box[y0:y1, x0:x1] = 1
                body = np.zeros((h, w), np.uint8); hull = body.copy()
                if D is not None: cv2.fillPoly(body, [D.round().astype(int)], 1); cv2.fillConvexPoly(hull, cv2.convexHull(np.argwhere(solid)[:, ::-1].astype(np.int32)), 1); r['outline'] = dice(body > 0, hull > 0)
            on = cv2.erode(solid.astype(np.uint8), np.ones((3, 3))) > 0; edge = np.zeros((h, w), bool); edge[1:] |= who[1:] != who[:-1]; edge[:, 1:] |= who[:, 1:] != who[:, :-1]
            if mono:
                if not bare and 'hawkeye' not in path:
                    fc = np.where(tag >= 0, tag, -1)
                    if name == 'z-hawkeye-cube':
                        # a pupil belongs to the face round it
                        for q in np.unique(who[tag >= 6]): own = tag[(who == q) & (tag >= 0) & (tag < 6)]; fc[(who == q) & (tag >= 6)] = np.bincount(own).argmax() if len(own) else -1
                    faces = [t for t in np.unique(fc[on]) if t >= 0 and (cv2.erode(((fc == t) & on).astype(np.uint8), np.ones((9, 9))) > 0).sum() > 150]; S = cv2.cvtColor(photo, cv2.COLOR_BGR2LAB).astype(float) * [.35, 1, 1]; mean = np.array([np.median(S[cv2.erode(((fc == t) & on).astype(np.uint8), np.ones((9, 9))) > 0], 0) for t in faces]); near = np.array(faces)[np.argmin(((S[:, :, None] - mean) ** 2).sum(3), 2)]; fam = [dice((fc == t) & on, (near == t) & on) for t in faces]; r[kind + '_faces'] = round(float(np.mean(fam)), 3)
                L = cv2.cvtColor(im, cv2.COLOR_BGR2LAB); n = max(9, w // 70 | 1); hat = sum(np.maximum(cv2.morphologyEx(L[..., q], cv2.MORPH_BLACKHAT, np.ones((n, n))), cv2.morphologyEx(L[..., q], cv2.MORPH_TOPHAT, np.ones((n, n)))).astype(float) for q in range(3)); share = (cv2.dilate((edge & on).astype(np.uint8), np.ones((3, 3))) > 0)[on].mean(); line = hat > max(8, np.percentile(hat[on], 100 * (1 - share)))
            else:
                v = photo.max(2).astype(float); lit = np.median(v[(tag >= 0) & on]); line = v < min(105, .55 * lit + 10); near = tag >= 0; r[kind + '_stickers'] = dice(near & on, ~line & on); edge = tag < 0
                # the photo's coloured pixels, each given to the sticker it is nearest to
                d, lab = cv2.distanceTransformWithLabels((~near).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, int); idx[lab[near]] = kinds[who[near]]; mine = np.where(near, kinds[who], -1); theirs = np.where(~line & on, idx[lab], -1)
                if kind == 'right': r['families'] = {int(q): dice((mine == q) & on, theirs == q) for q in np.unique(mine[near & on]) if ((mine == q) & on).sum() > 150}
            grow = lambda m, n: cv2.dilate((m & on).astype(np.uint8), np.ones((n, n))) > 0
            a, b = edge & on, line & on; r[kind + '_lines'] = round(float((a & grow(b, 5)).sum() / max(1, a.sum()) + (b & grow(a, 5)).sum() / max(1, b.sum())) / 2, 3)
            if kind == 'right': keep = (tag, who, edge)
        tag, who, edge = keep; pal = np.array([[245, 245, 245], [40, 214, 255], [77, 164, 20], [217, 103, 22], [47, 34, 217], [20, 122, 255]] + [[150, 150, 200]] * 60); g = np.full_like(im, 255); g[who >= 0] = 25; m = tag >= 0; g[m] = pal[tag[m] % 60]; g[edge & (who >= 0)] = 25; o = im.copy(); e = edge if mono else (tag >= 0) != (cv2.erode((tag >= 0).astype(np.uint8), np.ones((3, 3))) > 0); rim = (who >= 0) != (cv2.erode((who >= 0).astype(np.uint8), np.ones((3, 3))) > 0); o[(e & (who >= 0)) | rim] = (255, 0, 255)
        row = np.hstack([x[y0:y1, x0:x1] for x in (im, g, o)]); s = 1500 / row.shape[1]; rows.append(cv2.resize(row, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)); out.append(r)
    if 'MESH' in os.environ: return name + ' ' + ' '.join(str(r.get('right_stickers')) for r in out)
    os.makedirs(f'fit-out/{name}', exist_ok=True); cv2.imwrite(f'fit-out/{name}/layover.png', np.vstack(rows)); json.dump(out, open(f'fit-out/{name}/scores.json', 'w'), indent=1)
    return '\n'.join(name + ' ' + json.dumps(r) for r in out)
if __name__ == '__main__':
    todo = [n for n in sys.argv[1:] or P if os.path.exists(f'fit-out/assorted/fit-{P[n][0]}.json') or os.path.exists(f'fit-out/assorted/place-{n}.json')]
    with ProcessPoolExecutor(6) as ex:
        for t in ex.map(run, todo): print(t, flush=True)
