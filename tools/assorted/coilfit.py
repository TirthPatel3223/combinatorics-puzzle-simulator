"""The FanXin Nautilus Cube's coil from its photos: python tools/assorted/coilfit.py [photo ...]
A half plane through the axis cuts the shell in an ellipse that starts at the axis and ends at R(angle) from it; R is given every
45 degrees from the mouth. Ray-marched, coloured by sector and compared with the colours of the photos (every photo has a camera)."""
import os, sys; os.environ.setdefault('OMP_NUM_THREADS', '1'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R_
from birdfit import first
B = 'dev-assets/walls11/photos/'; S = 130
EDGE = np.array([0, 20, 50, 90, 140, 200, 270, 360.]); HUE = [325, 285, 200, 85, 58, 28, 352]  # pink purple blue green yellow orange red
# crop, side the camera is on, the ends of the sector edges (0 = pink's own outer end at the mouth, 7 = red's), and the hub (h), in 645ths of the whole picture
A = {'k3': ('more/kewbz_nautilus/3.img', (.1, .15, .88, .83), 1, {'h': (362, 296), 7: (74, 197), 1: (244, 187), 2: (296, 141), 3: (419, 122), 4: (546, 224), 5: (531, 424), 6: (285, 525)}),
     'k6': ('more/kewbz_nautilus/6.img', (.08, .14, .8, .84), -1, {'h': (314, 312), 7: (155, 537), 1: (276, 453), 2: (340, 461), 3: (455, 410), 4: (497, 269), 5: (369, 115), 6: (136, 183)}),
     'k1': ('more/kewbz_nautilus/1.img', (.1, .18, .84, .82), -1, {'h': (323, 344), 7: (108, 500), 1: (246, 472), 2: (305, 505), 3: (420, 489), 4: (518, 372), 5: (456, 188), 6: (218, 158)}),
     'shop': ('fanxin-nautilus-cube/1.img', (.5, .32, .93, .92), -1, {'h': (475, 359), 7: (367, 420), 1: (430, 400), 2: (462, 428), 3: (510, 422), 4: (580, 380), 5: (548, 265), 6: (411, 245)})}
R0 = np.array([.5, .55, .6, .64, .69, .77, .86, .93, 1.])
def rad(phi, r): return np.interp(phi, np.arange(9) * 45, r)
def load(k):
    f, (x0, y0, x1, y1), side, m = A[k]; im = cv2.imdecode(np.fromfile(B + f, np.uint8), 1); H, W = im.shape[:2]; z = max(H, W) / 645; im = im[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)]; h = int(S * im.shape[0] / im.shape[1]); q = im.shape[1]
    small = cv2.resize(im, (S, h), interpolation=cv2.INTER_AREA); hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV).astype(float); hue = hsv[..., 0] * 2; lab = np.argmin([np.abs((hue - t + 180) % 360 - 180) for t in HUE], 0); dim = np.isin(lab, (0, 1)) | ((hue > 280) & (hue < 340)); lab[dim] = np.where(hsv[..., 2] < 165, 1, 0)[dim]; lab[(hsv[..., 1] < 85) | (hsv[..., 2] < 60)] = 7
    pts = {}
    for n, (u, v) in m.items():
        t = 0 if n == 'h' else EDGE[n]; r = 0 if n == 'h' else rad(min(t, 359.9), R0); a = np.radians(-t); p = (r * np.sin(a), side * .15 * (n == 'h'), r * np.cos(a)); pts[p] = ((u * 1.0065 * z - int(x0 * W)) / q, (v * 1.0065 * z - int(y0 * H)) / im.shape[0])
    cam, e = first(pts, S, h); return k, small, lab, cam, e
def draw(cam, s, w, h, n=70):
    """Sector at every pixel (7 = background), and the layer."""
    r, tall = s[:9], s[9]; M = R_.from_rotvec(cam[:3]).as_matrix(); f = np.exp(cam[6]) * w; y, x = np.mgrid[:h, :w] + .5; d = np.stack([(x - w / 2) / f - cam[3], (h / 2 - y) / f - cam[4], -np.ones_like(x)], -1) @ M; o = np.array([0, 0, np.exp(cam[5])]) @ M
    out = np.full((h, w), 7); lev = np.zeros((h, w)); D = d.reshape(-1, 3); a = (D * D).sum(1); b = D @ o; c = o @ o - 1.02; q = b * b - a * c; idx = np.flatnonzero(q > 0); D = D[idx]; q = np.sqrt(q[idx]); t0 = (-b[idx] - q) / a[idx]; t1 = (-b[idx] + q) / a[idx]
    def sd(P): rho = np.hypot(P[:, 0], P[:, 2]); phi = np.degrees(np.arctan2(-P[:, 0], P[:, 2])) % 360; q = rad(phi, r) / 2; return (np.hypot(rho - q, P[:, 1] / tall) - q), phi
    t = t0.copy(); live = np.arange(len(idx)); step = (t1 - t0) / n; prev = np.full(len(idx), 1.)
    for _ in range(n):
        if not len(live): break
        v, phi = sd(o + t[live, None] * D[live]); hit = v < 0; g = live[hit]
        if len(g):
            back = step[g] * v[hit] / (v[hit] - np.maximum(prev[g], 1e-6)); P = o + (t[g] - back)[:, None] * D[g]; ph = np.where(prev[g] > .1, phi[hit], np.degrees(np.arctan2(-P[:, 0], P[:, 2])) % 360); out.flat[idx[g]] = np.searchsorted(EDGE, ph, 'right') - 1; lev.flat[idx[g]] = P[:, 1]
        prev[live] = v; live = live[~hit]; t[live] += step[live]
    return np.clip(out, 0, 7), lev
