"""Measure the angle a corner is turned by in the museum's photo of one jumbling turn (01982-02.jpg).
python tools/pentagram/turn_fit.py"""
from fit import *
S = 350 / 900 * 2.5; f = 5; c = corners(f)
off = VERT[np.abs(VERT @ F[f] - 1) > 1e-9]; far = [off[np.argmax(off @ v)] for v in c]
OBJ = np.array([c[0], c[2], c[3], c[4], far[0], far[2], far[3]])
PX = np.array([(150, 258), (440, 750), (170, 800), (0, 512), (270, 28), (735, 795), (305, 877)], float) * S
A = far[1] / np.linalg.norm(far[1])

def shade(p, face, m, me, w, k=.006):
    n = F[face]; g = n @ F.T
    ds = [np.where((g > .4) & (g < .9), (1 - p @ F.T) / np.sqrt(np.maximum(1 - g ** 2, 1e-9)), 9).min(-1) - me]
    ca = n @ AX.T; ds = np.concatenate([ds, np.moveaxis(np.abs(p @ AX.T - CRIT) / np.sqrt(np.maximum(1 - ca ** 2, 1e-9)) - m, -1, 0)])
    lo = ds.min(0); soft = lo - k * np.log(np.exp(-np.minimum((ds - lo) / k, 60)).sum(0)); return 1 / (1 + np.exp(-np.clip(soft / w, -40, 40)))
def scene(q, phi, m, me, xx, yy, c0, w=.006):
    o, r = rays(q, xx, yy, c0); best = np.full(xx.shape, np.inf); out = np.zeros(xx.shape); hit = np.zeros(xx.shape, bool); cap = np.zeros(xx.shape, bool)
    for turned in (0, 1):
        R = cv2.Rodrigues(A * phi)[0] if turned else np.eye(3); oo = R.T @ o; rr = r @ R; s = -1 if turned else 1
        N = np.vstack([F, s * A]); D = np.r_[np.ones(12), s * CRIT]; den = rr @ N.T; num = D - N @ oo
        with np.errstate(divide='ignore', invalid='ignore'): t = num / den
        inn = np.where(den < 0, t, -np.inf); outt = np.where(den > 0, t, np.inf); face = inn.argmax(-1); near = inn.max(-1); h = (near < outt.min(-1)) & (near < best)
        p = oo + near[..., None] * rr; v = np.where(face < 12, shade(p, np.minimum(face, 11), m, me, w), 0); out = np.where(h, v, out); best = np.where(h, near, best); hit |= h; cap = np.where(h, turned == 1, cap)
    return out, hit, cap
if __name__ == '__main__':
    im = cv2.imread(P + 'm-2.jpg'); im = cv2.resize(im, None, fx=2.5, fy=2.5, interpolation=cv2.INTER_CUBIC); H, W = im.shape[:2]; c0 = (W / 2, H / 2)
    cam, rms = from_points(OBJ, PX, W, H); print('corners', rms)
    v = im.max(2).astype(np.float32); sat = v - im.min(2); mk = np.clip(np.maximum((v - 78) / 25, (sat - 45) / 30), 0, 1); t = cv2.GaussianBlur(mk, (0, 0), 1.2)
    q0 = np.r_[cam, .04, .04]; sc = np.array([.01, .01, .01, 2, 2, .01, .01, .03, .03, .005, .005, .03]); res_ = []
    for start in range(20, 120, 20):
        for sign in (1, -1):
            u = np.zeros(12)
            for ww, st in ((.03, 10), (.01, 6)):
                yy, xx = np.mgrid[st // 2:H:st, st // 2:W:st]
                def res(u):
                    q = q0 + sc[:11] * u[:11]; a, hit, _ = scene(q[:9], sign * np.radians(start) + sc[11] * u[11], q[9], q[10], xx, yy, c0, ww); return np.r_[np.where(hit, a - t[yy, xx], 0).ravel(), u[7:9] * .05]
                s = least_squares(res, u + 1e-3, diff_step=1e-2, x_scale=1., loss='soft_l1', max_nfev=12); u = s.x
            phi = np.degrees(sign * np.radians(start) + sc[11] * u[11]); q = q0 + sc[:11] * u[:11]; res_.append((s.cost, phi, q)); print('start %4d  angle %.2f  cost %.1f' % (sign * start, phi, s.cost), flush=True)
    cost, phi, q = min(res_, key=lambda r: r[0]); yy, xx = np.mgrid[0:H, 0:W]
    a, hit, cap = scene(q[:9], np.radians(phi), q[9], q[10], xx, yy, c0); b = mk > .5; a = a > .5
    print('best %.2f deg, dice %.3f' % (phi, 2 * (a & b & hit).sum() / (a.sum() + (b & hit).sum())), 'borders mm (36 edge)', q[9:] / MM)
    for ang in (44.478, 75.522, 60): 
        for g in (1, -1):
            a2, h2, _ = scene(q[:9], np.radians(g * ang), q[9], q[10], xx[::3, ::3], yy[::3, ::3], c0); b2 = b[::3, ::3]; a2 = a2 > .5; print('  at %7.2f dice %.3f' % (g * ang, 2 * (a2 & b2 & h2).sum() / (a2.sum() + (b2 & h2).sum())))
    o = im.copy(); cs, _ = cv2.findContours(a.astype(np.uint8), 1, 1); cv2.drawContours(o, cs, -1, (255, 0, 255), 1); cv2.imwrite(OUT + 'turn_fit.png', o)
