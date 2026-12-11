"""Reference photos of the MF8 Grilles II, and a pinhole camera per photo.

The stills live in dev-assets/grilles-2/ref/ (not committed: they are other people's photos). Each
ZiiCube still is a browser screenshot of the shop's 900 px product photo, drawn at 0.886 scale
and shifted up 44 px, which puts the original image centre (the principal point) at (398.5, 354).

Cube frame: [-1, 1]^3, +x right, +y up, +z towards the camera's front face.
"""
import os

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, '..', '..', 'dev-assets', 'grilles-2', 'ref')
OUT = os.path.join(HERE, '..', '..', 'fit-out', 'grilles-2')

# 3D vertices, in the order the rough image points below are listed.
VERTS = np.array([
    (-1, 1, 1), (1, 1, 1), (1, -1, 1), (-1, -1, 1),  # front: TL TR BR BL
    (-1, 1, -1), (1, 1, -1), (1, -1, -1),            # back top-left, back top-right, back bottom-right
], dtype=float)

PP = (398.5, 354.0)

# name -> rough pixel positions of VERTS (hand picked; the fit refines them).
PHOTOS = {
    'zii-solved-a': [(84, 160), (525, 262), (515, 700), (92, 585), (305, 5), (732, 92), (718, 522)],
    'zii-solved-b': [(78, 176), (497, 288), (497, 692), (92, 588), (297, 12), (712, 94), (700, 515)],
    'zii-turned-a': [(74, 180), (606, 214), (600, 716), (92, 640), (178, 6), (724, 44), (716, 490)],
    'zii-scrambled': [(78, 178), (496, 290), (496, 696), (92, 590), (298, 14), (713, 96), (702, 516)],
    'zii-turned-b': [(68, 168), (508, 246), (505, 720), (80, 630), (298, 66), (740, 114), (730, 520)],
}

# Faces visible in these photos: outward normal axis/sign, and the two in-face axes.
FACES = {
    'F': (2, +1, 0, 1),  # z = +1, coords (x, y)
    'U': (1, +1, 0, 2),  # y = +1, coords (x, z)
    'R': (0, +1, 2, 1),  # x = +1, coords (z, y)
}


def load(name):
    img = cv2.imread(os.path.join(REF, name + '.jpg'))
    if img is None:
        raise FileNotFoundError(name)
    return img


def face_points(face, uv):
    """uv (n, 2) face coordinates -> (n, 3) points on the cube."""
    axis, sign, au, av = FACES[face]
    p = np.empty((len(uv), 3))
    p[:, axis] = sign
    p[:, au] = uv[:, 0]
    p[:, av] = uv[:, 1]
    return p


def project(cam, pts):
    """cam = (rx, ry, rz, tx, ty, tz, f)."""
    R, _ = cv2.Rodrigues(np.asarray(cam[:3], float))
    q = pts @ R.T + cam[3:6]
    return q[:, :2] / q[:, 2:3] * cam[6] + PP


def initial_camera(name):
    img_pts = np.array(PHOTOS[name], float)
    best = None
    for f in (1200, 1800, 2500, 3500, 5000):
        K = np.array([[f, 0, PP[0]], [0, f, PP[1]], [0, 0, 1]], float)
        ok, rvec, tvec = cv2.solvePnP(VERTS, img_pts, K, None, flags=cv2.SOLVEPNP_ITERATIVE)
        if not ok:
            continue
        cam = np.r_[rvec.ravel(), tvec.ravel(), f]
        err = np.sqrt(((project(cam, VERTS) - img_pts) ** 2).sum(1).mean())
        if best is None or err < best[0]:
            best = (err, cam)
    return best[1], best[0]


def darkness(img, blur=0.0):
    """1 on black plastic, 0 on a sticker."""
    v = img.max(axis=2).astype(np.float32)
    d = np.clip((125.0 - v) / 55.0, 0, 1)
    if blur > 0:
        d = cv2.GaussianBlur(d, (0, 0), blur)
    return d


def sample(img, xy):
    m = xy.astype(np.float32).reshape(-1, 220, 2)  # remap rows must stay under 32767
    return cv2.remap(img, m[..., 0], m[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).ravel()


def rectify(img, cam, face, size=600, margin=1.0):
    """Face-on view of a face: u to the right, v up, [-margin, margin]^2."""
    g = (np.arange(size) + 0.5) / size * 2 * margin - margin
    uu, vv = np.meshgrid(g, -g)
    uv = np.c_[uu.ravel(), vv.ravel()]
    if face == 'U':  # looking down with the front edge at the bottom: v up is -z
        uv = np.c_[uv[:, 0], -uv[:, 1]]
    if face == 'R':  # looking from +x with the front edge on the left: u right is -z
        uv = np.c_[-uv[:, 0], uv[:, 1]]
    xy = project(cam, face_points(face, uv)).astype(np.float32).reshape(size, size, 2)
    return cv2.remap(img, xy[..., 0], xy[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT,
                     borderValue=(255, 255, 255))
