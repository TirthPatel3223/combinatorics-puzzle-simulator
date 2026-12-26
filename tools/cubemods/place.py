"""Places the final mesh in every photo: python tools/cubemods/place.py [id...]  -> fit-out/cubemods/place-<id>.json for layover.py.

Only the camera moves (7 numbers), and which of the solid's rotations faces it. Points on the mesh's stickers should be
coloured in the photo and points on the plastic beside them black; the solid's outline should be the photo's.
"""
import sys, json, os; sys.path.insert(0, 'tools/cubemods')
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
from pose import load, project, away
from layover import P, hull_of
from fit import GROUP
B = 'dev-assets/cubes26/'
MORE = {  # id -> further photos beside those of the fit
    'qiyi-clover-cube': ['photos/qiyi-clover-cube-6'], 'limcube-hyperv': ['plus-cube-hybrid-puzzle-2.', 'plus-cube-hybrid-puzzle-6.', 'plus-cube-hybrid-puzzle-8.', 'plus-cube-hybrid-puzzle-9.'],
    'limcube-crucis-cube-v1': ['skewb-hybrid-puzzle-0.', 'skewb-hybrid-puzzle-4.'], 'limcube-crucis-mixup-cube': ['mixup-cube-3d-printed-1.', 'mixup-cube-3d-printed-3.']}
NOT = ['hyperv-2x2x2-offset-skewb-plus-0', 'superz-2x2x2-skewb-cube-0', 'wonderz-6', 'clover-cube-3.']  # stickerless, boxed, taken apart
def cloud(mesh, n=9000):
    """Points of the outside with their normals, and whether each is on a sticker."""
    rng = np.random.default_rng(1); T, C = [], []
    for b in mesh:
        if b['i']: p = np.array(b['p']).reshape(-1, 3); t = np.array(b['i']).reshape(-1, 3); T.append(p[t]); C.append(np.array(b['c'])[t[:, 0]] >= 0)
    T, C = np.concatenate(T), np.concatenate(C); N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); a = np.linalg.norm(N, axis=1); N = N / np.maximum(a, 1e-12)[:, None]
    hull = np.unique(np.concatenate([np.array(b['p']).reshape(-1, 3) for b in mesh if b['i']]).round(3), axis=0); far = np.unique(np.concatenate([(hull @ Rot.random(100, random_state=k).apply([0, 0, 1]).T).argmax(0) for k in range(8)])); shell = hull[far]
    out = []
    for on in (True, False):
        m = C == on
        # black only where it lies level with the outside: its normal looks away from the middle and nothing covers it
        if not on: m &= (N * T.mean(1)).sum(1) > .97 * np.max([(N @ s) for s in shell[::7]], 0)
        w = a * m; i = rng.choice(len(T), n, p=w / w.sum()); u = np.sort(rng.random((n, 2)), 1); q = T[i, 0] * u[:, :1] + T[i, 1] * (u[:, 1:] - u[:, :1]) + T[i, 2] * (1 - u[:, 1:]); out.append((q, N[i]))
    return out, shell
def keep(name):
    ((S, SN), (K, KN)), shell = cloud(json.load(open(f'fit-out/cubemods/mesh/{name}.json'))['right']); np.savez(f'fit-out/cubemods/hull/{name}.npz', S=S, SN=SN, K=K, KN=KN, shell=shell)
