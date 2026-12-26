"""Photos, camera and an ideal sticker mask of the Pentagram (units: centre to face = 1; pixel = f x/z + c)."""
import numpy as np, cv2
from cells import F, AX, CRIT, R as RC
MM = 1 / (RC * 0 + ((1 + 5 ** .5) / 2) ** 2 / (2 * np.sqrt(3 - (1 + 5 ** .5) / 2)) * 36)  # 36 mm edge
P = 'dev-assets/dodeca9/mf8-vergo-pentagram/photos/'; OUT = 'fit-out/pentagram/'
VERT = AX * RC

def corners(f):
    """Corners of a face, clockwise seen from outside."""
    v = VERT[np.abs(VERT @ F[f] - 1) < 1e-9]; u = v[0] - F[f]; w = np.cross(F[f], u)
    return v[np.argsort(-np.arctan2((v - F[f]) @ w, (v - F[f]) @ u))]
def face_points(px, f, s):
    c = corners(f); off = VERT[np.abs(VERT @ F[f] - 1) > 1e-9]
    obj = np.vstack([c, [off[np.argmax(off @ v)] for v in c]])
    k = [i for i, q in enumerate(px) if q]
    return obj[k], np.array([px[i] for i in k], float) * s
def corner_points(k, px, s):
    fs = [i for i in range(12) if abs(VERT[k] @ F[i] - 1) < 1e-9]
    if np.cross(F[fs[0]], F[fs[1]]) @ F[fs[2]] > 0: fs = [fs[0], fs[2], fs[1]]
    pts = [VERT[k]]
    for f in fs:
        c = corners(f); i = np.argmin(np.linalg.norm(c - VERT[k], axis=1)); c = np.roll(c, -i, axis=0); pts += [c[1], c[2], c[3]]
    return np.array(pts), np.array(px, float) * s
K0 = next(i for i in range(20) if all(abs(VERT[i] @ F[f] - 1) < 1e-9 for f in (0, 2, 3)))  # white, red, blue
three = [(858, 585), (325, 362), (525, 60), (1095, 62), (1322, 360), (1530, 790), (1285, 1290), (848, 1225), (370, 1305), (80, 800)]
nn = None
PHOTOS = {
  'solved': ('pm-00.jpg', corner_points(K0, three, 1), 'fitted'),
  'museum light blue': ('m-8.jpg', face_points([(262, 217), (562, 217), (650, 508), (408, 672), (172, 497), (170, 80), (630, 80), (778, 518), (402, 797), (20, 520)], 1, 350 / 800), 'fitted'),
  'museum blue': ('m-9.jpg', face_points([(387, 143), (637, 303), (555, 600), (245, 600), (155, 305), (390, 0), (780, 272), (638, 718), (165, 720), (18, 285)], 3, 350 / 800), 'held out'),
  'blue face': ('pm-07.jpg', face_points([(222, 350), (565, 350), (640, 630), (390, 775), (143, 620), (163, 130), (640, 130), (750, 550), nn, nn], 3, 2), 'held out'),
  'green star': ('pm-09.jpg', face_points([(227, 350), (567, 350), (648, 635), (392, 782), (143, 617), (160, 125), (640, 130), (757, 555), nn, nn], 3, 1567 / 800), 'held out'),
}
def load(name):
    im = cv2.imread(P + PHOTOS[name][0]); s = 1
    if im.shape[0] < 600: s = 2.5; im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
    elif im.shape[0] > 1000: s = .5; im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    obj, px = PHOTOS[name][1]; return im, obj, px * s
def sticker_mask(im):
    v = im.max(2).astype(np.float32); sat = v - im.min(2)
    return np.clip(np.maximum((v - 125) / 45, (sat - 45) / 30), 0, 1)
def camera(q, c0):
    """q = rotation vector, pixel of the puzzle's centre, log(px per unit there), 1/distance, then the optical centre's
    offset from the middle of the picture in units of the picture width (most photos are cropped)."""
    rot = cv2.Rodrigues(np.asarray(q[:3], float))[0]; z = 1 / q[6]; f = np.exp(q[5]) * z; c = (c0[0] * (1 + 2 * q[7]), c0[1] + 2 * c0[0] * q[8])
    return rot, np.array([(q[3] - c[0]) * z / f, (q[4] - c[1]) * z / f, z]), f, c
def project(q, X, c0):
    rot, t, f, c = camera(q, c0); Y = X @ rot.T + t; return Y[:, :2] / Y[:, 2:] * f + np.array(c)
def rays(q, xx, yy, c0):
    rot, t, f, c = camera(q, c0)
    return -rot.T @ t, np.stack([(xx - c[0]) / f, (yy - c[1]) / f, np.ones_like(xx, float)], -1) @ rot
def model(q, xx, yy, c0, d=CRIT, m=1.2 * MM, me=None, k=.006, w=.006):
    """(soft sticker mask, silhouette) of the ideal puzzle: m = half border at a cut, me = border at a ridge."""
    o, r = rays(q, xx, yy, c0); den = r @ F.T; num = 1 - F @ o; me = m if me is None else me
    with np.errstate(divide='ignore', invalid='ignore'): s = num / den
    inn = np.where(den < 0, s, -np.inf); out = np.where(den > 0, s, np.inf); f = inn.argmax(-1); near = inn.max(-1); hit = near < out.min(-1)
    p = o + near[..., None] * r; c = F[f] @ F.T
    ds = [np.where((c > .4) & (c < .9), (1 - p @ F.T) / np.sqrt(np.maximum(1 - c ** 2, 1e-9)), 9).min(-1) - me]
    ca = F[f] @ AX.T; far = np.abs(p @ AX.T - d) / np.sqrt(np.maximum(1 - ca ** 2, 1e-9)) - m
    ds = np.concatenate([np.array(ds), np.moveaxis(far, -1, 0)]); lo = ds.min(0)
    soft = lo - k * np.log(np.exp(-np.minimum((ds - lo) / k, 60)).sum(0))
    return np.where(hit, 1 / (1 + np.exp(-np.clip(soft / w, -40, 40))), 0), hit
