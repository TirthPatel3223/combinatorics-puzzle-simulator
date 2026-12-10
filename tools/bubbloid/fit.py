"""Fit the geometry (S, t, e) and one homography per photo to the grooves of real photos.

Free geometry parameters, in units of one middle-edge width d:
  S  side of a corner's virtual cube (the box is (S+1) x S x (S+1))
  t  sphere centre moved in from the virtual cube's vertex along x, y and z
  e  extra plastic on every face outside the virtual cubes
Theory (see docs/bubbloid-5x5x4.md): S = 2(1+sqrt2), t = 0, e = 0. The fit starts away from it.

Method: take the model's cut-line points on a face, each written as (circle, angle); move them with the
parameters; project them into the photo; and ask each to sit in the middle of a groove (as far as
possible from any sticker).
"""
from __future__ import annotations

import cv2
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.optimize import least_squares

from model import Model, boundaries, spheres, S_CARL
from rectify import OUT, PHOTOS


# face name -> (normal axis, u axis, v axis); u runs right and v up in face coordinates
FACE_AXES = {"top": (1, 0, 2), "side": (2, 0, 1)}


def face_half(S, e, face="top"):
    """Half width and half height of a face: the box is (S+1) x S x (S+1) plus e all round."""
    box = ((S + 1) / 2 + e, S / 2 + e, (S + 1) / 2 + e)
    _, u, v = FACE_AXES[face]
    return box[u], box[v]


def circle_params(a, b, S, t, e, face):
    """Circle that sphere (a, b) draws on a face: centre in (u, v), radius."""
    n, u, v = FACE_AXES[face]
    h = S / 2 - t
    R2 = (S / 2 + 1 - t) ** 2 + 2 * t * t
    c = a + h * b
    plane = ((S + 1) / 2 + e, S / 2 + e, (S + 1) / 2 + e)[n]
    rho = np.sqrt(np.maximum(R2 - (c[:, n] - plane) ** 2, 1e-9))
    return np.stack([c[:, u], c[:, v]], 1), rho


def model_arcs(face="top", ppu=120, per_circle_step=3):
    """Cut-line points of the theoretical face as (sphere a, sphere b, angle)."""
    n, u, v = FACE_AXES[face]
    m = Model(S_CARL, 0.0)
    X, shape = m.face_points(n, 1, ppu)
    sig, _, _ = m.signatures(X)
    e = boundaries(sig, shape)
    ys, xs = np.nonzero(e)
    hu, hv = face_half(S_CARL, 0, face)
    pts = np.stack([xs / ppu - hu, hv - ys / ppu], 1)
    sph = spheres(m)
    A, B = np.array([s[0] for s in sph]), np.array([s[1] for s in sph])
    near = np.abs((A + (S_CARL / 2) * B)[:, n] - m.half[n]) < m.R - 0.05  # sphere reaches the face
    A, B = A[near], B[near]
    C, rho = circle_params(A, B, S_CARL, 0, 0, face)
    dist = np.abs(np.linalg.norm(pts[:, None] - C[None], axis=2) - rho)
    k = dist.argmin(1)
    err = dist[np.arange(len(pts)), k]
    print(f"{face}: cut pixels {len(pts)}, explained within 1.5 px: {np.mean(err < 1.5 / ppu):.4f}")
    keep = (err < 1.5 / ppu) & (np.abs(pts[:, 0]) < hu - 0.12) & (np.abs(pts[:, 1]) < hv - 0.12)
    k, pts = k[keep][::per_circle_step], pts[keep][::per_circle_step]
    phi = np.arctan2(pts[:, 1] - C[k, 1], pts[:, 0] - C[k, 0])
    return face, A[k], B[k], phi


def points(arcs, S, t, e):
    face, A, B, phi = arcs
    C, rho = circle_params(A, B, S, t, e, face)
    return C + rho[:, None] * np.stack([np.cos(phi), np.sin(phi)], 1)


def groove_distance(name: str, scale: int = 3):
    cfg = PHOTOS_FIT[name]
    img = cv2.imread(str(PHOTOS / f"{cfg['file']}.jpg"))
    big = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    hsv = cv2.cvtColor(big, cv2.COLOR_BGR2HSV).astype(float)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    lo, hi, smin, smax, vmin = cfg["sticker"]
    sticker = (H >= lo) & (H <= hi) & (S >= smin) & (S <= smax) & (V >= vmin)
    sticker = cv2.morphologyEx(sticker.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3)))
    dt = cv2.distanceTransform(1 - sticker, cv2.DIST_L2, 5).astype(np.float64)
    valid = np.ones(dt.shape, np.uint8)
    for poly in cfg.get("hidden", []):
        cv2.fillPoly(valid, [np.int32(poly)], 0)
    return dt, big, valid.astype(np.float64)


def corners_to_face(face_halves):
    hu, hv = face_halves
    return np.float32([(-hu, hv), (hu, hv), (hu, -hv), (-hu, -hv)])


def homography(corners, halves):
    return cv2.getPerspectiveTransform(corners_to_face(halves), np.float32(corners))


def project(H, pts):
    q = np.c_[pts, np.ones(len(pts))] @ H.T
    return q[:, :2] / q[:, 2:]


