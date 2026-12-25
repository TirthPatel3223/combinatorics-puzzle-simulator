"""Points the fitters of tools/octahedra at this puzzle: its cut model, its photos and its own output folder."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault('OCTA_OUT', 'fit-out/edgeturn'); os.environ.setdefault('OCTA_JOBS', '3')
sys.path.insert(0, HERE)
import proto   # noqa: E402  (must come before fit, which imports a module of the same name)
sys.path.insert(0, os.path.join(HERE, '..', 'octahedra'))
import fit     # noqa: E402
fit.photos = lambda: json.load(open(os.path.join(HERE, 'photos.json')))
import layover   # noqa: E402

_load = layover.load
def load(k):
    """The logo printed on a sticker is not a groove: holes inside stickers are filled."""
    import cv2, numpy as np
    p, img, mask = _load(k); n, lab, st, _ = cv2.connectedComponentsWithStats((mask != 2).astype(np.uint8), connectivity=8); edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    big = max(st[1:, 4]) if n > 1 else 0
    for i in range(1, n):
        if i not in edge and st[i, 4] < .1 * big: mask[lab == i] = 2
    return p, img, mask
layover.load = load
