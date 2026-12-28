"""The cut must cross every edge at the same two points whether a line is straight or turned by 36 degrees. That ties its depth to
its bend; this fits the bend that is left to the eight photos (after fit.py ball)."""
from fit import *
from concurrent.futures import ProcessPoolExecutor
T = .325 * .618034  # from the middle of an edge to its crossings; exact: (golden - cos 72) / sin 72 inradii of a face
T = ((5 ** .5 - 1) / 2 - np.cos(72 * D)) / np.sin(72 * D) * .6180339887
def depth(bend):
    """Where the ball crosses its axis if it goes through that point."""
    n, m, j = N['U'], N['F'], N['L']; mid = U(n + m) / (U(n + m) @ n); e = np.cross(n, m); e = U(e) * np.sign(e @ j); p = mid + T * e; r = 1 / bend; h = p @ j; return h + (r * r - (p @ p - h * h)) ** .5 - r
def one(a):
    p, c, b, d = a; beyond = ball(depth(b), b)
    f = least_squares(lambda c: np.r_[residual(c, p, beyond, d), pull(c)], c, x_scale=[.02, .02, .02, .004, .004, .02, .02], diff_step=1e-4, max_nfev=8); return f.cost, residual(f.x, p, beyond, d).mean()
if __name__ == '__main__':
    cams = json.load(open('fit-out/bermudaminx/cams-ball.json'))['cams']; ds = {p: dark(load(p), 3) for p in PHOTO}; bends = np.arange(.45, .76, .05)
    with ProcessPoolExecutor(6) as pool: r = list(pool.map(one, [(p, cams[p], b, ds[p]) for b in bends for p in PHOTO]))
    tot = np.array(r).reshape(len(bends), 8, 2)
    for b, t in zip(bends, tot): print('bend %.2f depth %.4f cost %.2f grey %.4f' % (b, depth(b), t[:, 0].sum(), t[:, 1].mean()))
    k = lambda c: np.clip(-np.polyfit(bends, c, 2)[1] / 2 / np.polyfit(bends, c, 2)[0], .3, 1)
    print('best', k(tot[:, :, 0].sum(1)).round(3), 'each', [k(tot[:, i, 0]).round(3) for i in range(8)])
