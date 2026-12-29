"""Lay the app's own meshes (render.gen.ts) over the photos. Run fit.py, pop.py and render.gen.ts first.

    python -X utf8 tools/oscube/layover.py

Flat photos: every visible face is rectified with the camera that fit.py found from the cube's outline and the symmetry of
the face, so size, place and shape of the tiles are tested. Scrambled photo: the meshes are drawn through the photo's camera.
Prints Dice and IoU, also of models made wrong on purpose, and saves one sheet per photo to fit-out/oscube/.
"""
from fit import *
N = 420; LIM = 1.04
load = lambda n: np.array(json.load(open(os.path.join(OUT, n + '.json'))))

def raster(tri, to_px, depth_of, H, W):
    """Z-buffer: kind (0 body, 1 tile, 2 sticker, -1 nothing) and a shaded picture. `depth_of` grows towards the eye."""
    P = tri[:, 2:].reshape(-1, 3, 3); nrm = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); nrm /= np.linalg.norm(nrm, axis=1)[:, None] + 1e-12
    q = to_px(P.reshape(-1, 3)).reshape(-1, 3, 2); d = depth_of(P.reshape(-1, 3)).reshape(-1, 3)
    z = np.full((H, W), -np.inf); kind = np.full((H, W), -1); pic = np.full((H, W, 3), 255.)
    light = np.array([.45, .75, .55]); light /= np.linalg.norm(light)
    area = (q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 2, 0] - q[:, 0, 0]) * (q[:, 1, 1] - q[:, 0, 1])
    for t in np.nonzero(area < -1e-9)[0]:                      # facing the eye (image y runs down)
        a, b, c = q[t]; x0, y0 = np.maximum(np.floor(q[t].min(0)).astype(int), 0); x1, y1 = np.ceil(q[t].max(0)).astype(int) + 1
        x1, y1 = min(x1, W), min(y1, H)
        if x0 >= x1 or y0 >= y1: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        w0 = ((c[0] - b[0]) * (Y - b[1]) - (c[1] - b[1]) * (X - b[0])) / area[t]
        w1 = ((a[0] - c[0]) * (Y - c[1]) - (a[1] - c[1]) * (X - c[0])) / area[t]
        w2 = 1 - w0 - w1; zz = w0 * d[t, 0] + w1 * d[t, 1] + w2 * d[t, 2]
        at = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6) & (zz > z[y0:y1, x0:x1])
        z[y0:y1, x0:x1][at] = zz[at]; kind[y0:y1, x0:x1][at] = tri[t, 0]
        col = int(tri[t, 1]); shade = .55 + .5 * max(0, nrm[t] @ light)
        pic[y0:y1, x0:x1][at] = np.minimum(255, np.array([col & 255, col >> 8 & 255, col >> 16]) * shade + (12 if tri[t, 0] < 2 else 0))
    return kind, pic.astype(np.uint8)

def dice(a, b): return 2 * (a & b).sum() / (a.sum() + b.sum())
def iou(a, b): return (a & b).sum() / (a | b).sum()
def edges(m, w=1): return cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2 * w + 1,) * 2, np.uint8)) > 0
def parts(m): return cv2.connectedComponents(m.astype(np.uint8))[0] - 1
def sheet(photo, pic, mask):
    o = photo.copy(); o[edges(mask)] = (0, 255, 0) if photo[mask].mean() < 235 else (0, 0, 255)
    return np.hstack([photo, pic, cv2.addWeighted(photo, .5, pic, .5, 0), o])

# right and up of the front, right and up face, as axis and sign
FRAME = {2: ((0, 1), (1, 1)), 0: ((2, -1), (1, 1)), 1: ((0, 1), (2, -1))}
def face_points(ax):
    g = (np.arange(N) + .5) / N * 2 * LIM - LIM; U, V = np.meshgrid(g, -g); P = np.zeros((N * N, 3)); (a, sa), (b, sb) = FRAME[ax]
    P[:, ax] = 1; P[:, a] = sa * U.ravel(); P[:, b] = sb * V.ravel(); return P
def ortho(tri, ax):
    (a, sa), (b, sb) = FRAME[ax]
    return raster(tri, lambda p: np.c_[(sa * p[:, a] + LIM) / 2 / LIM * N, (LIM - sb * p[:, b]) / 2 / LIM * N], lambda p: p[:, ax], N, N)

