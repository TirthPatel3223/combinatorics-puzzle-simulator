"""Lays the app's FINAL meshes of Kanyon's 2x2 Constrained and Bandaged Circle over their photos, in the state each photo shows.
First kanyon2.py (cameras) and kanyon2.gen.ts (meshes).   python tools/shapemods/kanyon2_layover.py  -> fit-out/kanyon2/layover-*.png
Scores: Dice of every colour's area, and of the lines between pieces with the photo's dark lines; `wrong` has cuts turned by 4 degrees, and layers and circle off by 0.05."""
import json, sys
import numpy as np, cv2
sys.path.insert(0, 'tools/shapemods')
from kanyon2 import PHOTOS, mid, project
IN = 'dev-assets/kanyon2/photos/'; OUT = 'fit-out/kanyon2/'
# Mesh, group of the camera fit, file, and the colour of each face in that photo (R G B): green blue top white red orange.
SHOTS = {
    'con-1': ('constrained', 'constrained', 'con-1.png', [(85, 165, 120), None, (255, 228, 110), None, (205, 45, 45), None]),
    'con-3': ('constrained', 'constrained', 'con-3.png', [(0, 150, 62), None, (225, 215, 5), None, None, (205, 88, 5)]),
    'cir-black': ('circle', 'circle', 'cir-black.png', [None, (90, 165, 220), (40, 40, 42), None, (195, 50, 45), None]),
    'cir-white-big': ('half', 'circle', 'cir-white-big.jpg', [None, (30, 150, 230), (15, 15, 17), (215, 222, 222), (195, 5, 8), None]),
    'video-105': ('step', 'circle', 'video-sheet.jpg', [None, None, (45, 43, 42), (240, 240, 232), (160, 30, 28), None]),
}
dice = lambda a, b: 2 * (a & b).sum() / max(1, a.sum() + b.sum())

def draw(mesh, cam, size, ctr, k=2):
    """Which face's colour, and which piece, shows at each pixel; -2 beside the puzzle."""
    W, H = size[0] * k, size[1] * k; Z = np.zeros((H, W)); im = np.full((H, W), -2, np.int16); who = np.full((H, W), -1, np.int16)
    from scipy.spatial.transform import Rotation as Rot
    R = Rot.from_rotvec(cam[1:4])
    for num, b in enumerate(mesh):
        q = np.array(b['p'], float).reshape(-1, 3); T = np.array(b['i'], int).reshape(-1, 3); c = np.array(b['c'], int)[T[:, 0]]
        z = 1 / (R.apply(q) + cam[4:7])[:, 2]; P = ((project(cam, q, ctr) + .5) * k - .5)[T]
        area = (P[:, 1, 0] - P[:, 0, 0]) * (P[:, 2, 1] - P[:, 0, 1]) - (P[:, 1, 1] - P[:, 0, 1]) * (P[:, 2, 0] - P[:, 0, 0])
        for (A, B, C), d3, v in zip(P[abs(area) > 1e-9], z[T[abs(area) > 1e-9]], c[abs(area) > 1e-9]):
            x0, x1 = max(int(np.ceil(min(A[0], B[0], C[0]))), 0), min(int(max(A[0], B[0], C[0])), W - 1); y0, y1 = max(int(np.ceil(min(A[1], B[1], C[1]))), 0), min(int(max(A[1], B[1], C[1])), H - 1)
            if x0 > x1 or y0 > y1: continue
            dd = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); x, y = np.arange(x0, x1 + 1) - A[0], (np.arange(y0, y1 + 1) - A[1])[:, None]
            m = (x * (C[1] - A[1]) - y * (C[0] - A[0])) / dd; n = (y * (B[0] - A[0]) - x * (B[1] - A[1])) / dd; d = d3[0] + m * (d3[1] - d3[0]) + n * (d3[2] - d3[0]); V = Z[y0:y1 + 1, x0:x1 + 1]
            ok = (m >= -1e-6) & (n >= -1e-6) & (m + n <= 1 + 1e-6) & (d > V); V[ok] = d[ok]; im[y0:y1 + 1, x0:x1 + 1][ok] = v; who[y0:y1 + 1, x0:x1 + 1][ok] = num
    return im[k // 2::k, k // 2::k], who[k // 2::k, k // 2::k]

def grooves(who, im, where):
    """Dice of the lines between pieces with the photo's dark lines, inside `where`, each within 1.2% of the puzzle's width."""
    solid = (who >= 0).astype(np.uint8); S = np.ptp(np.where(solid.any(0))[0]); r = max(2, round(.012 * S)); disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2)
    inner = cv2.erode(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4 * r + 1,) * 2)) > 0
    e = np.zeros(who.shape, bool); e[1:] |= who[1:] != who[:-1]; e[:, 1:] |= who[:, 1:] != who[:, :-1]; inner &= where
    # Textured plastic glitters: smooth it away before looking for lines.
    f = cv2.GaussianBlur(im, (0, 0), max(1, .006 * S)); H = np.max([cv2.morphologyEx(c, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3 * r + 1,) * 2)) for c in cv2.split(f)], 0).astype(float)
    top = np.sort(H[inner]); d = (H > top[int(len(top) * .91)]).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(d); d = np.isin(lab, 1 + np.where(st[1:, 4] > 6 * r * r)[0])
    near = lambda m: cv2.dilate(m.astype(np.uint8), disc) > 0; e &= inner; d &= inner; a, b = (e & near(d)).sum() / max(1, e.sum()), (d & near(e)).sum() / max(1, d.sum())
    return 2 * a * b / max(1e-9, a + b)

