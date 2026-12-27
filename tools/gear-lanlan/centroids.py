"""
Fit on sticker centroids (wide capture range): python centroids.py <in.json> <out.json> <rounds> <play 0/1> photo,photo..
Cameras and shell of one shape; every model sticker is matched to the nearest blob of the photo's sticker mask.
"""
import multiprocessing as mp
from fit import *  # noqa


def blobs(name, C):
    al, wt = target(name, C); m = ((al * wt) > .5).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, _, st, ce = cv2.connectedComponentsWithStats(m, connectivity=4); h, w = m.shape
    ok = [i for i in range(1, n) if 40 < st[i, 4] < .1 * h * w and st[i, 0] > 1 and st[i, 1] > 1 and st[i, 0] + st[i, 2] < w - 1 and st[i, 1] + st[i, 3] < h - 1]
    return ce[ok] + .5, st[ok, 4].astype(float)


def model_marks(a):
    name, cam, play, K, SH, RI = a; shape = PHOTOS[name][0]; sh = Shell(shape, SH[shape]); crop = crop_of(name); out = {}
    for j, (k, v, i, X) in enumerate(pose(home(shape, K, SH, RI, [f for f in range(len(sh.F)) if f in FACES[name]]), play)):
        q = ((project(cam, X, crop[3]) - crop[2]) * crop[1]).astype(np.float32); m = cv2.moments(q)
        if m['m00'] > 60: out[(k, v, i, sum(1 for t in out if t[:3] == (k, v, i)))] = (m['m10'] / m['m00'], m['m01'] / m['m00'], m['m00'])
    return out


def start(f): globals()['FACES'] = f


if __name__ == '__main__':
    S = json.load(open(os.path.join(OUT, sys.argv[1]))); names = sys.argv[5].split(','); shape = PHOTOS[names[0]][0]; rounds, withplay = int(sys.argv[3]), int(sys.argv[4]); K, SH, RI = S['K'], S['SH'], S['RI']
    SH[shape].setdefault('e', RI[shape]); cams = {n: (list(S['cams'][n]) + [0, 0])[:9] for n in names}; play = {n: load_play(S['spin'].get(n, {})) for n in names}
    if not withplay: play = {n: load_play({}) for n in names}
    free = [k for k in FREE[shape] if k not in ('e', 'rnd')]; tag = [('s', k) for k in free] + [('c', n, j) for n in names for j in range(7)] + ([('l', n, j) for n in names for j in range(9)] if withplay else [])
    H = [PSTEP[t[1]] if t[0] == 's' else STEP['cam'][t[2]] if t[0] == 'c' else 4e-3 for t in tag]; lam = 1e-2
    for rnd in range(rounds):
        F = {n: visible(cams[n], Shell(shape, SH[shape]), .12) for n in names}
        C = {n: S['cols'].get(n) or colours(n, cams[n], play[n], K, SH, RI) for n in names}; B = {n: blobs(n, C[n]) for n in names}
        with mp.Pool(12, start, (F,)) as pool:
            def run(xs):
                jobs = []
                for x in xs:
                    T = copy.deepcopy(SH); c2 = copy.deepcopy(cams); p2 = copy.deepcopy(play)
                    for t, d in zip(tag, x):
                        if t[0] == 's': T[shape][t[1]] += d
                        elif t[0] == 'c': c2[t[1]][t[2]] += d
                        else: p2[t[1]]['layers'][t[2]] += d
                    jobs += [(n, c2[n], p2[n], K, T, RI) for n in names]
                r = pool.map(model_marks, jobs, chunksize=1); return [r[i:i + len(names)] for i in range(0, len(r), len(names))]
            x = np.zeros(len(tag)); M = run([x])[0]; pairs = []
            for n, m in zip(names, M):
                ce, ar = B[n]
                for key, (u, v, a) in m.items():
                    if a < 120: continue
                    d = np.hypot(ce[:, 0] - u, ce[:, 1] - v) + 25 * abs(np.log(ar / a)); j = int(np.argmin(d))
                    if d[j] < max(30 - 5 * rnd, 12): pairs.append((n, key, ce[j]))
            def resid(M): return np.concatenate([np.subtract(dict(zip(names, M))[n].get(key, (*c, 0))[:2], c) for n, key, c in pairs])
            r0 = resid(M)
            for it in range(5):
                Ms = run([x + np.eye(len(tag))[i] * H[i] for i in range(len(tag))]); J = np.stack([(resid(m) - r0) / h for m, h in zip(Ms, H)], 1)
                w = 1 / np.sqrt(1 + (r0 / 4) ** 2); pri = np.array([1 / {'c': .15, 'kf': .2, 'ks': .2, 'kw': .2, 'qf': .03, 'qs': .03, 'tilt': 5}[t[1]] if t[0] == 's' else 1e-3 if t[0] == 'c' else 1 / .02 for t in tag])
                A = (J * w[:, None]).T @ J + np.diag(pri ** 2); g = (J * w[:, None]).T @ r0 + pri ** 2 * x; dx = -np.linalg.solve(A + lam * np.diag(np.diag(A)), g); r1 = resid(run([x + dx])[0])
                if np.abs(r1).mean() < np.abs(r0).mean(): x, r0 = x + dx, r1; lam /= 4
                else: lam *= 8
        for t, d in zip(tag, x):
            if t[0] == 's': SH[shape][t[1]] = float(SH[shape][t[1]] + d)
            elif t[0] == 'c': cams[t[1]][t[2]] = float(cams[t[1]][t[2]] + d)
            else: play[t[1]]['layers'][t[2]] = float(play[t[1]]['layers'][t[2]] + d)
        print(rnd, len(pairs), 'pairs, mean error', round(float(np.hypot(*r0.reshape(-1, 2).T).mean()), 2), 'px', {k: round(SH[shape][k], 4) for k in free}, flush=True)
    S['cams'].update(cams); S['SH'] = SH; S['spin'].update({n: save_play(play[n]) for n in names}); S['cols'].update(C); json.dump(S, open(os.path.join(OUT, sys.argv[2]), 'w'), indent=1)
