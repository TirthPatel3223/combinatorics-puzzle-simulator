"""TheCubicle's photo of the jumbled puzzle: camera from the face still in place, then match.gen.ts looks for the turns.
python tools/pentagram/jumbled_photo.py"""
import json, os, subprocess, sys
from fit import *
z = lambda *q: [(x / 2.4 + 60, y / 2.4 + 20) for x, y in q]
im = cv2.imread(P + 'cubicle-2.jpg'); H, W = im.shape[:2]; f = 6; c = corners(f); mid = lambda a, b: (a + b) / 2
off = VERT[np.abs(VERT @ F[f] - 1) > 1e-9]; far = [off[np.argmax(off @ v)] for v in c]
a, b, cc, d, e = c
OBJ = np.array([a, b, d, e, mid(a, b), mid(b, cc), mid(cc, d), mid(d, e), mid(e, a), mid(a, far[0]), mid(b, far[1])])
PX = np.array(z((230, 1130), (628, 1050), (905, 1327), (420, 1300), (425, 1090), (848, 1112), (978, 1245), (660, 1310), (345, 1215), (120, 900), (632, 785)))
def centred(obj, px):
    """from_points for a picture that is not cropped: the optical centre stays in the middle."""
    c0 = (W / 2, H / 2); got = []
    for iz in (.1, .17, .25, .33):
        foc = np.ptp(px[:, 0]) / 1.4 / iz; K = np.array([[foc, 0, c0[0]], [0, foc, c0[1]], [0, 0, 1]])
        ok, rvs, tvs, _ = cv2.solvePnPGeneric(obj, px, K, None, flags=cv2.SOLVEPNP_SQPNP)
        for rv, tv in zip(rvs, tvs):
            tv = tv.ravel(); q0 = np.r_[rv.ravel(), foc * tv[0] / tv[2] + c0[0], foc * tv[1] / tv[2] + c0[1], np.log(foc / tv[2]), 1 / tv[2]]
            s = least_squares(lambda q: (project(np.r_[q, 0, 0], obj, c0) - px).ravel(), q0, x_scale=[.02, .02, .02, 5, 5, .02, .02], bounds=(np.r_[np.full(6, -np.inf), .03], np.r_[np.full(6, np.inf), .5])); got.append((s.cost, np.r_[s.x, 0, 0]))
    q = min(got, key=lambda g: g[0])[1]; return q, float(np.sqrt(((project(q, obj, c0) - px) ** 2).sum(1).mean()))
cam, rms = centred(OBJ, PX); print('camera from %d points, %.1f px, z %.2f' % (len(PX), rms, 1 / cam[6]))
st = 6; small = cv2.resize(im, (W // st, H // st), interpolation=cv2.INTER_AREA); lab = cv2.cvtColor(small, cv2.COLOR_BGR2LAB).astype(np.float32); hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
sure = ((hsv[..., 1] > 75) | (hsv[..., 2] < 120))
_, k, _ = cv2.kmeans(lab.reshape(-1, 3)[:], 14, None, (3, 60, .1), 6, cv2.KMEANS_PP_CENTERS); k = k.reshape(lab.shape[:2])
rot, t, foc, ctr = camera(cam, (W / 2, H / 2))
json.dump(dict(R=rot.ravel().tolist(), t=t.tolist(), f=foc / st, cx=ctr[0] / st, cy=ctr[1] / st, W=small.shape[1], H=small.shape[0], label=k.ravel().tolist(), sure=(hsv[..., 1] > 75).astype(int).ravel().tolist()), open(OUT + 'jumbled.json', 'w'))
json.dump(dict(R=rot.ravel().tolist(), t=t.tolist(), f=foc, cx=ctr[0], cy=ctr[1], W=W, H=H), open(OUT + 'jumbled_cam.json', 'w'))
v = im.copy(); pr = project(cam, VERT, (W / 2, H / 2))
for q in pr: cv2.circle(v, tuple(int(x) for x in q), 3, (0, 0, 255), -1)
cv2.imwrite(OUT + 'jumbled_cam.png', v)

if '--sheet' in sys.argv:   # the app's meshes after the turns match.gen.ts finds
    json.dump([{**json.load(open(OUT + 'jumbled_cam.json')), 'moves': 'L4+ J2-', 'out': OUT + 'lay_jumbled'}], open(OUT + 'try.json', 'w'))
    subprocess.run('npx vitest run -c tools/pentagram/vitest.config.ts render', shell=True, check=True, env={**os.environ, 'CAMS': OUT + 'try.json'}, capture_output=True)
    col = cv2.imread(OUT + 'lay_jumbled.ppm'); cs, _ = cv2.findContours((cv2.imread(OUT + 'lay_jumbled_mask.pgm', 0) == 255).astype(np.uint8), 1, 1); o = im.copy(); cv2.drawContours(o, cs, -1, (255, 255, 255), 1)
    cv2.imwrite(OUT + 'layover_jumbled.png', np.hstack([im, col, cv2.addWeighted(im, .5, col, .5, 0), o]))
