"""Lays the app's FINAL meshes of the big Squares over their photos. First bigsq.py, ghost5.py, machine.py, egg.py (cameras) and
bigsq.gen.ts (meshes).   python tools/shapemods/bigsq_layover.py [shot...]  -> fit-out/bigsq/layover-*.png
Scores: Dice of the stickers against the plastic ('stickers' and 'lines'), of each colour, or for the egg of its grooves and outline.
The camera of a photo may move a little to its best place, for the right and for the wrong model alike."""
import json, sys; sys.path.insert(0, 'tools/shapemods')
import numpy as np, cv2
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation as Rot
from trace import pose_from
IN = 'dev-assets/bigsq/'; OUT = 'fit-out/bigsq/'
fit = lambda n: json.load(open(OUT + n + '.json'))
def ge(name, k): p = fit(name)['photos'][k]; return p['cam']
quarter = lambda cam, k: np.r_[(Rot.from_rotvec(cam[:3]) * Rot.from_euler('y', 90 * k, degrees=True)).as_rotvec(), cam[3:]]
under = lambda cam: np.r_[(Rot.from_rotvec(cam[:3]) * Rot.from_matrix([[0, 0, 1], [0, -1, 0], [1, 0, 0]])).as_rotvec(), cam[3:]]  # yellow on top, blue to the right
# Photos and frames without a fit of their own: the part of the picture, and marked points with where they lie on the cube.
FRAMES = {
    'dino-front': ((0, 0, 740, 455), [((348, 72), (-1, 1, -1)), ((176, 230), (-1, 1, 1)), ((550, 194), (1, 1, -1)), ((385, 362), (1, 1, 1)), ((189, 368), (-1, -1, 1)), ((530, 357), (1, -1, -1))]),
    'dino-top': ((741, 0, 1480, 385), [((945, 62), (-1, 1, -1)), ((1262, 54), (1, 1, -1)), ((1302, 300), (1, 1, 1)), ((953, 326), (-1, 1, 1)), ((960, 388), (-1, .262, 1)), ((1274, 372), (1, .262, 1))]),
    'eight-yellow': ((0, 0, 800, 800), [((418, 510), (-1, -1, 1)), ((47, 240), (1, -1, 1)), ((748, 222), (-1, -1, -1)), ((393, 22), (1, -1, -1)), ((420, 775), (-1, 1, 1)), ((130, 535), (1, 1, 1)), ((695, 510), (-1, 1, -1))]),
    'machine-top': ((0, 0, 1089, 818), [((268, 302), (-1, 1, -1)), ((1018, 298), (1, 1, -1)), ((535, 302), (-.268, 1, -1)), ((733, 300), (.268, 1, -1)), ((203, 483), (-1, 1, -.268)), ((158, 635), (-1, 1, .268)), ((985, 478), (1, 1, -.268)), ((950, 640), (1, 1, .268)), ((1023, 722), (1, .17, -.268))]),
}
def marked(shot):
    (x0, y0, x1, y1), m = FRAMES[shot]; cam, e = pose_from([(x - x0, y - y0) for (x, y), _ in m], [p for _, p in m], (x1 - x0, y1 - y0), 900 if shot == 'eight-yellow' else 1500); print(shot, 'marks off by %.1f px' % e); return cam
