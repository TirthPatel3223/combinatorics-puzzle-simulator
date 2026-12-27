"""Pictures of the meshes from a few sides, shaded: python tools/crazytetra/view.py out.png id..."""
import sys, json; sys.path.insert(0, 'tools/crazytetra')
import numpy as np, cv2
from scipy.spatial.transform import Rotation as Rot
from layover_render import mesh_of, render
rows = []
for id in sys.argv[2:]:
    M = mesh_of(id); col = [np.array([int(c[k:k + 2], 16) for k in (5, 3, 1)]) for c in M['colors']] ; pl = np.array([int(M['plastic'][k:k + 2], 16) for k in (5, 3, 1)]); row = []
    print(id, 'faults', sum(b['faults'] for b in M['right']))
    for az, el in ((0, 19.47), (60, 35), (60, -19.47), (180, 80)):
        R = Rot.from_euler('yx', [-az, el], degrees=True); cam = np.r_[R.as_rotvec(), 0, 0, np.log(9.), np.log(2.0)]
        tag, who = render(M['right'], cam, (520, 520), 1, lambda p: p); im = np.full((520, 520, 3), 235, np.uint8)
        for t in np.unique(tag): im[tag == t] = 235 if t == -2 else pl if t == -1 else col[t]
        e = np.zeros(who.shape, bool); e[1:] |= who[1:] != who[:-1]; e[:, 1:] |= who[:, 1:] != who[:, :-1]; im[e] = im[e] // 2; row.append(im)
    rows.append(np.hstack(row))
cv2.imwrite(sys.argv[1], np.vstack(rows))