fit = json.load(open(OUT + 'fit.json')); NAMES = 'green blue top white red orange'.split(); out = {}
for shot in sys.argv[1:] or SHOTS:
    mesh, group, file, colours = SHOTS[shot]; M = json.load(open(f'{OUT}mesh-{mesh}.json')); s = PHOTOS[shot]; im = cv2.imread(IN + file); h, w = im.shape[:2]; cam = np.array(fit[group]['cams'][shot]); ok = np.ones((h, w), bool)
    x0, y0, x1, y1 = s.get('crop', (0, 0, w, h)); ok[:] = False; ok[y0:y1, x0:x1] = True
    pal = np.array([c or (-999,) * 3 for c in colours], float)[:, ::-1]; f = cv2.GaussianBlur(im, (0, 0), max(1, w / 500)).astype(float)
    # Colours by their direction as much as by their brightness: the sides lie in different light.
    dist = np.linalg.norm(f[:, :, None] - pal, axis=3); near = np.argmin(dist, 2); res = {}
    for name in ('right', 'wrong'):
        c, who = draw(M[name], cam, (w, h), mid(s)); on = ok & (c > -2)
        each = {NAMES[i]: round(float(dice((c == i) & on, (near == i) & on)), 3) for i in range(6) if colours[i] and ((c == i) & on).sum() > .008 * on.sum()}
        res[name] = dict(colours=round(float(np.mean(list(each.values()))), 3), each=each, lines=round(float(grooves(np.where(c > -2, who, -1), im, ok)), 3))
        if name == 'right': keep = c, who
    out[shot] = res; print(f"{shot:14} colours {res['right']['colours']:.3f} (wrong {res['wrong']['colours']:.3f})  lines {res['right']['lines']:.3f} (wrong {res['wrong']['lines']:.3f})  {res['right']['each']}", flush=True)
    c, who = keep; tint = np.full((h, w, 3), 255, np.uint8)
    for i, v in enumerate([(14, 159, 72), (35, 145, 220), (246, 220, 18) if mesh == 'constrained' else (31, 32, 35), (243, 244, 246), (203, 36, 43), (232, 101, 15)]): tint[c == i] = v[::-1]
    lines = np.zeros((h, w), bool); key = np.where(c == -2, -9, who * 10 + c); lines[1:] |= key[1:] != key[:-1]; lines[:, 1:] |= key[:, 1:] != key[:, :-1]
    tint[lines] = (120, 120, 120); o = im.copy(); o[cv2.dilate(lines.astype(np.uint8), np.ones((2, 2))) > 0 if w > 1000 and 'crop' not in s else lines] = (255, 0, 255)
    row = np.hstack([p[y0:y1, x0:x1] for p in (im, tint, cv2.addWeighted(im, .5, tint, .5, 0), o)]); cv2.imwrite(f'{OUT}layover-{shot}.png', cv2.resize(row, (2000, int(2000 * row.shape[0] / row.shape[1])), interpolation=cv2.INTER_AREA if row.shape[1] > 2000 else cv2.INTER_CUBIC))
json.dump(out, open(OUT + 'score.json', 'w'), indent=1)
