"""Lays the model with one part turned over the photo of a half-turned puzzle (cubicle-9): the camera and the angle of
part A3 (dark red) are fitted, everything else is the app's. The part that moves is the app's own list of pieces."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from layover import *
def run(points, part, img, name, start):
    s = SIZE / max(img.shape[:2]); img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); H, W = img.shape[:2]
    X = np.array([N[f] * DI[f] for f, _ in points]); uv = np.array([q for _, q in points], float) * s
    best = None
    for f0 in (2, 4, 8):
        K = np.array([[f0 * W, 0, W / 2], [0, f0 * W, H / 2], [0, 0, 1.]]); ok, r, t = cv2.solvePnP(X, uv, K, None, flags=cv2.SOLVEPNP_SQPNP); e = np.linalg.norm(cv2.projectPoints(X, r, t, K, None)[0][:, 0] - uv, axis=1).mean()
        if best is None or e < best[0]: best = (e, np.r_[r[:, 0], t[:, 0], f0 * W, W / 2, H / 2])
    print('start error px', round(best[0], 1)); p = np.r_[best[1], np.radians(start)]; ax = N[12 + part]
    ST = [(dict(s_, at=outline(s_['at'], N[s_['face']])), part in q['caps']) for q in d['pieces'] for s_ in q['stickers']]; HULL = [(np.array(q['body']), part in q['caps']) for q in d['pieces']]
    lit = (img.max(axis=2) > 88).astype(np.uint8); lit = cv2.morphologyEx(lit, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    def draw(q, colour=False):
        """Fixed half first, then the turned part on top of it: the cut plane faces the camera's side of the part."""
        T = rodr(ax * q[9]); o = np.full((H, W, 3), 255, np.uint8) if colour else np.zeros((H, W), np.uint8); body_ = np.zeros((H, W), np.uint8)
        for layer in (False, True):
            M = T if layer else np.eye(3); eye = -rodr(q[:3]).T @ q[3:6]
            for B, m in HULL:
                if m == layer: h = cv2.convexHull(project(B @ M.T, q).astype(np.float32))[:, 0].astype(float); fill(o, h, (22., 20., 20.) if colour else 0); fill(body_, h, 1)
            for s_, m in ST:
                n = M @ N[s_['face']]
                if m == layer and n @ (eye - n * DI[s_['face']]) > 0: fill(o, project(s_['at'] @ M.T, q), tuple(float(x) for x in COL[s_['face']]) if colour else 1)
        return o, body_
    step = np.array([1e-3, 1e-3, 1e-3, 2e-3, 2e-3, .3, p[6] * .002, 1., 1., 3e-3])
    for sig, it in ((6, 12), (3, 10), (1.5, 10)):
        T_ = blur(lit, sig); lam = 1e-2
        def r(q): a, b = draw(q); return ((blur(a, sig) - T_) * (cv2.dilate(REG, np.ones((5, 5), np.uint8)))).ravel()
        REG = draw(p)[1]; e = r(p)
        for _ in range(it):
            J = np.stack([(r(p + step * (np.arange(10) == k)) - r(p - step * (np.arange(10) == k))) / 2 for k in range(10)], 1); A = J.T @ J; g = J.T @ e
            for _ in range(6):
                q = p - step * np.linalg.solve(A + lam * np.diag(np.diag(A)) + 1e-9 * np.eye(10), g); e2 = r(q)
                if (e2 ** 2).sum() < (e ** 2).sum(): p, e, lam = q, e2, max(lam / 4, 1e-6); break
                lam *= 5
            else: break
    o, b = draw(p); A = (lit > 0) & (b > 0); q0 = p.copy(); q0[9] = 0; o0 = draw(q0)[0]
    print(name, 'Dice', round(dice(A, o > 0), 3), 'IoU', round(iou(A, o > 0), 3), 'angle clockwise', round(-np.degrees(p[9]), 1), '| part not turned', round(dice(A, o0 > 0), 3))
    pic = draw(p, True)[0]; line = img.copy(); cs, _ = cv2.findContours(o, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(line, cs, -1, (255, 0, 255), 1)
    cv2.imwrite(OUT + f'layover-{name}.png', np.hstack([img, pic, cv2.addWeighted(img, .5, pic, .5, 0), line])); return dice(A, o > 0)
if __name__ == '__main__':
    k = 1922 / 2728; pts = [(12, (1185, 1168)), (18, (245, 945)), (5, (615, 1275)), (17, (950, 1662)), (1, (1490, 1455)), (16, (1662, 950)), (14, (945, 240))]
    img = cv2.imread('dev-assets/dodeca9/xj-tutt-starminx/photos/cubicle-9.png'); print(img.shape)
    run([(f, (x / k, y / k)) for f, (x, y) in pts], 2, img, 'cubicle-9', float(sys.argv[1]) if len(sys.argv) > 1 else -76)   # the colours say 76 clockwise; starts at 45, 25 and -25 clockwise end in worse fits