def one(job):
    name, path, starts, tries, plain = job; cv2.setNumThreads(1); C = json.load(open('fit-out/cubemods/cams.json')); crop = (C[path]['arg'].split('@') + [''])[1] if path in C else ''; im = load(path, [float(x) for x in crop.split(',')] if crop else None); h, w = im.shape[:2]
    z = np.load(f'fit-out/cubemods/hull/{name}.npz'); S, SN, K, KN, shell = (z[x] for x in ('S', 'SN', 'K', 'KN', 'shell')); D = hull_of(path, im); v = cv2.medianBlur(im, 3).max(2).astype(np.float32); u = max(h, w) / 100
    lit = np.percentile(v[v < 250], 80) if (v < 250).any() else 200; mask = np.clip((v - 60) / max(20, min(150, .6 * lit) - 60), 0, 1)
    if D is not None: inside = np.zeros((h, w), np.uint8); cv2.fillPoly(inside, [D.round().astype(int)], 1); mask = mask * inside
    L = [cv2.GaussianBlur(mask, (0, 0), s * u) for s in (1.6, .7, .3)]; look = lambda A, xy: cv2.remap(A, xy[:, 0].astype(np.float32).reshape(-1, 1), xy[:, 1].astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR, borderValue=0).ravel()
    def seen(cam, G, P0, N0): r = Rot.from_rotvec(cam[:3]); q = r.apply(P0 @ G.T); n = r.apply(N0 @ G.T); e = np.array([0, 0, np.exp(cam[5])]) + 0; return ((e - q) * n).sum(1) > .12 * np.linalg.norm(e - q, axis=1)
    def go(cam, G, levels, nfev, rim=1.):
        cam = np.array(cam, float)
        for l in levels:
            a, b = seen(cam, G, S, SN), seen(cam, G, K, KN); s, k = (S[a] @ G.T)[:2500], (K[b] @ G.T)[:2500]; sh = shell @ G.T
            def res(c):
                out = [1 - look(L[l], project(c, s, w, h)), look(L[l], project(c, k, w, h))]
                if D is not None and rim: H = cv2.convexHull(project(c, sh, w, h).astype(np.float32))[:, 0]; out.append(away(D[::3], H) / u * .8 * (len(s) / len(D[::3])) ** .5 * .1 * rim)
                return np.concatenate(out)
            f = lambda c: np.r_[res(c), 3 * (c[5] - cam0[5])]; cam0 = cam.copy(); r = least_squares(f, cam, max_nfev=nfev, x_scale=[.02, .02, .02, .01, .01, .3, .3], diff_step=2e-4, loss='soft_l1', f_scale=.5); cam = r.x
        return r.cost / len(s), cam
    R0 = GROUP if tries else [np.eye(3)]; best = None
    for c, G in starts:
        for g in (R0 if G is None else [np.array(G)]):
            e, cam = go(c, g, (0,), 6)
            if best is None or e < best[0]: best = (e, cam, g)
    G = best[2]; ends = [go(best[1], G, (0, 1, 1, 2), 25)[1], *[c for c, g in starts if g is not None], go(best[1], G, (1, 1, 2), 25, 0)[1]]; ends += [go(c, G, (2, 2), 25, 0)[1] for c in ends]
    def sharp(cam): a, b = seen(np.array(cam), G, S, SN), seen(np.array(cam), G, K, KN); return float(np.mean(1 - look(L[2], project(np.array(cam), S[a] @ G.T, w, h))) + np.mean(look(L[2], project(np.array(cam), K[b] @ G.T, w, h))))
    ends = [np.array(c, float).tolist() for c in sorted(ends, key=sharp)]; return path, sharp(ends[0]), ends, best[2].tolist()
def main(names):
    jobs = []
    for name in names:
        fit, part, plain = P[name]
        if plain or name in ('qiyi-six-spot-cube',): continue
        J = json.load(open(f'fit-out/cubemods/fit-{fit}.json'))['cams'] if os.path.exists(f'fit-out/cubemods/fit-{fit}.json') else {}; C = json.load(open('fit-out/cubemods/cams.json')); H = json.load(open('fit-out/cubemods/marked.json')) if os.path.exists('fit-out/cubemods/marked.json') else {}
        paths = [f.split('@')[0] for f in J]; paths = [p for p in paths if not part or any(x in p for x in part.split('|'))] + [p for p in C if any(x in p for x in MORE.get(name, []))] + list(H.get(name, {}))
        for p in dict.fromkeys(paths):
            if any(x in p for x in NOT): continue
            fc = next((c for f, c in J.items() if f.split('@')[0] == p), None); starts = []
            if fc: starts.append((fc['cam'], fc['M']))
            if p in H.get(name, {}): starts.append((H[name][p]['cam'], H[name][p]['M']))
            if p in C and C[p]['rms'] < 5: starts.append((C[p]['cam'], fc['M'] if fc else None))
            turns = name in ('limcube-wonderz', 'limcube-2x2-maple-leaf-cube') or not fc and name in ('limcube-hyperv', 'shattered-eye-cube'); jobs.append((name, p, [(c, None if turns else m) for c, m in (starts if turns else [(c, m or np.eye(3).tolist()) for c, m in starts])], turns, plain))
    out = {}
    with ProcessPoolExecutor(8) as ex:
        list(ex.map(keep, dict.fromkeys(j[0] for j in jobs)))
        for j, (p, e, cam, G) in zip(jobs, ex.map(one, jobs)): out.setdefault(j[0], {})[p] = dict(cam=cam[0], M=G, others=cam[1:]); json.dump(dict(cams=out[j[0]]), open(f'fit-out/cubemods/place-{j[0]}.json', 'w')); print(j[0], p.split('/')[-1][:60], round(e, 4), flush=True)
if __name__ == '__main__': main(sys.argv[1:] or list(P))
