"""Where the cuts of the Icosahedron 77 (no. 68) lie: camera, size, neighbours' cuts and the way round of every seven-part face, by how
dark the photo is along them.   Run it through the gate:  python tools/icosa/seven.py [free] vp68-2 vp68-4"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from scipy.optimize import least_squares
import ball, stingray
from geom import unit
R_ = np.radians
def project(P, cam):
    cx, cy, sc, D, sa, sb = cam; o = np.array([-sa * D, -sb * D, D]); dv = P - o; k = -D / dv[:, 2]
    return cx + sc * (dv[:, 0] * k - sa * D), cy - sc * (dv[:, 1] * k - sb * D), (P @ o) > 1.12
def outline(im):
    """Middle and radius of the ball on the photo."""
    m = (im.min(2) < 235).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5))); c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    (x, y), r = cv2.minEnclosingCircle(c); return x, y, r
def lift(px, cam):
    """The place on the ball seen at a pixel, as the camera sees it."""
    cx, cy, sc, D, sa, sb = cam; o = np.array([-sa * D, -sb * D, D]); X = (px[0] - cx) / sc; Y = -(px[1] - cy) / sc; dv = np.array([X, Y, 0]) - o; b = o @ dv; q = dv @ dv
    return unit(o + dv * (-b - np.sqrt(max(b * b - q * (o @ o - 1), 0))) / q)
# Where the middles of the stars are, by eye, in parts of the photo's width and height.
STARS = {'vp68-2': [(.668, .379), (.216, .312), (.338, .958)], 'vp68-4': [(.1, .358), (.858, .318), (.553, .953)]}
def free(key):
    """Every face with an axis of its own: nothing is taken for granted about how they stand to each other."""
    im = ball.load(key); h, w = im.shape[:2]; x0, y0, r0 = outline(im); v = im.max(2).astype(np.float32) / 255; best = None
    def camera(z): D = 2.7 + z[0]; return np.array([x0 + 4 * z[1], y0 + 4 * z[2], (r0 + 3 * z[3]) * np.sqrt(1 - 1 / D ** 2), D, 0, 0])
    for D0 in (2.2, 2.7, 3.4, 5):
        z = np.zeros(4); z[0] = D0 - 2.7; ax = [lift((px * w, py * h), camera(z)) for px, py in STARS[key]]; fr = [np.linalg.svd(a[None])[2][1:] for a in ax]; ph = np.zeros(len(ax)); sh = np.array([27, 41.8, 27.])
        def res(q, V, only=None, dens=1):
            cam = camera(q[:4]); out = []; s_ = sh + q[4:7]
            for k in range(len(ax)):
                if only is not None and k != only: continue
                f = unit(ax[k] + .1 * q[7 + 3 * k] * fr[k][0] + .1 * q[8 + 3 * k] * fr[k][1]); t = unit(fr[k][0] - (fr[k][0] @ f) * f)
                for i, c in enumerate(around(f, t, ph[k] + 10 * q[9 + 3 * k], *s_)):
                    a, b, vis = project(c, cam); ok = vis & np.isfinite(a) & (c[:, 2] > .3); m = [np.where(ok, e, 0).astype(np.float32).reshape(1, -1) for e in (a, b)]
                    out.append(np.where(ok, cv2.remap(V, *m, cv2.INTER_LINEAR).ravel(), 0.) * (1.5 if i == 0 else 1) + np.where(ok, 0, .35))
            return np.concatenate(out)
        n = 7 + 3 * len(ax); q = np.zeros(n); q[0] = z[0]; big = cv2.GaussianBlur(v, (0, 0), 4)
        for k in range(len(ax)):
            c = []
            for p in np.arange(0, 360 / 7, 3): ph[k] = p; c.append((np.mean(res(q, big, k)), p))
            ph[k] = min(c)[1]
        for blur in (5, 3, 1.5):
            V = cv2.GaussianBlur(v, (0, 0), blur); o = least_squares(lambda y: np.r_[res(y, V), y[1:4] * 1.5, y[4:7] * .5], q, max_nfev=14, diff_step=1e-3, x_scale=np.r_[1, 1, 1, 1, 1, 1, 1, np.ones(n - 7) * .5]); q = o.x
        if best is None or o.cost < best[0]:
            F_ = [unit(ax[k] + .1 * q[7 + 3 * k] * fr[k][0] + .1 * q[8 + 3 * k] * fr[k][1]) for k in range(len(ax))]; best = (o.cost, D0, camera(q[:4]), sh + q[4:7], F_, [(unit(fr[k][0] - (fr[k][0] @ F_[k]) * F_[k]), ph[k] + 10 * q[9 + 3 * k]) for k in range(len(ax))])
        print(key, 'D0', D0, 'cost %.1f' % o.cost, 'D %.2f' % camera(q[:4])[3], 'shape', np.round(sh + q[4:7], 2), flush=True)
    cost, _, cam, s_, F_, T = best; print(key, 'angles between faces', [(i, j, round(float(np.degrees(np.arccos(F_[i] @ F_[j]))), 2)) for i in range(len(F_)) for j in range(i)])
    for i in range(len(F_)):
        for j in range(len(F_)):
            if i != j:
                t, p = T[i]; n_ = np.cross(F_[i], t); g = np.degrees(np.arctan2(F_[j] @ n_, F_[j] @ t)); print(f'  ring of {i} seen from the way to {j}: {((p - g + 180 / 7) % (360 / 7)) - 180 / 7:.1f} degrees off')
    z = 1.6; qv = cv2.resize(im, None, fx=z, fy=z)
    for f, (t, p) in zip(F_, T):
        for i, c in enumerate(around(f, t, p, *s_)):
            for u, y, k in zip(*project(c, cam)):
                if k and np.isfinite(u): cv2.circle(qv, (int(u * z), int(y * z)), 1, (255, 0, 255) if i == 0 else (255, 255, 255), -1)
    cv2.imwrite(f'{ball.OUT}/q-{key}.png', qv); json.dump(dict(photo=key, cam=cam.tolist(), shape=s_.tolist(), axes=[f.tolist() for f in F_], rings=[[t.tolist(), float(p)] for t, p in T], cost=cost), open(f'{ball.OUT}/seven-{key}.json', 'w'))
def around(f, t, phase, r, d, ri, order=7):
    n = np.cross(f, t); th = np.linspace(0, 2 * np.pi, 160, endpoint=False); out = [np.cos(R_(r)) * f + np.sin(R_(r)) * (np.cos(th)[:, None] * t + np.sin(th)[:, None] * n)]
    for k in range(order):
        a = R_(phase) + 2 * np.pi * k / order; c = np.cos(R_(d)) * f + np.sin(R_(d)) * (np.cos(a) * t + np.sin(a) * n); u = unit(np.cross(c, f)); w = np.cross(c, u)
        half = np.linspace(-1, 1, 90) * R_(62); q = np.cos(R_(ri)) * c + np.sin(R_(ri)) * (np.sin(half)[:, None] * u + np.cos(half)[:, None] * (w if w @ f > 0 else -w)); out.append(np.where((q @ f > np.cos(R_(r - .6)))[:, None], q, np.nan))
    return out
def turn(axis, deg, p):
    a = R_(deg); return p * np.cos(a) + np.cross(axis, p) * np.sin(a) + axis * (axis @ p) * (1 - np.cos(a))
def faces():
    """The twelve seven-part faces in the app's frame (fit-out/stingray/frame.json), by the colours they have on the photos."""
    d = json.load(open(f'{ball.OUT}/frame.json')); F, E = np.array(d['F']), np.array(d['E']); sq = [e for e in E if abs(e @ E[0]) < 1e-6 or e @ E[0] > .999]
    cube = [f for f in F if all(abs(abs(f @ e) - 3 ** -.5) < 1e-6 for e in sq)]; rest = [f for f in F if not any(f @ c > .999 for c in cube)]; mate = lambda f: next(g for g in rest if .7 < f @ g < .99)
    A = rest[0]; B = mate(A); c = turn(A, -120, B); d = turn(A, 120, B); n = dict(green=A, blue=B, yellow=turn(c, -120, A), grey=turn(c, 120, A), cyan=turn(d, -120, A), pink=turn(d, 120, A))
    for f in rest:
        if not any(f @ g > .999 for g in n.values()): n[f'far{len(n)}'] = f
    assert len(n) == 12; return n, mate, cube
