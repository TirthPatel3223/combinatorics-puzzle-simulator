"""Puts layover sheets together: python tools/bandaged/diag.py out scale columns prefix numbers..."""
import sys, cv2, numpy as np
out, f, col, pre, *ns = sys.argv[1:]; r = [cv2.resize(cv2.imread(f'fit-out/bandaged/layover/{pre.strip("-")}{int(n):02d}.png'), None, fx=float(f), fy=float(f), interpolation=3) for n in ns]
for a, n in zip(r, ns): cv2.putText(a, n, (4, 22), 0, .7, (255, 0, 0), 2)
H, W = max(a.shape[0] for a in r), max(a.shape[1] for a in r); r = [np.pad(a, ((0, H - a.shape[0]), (0, W - a.shape[1]), (0, 0)), constant_values=200) for a in r]; c = int(col)
while len(r) % c: r.append(r[0] * 0)
cv2.imwrite(out, np.vstack([np.hstack(r[i:i + c]) for i in range(0, len(r), c)]))
