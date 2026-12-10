"""Fit the sticker proportions to the six photographed faces.

Each face is warped face-on with the homography the geometry fit found. The model's stickers are the
face minus a margin around every cut line and every cube edge, with the corners rounded (an opening).
We choose margin, edge margin and corner radius (millimetres) to maximise the Dice overlap.
"""
import json
import cv2
import numpy as np
from scipy.optimize import minimize

from model import Model, boundaries, S_CARL
from fit import PHOTOS_FIT, FACE_AXES, face_half, homography, fit, model_arcs, groove_distance
from rectify import OUT

PPU = 100                      # pixels per d
D_MM = 74 / (S_CARL + 1)       # one d in millimetres (long edge 74 mm)
PX_MM = PPU / D_MM

def corners_cache():
    path = OUT / "corners.json"
    if path.exists():
        return json.loads(path.read_text())
    arcs = {f: model_arcs(f) for f in FACE_AXES}
    out = {}
    for name, cfg in PHOTOS_FIT.items():
        a = fit(name, arcs[cfg["face"]], free_geometry=False)
        b = fit(name, arcs[cfg["face"]], free_geometry=False, picks=a["corners"])
        out[name] = np.asarray(b["corners"]).tolist()
    path.write_text(json.dumps(out, indent=1))
    return out

def model_face(face):
    m = Model(S_CARL, 0.0)
    n = FACE_AXES[face][0]
    X, shape = m.face_points(n, 1, PPU)
    sig, _, _ = m.signatures(X)
    e = boundaries(sig, shape)
    return np.pad(~e, 1, constant_values=False), e

def model_mask(face, dist_cut, dist_edge, margin, edge, radius):
    core = ((dist_cut > margin * PX_MM + radius * PX_MM) & (dist_edge > edge * PX_MM + radius * PX_MM))
    r = max(radius * PX_MM, 0.0)
    if r < 0.5:
        return core
    grown = cv2.distanceTransform((~core).astype(np.uint8), cv2.DIST_L2, 5) <= r
    return grown

def faces():
    out = []
    for name, corners in corners_cache().items():
        cfg = PHOTOS_FIT[name]
        face = cfg["face"]
        hu, hv = face_half(S_CARL, 0, face)
        W, H = int(round(2 * hu * PPU)), int(round(2 * hv * PPU))
        Hm = homography(np.float32(corners), (hu, hv))
        # face pixel (px, py) -> face coords -> image
        A = np.array([[1 / PPU, 0, -hu + .5 / PPU], [0, -1 / PPU, hv - .5 / PPU], [0, 0, 1]])
        dt, big, valid = groove_distance(name)
        sticker = (dt == 0).astype(np.float32)
        M = Hm @ A
        warp = cv2.warpPerspective(sticker, M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) > 0.5
        ok = cv2.warpPerspective(valid.astype(np.float32), M, (W, H), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP) > 0.5
        photo = cv2.warpPerspective(big, M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
        out.append((name, face, warp, ok, photo))
    return out

if __name__ == "__main__":
    base = {}
    for face in FACE_AXES:
        free, e = model_face(face)
        cut = (~e).astype(np.uint8)
        dist_cut = cv2.distanceTransform(cut, cv2.DIST_L2, 5)
        h, w = e.shape
        yy, xx = np.mgrid[0:h, 0:w]
        dist_edge = np.minimum.reduce([xx + .5, w - xx - .5, yy + .5, h - yy - .5])
        base[face] = (dist_cut, dist_edge)
    data = faces()
    def dice(p, face, warp, ok):
        mm = model_mask(face, *base[face], *p)
        a, b = mm & ok, warp & ok
        return 2 * (a & b).sum() / (a.sum() + b.sum())
    per = {}
    for name, face, warp, ok, photo in data:
        res = minimize(lambda p: -dice(p, face, warp, ok), [1.3, 1.5, 0.8], method="Nelder-Mead",
                       options=dict(xatol=0.02, fatol=1e-5, initial_simplex=[[1.3, 1.5, .8], [1.8, 1.5, .8], [1.3, 2.2, .8], [1.3, 1.5, 1.4]]))
        per[name] = (res.x, -res.fun)
        print(f"{name:18s} margin {res.x[0]:.2f}  edge {res.x[1]:.2f}  corner {res.x[2]:.2f} mm  Dice {-res.fun:.3f}")
    med = np.median(np.array([v[0] for v in per.values()]), axis=0)
    print("median  margin %.2f  edge %.2f  corner %.2f" % tuple(med))
    for name, face, warp, ok, photo in data:
        print(f"{name:18s} Dice at median {dice(med, face, warp, ok):.3f}")
        mm = model_mask(face, *base[face], *med)
        over = photo.copy()
        cnts = cv2.findContours(mm.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]
        cv2.drawContours(over, cnts, -1, (0, 0, 255), 1)
        model_img = np.where(mm[..., None], np.array((60, 200, 230), np.uint8), np.array((25, 25, 25), np.uint8))
        blend = (0.5 * model_img + 0.5 * photo).astype(np.uint8)
        cv2.imwrite(str(OUT / f"sticker-{name.replace(' ', '-')}.png"), np.hstack([photo, model_img, blend, over]))
