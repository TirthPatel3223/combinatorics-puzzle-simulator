"""How curved.py reads its photos (faces tinted, grooves red): python tools/tetra/readings.py <out.png> <photo key ...>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import curved, cv2, numpy as np
t = []
for k in sys.argv[2:]:
    p, im, face, gro = curved.load(k); o = im.copy(); o[face < 0] = (o[face < 0] * .25).astype(np.uint8)
    for j, f in enumerate(p['faces']): m = face == f; o[m] = (o[m] * .55 + np.array([(255, 0, 0), (0, 200, 0), (200, 0, 200), (0, 200, 200)][j]) * .45).astype(np.uint8)
    o[gro] = (0, 0, 255); q = np.full((480, 480, 3), 255, np.uint8); q[:o.shape[0], :o.shape[1]] = o; cv2.putText(q, k, (4, 474), 0, .7, (0, 0, 255), 2); t.append(cv2.resize(q, (400, 400), interpolation=cv2.INTER_AREA))
while len(t) % 5: t.append(np.full((400, 400, 3), 255, np.uint8))
cv2.imwrite(sys.argv[1], np.vstack([np.hstack(t[i:i + 5]) for i in range(0, len(t), 5)]))