if __name__ == '__main__':
    fit = json.load(open(os.path.join(OUT, 'fit.json'))); tri = load('solved')
    drawn = {ax: ortho(tri, ax) for ax in (2, 0, 1)}
    names = {2: 'front', 0: 'right', 1: 'up'}
    print('| photo | edition | used in the fit | front | right | up | all: Dice | IoU | tiles 5% too small | shifted 4% | square corners |')
    for n, o in PHOTOS.items():
        img = cv2.imread(os.path.join(PH, n + '.jpg')); c = np.array(fit[n]['camera']); _, tile = masks(img, o['body'], o.get('by', 'colour')); row = {}; tot = [0, 0]; rows = []; bad = {}
        # On the QiYi the whole tile is coloured, on the Calvin's only the sticker.
        coloured = (lambda k: k >= 1) if o['body'] == 'white' else (lambda k: k == 2)
        A, R = [], []
        for ax in (2, 0, 1):
            q = project(c, face_points(ax)).astype(np.float32).reshape(N, N, 2)
            ph = cv2.remap(img, q[..., 0], q[..., 1], cv2.INTER_CUBIC, borderValue=(255,) * 3)
            m = cv2.remap(cv2.GaussianBlur(tile.astype(np.float32), (0, 0), .6), q[..., 0], q[..., 1], cv2.INTER_LINEAR) > .5
            # Outside the face's own square lie parts of other faces.
            g = face_points(ax).reshape(N, N, 3); inside = np.sort(np.abs(g), -1)[..., 1] < .97; m &= inside
            kind, pic = drawn[ax]; r = coloured(kind); A.append(m); R.append(r)
            row[ax] = dice(m, r); rows.append(sheet(ph, pic, r))
            if parts(r) != 4: raise SystemExit(f'{parts(r)} tiles on the {names[ax]} face of the render')
        A = np.concatenate(A); R = np.concatenate(R)
        def wrong(outer, inner, ro, ri):
            out = []
            for ax in (2, 0, 1):
                (a, sa), (b, sb) = FRAME[ax]; g = np.abs(face_points(ax)[:, [a, b]]); out.append((tile_sdf(g, [outer, inner, ro, ri]) < 0).reshape(N, N))
            return dice(A, np.concatenate(out))
        m = .012 if o['body'] == 'black' else 0
        t = np.array([.142 + m, .074 + m, .035 - m, .133 - m])
        w = [wrong(*(t + [.02, .02, 0, 0])), wrong(*(t + [.04, -.04, 0, 0])), wrong(t[0], t[1], 0, 0)]
        print(f"| {n} | {'QiYi' if o['body'] == 'white' else 'Calvin'} | {'yes' if o['use'] == 'fit' else 'no'} | " + ' | '.join(f'{row[a]:.3f}' for a in (2, 0, 1)) + f' | **{dice(A, R):.3f}** | {iou(A, R):.3f} | ' + ' | '.join(f'{x:.3f}' for x in w) + ' |')
        cv2.imwrite(os.path.join(OUT, f'layover-{n}.png'), np.vstack(rows))

    # The scrambled photo, through its own camera.
    c = np.array(fit['m10']['camera']); img = cv2.imread(os.path.join(PH, 'm10.jpg')); S = 3; H, W = img.shape[:2]
    big = cv2.resize(img, None, fx=S, fy=S, interpolation=cv2.INTER_CUBIC); R3 = rot(c[:3])
    kind, pic = raster(load('photo10'), lambda p: project(c, p) * S, lambda p: -1 / (p @ R3.T[:, 2] - c[5]), H * S, W * S)
    chroma = np.ptp(big.astype(int), axis=2) > 60; m = cv2.morphologyEx(chroma.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7))) > 0; r = kind == 2
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((15, 15))) > 0
    print(f"| m10 (after R' F') | Calvin | pop-out only | in perspective, 12 stickers, 6 of them standing out | {dice(m, r):.3f} | {iou(m, r):.3f} | stickers {parts(m)} / {parts(r)}")
    cv2.imwrite(os.path.join(OUT, 'layover-m10.png'), sheet(big, pic, r))
