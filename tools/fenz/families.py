"""The layover's Dice by kind of piece, with the cameras saved in layover.json.  python tools/fenz/families.py -> fit-out/fenz/families.txt"""
import os, sys
sys.path.insert(0, 'tools/gridmods')
from layover import *
def by_kind(key):
    u = USE[key]; m = Mesh(u['puzzle']); im, _ = raw(key); S = 640; k = S / max(im.shape[:2]); v = View(m, '', im.shape[:2]); c = np.array(u['cam'], float); v.aim(c)
    p = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR); L = cv2.cvtColor(p.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); r, own = v.see(c, S); h, w = min(L.shape[0], r.shape[0]), min(L.shape[1], r.shape[1]); L, r, own = L[:h, :w], r[:h, :w], own[:h, :w]
    col = colours(L, r); q = classify(L, r, col, back(L), False); A, B = q > 1, r > 1; same = A & B & (paint_of(q) == paint_of(r))
    # Every pixel belongs to the piece nearest to it; a piece's kind is the number of sides its stickers lie on.
    _, near_ = cv2.distanceTransformWithLabels((own < 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros(near_.max() + 1, int); at[near_[own >= 0]] = own[own >= 0]; owner = at[near_]
    sides = {i: len(set(m.face[(m.piece == i) & (m.lab > 1)])) for i in np.unique(m.piece)}; kinds = np.vectorize(lambda i: sides.get(i, 0))(owner); out = {}
    for n, name in ((3, 'corners'), (2, 'edges'), (1, 'middles'), (6, 'core')):
        z = kinds == n
        if (B & z).sum() > 300: out[name] = round(float(2 * (same & z).sum() / ((A & z).sum() + (B & z).sum())), 3)
    return key, u['puzzle'], out
if __name__ == '__main__':
    raster(np.zeros((3, 3)), np.zeros(1, np.int64), 4, 4); os.makedirs('fit-out/fenz', exist_ok=True); rows = [by_kind(k) for k in USE if k.startswith('fenz-') and k != 'fenz-flower-earth4']
    text = '\n'.join(f"{k:24} {o}" for k, _, o in rows); print(text); open('fit-out/fenz/families.txt', 'w').write(text + '\n')
