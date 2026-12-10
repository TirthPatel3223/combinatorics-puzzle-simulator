"""Fit the ShuangFeiYan cut spheres (C_P, R_P, C_H, R_H) across clean studio corner views.

usage: python -I tools/shuangfeiyan/fit_cuts.py
Writes fit-out/shuangfeiyan/cuts.json.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage, optimize

sys.path.insert(0, str(Path(__file__).resolve().parent))
from camera import fit_camera
from common import OUT, PHOTOS, hex_axes, pent_axes, project, sphere_face_curve, surface_normal, visible

SOURCES = (
    ("cubein_01", "cubein/cubein_01.jpg", +1),
    ("cubein_04", "cubein/cubein_04.jpg", -1),
    ("cubein_05", "cubein/cubein_05.jpg", +1),
    ("cubein_06", "cubein/cubein_06.jpg", +1),
)


def groove_image(img: np.ndarray, sigma: float = 1.6) -> np.ndarray:
    v = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[:, :, 2].astype(np.float64)
    dark = np.clip((120.0 - v) / 80.0, 0.0, 1.0)
    dark -= 0.5 * cv2.GaussianBlur(dark, (0, 0), 9.0)
    return cv2.GaussianBlur(dark, (0, 0), sigma)


def score_view(pts: np.ndarray, cam: np.ndarray, groove: np.ndarray, size: tuple[int, int]) -> float:
    keep = visible(pts, surface_normal(pts), cam, 0.16)
    if not np.any(keep):
        return -1e9
    uv = project(pts[keep], cam, size)
    vals = ndimage.map_coordinates(groove, [uv[:, 1], uv[:, 0]], order=1, mode="constant")
    return float(np.mean(vals))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    p_pos = pent_axes()
    h_pos = hex_axes()
    # Mirror parity (-1) rotates +90 deg around Y (exchanges Td corner parities).
    ry90 = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float)
    p_neg = (ry90 @ p_pos.T).T
    h_neg = (ry90 @ h_pos.T).T

    # Initial cut parameters from joint search: [C_P, R_P, C_H, R_H]
    x = np.array([2.7121, 1.9656, 3.8959, 3.2466])
    pts_p0 = np.vstack([sphere_face_curve(p_pos, x[0], x[1]), sphere_face_curve(h_pos, x[2], x[3])])
    pts_n0 = np.vstack([sphere_face_curve(p_neg, x[0], x[1]), sphere_face_curve(h_neg, x[2], x[3])])

    cams = []
    for name, rel, par in SOURCES:
        img = cv2.imread(str(PHOTOS / rel))
        sz = (img.shape[1], img.shape[0])
        cam0, rms = fit_camera(img)
        g = groove_image(img, 1.6)
        pts_u = pts_p0 if par > 0 else pts_n0
        steps = np.array([0.02, 0.02, 0.02, 0.04, 0.04, cam0[5] * 0.02, cam0[6] * 0.02])
        rc = optimize.minimize(
            lambda z: -score_view(pts_u, cam0 + z * steps, g, sz),
            np.zeros(7),
            method="Powell",
            options={"xtol": 1e-4, "ftol": 1e-6, "maxiter": 40},
        )
        cam = cam0 + rc.x * steps
        cams.append((name, rel, par, img, cam, g, sz))
        print(f"{name:12s} hex_rms={rms:.2f} par={par:+d} cam_score={-rc.fun:.5f}")

    def obj(params: np.ndarray) -> float:
        cP, rP, cH, rH = params
        if rP < 0.4 or rH < 0.4 or cP - rP < 0.4 or cH - rH < 0.4:
            return 1e9
        pp = np.vstack([sphere_face_curve(p_pos, cP, rP), sphere_face_curve(h_pos, cH, rH)])
        pn = np.vstack([sphere_face_curve(p_neg, cP, rP), sphere_face_curve(h_neg, cH, rH)])
        return -sum(score_view(pp if par > 0 else pn, cam, g, sz) for _, _, par, _, cam, g, sz in cams) / len(cams)

    res = optimize.minimize(obj, x, method="Nelder-Mead", options={"maxiter": 300, "xatol": 1e-4})
    cP, rP, cH, rH = [float(v) for v in res.x]
    out = {
        "C_P": round(cP, 5),
        "R_P": round(rP, 5),
        "C_H": round(cH, 5),
        "R_H": round(rH, 5),
        "depth_P": round(cP - rP, 5),
        "depth_H": round(cH - rH, 5),
        "score": round(float(-res.fun), 5),
        "cameras": {name: {"rel": rel, "par": par, "cam": cam.tolist()} for name, rel, par, _, cam, _, _ in cams},
    }
    (OUT / "cuts.json").write_text(json.dumps(out, indent=2))
    print("Saved:", OUT / "cuts.json")
    print(json.dumps({k: out[k] for k in ("C_P", "R_P", "C_H", "R_H", "depth_P", "depth_H", "score")}, indent=2))
