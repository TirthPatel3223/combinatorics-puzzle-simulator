"""Traces the Stingray's printed fish and the mark beside it, off the photo unrolled round a corner. Degrees from the corner: y towards the
middle of the face, x to the right of that seen from outside. python tools/cubeballs/trace.py 76-1"""
import sys; sys.path.insert(0, 'tools/cubeballs')
from ball import *
key = sys.argv[1]; a, u, v = flat(key, 'c'); im = cv2.imread(f'{OUT}/{key}-flat-c.png'); W = im.shape[0]; S = 50 / (W / 2)
big = cv2.resize(im, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC); lab = cv2.cvtColor(big, cv2.COLOR_BGR2LAB).astype(float)
def local(c, turn):
    x, y = (c[:, 0] / 2 - W / 2) * S, (W / 2 - c[:, 1] / 2) * S; t = np.radians(turn); return np.stack([x * np.cos(t) + y * np.sin(t), -x * np.sin(t) + y * np.cos(t)], 1)
sheet = big.copy()
for name, turn in (('up', 0), ('left', 120), ('right', -120)):
    def px(x, y): t = np.radians(turn); X, Y = x * np.cos(t) - y * np.sin(t), x * np.sin(t) + y * np.cos(t); return int((X / S + W / 2) * 2), int((W / 2 - Y / S) * 2)
    for part, seed in (('fish', (0, 33)), ('eye', (0, 13))):
        cx, cy = px(*seed); ref = np.median(lab[cy - 6:cy + 7, cx - 6:cx + 7].reshape(-1, 3), 0); same = (np.linalg.norm((lab - ref) * [.6, 1, 1], axis=2) < 45).astype(np.uint8)
        n, lb = cv2.connectedComponents(same); m = (lb == lb[cy, cx]).astype(np.uint8); cs, h = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        pick = max(cs, key=cv2.contourArea) if part == 'fish' else max([c for c, q in zip(cs, h[0]) if q[3] >= 0], key=cv2.contourArea, default=None)
        if pick is None: print(name, part, 'none'); continue
        c = cv2.approxPolyDP(pick, 1.6 if part == 'eye' else 2.2, True)[:, 0]; cv2.polylines(sheet, [c], True, (0, 255, 0) if part == 'fish' else (0, 0, 255), 2)
        print(name, part, len(c), 'colour', big[cy, cx][::-1].tolist()); print('  ', np.round(local(c.astype(float), turn), 1).tolist())
cv2.imwrite(f'{OUT}/trace.png', cv2.resize(sheet, None, fx=.55, fy=.55, interpolation=cv2.INTER_AREA))
