"""Radii and directions of points on the top face, from the cameras of fit.py: python tools/polygons/top.py"""
import json, numpy as np
from scipy.spatial.transform import Rotation as Rot
C = json.load(open('fit-out/polygons/cameras.json'))
SIZE = {'triangle-1-2': (823,823), 'heptagon-1-2': (823,823), 'pentagon-1-1': (800,600), 'octagon-1-3': (823,823), 'hexagon-1-2': (1206,1206), 'hexagon-0-5': (823,823), 'hexagon-0-tower-2': (823,823), 'mf8-super-square-1-1': (859,519)}
# rim: how near the middle the tips of the pieces come; slit: two points of the slit seen through the hole, on the middle layer's top (level h) or the column's
P = {
 'triangle-1-2': dict(rim=[(413,231),(380,238),(446,243),(384,263),(432,262),(406,266)]),
 'pentagon-1-1': dict(rim=[(393,154),(414,157),(435,152),(444,155),(451,170),(441,185),(430,190),(400,189),(385,180),(383,167)], slit=[(418,165),(415,185)]),
 'heptagon-1-2': dict(rim=[(337,210),(478,215),(395,253),(430,172),(360,182),(460,175),(480,232)], slit=[(410,210),(401,252)]),
 'octagon-1-3': dict(rim=[(380,195),(400,190),(418,190),(438,185),(450,192),(478,205),(478,228),(455,240),(440,247),(420,250),(400,248),(380,240),(362,235),(360,215)], slit=[(427,228),(403,256)]),
 'hexagon-1-2': dict(rim=[(584,288),(604,294),(618,287),(593,270),(620,265)]),
 'hexagon-0-5': dict(rim=[(391,253),(410,223),(438,228),(452,240),(440,257),(407,263)]),
 'hexagon-0-tower-2': dict(rim=[(392,116),(400,122),(430,125),(452,109),(441,98),(410,98)]),
 'mf8-super-square-1-1': dict(rim=[(587,157),(709,157),(648,122),(653,191)], slit=[(640,126),(656,186)]),
}
for n, d in P.items():
    q = np.array(C[n]['q']); v = C[n]['levels']; W, H = SIZE[n]; s = max(W, H); mid = np.array([W/2, H/2])
    R = Rot.from_rotvec(q[:3]).as_matrix(); eye = -R.T @ q[3:6]
    def on(x, y, h):
        r = R.T @ np.array([*(np.array([x, y]) - mid)/s - q[-2:], np.exp(q[6])]); p = eye + r*(h - eye[1])/r[1]; return p[0], p[2]
    r = [np.hypot(*on(x, y, v['H'])) for x, y in d['rim']]
    out = f"{n:22s} rim r {np.round(r,3)} mean {np.mean(r):.3f}"
    if 'slit' in d:
        a, b = (np.array(on(x, y, v['H'] if n.startswith('mf8') else v['h'])) for x, y in d['slit'])
        out += f"  slit {np.round(a,2)} {np.round(b,2)} azimuth {np.degrees(np.arctan2(*(b-a))):.1f}"
    print(out)