# Shot: mesh, photo, camera (some photos show other sides than the model's frame, which is turned for them).
SHOTS = {
    'eight-new': ('ge-square-8-3-layers', 'photos/sq8/11.jpg', lambda: ge('eight2', 0)),
    'eight-yellow': ('ge-square-8-3-layers', 'photos/sq8/13.jpg', lambda: marked('eight-yellow')),
    'five-white': ('ge-square-5-5-layers', 'photos/five/02.jpg', lambda: ge('five', 0)),
    'five-yellow': ('ge-square-5-5-layers', 'photos/five/03.jpg', lambda: under(ge('five', 1))),
    'plus-red': ('ge-square-5-plus', 'photos/sq5/01.jpg', lambda: quarter(ge('plus', 0), -1)),
    'plus-green': ('ge-square-5-plus', 'photos/sq5/03.jpg', lambda: ge('plus', 1)),
    'ghost-0': ('ge-ghost-square-5-plus', 'photos/ghost/00.jpg', lambda: ge('ghost', 0)),
    'ghost-1': ('ge-ghost-square-5-plus', 'photos/ghost/01.jpg', lambda: ge('ghost', 1)),
    'ghost-2': ('ge-ghost-square-5-plus', 'photos/ghost/02.jpg', lambda: ge('ghost', 2)),
    'machine': ('ji-sq1-time-machine', 'video/tm1682.png', lambda: fit('machine')['cam']),
    'machine-top': ('ji-sq1-time-machine', 'video/tm082.png', lambda: marked('machine-top')),
    'dino-front': ('aj-dino-square-1', 'dino/b.jpg', lambda: marked('dino-front')),
    'dino-top': ('aj-dino-square-1', 'dino/c.jpg', lambda: marked('dino-top')),
    'egg': ('ji-ghost-square-golden-egg', 'photos/egg/00.jpg', lambda: fit('egg')['cam']),
}
dice = lambda a, b: 2 * (a & b).sum() / max(1, a.sum() + b.sum())
def tris(mesh):
    P, C, N = [], [], []
    for num, b in enumerate(mesh):
        q = np.array(b['p'], np.float32).reshape(-1, 3); T = np.array(b['i'], int).reshape(-1, 3); c = np.array(b['c'], int)[T[:, 0]]
        # Without the rims of the stickers, which are a hundredth high.
        t = q[T]; e = np.linalg.norm(t - np.roll(t, 1, 1), axis=2).max(1); a = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1); n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) / np.maximum(a, 1e-12)[:, None]
        rim = (c >= 0) & (np.ptp(t, axis=1).max(1) > 0) & (abs(np.abs(t).max(2) - np.abs(t).max(2)[:, :1]).max(1) > .005); T, c = T[~rim], c[~rim]; P.append(q[T]); C.append(c); N.append(np.full(len(T), num))
    return np.concatenate(P), np.concatenate(C), np.concatenate(N)
def draw(M, cam, size, k=2):
    """Paint and piece at every pixel (-2, -1 beside the puzzle): triangles back to front, front sides only, and the stickers last:
    on a body without hollows no plastic lies over them, and long thin triangles have no clear order."""
    P, C, N = M; w, h = size; R = Rot.from_rotvec(cam[:3]).as_matrix(); q = P @ R.T + np.array(cam[3:6]); z = q[..., 2]
    xy = np.stack([q[..., 0] / z * cam[6] + w / 2, q[..., 1] / z * cam[6] + h / 2], -1); a = xy[:, 1] - xy[:, 0]; b = xy[:, 2] - xy[:, 0]; on = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0] < 0
    i = np.where(on)[0]; i = i[np.lexsort((-z[i].mean(1), C[i] >= 0))]; S = 4; buf = np.zeros((h * k, w * k), np.float32); pts = np.round(((xy[i] + .5) * k - .5) * 2 ** S).astype(np.int32)
    for n, t in enumerate(pts): cv2.fillConvexPoly(buf, t, float(n + 1), cv2.LINE_8, S)
    b = buf[k // 2::k, k // 2::k].astype(int); out = np.where(b > 0, C[i][b - 1], -2); who = np.where(b > 0, N[i][b - 1], -1); return out, who
def dark_of(im, name):
    a = im.astype(float); hi = a.max(2); return hi < (112 if name.startswith('ghost') else 95 if name == 'eight-yellow' else 78 if name.startswith('machine') else 72)
def measure(name, im, dark, region, col, who):
    on = (who >= 0) & region
    if name == 'egg':
        S = np.ptp(np.where((who >= 0).any(0))[0]); r = 7; e = np.zeros(who.shape, bool); e[1:] |= who[1:] != who[:-1]; e[:, 1:] |= who[:, 1:] != who[:, :-1]; inner = cv2.erode((who >= 0).astype(np.uint8), np.ones((25, 25))) > 0
        disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2); near = lambda m: cv2.dilate(m.astype(np.uint8), disc) > 0; e &= inner; d = MARKS & inner
        return dict(outline=dice(who >= 0, EGG), grooves=(d & near(e)).sum() / d.sum())
    if name.startswith('dino'):
        pal = np.array([(100, 235, 60), (225, 140, 25), (55, 225, 235), (65, 160, 250)], float); f = cv2.GaussianBlur(im, (0, 0), 1.2).astype(float); f /= np.linalg.norm(f, axis=2)[..., None] + 1; k = np.argmax(f @ (pal / np.linalg.norm(pal, axis=1)[:, None]).T, 2); shown = np.where(col >= 6, (col - 6) % 4, -1)
        each = [dice((shown == i) & on, (k == i) & ~dark & on) for i in range(4) if ((shown == i) & on).sum() > .02 * on.sum()]; return dict(colours=np.mean(each), stickers=dice((col >= 0) & on, ~dark & on))
    s, t = (col >= 0) & on, ~dark & on; return dict(stickers=dice(s, t), lines=dice(~(col >= 0) & on, dark & on))
