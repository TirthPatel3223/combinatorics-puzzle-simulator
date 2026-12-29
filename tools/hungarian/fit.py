"""Fits a camera to each photo from the 38 ball centres, and checks the spacing of the two rings.

    python tools/hungarian/fit.py

Units are the radius of a ring of ball centres; the ball centres lie in the plane z = 0, x to the right, y up on the face.
Writes fit-out/hungarian-rings/cameras.json and a check picture per photo.
"""
import json
import os

import cv2
import numpy as np
from scipy.optimize import least_squares

from picks import PHOTOS, PICKS, PLACES

OUT = 'fit-out/hungarian-rings'
STEP = np.pi / 10  # 18 degrees from one place to the next, 20 on a ring


def place(name, gap):
    """Where a place is when the two middles are `gap` radii apart (the crossings stay at 45 degrees)."""
    ring, k = name[0], int(name[1:])
    if ring == 'L':
        a = np.pi / 4 + k * STEP
        return np.array([-gap / 2 + np.cos(a), np.sin(a), 0.0])
    a = 3 * np.pi / 4 - k * STEP
    return np.array([gap / 2 + np.cos(a), np.sin(a), 0.0])


def settle(img, pick, radius):
    """Moves a pick to the middle of the blob of its own colour."""
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(float)
    h, w = lab.shape[:2]
    at = np.array(pick, float)
    x0, y0 = at.astype(int)
    half = max(2, int(radius * 0.4))
    own = np.median(lab[max(0, y0 - half):y0 + half + 1, max(0, x0 - half):x0 + half + 1].reshape(-1, 3), axis=0)
    yy, xx = np.mgrid[0:h, 0:w]
    for _ in range(12):
        near = (xx - at[0]) ** 2 + (yy - at[1]) ** 2 <= (radius * 1.05) ** 2
        same = near & (np.linalg.norm((lab - own) * [0.45, 1, 1], axis=2) < 34)
        if same.sum() < 20:
            break
        new = np.array([xx[same].mean(), yy[same].mean()])
        if np.linalg.norm(new - at) < 0.05:
            break
        at = new
    # A blob that ran off belongs to a neighbour.
    return at if np.linalg.norm(at - pick) < radius * 0.6 else np.array(pick, float)


def project(params, points, size):
    rvec, tvec, f = params[:3], params[3:6], params[6]
    k = np.array([[f, 0, size[0] / 2], [0, f, size[1] / 2], [0, 0, 1.0]])
    return cv2.projectPoints(points, rvec, tvec, k, None)[0].reshape(-1, 2)


def fit(picks, size, free_gap, face_on):
    target = np.array([picks[p] for p in PLACES])
    f0 = size[0] * (30 if face_on else 3)
    # A start: a homography, read as a camera of focal length f0.
    obj = np.array([place(p, np.sqrt(2)) for p in PLACES])
    k = np.array([[f0, 0, size[0] / 2], [0, f0, size[1] / 2], [0, 0, 1.0]])
    _, rvecs, tvecs, _ = cv2.solvePnPGeneric(obj, target, k, None, flags=cv2.SOLVEPNP_IPPE)

    def residual(x):
        gap = x[7] if free_gap else np.sqrt(2)
        pts = np.array([place(p, gap) for p in PLACES])
        r = (project(x[:7], pts, size) - target).ravel()
        # The photo from above says next to nothing about the focal length.
        return np.append(r, (x[6] - f0) / f0 * (200 if face_on else 0.01))

    # A plane seen nearly head on may be tilted either way: both are tried.
    sol = min((least_squares(residual, [*r.ravel(), *t.ravel(), f0, np.sqrt(2)], loss='soft_l1', f_scale=3, x_scale=[0.1, 0.1, 0.1, 0.1, 0.1, 1, 100, 0.01])
               for r, t in zip(rvecs, tvecs)), key=lambda s: s.cost)
    res = sol.fun[:-1].reshape(-1, 2)
    return sol.x, float(np.sqrt((res ** 2).sum(1).mean()))


def main():
    os.makedirs(OUT, exist_ok=True)
    cameras = {}
    for photo, picks in PICKS.items():
        img = cv2.imread(f'{PHOTOS}/{photo}')
        size = (img.shape[1], img.shape[0])
        face_on = photo.startswith('museum')
        xs = np.array([picks[p][0] for p in PLACES])
        radius = (xs.max() - xs.min()) * 0.148 / 3.4
        settled = {p: settle(img, picks[p], radius) for p in PLACES}
        _, rms_fixed = fit(settled, size, False, face_on)
        free, rms_free = fit(settled, size, True, face_on)
        x, _ = fit(settled, size, False, face_on)
        spacing = np.linalg.norm(project(x[:7], np.array([[0, 0, 0.0], [0.1, 0, 0]]), size)[1] - project(x[:7], np.array([[0, 0, 0.0]]), size)[0]) * 10
        tilt = np.degrees(np.arccos(abs(cv2.Rodrigues(x[:3])[0][2, 2])))
        print(f'{photo}: rms {rms_fixed:.2f} px (R = {spacing:.0f} px), gap free {free[7]:.4f} (sqrt 2 = 1.4142) rms {rms_free:.2f}; '
              f'camera {np.linalg.norm(x[3:6]):.1f} R away, {tilt:.1f} degrees off face on')
        cameras[photo] = {'rvec': list(x[:3]), 'tvec': list(x[3:6]), 'f': x[6], 'size': size, 'rms': rms_fixed}
        for p in PLACES:
            cv2.drawMarker(img, tuple(int(v) for v in settled[p]), (0, 255, 0), cv2.MARKER_CROSS, 8, 1)
            q = project(x[:7], place(p, np.sqrt(2))[None], size)[0]
            cv2.circle(img, tuple(int(v) for v in q), max(2, int(radius * 0.2)), (255, 0, 255), 1)
        cv2.imwrite(f'{OUT}/fit-{photo.split(".")[0]}.png', img)
    with open(f'{OUT}/cameras.json', 'w') as out:
        json.dump(cameras, out, indent=1)


if __name__ == '__main__':
    main()
