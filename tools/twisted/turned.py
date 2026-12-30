"""python tools/twisted/turned.py   the Mirror Crazy from two photos at once: the solved one of points2.py and one with the layer of the logo
on top and the other one turned. The marks are read by hand. Writes fit-out/twisted/crazy-mirror.json, with how far the layer is turned."""
from points2 import *
Yb = np.array([0, 1., 0])
# On the logo's side: a runs to the right and b towards the eye, each with '-', its cuts 1 and 2 and '+'; h: '+' the logo's side, 0 the cut between the layers.
TOP = 'a-b-+:360,28 a+b-+:1342,155 a+b++:1213,890 a-b++:3,745 a1b-+:726,80 a2b-+:986,112 a1b++:475,795 a2b++:785,845 a-b1+:262,222 a-b2+:178,400 a+b1+:1310,345 a+b2+:1262,525 a1b1+:668,268 a2b1+:935,302 a1b2+:598,445 a2b2+:875,488 a-b+0:72,965 a+b+0:1200,1105 a1b+0:495,1010 a2b+0:785,1055'
# On the turned layer: its corner next to the eye and the one to the right, at the cut (0) and at the far side (-).
RING = [('near', 0, (822, 1208)), ('near', 1, (832, 1438)), ('right', 0, (1427, 590)), ('right', 1, (1397, 828)), ('left1', 1, (340, 1130)), ('left2', 1, (540, 1258))]
px = lambda q: (q[0] / 2 + 40, q[1] / 2 + 40)
def top_marks():
    return [(w[:5], px(tuple(map(float, w[6:].split(','))))) for w in TOP.split()]
def body(t, A):
    """middle, cut, half height, half depth -> the places of the marks for a body whose direction A points to the right"""
    m, c, h = t[:3], t[3], np.array([1, t[4], t[5]]); B = np.cross(A, -Yb)
    def along(D, w):
        k = int(np.argmax(np.abs(D))); s = D[k]
        return D * {'-': -h[k], '+': h[k], '1': s * m[k] - c, '2': s * m[k] + c}[w]
    return along, B, m, c, h
def places(t, A, phi, corner):
    along, B, m, c, h = body(t, A); out = [along(A, w[1]) + along(B, w[3]) + (-Yb * h[1] if w[4] == '+' else Yb * m[1]) for w, _ in top_marks()]
    R = cv2.Rodrigues(Yb * phi)[0]; q = np.array([m[0], 0, m[2]])
    # The corners of the turned layer in the order they come round, and the cuts on the side between 'near' and the corner before it.
    ring = [np.array([1, 0, 1.]), np.array([1, 0, -1.]), np.array([-1, 0, -1.]), np.array([-1, 0, 1.])]; ring = [r * h for r in ring]; near, right, left = ring[corner], ring[(corner - 1) % 4], ring[(corner + 1) % 4]; e = (near - left) / np.linalg.norm(near - left); at = lambda s: left + e * (e @ (q - left) + s * c)
    P = {'near': near, 'right': right, 'left1': at(-1), 'left2': at(1)}
    for n, low, _ in RING: out.append(R @ (P[n] - q) + q + Yb * (h[1] if low else m[1]))
    return np.array(out)
