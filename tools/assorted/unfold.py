"""The three faces a photo shows, flattened through the camera lay.py found: python unfold.py <id> out.png [part of photo name]...
Labels are the model's face names; a cube in [-1, 1]^3."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from scipy.spatial.transform import Rotation as Rot
from pose import load, project
F = {'U': ([0, 1, 0], [1, 0, 0], [0, 0, -1]), 'D': ([0, -1, 0], [1, 0, 0], [0, 0, 1]), 'F': ([0, 0, 1], [1, 0, 0], [0, 1, 0]), 'B': ([0, 0, -1], [-1, 0, 0], [0, 1, 0]), 'R': ([1, 0, 0], [0, 0, -1], [0, 1, 0]), 'L': ([-1, 0, 0], [0, 0, 1], [0, 1, 0])}
def faces(arg, cam, n=460, pad=1.06):
    f, _, b = arg.split('!')[0].partition('@'); im = load('dev-assets/misc41/' + f, [float(x) for x in b.split(',')] if b else None); h, w = im.shape[:2]; r = Rot.from_rotvec(cam[:3]); g = ((np.arange(n) + .5) / n * 2 - 1) * pad; X, Y = np.meshgrid(g, -g); out = []
    for k, (o, u, v) in F.items():
        o, u, v = (np.array(x, float) for x in (o, u, v)); q = r.apply(o); e = np.array([0, 0, np.exp(cam[5])]) - q
        if q @ e / np.linalg.norm(e) < .12: continue
        p = project(np.array(cam), o + X.reshape(-1, 1) * u + Y.reshape(-1, 1) * v, w, h).reshape(n, n, 2).astype(np.float32); t = cv2.remap(im, p[..., 0], p[..., 1], cv2.INTER_LINEAR); out.append((k, t))
    return out
if __name__ == '__main__':
    C = json.load(open(f'fit-out/{sys.argv[1]}/cameras.json')); rows = []
    for a, cam in C.items():
        if sys.argv[3:] and not any(x in a for x in sys.argv[3:]): continue
        r = faces(a, cam)
        for k, t in r: cv2.putText(t, k + ' ' + a.split('/')[-1][:14] + a.split('.')[0][-3:], (4, 18), 0, .6, (0, 0, 255), 2)
        rows.append(np.hstack([t for _, t in r] + [np.full((460, 460, 3), 255, np.uint8)] * (3 - len(r))))
    cv2.imwrite(sys.argv[2], np.vstack(rows))