def best(name, M, cam, im, dark, region):
    """The camera moved to where the stickers fit best."""
    size = (im.shape[1], im.shape[0]); x0 = np.array(cam, float); step = np.array([.006, .006, .006, .006, .006, .05, 0])
    f = lambda u: -np.mean(list(measure(name, im, dark, region, *draw(M, x0 + u * step, size, 1)).values()))
    r = minimize(f, np.zeros(7), method='Powell', options=dict(maxfev=90, xtol=.1, ftol=1e-4)); return x0 + r.x * step
if __name__ == '__main__':
    old = {}
    for shot in sys.argv[1:] or SHOTS:
        id_, file, cam = SHOTS[shot]; J = json.load(open(f'{OUT}mesh-{id_}.json')); im = cv2.imread(IN + file); cam = np.array(cam(), float); pal = [tuple(int(c[k:k + 2], 16) for k in (5, 3, 1)) for c in J['palette']]
        if shot == 'machine': im = im[:818, :1089]
        if shot in FRAMES: x0, y0, x1, y1 = FRAMES[shot][0]; im = im[y0:y1, x0:x1]
        h, w = im.shape[:2]
        if shot == 'egg':
            hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); EGG = cv2.morphologyEx(((hsv[..., 1] > 70) & (hsv[..., 0] < 35)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0
            from egg import M as marks
            MARKS = np.zeros((h, w), np.uint8)
            for k, v in marks.items(): cv2.polylines(MARKS, [np.array([((x + 150) / 1.6, y / 1.6) for x, y in v]).round().astype(np.int32)], False, 1, 1)
            MARKS = MARKS > 0; R = Rot.from_rotvec(cam[:3]).as_matrix(); cam[3:6] += R @ (-np.array(J['centre']))
        dark = dark_of(im, shot); region = np.ones((h, w), bool)
        if shot == 'machine': region[int(.86 * h):] = False; region[:, :int(.05 * w)] = False  # fingers
        if shot == 'dino-top': region[330:] = False
        res = {}
        for kind in ('right', 'wrong'):
            M = tris(J[kind]); c = best(shot, M, cam, im, dark, region); col, who = draw(M, c, (w, h)); res[kind] = {k: round(float(v), 3) for k, v in measure(shot, im, dark, region, col, who).items()}
            if kind == 'right': keep = col, who
        print(f'{shot:12}', res, flush=True); json.dump(res, open(f'{OUT}score-{shot}.json', 'w')); col, who = keep
        tint = np.full((h, w, 3), 255, np.uint8); tint[who >= 0] = (27, 24, 23)
        for i, c in enumerate(pal): tint[col == i] = c
        if shot == 'egg': tint[who >= 0] = pal[0]
        key = np.where(who < 0, -9, who * 40 + col); e = np.zeros((h, w), bool); e[1:] |= key[1:] != key[:-1]; e[:, 1:] |= key[:, 1:] != key[:, :-1]; o = im.copy(); o[e] = (255, 0, 255)
        if shot == 'egg': tint[e] = (0, 0, 0)
        cv2.imwrite(f'{OUT}layover-{shot}.png', np.hstack([im, tint, cv2.addWeighted(im, .5, tint, .5, 0), o]))
