"""Label the cells the candidate cuts leave on face F and draw their boundaries over the photo.
python cells.py out.png [theta] [--x]   (--x adds 45-style X cones at the same half-angle)"""
import sys, numpy as np, cv2, itertools
sys.path.insert(0, 'tools/skewby-extreme')
from fitlib import *
from scipy import ndimage
th = float(sys.argv[2]) if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else np.load('fit-out/skewby-extreme/fit_theta.npy')[0]
use_x = '--x' in sys.argv
fit = np.load('fit-out/skewby-extreme/fit_theta.npy')
c0 = np.float64([(268, 22), (1003, 160), (890, 1018), (8, 738)])
Hup = homography(c0 + fit[1:].reshape(4, 2), 1050)
S = 1000
n = S
xs = np.linspace(-1, 1, n); XX, YY = np.meshgrid(xs, xs[::-1])
Pn = np.stack([XX, YY, np.ones_like(XX)], -1); Pn /= np.linalg.norm(Pn, axis=-1, keepdims=True)
c = np.cos(np.radians(th))
inside = [Pn @ a > c for a in EDGE_AXES]            # 12 cone masks
names = [k for k in ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL']]
def axis_of(name): return norm(sum(np.array(F[ch], float) for ch in name))
idx = {nm: i for i, nm in enumerate(names)}
EA = [axis_of(nm) for nm in names]
inside = [Pn @ a > c for a in EA]
label = np.zeros((n, n), np.int64)
for i, m in enumerate(inside): label = label * 2 + m
for a in SKEWB: label = label * 2 + (Pn @ a > 0)
def adj(nm):  # edges sharing a corner with nm
    return [o for o in names if o != nm and len(set(o) & set(nm)) == 1 and not (set(o) == set(nm))]
def adjacent_edges(nm):
    out = []
    for o in names:
        if o == nm: continue
        # share exactly one face and are not opposite-ish: sharing a face means adjacent at a corner or parallel across the face
        if len(set(o) & set(nm)) == 1:
            # corner-adjacent iff the third letters combine to a corner: o and nm differ by one face and the union is 3 faces consistent
            u = set(o) | set(nm)
            if len(u) == 3 and not any(F[a] == tuple(-np.array(F[b])) for a in u for b in u): out.append(o)
    return out
twin = np.zeros((n, n), np.int64)
plane_for = {'UF': (1, 0, 0), 'DF': (1, 0, 0), 'UB': (1, 0, 0), 'DB': (1, 0, 0), 'UR': (0, 0, 1), 'UL': (0, 0, 1), 'DR': (0, 0, 1), 'DL': (0, 0, 1), 'FR': (0, 1, 0), 'FL': (0, 1, 0), 'BR': (0, 1, 0), 'BL': (0, 1, 0)}
for nm in names:
    lens = inside[idx[nm]].copy()
    for o in adjacent_edges(nm): lens &= ~inside[idx[o]]
    side = (Pn @ np.array(plane_for[nm], float)) > 0
    twin = twin * 3 + np.where(lens, 1 + side, 0)
label = label * 3 ** 12 + twin if False else label * (3 ** 12) + twin
# connected components per label
comp = np.zeros((n, n), np.int32); k = 0
for lab in np.unique(label):
    cc, m = ndimage.label(label == lab)
    comp[cc > 0] = cc[cc > 0] + k; k += m
areas = np.bincount(comp.ravel())[1:]
big = (areas > 400).sum()
print('theta', th, 'components', k, 'with area>400px:', big)
img = cv2.imread('dev-assets/skewby-extreme/photos/mus02_big.png')
Hpix = np.array([[S / 2, 0, S / 2], [0, -S / 2, S / 2], [0, 0, 1]])
rect = cv2.warpPerspective(img, Hpix @ np.linalg.inv(Hup), (S, S))
edges = (comp != np.roll(comp, 1, 0)) | (comp != np.roll(comp, 1, 1))
out = rect.copy(); out[edges] = (0, 0, 255)
cv2.imwrite(sys.argv[1], out)
