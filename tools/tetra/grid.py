"""Heights of the cuts of a puffed-up n-layer Pyraminx for which all grooves meet in points, as they do on the photos.
On a face, cuts of height h_i, h_j, h_k on the three corners' axes should meet when i + j + k = 2n (h_1 next to the tip,
as on a flat Pyraminx), and h_i, h_j on an edge when i + j = n. Least squares over all of these.   python tools/tetra/grid.py"""
import numpy as np, itertools
from scipy.optimize import least_squares
s2, s6 = 2 ** .5, 6 ** .5
V = np.array([[0, 1, 0], [-s6 / 3, -1 / 3, s2 / 3], [s6 / 3, -1 / 3, s2 / 3], [0, -1 / 3, -2 * s2 / 3]])
def along(p, k, t):
    """Height on the axis of the cone of slope t round axis k that goes through p."""
    z = p @ V[k]; return z - t * np.sqrt(max(p @ p - z * z, 0))
def point(R, a, b, ha, hb, balls, ta=0, tb=0):
    """The spot outside with z_a = ha, z_b = hb on all given balls (one ball: on the side of the face)."""
    f = lambda p: [along(p, a, ta) - ha, along(p, b, tb) - hb, np.linalg.norm(p + V[balls[0]] * (1 - R)) - R]
    return least_squares(f, -V[balls].sum(0) * 1.2 + V[a] * .3 + V[b] * .3).x
def misses(n, R, h, slopes=(0, 0)):
    out = []; t = np.linspace(*slopes, n - 1)
    for i, j, k in itertools.product(range(1, n), repeat=3):
        if i + j + k == 2 * n and i <= j: p = point(R, 0, 1, h[i - 1], h[j - 1], [3], t[i - 1], t[j - 1]); out.append(along(p, 2, t[k - 1]) - h[k - 1])
    for i in range(1, n):
        j = n - i
        if i <= j:   # on the edge between corners 0 and 1, where the balls of faces 2 and 3 meet
            p = point(R, 0, 1, h[i - 1], h[j - 1], [3], t[i - 1], t[j - 1]); q = point(R, 0, 1, h[i - 1], h[j - 1], [2], t[i - 1], t[j - 1]); out.append(np.linalg.norm(p - q) / 2)
    return np.array(out)
def solve(n, R, slopes=(0, 0)): r = least_squares(lambda h: misses(n, R, h, slopes), np.linspace(1.5, -.1, n - 1) - .9 * np.linspace(*slopes, n - 1)); return r.x, np.abs(misses(n, R, r.x, slopes)).max()
if __name__ == '__main__':
    for n in (5, 6):
        for R in (2.4, 2.6, 2.8, 2.93, 3.1, 3.5, 4., 4.7, 6., 100.): h, e = solve(n, R); print(n, R, h.round(3), 'worst miss', round(e, 4))
