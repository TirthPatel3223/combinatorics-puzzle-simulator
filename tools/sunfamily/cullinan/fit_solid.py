"""Fit the camera and the solid (lean of the side faces, height of the pentagons) to the centre decagons of the
five or so visible faces of each CubeIn photo. No cut model is used: every decagon must be a regular decagon centred
on its face axis, and that alone fixes the axes.   python tools/sunfamily/cullinan/fit_solid.py"""
import cv2, json, os, sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '../../..'))
PH = os.path.join(ROOT, 'dev-assets/dodeca9/mf8-cullinan-cube/photos')
OUT = os.path.join(ROOT, 'fit-out/sunfamily/cullinan')
# faces: U, upper sides 1-5 (counterclockwise from above: green orange lightblue cream pink), lower 6-10 below them
# (blue gray purple dkgreen red), D 11 (yellow)
NAMES = ['white', 'green', 'orange', 'lblue', 'cream', 'pink', 'blue', 'gray', 'purple', 'dgreen', 'red', 'yellow']
SEEDS = {
    'ci0': dict(lblue=(420, 310), orange=(395, 92), purple=(155, 440), cream=(620, 520)),
    'ci1': dict(white=(395, 330), cream=(225, 190), lblue=(600, 180), green=(420, 640), pink=(150, 440)),
    'ci2': dict(dgreen=(240, 340), purple=(580, 330), yellow=(390, 110), cream=(215, 600), lblue=(590, 600)),
    'ci3': dict(gray=(430, 430), blue=(145, 370), orange=(540, 180), yellow=(280, 660), purple=(590, 580)),
    'ci4': dict(yellow=(330, 410), dgreen=(570, 180), blue=(400, 650), gray=(130, 400)),
}

def axes(e):
    a = np.deg2rad(np.arange(5) * 72)
    up = np.stack([np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.full(5, np.sin(e))], 1)
    return np.vstack([[0, 0, 1], up, up * [1, 1, -1], [0, 0, -1]])

def frame(n):
    """u points up the face (towards the nearer pole, or face 1 for a pentagon), v = n x u."""
    t = np.array([1., 0, 0]) if abs(n[2]) > .99 else np.array([0, 0, np.sign(n[2])])
    u = t - n * (t @ n); u /= np.linalg.norm(u)
    return u, np.cross(n, u)

def region(img, seed):
    g = cv2.bilateralFilter(img, 7, 30, 5)
    ref = np.median(g[seed[1] - 6:seed[1] + 7, seed[0] - 6:seed[0] + 7].reshape(-1, 3), 0)
    L = max(ref.max(), 1)
    free = (g.max(2) > .62 * L).astype(np.uint8)          # grooves are dark whatever the sticker's colour
    kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    core = cv2.erode(free, kern)
    n, lab = cv2.connectedComponents(core, connectivity=4)
    r = cv2.dilate((lab == lab[seed[1], seed[0]]).astype(np.uint8), kern) & free
    cs, _ = cv2.findContours(r, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)[:, 0].astype(float)
    return c, r

def ray(p, uv, wh):
    """Camera: rotation vector (3), camera position in its own frame (3), focal (px), principal point shift (px, 2)."""
    R = Rot.from_rotvec(p[:3]).as_matrix()
    d = np.stack([(uv[:, 0] - wh / 2 - p[7]) / p[6], -(uv[:, 1] - wh / 2 - p[8]) / p[6], -np.ones(len(uv))], 1)
    o = np.array([p[3], p[4], p[5]])  # camera position in camera frame, looking down -z
    return o @ R, d @ R  # to world: R maps world->camera

def project(p, X, wh):
    R = Rot.from_rotvec(p[:3]).as_matrix()
    q = X @ R.T - p[3:6]
    return np.stack([wh / 2 + p[7] - p[6] * q[:, 0] / q[:, 2], wh / 2 + p[8] + p[6] * q[:, 1] / q[:, 2]], 1)

def side(cam, geo, f, c, wh):
    """Signed distance (model units, in the face plane) of image points from the decagon of face f, and the angle
    from the middle of the nearest side."""
    e, H, a, bow = geo; n = axes(e)[f]; h = H if f in (0, 11) else 1.
    o, d = ray(cam, c, wh)
    q = o + d * ((h - o @ n) / (d @ n))[:, None]
    u, v = frame(n); x, y = q @ u, q @ v
    r, th = np.hypot(x, y), np.arctan2(y, x)
    k = (th + np.pi / 10) % (np.pi / 5) - np.pi / 10
    return r * np.cos(k) - a - bow * (k / (np.pi / 10)) ** 2, k

