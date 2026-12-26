"""Lays the app's FINAL meshes over the photos: python tools/cubemods/layover.py [id...]  (after layover.gen.ts and the fits)
Writes fit-out/<id>/layover.png (photo, model, model's lines on the photo) and scores.json there. Dice against the photo:
  outline   the puzzle against the background (photos on white only)
  stickers  coloured against black, inside the outline (black puzzles)
  faces     every visible face by its colour (stickerless ones)
  lines     grooves (stickerless) or black lines, thickened by 2 px; `wrong` is the same for all cuts moved by 0.05"""
import sys, json, os; sys.path.insert(0, 'tools/cubemods')
import numpy as np, cv2
from posefit import R as Rot
A = 'dev-assets/prisms13/'
# id -> fit, stickered?, [(photo, shift of the crop for a clean outline?)]
P = {'shengshou-2-layer-pentahedron': 'ss2', 'shengshou-3-layer-pentahedron': 'ss3', 'shengshou-4-layer-pentahedron': 'ss4', 'mf8-pentahedron': 'mf3', 'mf8-5-layer-pentahedron': 'mf5', 'j2-triangular-prism': 'j2',
     'jumble-prism-1': 'jumble', 'jumble-prism-2': 'jumble', 'shengshou-4-layer-pyramid-tower': 't4-2', 'shengshou-5-layer-pyramid-tower': 't5-2', 'shengshou-6-layer-pyramid-tower': 't6-2', 'shengshou-7-layer-pyramid-tower': 't7-2', 'rhomdo-plus': 'rhomdo'}
OWN = {'jumble-prism-1': ['prism-i-1', '02973-01'], 'jumble-prism-2': ['prism-ii-1', '02973-01']}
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
            r, c = np.where(hit); at = (y[r, c] * W + x[r, c]); dd = d[r, c]; o = np.lexsort((dd, at)); at, dd, tt = at[o], dd[o], t[r[o]]; first = np.r_[True, at[1:] != at[:-1]]; at, dd, tt = at[first], dd[first], tt[first]; win = dd < Z[at]; Z[at[win]] = dd[win]; best[at[win]] = tt[win]
        side *= 2
    on = best >= 0; return np.where(on, tag[best], -2).reshape(H, W), np.where(on, who[best], -1).reshape(H, W)