SEEN = {'vp68-2': dict(green=(.668, .379), blue=(.216, .312), pink=(.338, .958)), 'vp68-3': dict(green=(.677, .392), blue=(.215, .33), pink=(.385, .97)),
        'vp68-4': dict(green=(.1, .358), yellow=(.858, .318), grey=(.553, .953)), 'vp68-5': dict(blue=(.53, .26), green=(.477, .74))}
def fixed(keys, r=27.3, d=41.81):
    """Camera of every photo with the faces of an icosahedron, and which neighbour every ring is in line with: 0 its partner, +1 the one 120 degrees anticlockwise from it, -1 the other."""
    n, mate, _ = faces(); total = {}
    for key in keys:
        im = ball.load(key); h, w = im.shape[:2]; x0, y0, r0 = outline(im); v = im.max(2).astype(np.float32) / 255; names = list(SEEN[key]); P = np.array([n[k] for k in names]); best = None
        from scipy.spatial.transform import Rotation as Rot
        def camera(q): D = q[3]; return np.array([x0 + 4 * q[4], y0 + 4 * q[5], (r0 + 3 * q[6]) * np.sqrt(1 - 1 / D ** 2), D, 0, 0])
        def dark(q, k, off, V):
            R = Rot.from_rotvec(q[:3]).as_matrix() @ R0; f = n[k]; t = unit(mate(f) - (mate(f) @ f) * f); out = []
            for i, c in enumerate(around(f, t, off * 120, r, d, r)):
                a, b, vis = project(c @ R.T, camera(q)); ok = vis & np.isfinite(a) & ((c @ R.T)[:, 2] > .3); m = [np.where(ok, e, 0).astype(np.float32).reshape(1, -1) for e in (a, b)]
                out.append(np.where(ok, cv2.remap(V, *m, cv2.INTER_LINEAR).ravel(), 0.) * (1.5 if i == 0 else 1) + np.where(ok, 0, .3))
            return np.concatenate(out)
        for D in (2.4, 2.7):
            q = np.array([0, 0, 0, D, 0, 0, 0.]); L = np.array([lift((a * w, b * h), camera(q)) for a, b in SEEN[key].values()]); R0 = Rot.align_vectors(L, P)[0].as_matrix()
            for blur in (6, 4, 2.5, 1.5):
                V = cv2.GaussianBlur(v, (0, 0), blur); see = [k for k in n if (R0 @ n[k])[2] > .4]; on = {k: min((-1, 0, 1), key=lambda o: np.mean(dark(q, k, o, V))) for k in see}
                o = least_squares(lambda y: np.r_[np.concatenate([dark(y, k, on[k], V) for k in see]), y[4:] * 1.5], q, max_nfev=12, diff_step=1e-4, x_scale=[.05, .05, .05, .3, 1, 1, 1]); q = o.x
            rows = {k: [round(float(np.mean(dark(q, k, o_, V))), 3) for o_ in (-1, 0, 1)] for k in see}
            if best is None or o.cost < best[0]: best = (o.cost, q, R0, rows)
        cost, q, R0, rows = best; R = Rot.from_rotvec(q[:3]).as_matrix() @ R0; cam = camera(q); print(key, 'cost %.1f D %.2f' % (cost, cam[3]), 'darkness along the ring at -1, 0, +1:', rows, flush=True)
        for k, l in rows.items(): total.setdefault(k, []).append((R @ n[k])[2] * (np.array(l) - min(l)))
        z = 1.6; qv = cv2.resize(im, None, fx=z, fy=z)
        for k, l in rows.items():
            f = n[k]; t = unit(mate(f) - (mate(f) @ f) * f)
            for i, c in enumerate(around(f, t, (int(np.argmin(l)) - 1) * 120, r, d, r)):
                for u, y, ok in zip(*project(c @ R.T, cam)):
                    if ok and np.isfinite(u): cv2.circle(qv, (int(u * z), int(y * z)), 1, (255, 0, 255) if i == 0 else (255, 255, 255), -1)
        cv2.imwrite(f'{ball.OUT}/q-{key}.png', qv); json.dump(dict(photo=key, R=R.tolist(), cam=cam.tolist(), degs=[r], w=[.02, .014], loss=cost), open(f'{ball.OUT}/{key}.json', 'w'))
    print({k: (int(np.argmin(sum(l))) - 1, np.round(sum(l), 3).tolist()) for k, l in total.items()})
if __name__ == '__main__':
    if sys.argv[1] == 'free':
        for key in sys.argv[2:]: free(key)
    else: fixed(sys.argv[1:])
