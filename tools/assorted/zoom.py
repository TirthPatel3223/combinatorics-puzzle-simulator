"""Photos enlarged side by side: python -I zoom.py out.png columns cell file[@x0,y0,x1,y1]..."""
import sys, cv2, numpy as np
o, n, s, *F = sys.argv[1:]; n, s = int(n), int(s); T = []
for f in F:
    f, _, b = f.partition('@'); a = cv2.imread(f, cv2.IMREAD_UNCHANGED)
    if a.ndim == 3 and a.shape[2] == 4: q = a[..., 3:] / 255; a = (a[..., :3] * q + 255 * (1 - q)).astype(np.uint8)
    h, w = a.shape[:2]
    if b: x = [float(v) for v in b.split(',')]; a = a[int(x[1] * h):int(x[3] * h), int(x[0] * w):int(x[2] * w)]
    k = s / max(a.shape[:2]); a = cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA); c = np.full((s, s, 3), 255, np.uint8); c[:a.shape[0], :a.shape[1]] = a; T.append(c)
while len(T) % n: T.append(np.full((s, s, 3), 255, np.uint8))
cv2.imwrite(o, np.vstack([np.hstack(T[i:i + n]) for i in range(0, len(T), n)]))