def maps(l, s): return np.stack([cv2.GaussianBlur((l == i).astype(np.float32), (0, 0), s) for i in range(8)], -1)
def res(cam, s, lab, sig, T): return ((maps(draw(cam, s, lab.shape[1], lab.shape[0])[0], sig) - T)[::2, ::2]).ravel()
CS = np.array([.02, .02, .02, .01, .01, .08, .02]); SS = np.r_[np.full(9, .02), .04]
def cams(j):
    lab, cam, s, sig, n = j; T = maps(lab, sig); return cam + (least_squares(lambda x: res(cam + (x - 1) * CS, s, lab, sig, T), np.ones(7), diff_step=.4, max_nfev=n).x - 1) * CS
def grad(j):
    lab, cam, s, sig = j; T = maps(lab, sig); f = lambda c, q: res(c, q, lab, sig, T); r0 = f(cam, s); J = []
    for i in range(17): dc, ds = np.zeros(7), np.zeros(10); (dc if i < 7 else ds)[i if i < 7 else i - 7] = .5 * (CS[i] if i < 7 else SS[i - 7]); J.append((f(cam + dc, s + ds) - f(cam - dc, s - ds)))
    return r0, np.array(J).T
def dice(l, m): return np.mean([2 * ((l == i) & (m == i)).sum() / max(1, (l == i).sum() + (m == i).sum()) for i in range(7)])
if __name__ == '__main__':
    keys = sys.argv[1:] or list(A)
    with ProcessPoolExecutor(4) as ex:
        D = {k: [im, lab, cam, e] for k, im, lab, cam, e in ex.map(load, keys)}; s = np.r_[R0, 1.05]; print({k: (round(d[3] * 100, 1), round(dice(draw(d[2], s, S, d[1].shape[0])[0], d[1]), 3)) for k, d in D.items()}, flush=True)
        for k, c in zip(keys, ex.map(cams, [(D[k][1], D[k][2], s, 3, 7) for k in keys])): D[k][2] = c
        for sig in (2, 1.2, 1.2, 1.2):
            G = list(ex.map(grad, [(D[k][1], D[k][2], s, sig) for k in keys])); n = 7 * len(keys); H = np.zeros((n + 10, n + 10)); g = np.zeros(n + 10)
            for i, (r0, J) in enumerate(G): at = np.r_[7 * i:7 * i + 7, n:n + 10]; H[np.ix_(at, at)] += J.T @ J; g[at] += J.T @ r0
            # size and distance are one: the mouth's R stays 1
            H[n + 8, n + 8] += 1e6; d = -np.linalg.solve(H + np.diag(np.diag(H) * .05 + .5), g); d = np.clip(d, -1.5, 1.5)
            for i, k in enumerate(keys): D[k][2] = D[k][2] + d[7 * i:7 * i + 7] * CS
            s = s + d[n:] * SS; print(sig, s.round(3).tolist(), {k: round(dice(draw(D[k][2], s, S, D[k][1].shape[0])[0], D[k][1]), 3) for k in keys}, flush=True)
    for k in keys: print(k, '!cam=' + ','.join(str(round(float(v), 5)) for v in D[k][2]))
    P = np.array([[180, 90, 240], [130, 40, 90], [210, 140, 40], [40, 200, 130], [40, 230, 240], [30, 130, 250], [40, 30, 210], [255, 255, 255]], np.uint8); T = []
    for k in keys: im, lab, cam, _ = D[k]; m = P[draw(cam, s, S, lab.shape[0])[0]]; T.append(cv2.resize(np.hstack([im, P[lab], m, (im * .5 + m * .5).astype(np.uint8)]), (1600, int(400 * lab.shape[0] / S)), interpolation=1))
    cv2.imwrite('dev-assets/walls11/coil.png', np.vstack(T))