if __name__ == '__main__':
    n0, (o, M0, _) = next(iter(MIRROR.items())); P0 = Photo(n0, corners=[(np.nan,) * 2] * 6 + [(1, 1)]); P1 = Photo('m332/cubein-4.jpg', corners=[(np.nan,) * 2] * 6 + [(1, 1)])
    size = lambda t: ([[t[0] - t[3], t[0] + t[3]], [t[1]], [t[2] - t[3], t[2] + t[3]]], np.array([-1, -t[4], -t[5]]), np.array([1, t[4], t[5]]))
    t0 = np.array([.113, -.104, -.083, .26, .67, .996]); q0 = np.array([m[1] for m in M0]); q1 = np.array([m[1] for m in top_marks()] + [px(r[2]) for r in RING]); best = None
    for A in (np.array(v, float) for v in (((0, 0, -1),) if 'all' not in sys.argv else ((1, 0, 0), (0, 0, -1), (-1, 0, 0), (0, 0, 1)))):
        for corner in range(4):
            for phi in np.radians([-60, -35, 35, 60]):
                X = places(t0, A, phi, corner); k = len(top_marks())
                if best is None or True:
                    c1 = camera([tuple(v) for v in q1[:k]], P1.size, P=X[:k])[0]
                    f = lambda x: np.r_[(project(x[:7], places(t0, A, x[9], corner), P1.size) + 100 * x[7:9] - q1).ravel(), x[7:9] * 15]
                    b = least_squares(f, np.r_[c1, 0, 0, phi], loss='soft_l1', f_scale=3, x_scale='jac', max_nfev=60)
                    if best is None or b.cost < best[0]: best = b.cost, A, corner, b.x; print('A', A, 'corner', corner, 'cost', round(b.cost, 1), 'turned', np.degrees(b.x[9]).round(1))
    _, A, corner, x1 = best
    def res(x):
        t, a, b = x[:6], x[6:15], x[15:25]
        return np.r_[(project(a[:7], np.array([place(size(t), m[0]) for m in M0]), P0.size) + 100 * a[7:] - q0).ravel(), a[7:] * 15, (project(b[:7], places(t, A, b[9], corner), P1.size) + 100 * b[7:9] - q1).ravel(), b[7:9] * 15]
    c0 = camera([tuple(v) for v in q0], P0.size, P=np.array([place(size(t0), m[0]) for m in M0]))[0]
    b = least_squares(res, np.r_[t0, c0, 0, 0, x1], loss='soft_l1', f_scale=3, x_scale='jac', max_nfev=400); t = b.x[:6]; e = res(b.x); n = 2 * len(q0)
    for w, v in (('solved', e[:n]), ('turned', e[n + 2:-2])): v = np.hypot(*v.reshape(-1, 2).T); print(w, 'marks off by', np.median(v).round(1), 'at most', v.max().round(1), v.round(1).tolist())
    print('middle', t[:3].round(4), 'cut', t[3].round(4), 'half', t[4:].round(4), 'turned', np.degrees(b.x[24]).round(2), 'lens', (100 * b.x[13:15]).round(1), (100 * b.x[22:24]).round(1), 'A', A)
    phi = math.remainder(b.x[24], 2 * math.pi); q = np.array([t[0], 0, t[2]]); cams, turned = {}, {}
    def widened(p, c):
        # The lens's middle off the picture's: the picture is made wider on one side.
        m = 100 * c[7:9]; w, h = p.size; a, d = (int(round(2 * abs(v))) for v in m); im = Image.new('RGB', (w + a, h + d), p.im.getpixel((2, 2))); im.paste(p.im, (a if m[0] < 0 else 0, d if m[1] < 0 else 0)); im.save(PH + p.name[:-4] + '-lens.jpg', quality=95)
        c = c[:7].copy(); c[6] += math.log(max(p.size) / max(im.size)); return p.name[:-4] + '-lens.jpg', c
    n, c = widened(P0, b.x[6:15]); cams[n] = [c.tolist(), np.eye(3).tolist()]
    # layover.py turns the layer of the logo and leaves the other: the same picture with the camera turned along.
    n, c = widened(P1, b.x[15:25]); Rc, F = cv2.Rodrigues(c[:3])[0], cv2.Rodrigues(Yb * phi)[0]; s = Rc @ (q - F @ q) + [c[3], c[4], -math.exp(c[5])]; c = np.r_[cv2.Rodrigues(Rc @ F)[0].ravel(), s[0], s[1], math.log(-s[2]), c[6]]
    cams[n] = [c.tolist(), np.eye(3).tolist()]; turned[n] = [0, round(-math.degrees(phi), 2)]
    json.dump({'t': [0, 0, 0, *t[:4].tolist(), .584, 0, .037, .034, .05, *t[4:].tolist()], 'cams': cams, 'turned': turned}, open(OUT + 'crazy-mirror.json', 'w')); print(turned)
