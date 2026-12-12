"""
Trace the real piece outlines from a rectified photo.

Rectifies the photo at 2x (540 px per face circumradius), splits the stickers with a distance-transform watershed
and writes the per-piece contours (canonical face frame: face centre at the origin, circumradius 1, tip up, y up)
to fit-out/discrete-pyraminx/contours_<name>.json plus an overlay image.

  python -I tools/discrete-pyraminx/extract_contours.py zii04-green
"""
import json
import sys
import numpy as np
import cv2

OUT = 'fit-out/discrete-pyraminx'
PH = 'dev-assets/discrete-pyraminx/photos'
Z = 2
S = 270.0 * Z
O = 300.0 * Z
W = 600 * Z
PHOTOS = {
    'zii04-green': (f'{PH}/zii04.jpg', (38, 85)),
    'zii03-blue': (f'{PH}/zii03.jpg', (88, 125)),
}


def canon(p):
    return (O + S * p[0], O - S * p[1])


def main():
    name = sys.argv[1]
    photo, hue = PHOTOS[name]
    pts = np.load(f'{OUT}/best_{name}.npy')
    T, L, R, C = [tuple(p) for p in pts]
    H = cv2.getPerspectiveTransform(np.float32([T, L, R, C]),
        np.float32([canon((0, 1)), canon((-0.8660254, -0.5)), canon((0.8660254, -0.5)), canon((0, 0))]))
    img = cv2.imread(photo)
    rect = cv2.warpPerspective(img, H, (W, W), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255))
    hsv = cv2.cvtColor(rect, cv2.COLOR_BGR2HSV)
    tri = np.zeros((W, W), np.uint8)
    cv2.fillPoly(tri, [np.int32([canon((0, 1)), canon((0.8660254, -0.5)), canon((-0.8660254, -0.5))])], 1)
    loose = (cv2.inRange(hsv, (hue[0], 90, 95), (hue[1], 255, 255)) > 0) & (tri > 0)
    # the dark gaps are darker than the plastic next to them: a stricter brightness cut for the cores
    v = hsv[..., 2].astype(np.float32)
    ref = cv2.GaussianBlur(np.where(loose, v, 0), (0, 0), 30) / np.maximum(cv2.GaussianBlur(loose.astype(np.float32), (0, 0), 30), 1e-3)
    core = loose & (v > 0.9 * ref)
    core = cv2.erode(core.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
    dist = cv2.distanceTransform(core.astype(np.uint8), cv2.DIST_L2, 5)
    # markers: regional maxima of the distance transform at least 25 px high and 45 px apart
    peaks = (dist == cv2.dilate(dist, np.ones((45, 45), np.uint8))) & (dist > 14)
    n, mk = cv2.connectedComponents(peaks.astype(np.uint8))
    markers = np.where(mk > 0, mk + 1, 0).astype(np.int32)
    # a stricter 'dark' background marker: clearly dark or non-plastic pixels
    dark = (~loose) | (v < 0.55 * ref)
    markers[dark & (markers == 0)] = 1
    markers[(tri == 0)] = 1
    markers[peaks] = np.where(mk > 0, mk + 1, 0)[peaks]
    ws = cv2.watershed(cv2.cvtColor(cv2.GaussianBlur(rect, (0, 0), 1.2), cv2.COLOR_BGR2RGB)[..., ::-1].copy(), markers.copy())
    vis = rect.copy()
    out = []
    rng = np.random.RandomState(1)
    for k in range(2, n + 1):
        m = ((ws == k) & core.astype(bool) | (ws == k) & loose).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        if not cs:
            continue
        c = max(cs, key=cv2.contourArea)
        area = cv2.contourArea(c)
        if area < 400:
            continue
        col = rng.randint(60, 255, 3).tolist()
        cv2.drawContours(vis, [c], -1, col, 2)
        M = cv2.moments(c)
        cx, cy = M['m10'] / M['m00'], M['m01'] / M['m00']
        cv2.putText(vis, str(len(out)), (int(cx) - 8, int(cy) + 5), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
        pts2 = c[:, 0, :].astype(float)
        out.append({'id': len(out), 'area': area / S / S, 'centroid': [(cx - O) / S, (O - cy) / S],
                    'contour': [[(x - O) / S, (O - y) / S] for x, y in pts2[::2]]})
    json.dump(out, open(f'{OUT}/contours_{name}.json', 'w'))
    cv2.imwrite(f'{OUT}/contours_{name}.png', cv2.resize(vis[40 * Z:560 * Z, 60 * Z:540 * Z], None, fx=0.9, fy=0.9))
    print(len(out), "pieces; areas", [round(o["area"], 4) for o in out], "peaks", n - 1, "core px", int(core.sum()), "loose", int(loose.sum()))


main()