def run(name):
    J = json.load(open(f'fit-out/cubemods/{P[name]}.json')); M = json.load(open(f'{os.environ.get("MESH", "fit-out/cubemods/mesh")}/{name}.json')); rows, out = [], []; plain = 'shengshou' in name
    turn = (lambda p: np.stack([np.cos(np.arctan2(p[:, 0], p[:, 2]) + np.pi / 6) * np.hypot(p[:, 0], p[:, 2]), np.sin(np.arctan2(p[:, 0], p[:, 2]) + np.pi / 6) * np.hypot(p[:, 0], p[:, 2]), p[:, 1]], 1)) if name == 'rhomdo-plus' else (lambda p: p)
    for f, c in J['cams'].items():
        if name in OWN and not any(x in f for x in OWN[name]): continue
        im = cv2.imread(A + f); h, w = im.shape[:2]; k = 2; cam = np.array(c['cam']); white = 'photos/' not in f; r = dict(photo=f); keep = None
        for kind in ('right', 'wrong'):
            if not M[kind]: continue
            tag, who = render(M[kind], cam, (w, h), k, turn); tag, who = tag[::k, ::k], who[::k, ::k]; solid = who >= 0
            if kind == 'right':
                ys, xs = np.where(solid); y0, y1, x0, x1 = max(0, ys.min() - 8), min(h, ys.max() + 9), max(0, xs.min() - 8), min(w, xs.max() + 9)
            box = np.zeros((h, w), bool); box[y0:y1, x0:x1] = 1; v = im.astype(float); lum = v.max(2)
            photo = cv2.medianBlur(im, 3)
            night = im[:20, -20:].mean() < 90 or im[:20, :20].mean() < 90
            if night and kind == 'right':
                n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(((photo.max(2) > 120) & box).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9)))); body = lab == 1 + np.argmax(st[1:, 4]); r['outline'] = dice(body, solid & box)
            elif white and kind == 'right':
                bg = ((photo.min(2) > 205) & (photo.max(2) - photo.min(2) < 22)).astype(np.uint8); n, lab = cv2.connectedComponents(bg); rim = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); body = ~np.isin(lab, rim[rim > 0]) & box
                r['outline'] = dice(body, solid & box)
            on = cv2.erode(solid.astype(np.uint8), np.ones((3, 3))) > 0
            if plain:
                # Colours of the faces from the photo itself: the middle of each visible one
                faces = [t for t in np.unique(tag[on]) if 0 <= t < 64 and (tag == t).sum() > 400]; S = cv2.cvtColor(photo, cv2.COLOR_BGR2LAB).astype(float) * [.35, 1, 1]
                mean = np.array([np.median(S[cv2.erode(((tag == t) & on).astype(np.uint8), np.ones((9, 9))) > 0], 0) for t in faces]); good = ~np.isnan(mean).any(1); faces, mean = np.array(faces)[good], mean[good]; near = np.array(faces)[np.argmin(((S[:, :, None] - mean) ** 2).sum(3), 2)]
                if not night: r[kind + '_faces'] = round(float(np.mean([dice((tag == t) & on, (near == t) & on) for t in faces])), 3)
                L = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (3, 3), 0); hat = np.maximum(cv2.morphologyEx(L, cv2.MORPH_BLACKHAT, np.ones((9, 9))), cv2.morphologyEx(L, cv2.MORPH_TOPHAT, np.ones((9, 9)))); line = hat > max(6, np.percentile(hat[on], 82))
                edge = np.zeros((h, w), bool); edge[1:] |= who[1:] != who[:-1]; edge[:, 1:] |= who[:, 1:] != who[:, :-1]
            else:
                dark = (lum < (105 if 'jumble' in name else 95)); line = dark = (np.abs(photo.astype(float) - [170, 140, 40]).sum(2) < 110) if 'cube-7' in f else dark; r[kind + '_stickers'] = dice((tag >= 0) & on, ~dark & on); edge = tag < 0
            grow = lambda m, n: cv2.dilate((m & on).astype(np.uint8), np.ones((n, n))) > 0
            # share of the model's lines that have one in the photo within 2 px, and the other way round
            a, b = edge & on, line & on; r[kind + '_lines'] = round(float((a & grow(b, 5)).sum() / max(1, a.sum()) + (b & grow(a, 5)).sum() / max(1, b.sum())) / 2, 3)
            if kind == 'right': keep = (tag, who, edge)
        tag, who, edge = keep; pal = np.random.default_rng(3).integers(60, 255, (200, 3)); g = np.full_like(im, 255); g[who >= 0] = 25; m = tag >= 0; g[m] = pal[tag[m] % 200]; g[edge & (who >= 0)] = 25; o = im.copy(); e = edge if plain else (tag >= 0) != (cv2.erode((tag >= 0).astype(np.uint8), np.ones((3, 3))) > 0); rim = (who >= 0) != (cv2.erode((who >= 0).astype(np.uint8), np.ones((3, 3))) > 0); o[(e & (who >= 0)) | rim] = (255, 0, 255) if plain else (0, 0, 255)
        row = np.hstack([x[y0:y1, x0:x1] for x in (im, g, o)]); s = 1500 / row.shape[1]; rows.append(cv2.resize(row, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)); out.append(r)
    0 if 'MESH' in os.environ else os.makedirs(f'fit-out/{name}', exist_ok=True) or cv2.imwrite(f'fit-out/{name}/layover.png', np.vstack(rows)); 0 if 'MESH' in os.environ else json.dump(out, open(f'fit-out/{name}/scores.json', 'w'), indent=1)
    for r in out: print(name, json.dumps(r))
for n in sys.argv[1:] or P: run(n)
