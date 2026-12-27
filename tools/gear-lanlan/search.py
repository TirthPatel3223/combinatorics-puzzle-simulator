"""
Search without derivatives (CMA-ES), for when the Gauss-Newton fit sits in a local optimum.

    python search.py <in.json> <out.json> cams  <generations> photo,photo..     every camera on its own, in parallel
    python search.py <in.json> <out.json> shape <generations> photo,photo..     one shape: its cameras, shell, rim and its own outlines together
"""
import multiprocessing as mp
from fit import *  # noqa

BLUR = float(os.environ.get('BLUR', 3))


class Cma:
    def __init__(self, x, s, lam=None, seed=1):
        n = len(x); self.n, self.m, self.sig, self.s = n, np.array(x, float), 1.0, np.array(s, float); self.lam = lam or 4 + int(3 * np.log(n)); mu = self.lam // 2
        w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); self.w = w / w.sum(); self.mu = 1 / (self.w ** 2).sum(); e = self.mu
        self.cc, self.cs = (4 + e / n) / (n + 4 + 2 * e / n), (e + 2) / (n + e + 5); self.c1 = 2 / ((n + 1.3) ** 2 + e); self.cm = min(1 - self.c1, 2 * (e - 2 + 1 / e) / ((n + 2) ** 2 + e))
        self.d = 1 + 2 * max(0, np.sqrt((e - 1) / (n + 1)) - 1) + self.cs; self.pc, self.ps, self.C = np.zeros(n), np.zeros(n), np.eye(n); self.B, self.D = np.eye(n), np.ones(n)
        self.chi = np.sqrt(n) * (1 - 1 / (4 * n) + 1 / (21 * n * n)); self.r = np.random.default_rng(seed); self.t = 0; self.best = (1e9, self.m.copy())

    def ask(self): self.Y = (self.r.normal(size=(self.lam, self.n)) * self.D) @ self.B.T; return self.m + self.sig * self.Y * self.s

    def tell(self, X, f):
        o = np.argsort(f); self.t += 1
        if f[o[0]] < self.best[0]: self.best = (float(f[o[0]]), X[o[0]].copy())
        Y = self.Y[o[:len(self.w)]]; y = self.w @ Y; self.m = self.m + self.sig * y * self.s
        self.ps = (1 - self.cs) * self.ps + np.sqrt(self.cs * (2 - self.cs) * self.mu) * self.B @ ((self.B.T @ y) / self.D)
        h = np.linalg.norm(self.ps) / np.sqrt(1 - (1 - self.cs) ** (2 * self.t)) < (1.4 + 2 / (self.n + 1)) * self.chi
        self.pc = (1 - self.cc) * self.pc + h * np.sqrt(self.cc * (2 - self.cc) * self.mu) * y
        self.C = (1 - self.c1 - self.cm) * self.C + self.c1 * np.outer(self.pc, self.pc) + self.cm * (Y.T * self.w) @ Y
        self.sig *= np.exp((self.cs / self.d) * (np.linalg.norm(self.ps) / self.chi - 1))
        if self.t % max(1, self.n // 12) == 0: v, self.B = np.linalg.eigh((self.C + self.C.T) / 2); self.D = np.sqrt(np.maximum(v, 1e-16))


CAM_S = np.array([.06, .06, .06, .03, .03, .5, .1, .01, .01])


def prior(c): return .0006 * ((c[6] - .5) / .6) ** 2 + .001 * ((c[7] ** 2 + c[8] ** 2) / .05 ** 2)


def unpack(c):   # distance scales with the focal length, so the two are searched as (size on the photo, perspective)
    c = np.array(c, float); c[5] = c[5] * np.exp(c[6]); return c
def pack(c): c = np.array(c, float); c[5] = c[5] / np.exp(c[6]); return c


def one(a):
    cv2.setNumThreads(1); S, n, gens = a; sh = PHOTOS[n][0]; sp = load_play(S['spin'].get(n, {})); best = None
    C = S['cols'].get(n) or colours(n, S['cams'][n], sp, S['K'], S['SH'], S['RI'])
    crop, al, wt, res = setup(n, C, BLUR); SH, RI = S['SH'], S['RI']; sols = {}
    E = edges(n, SH); allf = solid(n, sp, S['K'], SH, RI, range(len(E[0].F)))
    def f(c):
        c = unpack(c)
        if not (1.6 < c[5] < 60): return 1e3
        vis = set(visible(c, E[0], .06))
        if len(vis) < 2: return 1e3
        r = res(np.minimum(draw(c, [q for q in allf if q[2] in vis], crop), 1), outer(n, c, E, crop)); return float(r @ r / (wt.sum() / 4)) + prior(c)
    for seed in (1, 2):
        o = Cma(pack(S['cams'][n]), CAM_S * (1 if seed == 1 else 1.8), 14, seed)
        for _ in range(gens): X = o.ask(); o.tell(X, np.array([f(x) for x in X]))
        if best is None or o.best[0] < best[0]: best = o.best
    c = unpack(best[1]); return n, c.tolist(), C, cost((n, c, sp, S['K'], SH, RI, C, 'c', BLUR))


def value(a):
    """Cost of one candidate on one photo."""
    cv2.setNumThreads(1); n, c, sp, K, SH, RI, C = a
    if not (1.6 < c[5] < 60): return 1e3, 0
    try: r = cost((n, c, sp, K, SH, RI, C, '', BLUR))
    except Exception: return 1e3, 0
    return r[0] + prior(c), r[1]


OUT_S = dict(r=.004)


def shape(S, names, gens, pool):
    sh = PHOTOS[names[0]][0]; K0 = S.get('KS', {}).get(sh) or S['K']; x, s, tag = [], [], []
    for n in names:
        for j, (v, d) in enumerate(zip(pack(S['cams'][n]), CAM_S * float(os.environ.get('SIG', .25)))): x.append(v); s.append(d); tag.append(('cam', n, j))
    for k in FREE[sh]: x.append(S['SH'][sh][k]); s.append(PSTEP[k] * 5 * float(os.environ.get('SIG', .25)) * 4); tag.append(('shape', k))
    x.append(S['RI'][sh]); s.append(.003); tag.append(('rim',))
    for p in K0 if not os.environ.get('NOOUT') else ():
        for k, v in K0[p].items(): x.append(v); s.append(.005 if len(k) == 2 and k[1] == 'r' or k == 'r' else .012); tag.append(('out', p, k))
    sp = {n: load_play(S['spin'].get(n, {})) for n in names}
    def parts(v):
        cams = {n: np.zeros(9) for n in names}; T = copy.deepcopy(S['SH']); R = dict(S['RI']); K = copy.deepcopy(K0)
        for t, q in zip(tag, v):
            if t[0] == 'cam': cams[t[1]][t[2]] = q
            elif t[0] == 'shape': T[sh][t[1]] = float(q)
            elif t[0] == 'rim': R[sh] = float(np.clip(q, .008, .07))
            else: K[t[1]][t[2]] = float(max(q, .003) if t[2].endswith('r') else q)
        return {n: unpack(c) for n, c in cams.items()}, T, R, K
    o = Cma(x, s, 36); t0 = time.time(); C = S['cols']
    for n in names: C[n] = C.get(n) if not os.environ.get("REPAINT") else None or C.get(n) or colours(n, S['cams'][n], sp[n], S['K'], S['SH'], S['RI'])
    for g in range(gens):
        X = o.ask(); jobs = []
        for v in X: c, T, R, K = parts(v); jobs += [(n, c[n], sp[n], K, T, R, C[n]) for n in names]
        r = np.array(pool.map(value, jobs, chunksize=max(1, len(jobs) // (4 * pool._processes))))[:, 0].reshape(len(X), -1).sum(1); o.tell(X, r)
        if g % 60 == 59: print(f'{sh} {g} {o.best[0]:.4f} sigma {o.sig:.2f} {time.time() - t0:.0f}s', flush=True)
    c, T, R, K = parts(o.best[1]); S['cams'].update({n: v.tolist() for n, v in c.items()}); S['SH'], S['RI'] = T, R; 
    if not os.environ.get('NOOUT'): S.setdefault('KS', {})[sh] = K
    print(' '.join(f'{n}:{cost((n, c[n], sp[n], K, T, R, C[n], "", BLUR))[1]:.3f}' for n in names), T[sh], round(R[sh], 4))


if __name__ == '__main__':
    S = json.load(open(os.path.join(OUT, sys.argv[1]))); names = sys.argv[5].split(','); gens = int(sys.argv[4]); t0 = time.time()
    for n, c in S['cams'].items(): S['cams'][n] = list(c) + [0.0] * (9 - len(c))
    for sh in S['SH']: S['SH'][sh].setdefault('e', S['RI'][sh]); S['SH'][sh].setdefault('rnd', .012)
    with mp.Pool(int(os.environ.get('PROCS', 13))) as pool:
        if sys.argv[3] == 'cams':
            for n, c, C, r in pool.imap_unordered(one, [(S, n, gens) for n in names]): print(f'{n} cost {r[0]:.4f} dice {r[1]:.3f} z {c[5]:.2f} f {c[6]:.2f} o {c[7]:.3f} {c[8]:.3f}', flush=True); S['cams'][n] = c; S['cols'][n] = C
        else: shape(S, names, gens, pool)
    json.dump(S, open(os.path.join(OUT, sys.argv[2]), 'w'), indent=1); print(f'{time.time() - t0:.0f}s')
