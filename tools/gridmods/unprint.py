"""The picture on the squished 4x4's box, straightened so that it looks as an ordinary camera would have taken it: python tools/gridmods/unprint.py
The general projective camera of squished.py has a centre; the same view from there by an ordinary camera differs by a flat (3x3) warp only.
Writes dev-assets/nxn46/photos/squished-print.png and the camera for layover.py."""
import json, os, sys
import cv2, numpy as np
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from marks import JOBS
D = HERE + '/../../dev-assets/nxn46/photos/'; S, U = .187, 2.105; SIZE = 720
(photo, x0, y0, k), _, marks = JOBS['squished0']; im = cv2.imdecode(np.fromfile(D + photo, np.uint8), cv2.IMREAD_UNCHANGED); a = im[..., 3:] / 255. if im.shape[2] == 4 else 1.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8); H, W = im.shape[:2]
n = [S] * 6 + [U] * 3; X = np.array([f(n) for _, _, f in marks]) / U; q = np.array([m[:2] for m in marks], float) / k + [x0 * W, y0 * H]
T = np.array([[1 / 50, 0, -q[:, 0].mean() / 50], [0, 1 / 50, -q[:, 1].mean() / 50], [0, 0, 1]]); m = np.c_[q, np.ones(len(q))] @ T.T; h = np.c_[X, np.ones(len(X))]; z = np.zeros(4)
A = np.array([r for p, (u, v, _) in zip(h, m) for r in (np.r_[p, z, -u * p], np.r_[z, p, -v * p])]); P = np.linalg.inv(T) @ np.linalg.svd(A)[2][-1].reshape(3, 4)
C = -np.linalg.solve(P[:, :3], P[:, 3]); far = np.linalg.norm(C); print('seen from', np.round(C, 2), 'off by', round(float(np.sqrt((((h @ P.T)[:, :2] / (h @ P.T)[:, 2:] - q) ** 2).sum(1).mean())), 2), 'px')
z = C / far; x = np.cross([0, 1, 0], z); x /= np.linalg.norm(x); R = np.stack([x, np.cross(z, x), z]); p = (X - C) @ R.T; f = .88 / np.abs(p[:, :2] / p[:, 2:]).max(); K = np.array([[f * SIZE / 2, 0, -SIZE / 2], [0, -f * SIZE / 2, -SIZE / 2], [0, 0, -1]])
G = K @ R @ np.linalg.inv(P[:, :3]); out = cv2.warpPerspective(im, G, (SIZE, SIZE), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255)); cv2.imencode('.png', out)[1].tofile(D + 'squished-print.png')
c = [*Rn.from_matrix(R).as_rotvec(), 0, 0, far, np.log(f)]; print(np.round(c, 4).tolist())
F = HERE + '/layover.json'; J = json.load(open(F)); J['squished-box'] = {'puzzle': 'diansheng-galaxy-squished-4x4', 'cam': [round(float(v), 5) for v in c]}; open(F, 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in J.items()) + '\n}\n')
F = HERE + '/photos.json'; J = json.load(open(F)); J['squished-box'] = ['squished-print.png', [0, 0, SIZE, SIZE]]; json.dump(J, open(F, 'w'), indent=0)
