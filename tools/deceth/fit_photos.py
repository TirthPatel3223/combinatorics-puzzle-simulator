"""
Fit the DeCETH face pattern to real photos.

    python -I tools/deceth/fit_photos.py PHOTO_DIR OUT_DIR

For every photo listed in `photos.json` (file name and the rough pixel corners of one face), fits
the face's homography plus the sticker margin and corner radius by maximising the overlap (Dice)
between the predicted stickers and the photo's sticker pixels, then repeats for several cut depths
`s`. A cut is the plane e.x = s (e = the edge midpoint, cube half-width 1), so on a face the cuts
are the lines x, y = ±(1 - s) and x ± y = ±s. Writes `fit.json` (used by `layover.py`) and one
rectified image per photo into OUT_DIR. The photos themselves are not part of the repository.
"""
import json
import pathlib
import sys

import cv2
import numpy as np

SIZE = 600  # rectified face, pixels
SUPER = 2  # supersampling of the predicted mask
DEPTHS = (0.44, 0.47, 0.49, 0.5, 0.51, 0.53, 0.56)


def clip(poly, a, b, c):
    """Part of a convex polygon with a*x + b*y <= c."""
    out = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        dp, dq = a * p[0] + b * p[1] - c, a * q[0] + b * q[1] - c
        if dp <= 1e-12:
            out.append(p)
        if (dp < -1e-12 and dq > 1e-12) or (dp > 1e-12 and dq < -1e-12):
            t = dp / (dp - dq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def area(poly):
    x, y = np.array(poly).T
    return 0.5 * float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


def face_cells(s):
    a = 1 - s
    lines = [(1, 0, a), (1, 0, -a), (0, 1, a), (0, 1, -a), (1, 1, s), (1, 1, -s), (1, -1, s), (1, -1, -s)]
    cells = [[(-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0)]]
    for la, lb, lc in lines:
        nxt = []
        for cell in cells:
            for part in (clip(cell, la, lb, lc), clip(cell, -la, -lb, -lc)):
                if len(part) >= 3 and area(part) > 1e-6:
                    nxt.append(part)
        cells = nxt
    return cells


def inset(poly, d):
    n = len(poly)
    out = poly
    for i in range(n):
        p, q = poly[i], poly[(i + 1) % n]
        ex, ey = q[0] - p[0], q[1] - p[1]
        length = np.hypot(ex, ey)
        if length < 1e-9:
            continue
        nx, ny = ey / length, -ex / length  # outward normal of a CCW edge
        out = clip(out, nx, ny, nx * p[0] + ny * p[1] - d)
        if len(out) < 3:
            return None
    return out


def predicted(cells, margin, radius):
    big = SIZE * SUPER
    img = np.zeros((big, big), np.uint8)
    scale = big / 2
    for cell in cells:
        core = inset(cell, margin + radius)
        if core is None:
            continue
        pts = np.array([((x + 1) * scale, (1 - y) * scale) for x, y in core])
        pts = np.round(pts * 16).astype(np.int32)
        cv2.fillPoly(img, [pts], 255, cv2.LINE_8, 4)
        thick = int(round(2 * radius * scale))
        if thick > 0:
            cv2.polylines(img, [pts], True, 255, thick, cv2.LINE_8, 4)
    return cv2.resize(img, (SIZE, SIZE), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def face_window():
    """Pixels compared: the face without its rounded-off corners and outermost rim."""
    yy, xx = (np.mgrid[0:SIZE, 0:SIZE] + 0.5) / (SIZE / 2) - 1
    r = 0.07
    dx, dy = np.maximum(np.abs(xx) - (1 - r), 0), np.maximum(np.abs(yy) - (1 - r), 0)
    return ((np.hypot(dx, dy) <= r) & (np.abs(xx) < 0.985) & (np.abs(yy) < 0.985)).astype(np.float32)


WINDOW = face_window()


def sticker_mask(photo, threshold):
    """Sticker pixels = anything much brighter than the black plastic."""
    value = cv2.cvtColor(photo, cv2.COLOR_BGR2HSV)[..., 2].astype(np.float32)
    return np.clip((value - threshold) / 30 + 0.5, 0, 1)


def homography(corners):
    # Face corners TL, TR, BR, BL -> the rectified square.
    dst = np.float32([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]])
    return cv2.getPerspectiveTransform(np.float32(corners).reshape(4, 2), dst)


def dice(mask, corners, pred):
    warped = cv2.warpPerspective(mask, homography(corners), (SIZE, SIZE), flags=cv2.INTER_LINEAR)
    a, b = warped * WINDOW, pred * WINDOW
    return float(2 * np.minimum(a, b).sum() / (a.sum() + b.sum() + 1e-9))


def fit(mask, corners, s, margin=0.04, radius=0.025):
    cells = face_cells(s)
    corners = np.array(corners, float).reshape(8)
    look = [margin, radius]
    pred = predicted(cells, *look)
    best = dice(mask, corners, pred)
    for step_px, step_look in ((8, 0.012), (4, 0.008), (2, 0.005), (1, 0.003), (0.5, 0.0015), (0.25, 0.0008)):
        moved = True
        while moved:
            moved = False
            for i in range(8):
                for sign in (1, -1):
                    trial = corners.copy()
                    trial[i] += sign * step_px
                    score = dice(mask, trial, pred)
                    if score > best + 1e-6:
                        corners, best, moved = trial, score, True
                        break
            for i in range(2):
                for sign in (1, -1):
                    trial = list(look)
                    trial[i] = max(0.0, trial[i] + sign * step_look)
                    p2 = predicted(cells, *trial)
                    score = dice(mask, corners, p2)
                    if score > best + 1e-6:
                        look, pred, best, moved = trial, p2, score, True
                        break
    return best, corners, look


def main():
    photo_dir, out_dir = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    out_dir.mkdir(parents=True, exist_ok=True)
    spec = json.loads(pathlib.Path(__file__).with_name('photos.json').read_text())
    results = []
    for entry in spec:
        photo = cv2.imread(str(photo_dir / entry['file']))
        if photo is None:
            print('missing', entry['file'])
            continue
        mask = sticker_mask(photo, entry['threshold'])
        # Corners are located once at the nominal depth, then every depth is refit from there.
        _, start, look = fit(mask, entry['corners'], 0.5)
        scores = {}
        for s in DEPTHS:
            scores[s] = fit(mask, start, s, *look)
        best_s = max(scores, key=lambda k: scores[k][0])
        score, corners, (margin, radius) = scores[0.5]
        print(f"{entry['file']:28s} Dice by depth: "
              + '  '.join(f'{s}:{v[0]:.3f}' for s, v in scores.items())
              + f'  | best s={best_s}  margin@0.5={margin:.4f} radius={radius:.4f}')
        rect = cv2.warpPerspective(photo, homography(corners), (SIZE, SIZE), flags=cv2.INTER_CUBIC)
        name = pathlib.Path(entry['file']).stem
        cv2.imwrite(str(out_dir / f'rect_{name}.png'), rect)
        results.append({'file': entry['file'], 'threshold': entry['threshold'], 'corners': corners.tolist(),
                        'margin': margin, 'radius': radius, 'dice': {str(k): v[0] for k, v in scores.items()}})
    (out_dir / 'fit.json').write_text(json.dumps(results, indent=1))


if __name__ == '__main__':
    main()
