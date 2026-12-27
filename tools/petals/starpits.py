"""How deep the pits of the Super Star are, how low its five-pointed corners: from corners and pits marked by eye on two photos, both
cameras free. python tools/petals/starpits.py D   Pit = a * five + b * (six + six'), all unit vectors."""
import sys, json; sys.path[:0] = ['tools/petals']
import numpy as np
exec(open('tools/petals/starfit.py', encoding='utf8').read().split('J = json.load')[0])
PITS = [[(510, 235), (380, 325), (415, 490), (555, 590), (695, 485), (650, 325), (232, 295), (290, 630), (395, 770), (540, 730)], [(350, 400), (500, 490), (650, 410), (235, 505), (330, 655), (480, 648), (360, 225), (510, 165), (655, 250), (760, 510)]]
J = json.load(open('tools/rounds/photos.json'))['verypuzzle-super-star']; T5, T6 = np.array(T5), np.array(T6)
TRI = [(i, a, b) for i in range(12) for a in range(20) for b in range(a) if T5[i] @ T6[a] > .74 and T5[i] @ T6[b] > .74 and T6[a] @ T6[b] > .74]; assert len(TRI) == 60
def meet(p5, p6): s = np.array([T5[TRI[0][0]], T6[TRI[0][1]], T6[TRI[0][2]]]); x = np.linalg.solve(s, [p5, p6, p6]); q = np.linalg.solve(s.T, x); return q[0], q[1]
a0, b0 = meet(np.sqrt((5 + 2 * 5 ** .5) / 15), 5 ** .5 / 3); print('the model: low %.4f a %.4f b %.4f' % (LOW, a0, b0)); data = []
for (f, (x0, y0, size), pts, _), pit, j in zip(SHOTS, PITS, J):
    im = load(f'{D}/{f}'); h, w = im.shape[:2]; k = w / cv2.imread(f'{D}/{f}').shape[1]; data.append(((np.array(pts, float)[:, :2] * size / 960 + [x0, y0]) * k, (np.array(pit, float) * size / 960 + [x0, y0]) * k, w, h, np.array(j['cam'])))
def points(low, a, b): return np.r_[T5 * low, T6], np.array([a * T5[i] + b * (T6[p] + T6[q]) for i, p, q in TRI])
def near(cam, X, P, w, h): xy = project(cam, X, w, h); z = Rot.from_rotvec(cam[:3]).apply(X)[:, 2]; return (np.linalg.norm(P[:, None] - xy[None], axis=2) + 1e4 * (z < -.05)[None]).argmin(1)
v = np.r_[LOW, a0, b0, data[0][4], data[1][4]]
for free in (0, 1):
    for _ in range(6):
        idx = [(near(v[3 + 7 * i:10 + 7 * i], points(*v[:3])[0], d[0], d[2], d[3]), near(v[3 + 7 * i:10 + 7 * i], points(*v[:3])[1], d[1], d[2], d[3])) for i, d in enumerate(data)]
        def res(x, split=0):
            q = np.r_[x[:3] if free else v[:3], x[3:]]; X, Y = points(*q[:3]); return np.concatenate([np.concatenate([(project(q[3 + 7 * i:10 + 7 * i], X[t], d[2], d[3]) - d[0]).ravel(), (project(q[3 + 7 * i:10 + 7 * i], Y[p], d[2], d[3]) - d[1]).ravel()]) for i, (d, (t, p)) in enumerate(zip(data, idx))])
        s = least_squares(res, v, loss='soft_l1', f_scale=3); v = np.r_[s.x[:3] if free else v[:3], s.x[3:]]
    r = res(v).reshape(-1, 2); print('free' if free else 'fixed', 'rms px %.2f' % np.sqrt((r ** 2).sum(1).mean()), 'low %.4f a %.4f b %.4f' % tuple(v[:3]), 'corners matched', [len(set(t)) for t, _ in idx], 'pits', [len(set(p)) for _, p in idx])
    print(np.round(np.linalg.norm(r, axis=1), 1).tolist())
J = json.load(open('tools/rounds/photos.json')); mesh = json.load(open('fit-out/assorted/mesh/verypuzzle-super-star.json'))['right']
for i, p in enumerate(J['verypuzzle-super-star']):
    p['cam'] = [round(float(x), 4) for x in v[3 + 7 * i:10 + 7 * i]]; im = load(f"{D}/{p['photo']}"); h, w = im.shape[:2]; tag, who = render(mesh, np.array(p['cam']), (w, h), 1, lambda q: q); got = {}
    for s in range(32):
        m = cv2.erode(((tag == s) & (who >= 0)).astype(np.uint8), np.ones((5, 5))) > 0
        if m.sum() > 20: q = im[m].astype(int); q = q[np.ptp(q, 1) >= np.percentile(np.ptp(q, 1), 40)]; got[s] = '#%02x%02x%02x' % tuple(int(x) for x in np.median(q, axis=0)[::-1]) + f' {m.sum()}'
    print(p['photo'], got)
json.dump(J, open('tools/rounds/photos.json', 'w'), indent=1)