# H, S, V windows that pick out the stickers of one face
YELLOW = (15, 40, 120, 255, 130)
WHITE = (0, 180, 0, 90, 150)
CYAN = (88, 112, 130, 255, 120)
GREEN = (55, 95, 120, 255, 80)

# Corners are rough picks (TL, TR, BR, BL) on the 3x image; the fit refines them.
PHOTOS_FIT = {
    "museum-05 yellow": dict(file="museum-05", face="top", sticker=YELLOW, cap=19.0,
                             corners=[(263, 292), (1037, 152), (998, 877), (281, 1076)]),
    "museum-10 white": dict(file="museum-10", face="top", sticker=(0, 180, 0, 90, 110), cap=19.0,
                            corners=[(55, 40), (980, 50), (955, 965), (55, 965)],
                            hidden=[[(0, 0), (420, 0), (420, 260), (300, 420), (0, 430)],
                                    [(0, 660), (300, 660), (340, 780), (1050, 790), (1050, 1050), (0, 1050)]]),
    "pm-1 white": dict(file="pm-1", face="top", sticker=WHITE, cap=22.0,
                       corners=[(109, 356), (1125, 759), (1134, 1894), (197, 1425)]),
    "pm-2 yellow": dict(file="pm-2", face="top", sticker=YELLOW, cap=22.0,
                        corners=[(722, 741), (1819, 366), (1762, 1631), (750, 1884)]),
    "pm-1 blue": dict(file="pm-1", face="side", sticker=CYAN, cap=18.0,
                      corners=[(1141, 1890), (1125, 759), (1812, 360), (1766, 1424)]),
    "pm-2 green": dict(file="pm-2", face="side", sticker=GREEN, cap=18.0,
                       corners=[(150, 1440), (103, 325), (719, 748), (724, 1879)]),
}


def shortfall(dt, valid, q, cap):
    """Per point: how far short of the groove centre it lands (0 = fine, 1 = on a sticker or off)."""
    at = [q[:, 1], q[:, 0]]
    v = map_coordinates(dt, at, order=1, mode="constant", cval=0.0)
    ok = map_coordinates(valid, at, order=0, mode="nearest") > 0.5
    return np.where(ok, (cap - np.minimum(v, cap)) / cap, np.nan), v, ok


def fit(name, arcs, free_geometry=True, start=(S_CARL, 0.0, 0.0), prior_px=8.0, picks=None, draw=True):
    cfg = PHOTOS_FIT[name]
    face, cap = cfg["face"], cfg["cap"]
    dt, big, valid = groove_distance(name)
    picks = np.float32(cfg["corners"] if picks is None else picks)

    def unpack(p):
        corners = picks + p[:8].reshape(4, 2)
        S, t, e = p[8:] if free_geometry else (S_CARL, 0.0, 0.0)
        H = homography(corners, face_half(S, e, face))
        return corners, S, t, e, project(H, points(arcs, S, t, e))

    def res(p, cap_now):
        q = unpack(p)[4]
        r = shortfall(dt, valid, q, cap_now)[0]
        return np.r_[np.nan_to_num(r), p[:8] / (prior_px * np.sqrt(8))]

    p = np.r_[np.full(8, 0.5), start if free_geometry else []]
    scales = np.r_[np.full(8, 6.0), [0.3, 0.2, 0.1] if free_geometry else []]
    caps = (cap, cap, cap) if free_geometry else (cap * 2.5, cap * 1.6, cap, cap)
    for c in caps:
        sol = least_squares(res, p, args=(c,), loss="soft_l1", f_scale=0.3, diff_step=0.02,
                            x_scale=scales, max_nfev=300)
        p = sol.x
    corners, S, t, e, q = unpack(p)
    r, v, ok = shortfall(dt, valid, q, cap)
    out = dict(S=S, t=t, e=e, corners=corners, face=face,
               cost=float(np.nanmean(r)), on_groove=float(np.mean(v[ok] > 1.0)),
               shift=float(np.abs(p[:8]).max()))
    if draw:
        over = big.copy()
        for (x, y), good in zip(q, ok):
            if good:
                cv2.circle(over, (int(round(x)), int(round(y))), 2, (0, 0, 255), -1)
        tag = "free" if free_geometry else "theory"
        cv2.imwrite(str(OUT / f"fit-{name.replace(' ', '-')}-{tag}.png"), over)
    return out


if __name__ == "__main__":
    ARCS = {face: model_arcs(face) for face in FACE_AXES}
    print(f"theory: S={S_CARL:.3f} t=0 e=0")
    for name, cfg in PHOTOS_FIT.items():
        arcs = ARCS[cfg["face"]]
        base = fit(name, arcs, free_geometry=False)
        base = fit(name, arcs, free_geometry=False, picks=base["corners"])
        free = fit(name, arcs, free_geometry=True, picks=base["corners"])
        print(f"{name:18s} theory: on groove {base['on_groove']:.3f} cost {base['cost']:.3f}"
              f" | free: S={free['S']:.2f} t={free['t']:+.3f} e={free['e']:+.3f}"
              f" on groove {free['on_groove']:.3f} cost {free['cost']:.3f}")
