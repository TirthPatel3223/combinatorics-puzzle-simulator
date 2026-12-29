"""The fine stage after ball.py fit: the middle of the dark groove nearest every point of every cut, and the camera that puts the cuts there.
First with the card's angles, then with the angles free, which measures them. python tools/cubeballs/snap.py 76-1 ...  (rewrites <photo>.json)"""
import sys; sys.path.insert(0, 'tools/cubeballs')
from ball import *

def project(P, R, cam):
    D = cam[3]; o = np.array([-cam[4] * D, -cam[5] * D, D]); v = P @ R.T - o; k = -D / v[:, 2]
    px = np.stack([(v[:, 0] * k - cam[4] * D) * cam[2] + cam[0], -(v[:, 1] * k - cam[5] * D) * cam[2] + cam[1]], 1)
    return px, ((P @ R.T) @ o - 1) / np.linalg.norm(v, axis=1)

def circle(a, half, t):
    u = unit(np.cross(a, [.31, .52, .8])); w = np.cross(a, u)
    return np.cos(half) * a + np.sin(half) * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * w)

# Two landmarks read off a photo by eye (shares of its width and height), where ball.py's blind search went astray.
S2, S3 = 2 ** -.5, 3 ** -.5
PINS = {'79-3': (([S3, S3, S3], .465, .492), ([0, 0, 1], .480, .027)), '77-3': (([0, S2, S2], .494, .644), ([S3, S3, S3], .470, .260)), '77-4': (([0, S2, S2], .450, .690), ([S3, S3, S3], .520, .314))}
def pinned(key, im):
    h, w = im.shape[:2]; m = im.min(2) < 225
    x, y = np.flatnonzero(m.any(0)), np.flatnonzero(m.any(1)); D = 4.; cam = np.array([(x[0] + x[-1]) / 2, (y[0] + y[-1]) / 2, (x[-1] - x[0] + y[-1] - y[0]) / 4 * np.sqrt(1 - 1 / D ** 2), D, 0, 0])
    frame = lambda a, b: np.stack([a, unit(np.cross(a, b)), np.cross(a, unit(np.cross(a, b)))], 1); (a, ax, ay), (b, bx, by) = PINS[key]
    P = unit(rays(np.array([[ax * w, ay * h], [bx * w, by * h]]), cam)[0]); print(key, 'landmarks', np.round(np.degrees(np.arccos(P[0] @ P[1])), 1), 'degrees apart, should be', np.round(np.degrees(np.arccos(np.dot(a, b))), 1))
    return frame(P[0], P[1]) @ frame(np.array(a, float), np.array(b, float)).T, cam

def snap(key):
    im = load(key); g = cv2.GaussianBlur(im.max(2).astype(np.float32), (0, 0), .8); h, w = im.shape[:2]
    r = json.load(open(f'{OUT}/{key}.json')); R, cam = pinned(key, im) if key in PINS else (np.array(r['R']), np.array(r['cam'], float)); cuts = model_of(key)[1]
    card = np.array([d for _, d in cuts], float); nd = len(card); T = np.linspace(0, 2 * np.pi, 180, endpoint=False); L = [(j, a) for j, (k, _) in enumerate(cuts) for a in AXES[k]]
    m = im.min(2) < 225
    cs = max(cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype(float)
    rim = cs[(cs[:, 0] > 2) & (cs[:, 1] > 2) & (cs[:, 0] < w - 3) & (cs[:, 1] < h - 3)][::6]

    def solve(R, cam, degs, reach, free):
        line, angle, Q = [], [], []
        for n, (j, a) in enumerate(L):
            q, face = project(circle(a, np.radians(degs[j]), T), R, cam); nor = unit(project(circle(a, np.radians(degs[j] + .5), T), R, cam)[0] - q)
            for i in np.flatnonzero(face > .3):
                x = np.arange(-reach - 7, reach + 7.01, .25); pt = q[i] + x[:, None] * nor[i]
                if pt.min() < 2 or pt[:, 0].max() > w - 3 or pt[:, 1].max() > h - 3: continue
                dark = cv2.remap(g, pt[None, :, 0].astype(np.float32), pt[None, :, 1].astype(np.float32), cv2.INTER_LINEAR)[0] < 75
                k = np.flatnonzero(dark & (np.abs(x) <= reach))
                if not len(k): continue
                lo = hi = k[np.abs(x[k]).argmin()]
                while lo > 0 and dark[lo - 1]: lo -= 1
                while hi < len(x) - 1 and dark[hi + 1]: hi += 1
                # A run that never ends is no groove but a black face.
                if lo == 0 or hi == len(x) - 1 or not 1.5 < (hi - lo) * .25 < 13: continue
                line.append(n); angle.append(T[i]); Q.append(q[i] + (x[lo] + x[hi]) / 2 * nor[i])
        line, angle, Q = np.array(line), np.array(angle), np.array(Q); u = np.array([1, 1, 2, .3, .02, .02]); lines = np.unique(line); order = np.concatenate([np.flatnonzero(line == n) for n in lines])

        def at(y):
            c = cam + y[3:9] * u; c[3] = max(c[3], 1.7)
            return R @ rv(y[:3] * .01).T, c, degs + (y[9:] if free else 0)
        def off(y):
            R1, c1, d1 = at(y); P, N = [np.concatenate([circle(L[n][1], np.radians(d1[L[n][0]] + more), angle[line == n]) for n in lines]) for more in (0, .5)]
            q = project(P, R1, c1)[0]; return ((q - Q[order]) * unit(project(N, R1, c1)[0] - q)).sum(1), c1
        def res(y):
            e, c1 = off(y); return np.r_[e, .15 * rays(rim, c1)[1] * c1[2] / 2, y[3:9] * .05]
        o = least_squares(res, np.zeros(9 + (nd if free else 0)), loss='soft_l1', f_scale=.8, diff_step=1e-3, max_nfev=30)
        return (*at(o.x), len(Q), float(np.median(np.abs(off(o.x)[0]))))

    for reach in ((14, 11, 9) if key in PINS else ()) + (7, 6, 5, 4, 3, 3): R, cam, _, n, e = solve(R, cam, card, reach, False)
    _, _, free, _, ef = solve(R, cam, card, 3, True)
    r.update(R=R.tolist(), cam=cam.tolist(), degs=card.tolist(), measured=free.tolist(), points=n, off=e, w=[.024, .019]); r['dice'] = sheet(key, im, r)
    json.dump(r, open(f'{OUT}/{key}.json', 'w'), indent=1)
    print(key, f'{n} points, median {e:.2f} px; measured', np.round(free, 2), f'({ef:.2f} px) dice {r["dice"]:.3f} cam', np.round(cam, 2), flush=True)

if __name__ == '__main__':
    for k in sys.argv[1:]: snap(k)
