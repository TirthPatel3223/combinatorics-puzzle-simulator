"""Straightens the visible faces of a cube with the fitted camera: python -I flat.py scores.json photo out half"""
import sys, json, cv2, numpy as np
sys.path.insert(0, 'tools/bandaged')
import layover as L
n = int(sys.argv[1]); name, photo, box, *_ = L.P[n]; more = L.P[n][5] if len(L.P[n]) > 5 else {}
im, *_ = L.prepare(photo, box, more); c = np.array(L.OLD[photo + '|' + name]); R = L.Rot.from_rotvec(c[:3]).as_matrix(); f = np.exp(c[6]); out = []
U = dict(U=(0, 1, 0), D=(0, -1, 0), R=(1, 0, 0), L=(-1, 0, 0), F=(0, 0, 1), B=(0, 0, -1)); right = dict(U='R', D='R', R='B', L='F', F='R', B='L'); up = dict(U='B', D='F', R='U', L='U', F='U', B='U')
for k in 'URFDLB':
    a, r, u = (np.array(U[q], float) for q in (k, right[k], up[k]))
    if (R @ a)[2] < .1: continue
    pts = [(a + x * r + y * u) * 1.5 @ R.T for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; q = np.float32([[c[3] + f * p[0] / (np.exp(c[5]) - p[2]), c[4] - f * p[1] / (np.exp(c[5]) - p[2])] for p in pts]); H = cv2.getPerspectiveTransform(q, np.float32([[0, 0], [360, 0], [360, 360], [0, 360]])); w = cv2.warpPerspective(im, H, (360, 360))
    for i in (120, 240): cv2.line(w, (i, 0), (i, 360), (255, 255, 255), 1); cv2.line(w, (0, i), (360, i), (255, 255, 255), 1)
    cv2.putText(w, k, (5, 28), 0, 1, (255, 0, 255), 2); out.append(w)
cv2.imwrite(sys.argv[2], np.hstack(out))
