"""Outlines found by fitray.plastic, drawn on the photos: python tools/assorted/hullcheck.py out <puzzle>..."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from fitray import plastic, load, B, U
J = json.load(open('tools/assorted/photos.json')); cells = []
for name in sys.argv[2:]:
    for a in J[name]:
        f, _, flags = a.partition('!'); f, _, b = f.partition('@'); im = load(B + f, [float(x) for x in b.split(',')] if b else None); s = plastic(im)
        P = [np.linalg.solve(np.array([U[i], U[(i + 1) % len(U)]]), [s[i], s[(i + 1) % len(U)]]) for i in range(len(U))]
        cv2.polylines(im, [np.int32(P)], True, (255, 0, 255), max(2, im.shape[1] // 200)); k = 420 / max(im.shape[:2]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); cells.append(cv2.copyMakeBorder(im, 0, 420 - im.shape[0], 0, 420 - im.shape[1], cv2.BORDER_CONSTANT))
while len(cells) % 5: cells.append(np.zeros((420, 420, 3), np.uint8))
cv2.imwrite(sys.argv[1], np.vstack([np.hstack(cells[i:i + 5]) for i in range(0, len(cells), 5)]))