def residual(cam, geo, data, wh):
    """The same distance in image pixels, whatever the slant of the face."""
    out = []
    for f, c in data.items():
        s, k = side(cam, geo, f, c, wh)
        gx = side(cam, geo, f, c + [.5, 0], wh)[0] - s; gy = side(cam, geo, f, c + [0, .5], wh)[0] - s
        out.append(np.where(np.abs(k) < np.deg2rad(14), s * .5 / np.hypot(gx, gy), 0))
    return np.concatenate(out)

def start(data, wh):
    """Pose from the decagon centres: try many rotations."""
    N = axes(np.deg2rad(28)); fs = list(data)
    C = np.array([data[f].mean(0) for f in fs])
    best = []
    for R in Rot.random(6000, random_state=1):
        P = N[fs] @ R.as_matrix().T
        if P[:, 2].min() < 0: continue
        cam = np.array([*R.as_rotvec(), 0, 0, 8., 2300., 0, 0])
        q = project(cam, N[fs], wh)
        best.append((np.abs(q - q.mean(0) - C + C.mean(0)).sum(), cam))
    best.sort(key=lambda b: b[0])
    outs = []
    for _, cam in best[:12]:
        r = least_squares(lambda p: (project(np.array([*p, *cam[6:]]), N[fs], wh) - C).ravel(), cam[:6])
        outs.append((r.cost, np.array([*r.x, *cam[6:]])))
    return min(outs, key=lambda b: b[0])

if __name__ == '__main__':
    data = {}; WH = 800
    for k, s in SEEDS.items():
        img = cv2.imread(f'{PH}/{k}.jpg'); data[k] = {}; vis = img.copy()
        for name, xy in s.items():
            c, r = region(img, xy)
            data[k][NAMES.index(name)] = c[::2]
            cv2.polylines(vis, [c.astype(int)], True, (255, 0, 255), 1)
            print(k, name, int(r.sum()), end='; ')
        print(); cv2.imwrite(f'{OUT}/decagons-{k}.png', vis)
    keys = list(data); cams = []
    for k in keys:
        c, cam = start(data[k], WH); print(k, 'start cost', round(c, 1)); cams.append(cam)
    def split(x): return [x[4 + 9 * i:13 + 9 * i] for i in range(len(keys))], x[:4]
    def fun(x):
        cs, g = split(x)
        return np.concatenate([residual(c, g, data[k], WH) for c, k in zip(cs, keys)] + [c[7:] / 20 for c in cs])
    x = np.concatenate([[np.deg2rad(28), 1., .36, 0.], *cams])
    for loss in ('soft_l1', 'soft_l1'):
        r = least_squares(fun, x, loss=loss, f_scale=1.5, x_scale='jac', max_nfev=200); x = r.x
    cs, g = split(x)
    for c, k in zip(cs, keys): print(k, 'rms px', round(float(np.sqrt((residual(c, g, data[k], WH) ** 2).mean())), 2), 'cam', np.round(c, 3))
    print('lean', np.rad2deg(g[0]), 'pole height', g[1], 'decagon apothem', g[2], 'bow', g[3])
    for i, k in enumerate(keys):   # each photo alone
        r1 = least_squares(lambda y: np.append(residual(y[4:], y[:4], data[k], WH), y[11:] / 20), np.concatenate([g, cs[i]]), loss='soft_l1', f_scale=1.5, x_scale='jac', max_nfev=200)
        print(' ', k, 'alone: lean', round(np.rad2deg(r1.x[0]), 2), 'pole', round(r1.x[1], 4), 'apothem', round(r1.x[2], 4), 'cost', round(r1.cost, 1))
    json.dump(dict(geo=g.tolist(), cams={k: c.tolist() for k, c in zip(keys, cs)}), open(f'{OUT}/solid.json', 'w'), indent=1)
    for c, k in zip(cs, keys):
        print(k, {NAMES[f]: (round(float(np.median(q)), 1), round(float(np.std(q)), 1)) for f in data[k] for q in [residual(c, g, {f: data[k][f]}, WH)]})
        img = cv2.imread(f'{PH}/{k}.jpg')
        for f, n in enumerate(axes(g[0])):
            h = g[1] if f in (0, 11) else 1.; u, v = frame(n)
            for rad, col in ((g[2] / np.cos(np.pi / 10), (255, 0, 255)),):
                P = np.array([h * n + rad * (np.cos(t) * u + np.sin(t) * v) for t in (np.arange(10) + .5) * np.pi / 5])
                cam_dir = Rot.from_rotvec(c[:3]).as_matrix() @ n
                if cam_dir @ (Rot.from_rotvec(c[:3]).as_matrix() @ (n * h) - c[3:6]) < 0: cv2.polylines(img, [project(c, P, WH).astype(int)], True, col, 1)
        cv2.imwrite(f'{OUT}/solid-{k}.png', img)
