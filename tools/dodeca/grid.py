"""python tools/dodeca/grid.py out.png cols size photo...: photos side by side, each in a square."""
import sys, numpy as np, cv2
out, cols, s, *ps = sys.argv[1:]; cols, s = int(cols), int(s); T = []
for p in ps:
    im = cv2.imdecode(np.fromfile(p, np.uint8), cv2.IMREAD_COLOR); k = s / max(im.shape[:2]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); t = np.full((s, s, 3), 255, np.uint8); t[:im.shape[0], :im.shape[1]] = im; cv2.putText(t, p.replace('\\', '/').split('/')[-1], (4, s - 6), 0, .5, (0, 0, 255), 1); T.append(t)
while len(T) % cols: T.append(np.full((s, s, 3), 255, np.uint8))
cv2.imwrite(out, np.vstack([np.hstack(T[i:i + cols]) for i in range(0, len(T), cols)]))
