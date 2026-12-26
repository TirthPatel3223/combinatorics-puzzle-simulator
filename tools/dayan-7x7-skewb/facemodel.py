"""A parametric model of a face's sticker pattern, warped through a camera: grooves at x +- y = +-a1, +-a2, +-a3,
black border m beside every groove and e beside the cube's edge (all in half-edges), for fitting the cuts."""
import cv2
import numpy as np

from camera import FACE_N

N = 480  # pattern raster per face
_g = (np.arange(N) + 0.5) / N * 2 - 1
P, Q = np.meshgrid(_g, -_g)  # p right, q up


def pattern(lines, m, e, rnd=0.0):
    """Sticker mask of one face, as float 0..1."""
    lines = np.sort(np.r_[-np.array(lines), np.array(lines)])
    u, v = P + Q, P - Q
    du = np.abs(u[..., None] - lines).min(-1) / np.sqrt(2)
    dv = np.abs(v[..., None] - lines).min(-1) / np.sqrt(2)
    edge = 1 - np.maximum(np.abs(P), np.abs(Q))
    d = np.minimum(np.minimum(du, dv), edge * 0 + 9)  # border from grooves
    ok = (np.minimum(du, dv) > m) & (edge > e)
    if rnd > 0:
        k = int(rnd * N / 2) * 2 + 1
        ok = cv2.morphologyEx(ok.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 0
    return ok.astype(np.uint8) * 255


def face_frame(face):
    """World position of a face's (p, q) square: origin, p axis, q axis (right-handed seen from outside)."""
    n = np.array(FACE_N[face], float)
    helper = np.array([0, 1, 0]) if abs(n[1]) < 0.5 else np.array([0, 0, 1])
    pa = np.cross(helper, n); pa /= np.linalg.norm(pa)
    qa = np.cross(n, pa)
    return n, pa, qa


def render(R, t, f, c, shape, lines, m, e, rnd=0.0, per_face=False):
    h, w = shape
    mask = np.zeros((h, w), np.uint8)
    faces = {}
    cam_pos = -R.T @ t
    pat = pattern(lines, m, e, rnd)
    for face in FACE_N:
        n, pa, qa = face_frame(face)
        if n @ (cam_pos - n) <= 0:
            continue
        src = np.float32([[0, 0], [N, 0], [N, N], [0, N]])  # pattern raster corners: (-1,1),(1,1),(1,-1),(-1,-1)
        world = [n + sp * pa + sq * qa for sp, sq in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        cam = np.array(world) @ R.T + t
        dst = (f * cam[:, :2] / cam[:, 2:3] + c).astype(np.float32)
        H = cv2.getPerspectiveTransform(src, dst)
        warped = cv2.warpPerspective(pat, H, (w, h), flags=cv2.INTER_LINEAR)
        if per_face:
            faces[face] = warped > 127
        mask = np.maximum(mask, warped)
    return (mask > 127, faces) if per_face else mask > 127
