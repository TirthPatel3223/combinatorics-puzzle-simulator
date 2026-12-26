"""The CakeZ is black and bare in both photos, so its cameras and its height come from the grooves: python tools/cubemods/cakefit.py [half height]
Points on the cuts' lines should lie in grooves and the rims on the outline. Writes fit-out/cubemods/place-limcube-cakez.json."""
import sys, json; sys.path.insert(0, 'tools/cubemods')
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
from pose import load, project
from mark import MARKS, camera
A = np.radians; S2 = 2 ** .5
def lines(h, n=60):
    """Points and outward normals of every line on the outside of a cake of radius 1."""
    P, N = [], []; t = np.linspace(0, 1, n)
    def side(a, y): P.append(np.c_[np.sin(a), y, np.cos(a)]); N.append(np.c_[np.sin(a), 0 * y, np.cos(a)] * (np.abs(y) < h)[:, None])
    side(np.linspace(0, 2 * np.pi, 6 * n), np.zeros(6 * n))
    for i in range(6):  # 2x2x2: half the azimuth away a groove rises to y = sqrt2 cos; Skewb: 2 sqrt2 cos
        for k, s in ((1 / S2, 1 if i % 2 else -1), (2 * S2, -1 if i % 2 else 1)):
            a = A(60 * i) + np.linspace(-np.pi, np.pi, 24 * n); y = -s * np.cos(a - A(60 * i)) * k * (2 if k < 1 else 1); side(a[::4], y[::4])
            if i % 2 == (k < 1): d, out = (h / S2 if k < 1 else h / S2 / 2), A(60 * i + 180)
            else: continue
            c = np.sqrt(1 - d * d); u = (2 * t - 1) * c; P.append(np.c_[d * np.sin(out) + u * np.cos(out), 0 * u + h, d * np.cos(out) - u * np.sin(out)]); N.append(np.tile([0., 1, 0], (n, 1)))
    return np.concatenate(P), np.concatenate(N)
def ring(h): a = np.linspace(0, 2 * np.pi, 240, endpoint=False); return np.r_[np.c_[np.sin(a), 0 * a + h, np.cos(a)], np.c_[np.sin(a), 0 * a - h, np.cos(a)]]
def photo(path, crop):
    im = load(path, [float(x) for x in crop.split(',')]); g = np.log(cv2.GaussianBlur(im, (0, 0), .8).max(2).astype(np.float32) + 12); hat = np.maximum(cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, np.ones((11, 11))), .8 * cv2.morphologyEx(g, cv2.MORPH_TOPHAT, np.ones((9, 9)))); hat = np.clip(hat / .3, 0, 1)
    dark = cv2.morphologyEx((cv2.GaussianBlur(im, (5, 5), 0).max(2) < 125).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9))); lab, st = cv2.connectedComponentsWithStats(dark)[1:3]; big = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8); H = cv2.convexHull(max(cv2.findContours(big, 0, 1)[0], key=cv2.contourArea))[:, 0].astype(np.float32)
    return im, hat, H
def main(h0=None):
    out = {}; jobs = []
    for (name, path), (crop, P, Y) in MARKS.items():
        if name != 'limcube-cakez': continue
        im, hat, H = photo(path, crop); h, w = im.shape[:2]; jobs.append((path, im, hat, H, camera(P, Y, w, h)[0], np.array([H[np.argmax(H @ [np.cos(t), np.sin(t)])] for t in np.linspace(0, 2 * np.pi, 80, endpoint=False)])))
    def res(cam, hh, job, s):
        _, im, hat, H, _, _ = job; h, w = im.shape[:2]; P, N = lines(hh); q = R.from_rotvec(cam[:3]); see = ((np.array([0, 0, np.exp(cam[5])]) - q.apply(P)) * q.apply(N)).sum(1) > .15 * np.exp(cam[5]); xy = project(cam, P, w, h).astype(np.float32); L = cv2.GaussianBlur(hat, (0, 0), s); L = L / L.max()
        a = (1 - cv2.remap(L, xy[:, :1], xy[:, 1:], 1).ravel()) * see * (1 / max(1, see.sum()) ** .5) * 10
        rim = cv2.convexHull(project(cam, ring(hh), w, h).astype(np.float32)); b = np.array([cv2.pointPolygonTest(rim, (float(x), float(y)), True) for x, y in job[5]]); return np.r_[a, np.clip(b, -6, 6) * .12]
    v = np.r_[np.concatenate([j[4] for j in jobs]), h0 or .69]
    for s in (4, 2.5, 1.5, 1.):
        v = least_squares(lambda v: np.concatenate([res(v[7 * i:7 * i + 7], h0 or v[-1], j, s) for i, j in enumerate(jobs)]), v, x_scale=np.r_[np.tile([.02, .02, .02, .01, .01, .2, .2], len(jobs)), .02], diff_step=1e-3, max_nfev=25, loss='soft_l1').x
        print('blur', s, 'half height', round(v[-1], 4), flush=True)
    hh = h0 or v[-1]; rows = []
    for i, j in enumerate(jobs):
        cam = v[7 * i:7 * i + 7]; out[j[0]] = dict(cam=cam.tolist(), M=np.eye(3).tolist()); im = j[1]; k = 3; o = cv2.resize(np.clip(255 * (im / 255.) ** .5, 0, 255).astype(np.uint8), None, fx=k, fy=k, interpolation=2); P, N = lines(hh, 200); q = R.from_rotvec(cam[:3]); see = ((np.array([0, 0, np.exp(cam[5])]) - q.apply(P)) * q.apply(N)).sum(1) > 0
        for x, y in project(cam, P[see], im.shape[1], im.shape[0]) * k: cv2.circle(o, (int(x), int(y)), 1, (255, 0, 255), -1)
        cv2.polylines(o, [(j[3] * k).astype(int)], True, (0, 200, 255), 1); rows.append(cv2.resize(o, (900, 900)))
    cv2.imwrite('fit-out/cubemods/fit-cakez.png', np.hstack(rows)); json.dump(dict(cams=out, h=hh), open('fit-out/cubemods/place-limcube-cakez.json', 'w'))
if __name__ == '__main__': main(float(sys.argv[1]) if len(sys.argv) > 1 else None)
