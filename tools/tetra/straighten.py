"""Straightens a flat face out of a photo with the camera fitted by curved.py:  straighten.py <photo key> <face> <out.png>
Lines every unit of the frame; the middle of the face is (0, 0), its corners are at 2.83."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import curved, cv2, numpy as np
k, f, fn = sys.argv[1], int(sys.argv[2]), sys.argv[3]; V = curved.V; x = np.array(json.load(open('fit-out/tetra/curved.json'))[k]); im = curved.load(k)[1]
F = -V[f]; a = V[0] if f else V[1]; UP = a - F * (a @ F); UP /= np.linalg.norm(UP); RT = np.cross(UP, F); S = 180
h, w = int(4.6 * S), int(5.2 * S); gx, gv = np.meshgrid(np.arange(w) / S - 2.6, 3. - np.arange(h) / S)
Q = F + gx.reshape(-1, 1) * RT + gv.reshape(-1, 1) * UP; p = max(abs(x[6]), 1e-4); R = Q @ cv2.Rodrigues(x[:3])[0].T; eye = np.array([-x[7] / p, -x[8] / p, 1 / p]); t = -eye[2] / (R[:, 2] - eye[2]); q = eye + (R - eye) * t[:, None]
out = cv2.remap(im, (x[3] + q[:, 0] * x[5]).reshape(h, w).astype(np.float32), (x[4] - q[:, 1] * x[5]).reshape(h, w).astype(np.float32), cv2.INTER_CUBIC, borderValue=(255, 255, 255))
for i in range(-5, 6): c = int((i / 2 + 2.6) * S); cv2.line(out, (c, 0), (c, h), (255, 120, 0) if i % 2 == 0 else (255, 200, 150), 1); c = int((3 - i / 2) * S); cv2.line(out, (0, c), (w, c), (255, 120, 0) if i % 2 == 0 else (255, 200, 150), 1)
cv2.imwrite(fn, out)
