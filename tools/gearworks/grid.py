"""Crops of photos, enlarged, with their own pixel coordinates along the edges: for reading off face corners.
python -I grid.py out.png cols cell  file:x0,y0,x1,y1 ..."""
import sys, cv2, numpy as np
out, cols, cell = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
T = []
for a in sys.argv[4:]:
    f, r = a.rsplit(':', 1)
    im = cv2.imread(f)
    x0, y0, x1, y1 = [int(v) for v in r.split(',')] if r else (0, 0, im.shape[1], im.shape[0])
    c = im[y0:y1, x0:x1]
    k = cell / max(c.shape[:2])
    c = cv2.resize(c, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    t = np.full((cell, cell, 3), 255, np.uint8); t[:c.shape[0], :c.shape[1]] = c
    step = next(s for s in (10, 20, 25, 50, 100, 200) if s * k >= 45)
    for v in range((x0 // step + 1) * step, x1, step):
        x = int((v - x0) * k); cv2.line(t, (x, 0), (x, cell), (255, 0, 255), 1); cv2.putText(t, str(v), (x + 2, 10), 0, .38, (0, 0, 255), 1)
    for v in range((y0 // step + 1) * step, y1, step):
        y = int((v - y0) * k); cv2.line(t, (0, y), (cell, y), (255, 0, 255), 1); cv2.putText(t, str(v), (2, y - 2), 0, .38, (0, 0, 255), 1)
    T.append(t)
while len(T) % cols: T.append(np.full((cell, cell, 3), 255, np.uint8))
cv2.imwrite(out, np.vstack([np.hstack(T[i:i + cols]) for i in range(0, len(T), cols)]))
