"""Restarts the fit of a many-layer puzzle from several cones whose grooves all meet: python tools/tetra/conefit.py prof2k 5"""
import sys, json, numpy as np
import curved, grid, pyra
from concurrent.futures import ProcessPoolExecutor
curved.PHOTOS.update(pyra.PHOTOS); FILE = 'fit-out/tetra/curved.json'
if __name__ == '__main__':
    d = json.load(open(FILE)); k, n = sys.argv[1], int(sys.argv[2]); b0 = d[k][9]; geos = [[b, t, t, *grid.solve(n, b, (t, t))[0]] for b in (b0 * .85, b0 * 1.1) for t in (.1, .2, .3, .4)]
    with ProcessPoolExecutor(8) as ex: r = sorted(ex.map(curved.polish, [(k, np.r_[d[k][:9], g], ((100, 2, 200, 1), (150, 1.6, 200, .6))) for g in geos]), key=lambda t: t[0])
    for e, x in r[:4]: print(k, round(float(e), 5), np.round(x[9:], 3))
    d = json.load(open(FILE)); d[k] = r[0][1].tolist(); json.dump(d, open(FILE, 'w')); curved.report(k, r[0][1])
