"""Measure the Petaminx's four cut depths from face photos.

A neighbour's cut at depth c (the plane n·x = c) crosses a face as a straight line (1 - c)/sin(116.57°) in
from their shared edge, the whole way across. So once a face is flattened onto the canonical pentagon,
its five edges each have four grooves parallel to them, and their offsets give the depths.

Two steps per photo:

 1. the outline: each of the face's five edges is found where the white (or gray) face meets a saturated
    neighbour, a line is fitted to it, and the lines' crossings are the corners (the hand picks in
    faces.py only say where to look). This fixes the perspective and the face's size, which the grooves
    alone cannot (a bigger outline with deeper offsets puts the same lines on the photo);
 2. the grooves: the mean darkness (black-hat of the grey image) along a chord at offset h from an edge,
    for h across the rows. It has four peaks; their places are read for each edge on its own.

    python -I tools/petaminx/fitlines.py            # all photos; writes fit-out/petaminx/lines.json
"""

import json
import os
import sys

import cv2
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.signal import find_peaks

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import faces  # noqa: E402

SIN_D = np.sin(np.arccos(-1 / np.sqrt(5)))  # sine of the dodecahedron's dihedral angle
PENT = faces.PENT


def chords(h, only_edge=None):
    """End points of the chords at offsets h from each edge (edge, offset number), canonical coordinates."""
    edges = [(PENT[i], PENT[(i + 1) % 5]) for i in range(5)]
    normals = []
    for a, b in edges:
        t = (b - a) / np.linalg.norm(b - a)
        n = np.array([-t[1], t[0]])
        if n @ (-a) < 0:  # toward the centre
            n = -n
        normals.append((n, n @ a))
    out = []
    for i, (n, d) in enumerate(normals):
        if only_edge is not None and i != only_edge:
            continue
        for k, offset in enumerate(h):
            level = d + offset
            pts = []
            for j, (a, b) in enumerate(edges):
                da, db = n @ a - level, n @ b - level
                if j != i and da * db < 0:
                    pts.append(a + (b - a) * da / (da - db))
            out.append((pts[0], pts[1], k))
    return out


def bilinear(img, pts):
    return map_coordinates(img, [pts[:, 1], pts[:, 0]], order=1, mode='nearest')


def refine_corners(im, rough):
    """Fit a line to each edge of the face at its saturation boundary; return the five crossings."""
    sat = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2HSV)[..., 1].astype(np.float32), (0, 0), 1.0)
    face_px = np.linalg.norm(rough[2] - rough[3])
    centre = rough.mean(axis=0)
    w = face_px * 0.04
    s = np.arange(-w, w, 0.5)
    lines = []
    for i in range(5):
        a, b = rough[i], rough[(i + 1) % 5]
        t = (b - a) / np.linalg.norm(b - a)
        n = np.array([-t[1], t[0]])
        if n @ (a - centre) < 0:  # outward
            n = -n
        found = []
        for u in np.linspace(0.06, 0.94, 80):
            p = a + (b - a) * u
            v = bilinear(sat, p + n * s[:, None])
            g = np.gradient(v)
            # the first strong rise in saturation going out: the face's own edge
            strong, _ = find_peaks(g, height=max(4.0, 0.45 * g.max()))
            if len(strong):
                found.append(p + n * s[strong[0]])
        found = np.array(found, np.float32)
        vx, vy, x0, y0 = cv2.fitLine(found, cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
        lines.append((np.array([x0, y0], float), np.array([vx, vy], float), found))
    corners = []
    for i in range(5):
        (p, d, _), (q, e, _) = lines[i - 1], lines[i]
        t = np.linalg.solve(np.c_[d, -e], q - p)[0]
        corners.append(p + d * t)
    spread = [float(np.median(np.abs((f - p) @ np.array([-d[1], d[0]])))) for p, d, f in lines]
    return np.array(corners), spread


def groove_map(im, face_px):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    k = max(5, int(face_px / 45) | 1)
    return cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))).astype(np.float32)


def fit_photo(name):
    im = faces.load(name)
    rough = np.array(faces.PHOTO_SET[name]['corners'], float)
    corners, spread = refine_corners(im, rough)
    H = faces.homography(corners)
    face_px = np.linalg.norm(corners[2] - corners[3])
    raw = groove_map(im, face_px)
    mask = np.zeros(raw.shape, np.uint8)
    cv2.fillPoly(mask, [np.round(corners).astype(np.int32)], 1)
    raw = np.clip(raw / np.percentile(raw[mask > 0], 92), 0, 1)
    resp = cv2.GaussianBlur(raw, (0, 0), max(0.7, face_px / 300))
    hs = np.arange(0.06, 0.49, 0.001)

    def profile(edge):
        out = []
        for h in hs:
            (a, b, _), = chords([h], edge)
            p = np.c_[a + (b - a) * np.linspace(0.02, 0.98, 300)[:, None], np.ones(300)] @ H.T
            out.append(bilinear(resp, p[:, :2] / p[:, 2:3]).mean())
        return np.array(out)

    per_edge = []
    for edge in range(5):
        v = profile(edge)
        peaks, info = find_peaks(v, prominence=0.03, distance=40)
        top = np.sort(peaks[np.argsort(info['prominences'])[::-1][:4]])
        offs = []
        for i in top:  # parabolic sub-step
            y0, y1, y2 = v[i - 1], v[i], v[i + 1]
            offs.append(hs[i] + 0.001 * 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2))
        per_edge.append(offs)
    good = np.array([o for o in per_edge if len(o) == 4])
    h = np.median(good, axis=0)
    cuts = 1 - h * SIN_D

    vis = im.copy()
    colours = [(0, 0, 255), (0, 140, 255), (0, 170, 0), (255, 0, 255)]
    for a, b, k in chords(h):
        p = cv2.perspectiveTransform(np.array([[a, b]], np.float32), H.astype(np.float32))[0]
        cv2.line(vis, tuple(np.round(p[0]).astype(int)), tuple(np.round(p[1]).astype(int)), colours[k], 1, cv2.LINE_AA)
    cv2.imwrite(os.path.join(faces.OUT, f'lines_{name}.png'), faces.rectify(vis, H))
    print(f'{name}: outline spread px {np.round(spread, 2).tolist()}, corners moved up to '
          f'{np.abs(corners - rough).max():.1f} px of a {face_px:.0f} px side')
    for edge, o in enumerate(per_edge):
        print(f'   edge {edge} offsets', np.round(o, 3).tolist())
    print(f'   cuts {np.round(cuts, 4).tolist()}  sd over edges {np.round(good.std(axis=0) * SIN_D, 4).tolist()}', flush=True)
    return dict(cuts=cuts.tolist(), offsets=h.tolist(), H=H.tolist(), corners=corners.tolist())


if __name__ == '__main__':
    os.makedirs(faces.OUT, exist_ok=True)
    names = sys.argv[1:] or list(faces.PHOTO_SET)
    path = os.path.join(faces.OUT, 'lines.json')
    out = json.load(open(path)) if os.path.exists(path) else {}
    for name in names:
        out[name] = fit_photo(name)
        json.dump(out, open(path, 'w'))
