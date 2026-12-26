"""python faces.py out.png photo[@x0,y0,x1,y1[@six corners x,y;..]] ... : poses found from the outline, faces z x y flattened side by side."""
import sys, json, os; sys.path.insert(0, 'tools/cubemods')
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from pose import *
def one(a):
    q = a.split('@'); im = load(q[0], [float(x) for x in q[1].split(',')] if len(q) > 1 and q[1] else None); h, w = im.shape[:2]
    if len(q) > 2:
        pts = np.array([[float(y) for y in x.split(',')] for x in q[2].split(';')]) * [w, h]; cam, e = solve(pts[:6], w, h, inner=pts[6] if len(pts) > 6 else None); six = pts[:6]
    else: cam, e, six = auto(im)
    o = im.copy()
    if cam is not None:
        p = project(cam, np.r_[RING, [[1, 1, 1]]], w, h).astype(int)
        for i in range(6): cv2.line(o, tuple(map(int, p[i])), tuple(map(int, p[(i + 1) % 6])), (255, 0, 255), 1)
        for i in (1, 3, 5): cv2.line(o, tuple(map(int, p[i])), tuple(map(int, p[6])), (255, 0, 255), 1)
    k = 420 / max(h, w); t = cv2.resize(o, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); c = np.full((420, 420, 3), 255, np.uint8); c[:t.shape[0], :t.shape[1]] = t
    cv2.putText(c, f'{os.path.basename(q[0])[:44]} {e:.1f}', (4, 412), 0, .42, (0, 0, 200), 1)
    return a, None if cam is None else cam.tolist(), e, np.hstack([c] + ([flat(im, cam, f) for f in 'zxy'] if cam is not None else [np.full((420, 1260, 3), 255, np.uint8)]))
if __name__ == '__main__':
    with ProcessPoolExecutor(10) as ex: rs = list(ex.map(one, sys.argv[2:]))
    cv2.imwrite(sys.argv[1], np.vstack([r[3] for r in rs])); f = 'fit-out/cubemods/cams.json'; os.makedirs('fit-out/cubemods', exist_ok=True); J = json.load(open(f)) if os.path.exists(f) else {}
    for a, cam, e, _ in rs: J[a.split('@')[0]] = dict(arg=a, cam=cam, rms=e); print(os.path.basename(a.split('@')[0]), round(e, 2), None if cam is None else np.round(np.exp(cam[5]), 1))
    json.dump(J, open(f, 'w'), indent=0)
