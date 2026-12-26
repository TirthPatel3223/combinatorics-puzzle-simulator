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
    """The logo printed on a sticker is not a groove: holes inside stickers are filled. Two masks are plainly wrong
    without help, and `fix` in photos.json corrects them from the photo alone (ETO_PLAIN_MASKS=1 leaves it out):
    `colour` [saturation, value] takes in dark coloured stickers, `outline` (fractions) drops what lies outside the puzzle."""
    import cv2, numpy as np
    p, img, mask = _load(k); fix = {} if os.environ.get('ETO_PLAIN_MASKS') else p.get('fix', {}); H, W = mask.shape
    if 'colour' in fix:
        hsv = cv2.cvtColor(cv2.GaussianBlur(img, (0, 0), 1), cv2.COLOR_BGR2HSV); s = ((hsv[..., 1] > fix['colour'][0]) & (hsv[..., 2] > fix['colour'][1]) & (mask == 1)).astype(np.uint8)
        s = cv2.morphologyEx(((s > 0) | (mask == 2)).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))); n, lab, st, _ = cv2.connectedComponentsWithStats(s, connectivity=4)
        for i in range(1, n):
            if st[i, 4] > max(H, W) ** 2 * 3e-4: mask[lab == i] = 2
    if 'outline' in fix:
        q = np.zeros((H, W), np.uint8); cv2.fillPoly(q, [np.round(np.array(fix['outline']) * [W, H]).astype(np.int32)], 1); mask[q == 0] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats((mask != 2).astype(np.uint8), connectivity=8); edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    big = max(st[1:, 4]) if n > 1 else 0
    for i in range(1, n):
        if i not in edge and st[i, 4] < .1 * big: mask[lab == i] = 2
    return p, img, mask
layover.load = load
