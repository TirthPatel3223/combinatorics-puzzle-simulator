"""Last step of the GhostZ fit: the mechanism's place (7 numbers) and both cameras together; writes fit-ghost.json."""
import sys, json; sys.path.insert(0, 'tools/cubemods')
from fit import *
from concurrent.futures import ThreadPoolExecutor
P0 = 'dev-assets/cubes26/photos/fangshi-ghostz-cube-'; names = [f'{P0}{i}.img' for i in (0, 1)]; F = [photo(a, False) for a in names]; Ms = [GROUP[0], GROUP[15]]; q0 = np.array(P['ghost'][1]); BOX = np.array(list(itertools.product((1., -1.), repeat=3)))[[0, 1, 2, 4, 5, 6, 3]]; SD = np.array([.012, .012, .012, .004, .004, .15, .15])
def run(use, held=None):
    q = q0.copy(); W = np.full(7, 3.)
    if held == 'middle': q[4:] = 0; W[4:] = 1e4
    v = np.r_[q, *[F[i][1] for i in use]]
    for level in (0, 1, 2):
        for _ in range(3):
            L = [lines('ghost', v[:7], Ms[i], 1200) for i in use]
            # every point stays on its line while the numbers move: its place is worked out again from the line's own cut
            def res(d):
                out = []
                for k, i in enumerate(use):
                    im, cam, D = F[i]; h, w = im.shape[:2]; c = d[7 + 7 * k:14 + 7 * k]; pts, sd = L[k]; pts = follow(pts, sd, v[:7], d[:7], Ms[i]); out += [1 - look(D[level], project(c, pts, w, h)), (3 * (project(c, BOX, w, h) - project(cam, BOX, w, h)) / 2).ravel(), .3 * (c - cam)[5:]]
                return np.concatenate(out + [(d[:7] - v[:7]) * W])
            v = least_squares(res, v, max_nfev=12, x_scale=np.r_[[.02] * 7, np.tile(SD, len(use))], diff_step=1e-4).x
    return v, [refine('ghost', v[:7], Ms[i], v[7 + 7 * k:14 + 7 * k], F[i][2], F[i][0].shape[1], F[i][0].shape[0], 2, F[i][1], 0)[1] for k, i in enumerate(use)]
def follow(pts, sd, a, b, M):
    ca, cb = ghost(a), ghost(b); pm = pts @ M; sm = sd @ M; va = np.stack([np.where(w(pm) if w else True, np.abs(f(pm)), 9) for f, w in ca]); i = va.argmin(0); step = np.zeros(len(pts))
    for j, (f, _) in enumerate(cb):
        o = i == j
        if o.any(): g = f(pm[o]); slope = (f(pm[o] + 1e-3 * sm[o]) - g) / 1e-3; step[o] = np.clip(-g / np.where(np.abs(slope) < .05, 9, slope), -.2, .2)
    return pts + step[:, None] * sd
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: rs = list(ex.map(run, ([0, 1], [0], [1], [0, 1]), (None, None, None, 'middle')))
    for u, (v, e) in zip(('both', 'white', 'red', 'both, centre in the middle'), rs): print(u, v[:7].round(4).tolist(), 'turn', np.degrees(v[3]).round(2), 'cost', np.round(e, 3))
    v = rs[0][0]; json.dump(dict(q=v[:7].tolist(), cams={a: dict(cam=v[7 + 7 * k:14 + 7 * k].tolist(), M=Ms[k].tolist()) for k, a in enumerate(names)}), open('fit-out/cubemods/fit-ghost.json', 'w'))
