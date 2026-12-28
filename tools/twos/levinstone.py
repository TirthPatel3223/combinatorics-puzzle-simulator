"""LevinStone: a square frustum (top half-width a, bottom 1, height h) cut by the plane x = z and two planes square to it whose line runs through (0, t, 0); `th` leans them."""
import numpy as np, sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from camfit import fit
w = np.array([1, 0, -1]) / 2**.5; o = np.array([1, 0, 1]) / 2**.5; Y = np.array([0, 1., 0])
def solve(*planes): return np.linalg.solve(np.array([p[0] for p in planes]), np.array([p[1] for p in planes]))
def shape(p):
    a, h, t, th = p; k = (1 - a) / h  # sides: |x| + k y = (1 + a)/2 with y from -h/2 to h/2
    s = {n: (np.array(v) @ np.eye(3), (1 + a) / 2) for n, v in dict(G=(0, k, 1), R=(-1, k, 0), O=(1, k, 0), B=(0, k, -1)).items()}
    s['T'] = (Y, h / 2); s['D'] = (-Y, h / 2); s['M'] = (w, 0)
    # P holds w and climbs towards the G/O corner, Q is square to it.
    u = np.cos(th) * o + np.sin(th) * Y; v = -np.sin(th) * o + np.cos(th) * Y; c = np.array([0, t, 0])
    s['P'] = (v, v @ c); s['Q'] = (u, u @ c)
    class Pts(dict):
        def __missing__(self, k): return solve(*(s[q] for q in k))
    return Pts()
L = 'dev-assets/twos10/cubein/xsquared-levinstone-2x2-3d-printed-shape-mod-puzzle-%d.jpg'
S = (800, 800)
photos = [
 (S, (-45, 25), dict(TMP=(543,155), TGP=(547,205), TOP=(546,118), PQG=(402,530), GOQ=(717,540), RBQ=(140,300), RDP=(325,680), RGD=(403,722), RBD=(96,570), GOD=(720,568), TRB=(165,150), TGO=(660,158), TOB=(413,66), TRG=(407,238))),
 (S, (45, 25), dict(TMP=(382,215), TGP=(260,210), TOP=(501,213), GOQ=(366,697), PQR=(111,413), PQB=(690,425), RGD=(88,575), OBD=(717,592), GOD=(370,740), TRG=(146,157), TOB=(646,174), TGO=(366,268), TRB=(421,78))),
 (S, (135, 25), dict(TMP=(259,177), TOP=(275,226), TGP=(257,136), PQB=(429,549), GOQ=(96,570), RBQ=(652,298), BDP=(511,679), OBD=(436,732), GOD=(97,602), RBD=(703,545), TGO=(144,185), TRB=(634,162), TOB=(419,262), TRG=(372,84)))]
if __name__ == '__main__':
    for th in (1.1,): fit(shape, [.7, 1.3, 0, th], photos)
