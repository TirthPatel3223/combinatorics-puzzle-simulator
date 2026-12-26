"""Gear Pyraminx: the outlines on a face, from the designer's numbers (teeth 6 : 9 : 15, cones that touch), over a photo
of the face laid flat.   python tools/tetra/gear.py"""
import numpy as np, cv2, math, json
s2, s6 = math.sqrt(2), math.sqrt(6)
V = np.array([[0, 1, 0], [-s6 / 3, -1 / 3, s2 / 3], [s6 / 3, -1 / 3, s2 / 3], [0, -1 / 3, -2 * s2 / 3]]); F = -V[3]
S = 130   # pixels per unit
def flatten(file, rect=None):
    im = cv2.imread(file); im = cv2.resize(im, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC); fg = (im.min(2) < 235).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(fg); fg = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    c, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); h = cv2.convexHull(max(c, key=cv2.contourArea))[:, 0].astype(float)
    d = np.roll(h, -1, 0) - h; l = np.linalg.norm(d, axis=1); ang = np.arctan2(d[:, 1], d[:, 0]) % np.pi; sides = []
    for _ in range(3):   # the three long sides of the hull, by weighted direction
        w = [(l * (np.abs((ang - a + np.pi / 2) % np.pi - np.pi / 2) < .06)).sum() for a in ang]; a = ang[int(np.argmax(w))]; m = np.abs((ang - a + np.pi / 2) % np.pi - np.pi / 2) < .06
        i, j = h[m], np.roll(h, -1, 0)[m]; u = np.linspace(0, 1, 9)[:, None, None]; pts = (i * (1 - u) + j * u).reshape(-1, 2); w = np.tile(l[m], 9); far = np.array([np.sin(a), -np.cos(a)]); o = pts @ far; keep = np.abs(o - np.average(o, weights=w)) < 12; pts, w = pts[keep], w[keep]
        c0 = np.average(pts, 0, w); e = np.linalg.eigh((pts - c0).T @ ((pts - c0) * w[:, None]))[1][:, 0]; sides.append((e, e @ c0)); l = np.where(m, 0, l)
    q = [np.linalg.solve(np.array([sides[i][0], sides[j][0]]), [sides[i][1], sides[j][1]]) for i, j in ((0, 1), (1, 2), (0, 2))]; q = np.array(q)
    top = q[q[:, 1].argmin()]; left = q[q[:, 0].argmin()]; right = q[q[:, 0].argmax()]; return im, np.array([top, left, right])
def plane(p):   # pixel on the flat picture -> point of the face plane
    x, y = (p[..., 0] - 400) / S, (430 - p[..., 1]) / S; up = V[0] - F * (F @ V[0]); up /= np.linalg.norm(up); r = np.cross(up, F); return F + x[..., None] * r + y[..., None] * up
def pixel(P):
    up = V[0] - F * (F @ V[0]); up /= np.linalg.norm(up); r = np.cross(up, F); return np.stack([400 + S * (P @ r), 430 - S * (P @ up)], -1)
AE = math.atan(s2 / s2 * .8165 / (1.5 + 1 / math.sqrt(3))); AC = math.acos(1 / math.sqrt(3)) - AE; AR = math.acos(1 / math.sqrt(3)) + AE; M = 2 * math.sin(AE) / 6
def polar(P, a, ref):   # angle from the axis, azimuth from `ref`
    d = P / np.linalg.norm(P, axis=-1)[..., None]; c = d @ a; u = ref - a * (a @ ref); u /= np.linalg.norm(u); w = np.cross(a, u); return np.arccos(np.clip(c, -1, 1)), np.arctan2(d @ w, d @ u)
if __name__ == '__main__':
    print('cones', np.degrees([AE, AC, AR]).round(2), 'sines', 6 * math.sin(AC) / math.sin(AE), 6 * math.sin(AR) / math.sin(AE), 'module', M)
    im, q = flatten('dev-assets/tetra10/museum/02259-01.jpg'); out = []
    from scipy.optimize import minimize
    goal = pixel(F + np.array([3 * v - F * (F @ (3 * v)) for v in V[:3]])); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); st = ((hsv[..., 1] > 120) & (hsv[..., 2] > 120)).astype(np.float32)
    def homo(x):   # three corners and the centre of the face
        return cv2.getPerspectiveTransform(np.vstack([q + x[2:].reshape(3, 2), q.mean(0) + x[:2]]).astype(np.float32), np.vstack([goal, [400, 430]]).astype(np.float32))
    R = [cv2.getRotationMatrix2D((400, 430), a, 1) for a in (120, 240)]
    def odd(x):
        m = cv2.GaussianBlur(cv2.warpPerspective(st, homo(x), (800, 720)), (0, 0), 3); n = (m * m).sum() + 1; v = sum(((m - cv2.warpAffine(m, r, (800, 720))) ** 2).sum() for r in R) + ((m - cv2.warpAffine(m, np.array([[-1., 0, 800], [0, 1, 0]]), (800, 720))) ** 2).sum()
        return v / n + 1e-3 * (x[2:] ** 2).sum() + 1e-4 * (x[:2] ** 2).sum()
    r = minimize(odd, np.zeros(8), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(8), np.diag([15., 15, 5, 5, 5, 5, 5, 5])]), maxiter=500)); print('unevenness', odd(np.zeros(8)), r.fun, r.x.round(1)); print(q.tolist(), im.shape); H = homo(r.x); flat = cv2.warpPerspective(im, H, (800, 720)); cv2.imwrite('fit-out/tetra/fit/gear-flat.png', flat); np.save('fit-out/tetra/gear-H.npy', H)
    Y, X = np.indices((720, 800)); P = plane(np.stack([X, Y], -1).astype(float)); ov = flat.copy()
    def tooth(ang, az, n, a0, phase): return ang - (a0 + M * np.cos(n * (az - phase)))
    lines = []
    for k in range(3): a, z = polar(P, V[k], F); lines += [(tooth(a, z, 9, AC, 0), (0, 0, 255)), (a - AR, (0, 200, 255))]
    for i, j in ((0, 1), (0, 2), (1, 2)): e = V[i] + V[j]; e /= np.linalg.norm(e); a, z = polar(P, e, V[i]); lines.append((tooth(a, z, 6, AE, 0), (255, 80, 0)))
    for f, col in lines: b = f > 0; g = (b[:-1, :-1] != b[1:, :-1]) | (b[:-1, :-1] != b[:-1, 1:]); ov[:-1, :-1][g] = col
    cv2.imwrite('fit-out/tetra/fit/gear.png', np.hstack([flat, ov]))
    # ---- the stickers: the same gears, drawn in; free: mean angle, height and squareness of the teeth, border at the rim
    st = cv2.warpPerspective(st, H, (800, 720)) > .5; c = cv2.morphologyEx(st.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); n, lab, s, _ = cv2.connectedComponentsWithStats(1 - c)
    for i in range(1, n):
        if s[i, 4] < 1500: c[lab == i] = 1
    st = c > 0; 
    def sh(c, s, d):   # -1 in the gaps, 1 on the teeth; d > 0 makes the teeth slimmer
        a, b = np.tanh(s * (-1 - d)), np.tanh(s * (1 - d)); return 2 * (np.tanh(s * (c - d)) - a) / (b - a) - 1
    rim = np.min([1 - P @ -V[k] for k in range(3)], axis=0) / math.sqrt(8 / 9); far = np.linalg.norm(P - F, axis=2); st &= far > .5
    A = [polar(P, V[k], F) for k in range(3)]; E = [polar(P, (V[i] + V[j]) / np.linalg.norm(V[i] + V[j]), V[i]) for i, j in ((0, 1), (0, 2), (1, 2))]
    near = np.argmin([a / AC for a, _ in A] + [a / AE for a, _ in E], axis=0); best = {}
    def model(x, which):
        a0, m, s, r, w = x; return np.any([(a < a0 + m * sh(np.cos(n * z), s, w)) for a, z, n in ([(a, z, 9) for a, z in A] if which == 'corner' else [(a, z, 6) for a, z in E])], axis=0) & (rim > r)
    dice = lambda a, b: 2 * (a & b).sum() / (a.sum() + b.sum())
    for which, x0, part in (('corner', [.44, .105, 2., .12, .3], near < 3), ('edge', [.27, .105, 2.4, .1, .3], near >= 3)):
        t = cv2.GaussianBlur((st & part).astype(np.float32), (0, 0), 1.5); r = minimize(lambda x: ((cv2.GaussianBlur(model(x, which).astype(np.float32), (0, 0), 1.5) - t) ** 2).mean() + (x[2] < .2) + max(0, x[2] - 4), x0, method='Nelder-Mead', options=dict(initial_simplex=np.vstack([x0, np.array(x0) + np.diag([.03, .03, .8, .04, .25])]), maxiter=190))
        best[which] = r.x; print(which, dict(zip(('mean', 'height', 'square', 'rim', 'slim'), r.x.round(4))), 'Dice', round(dice(model(r.x, which), st & part), 4))
    M2 = model(best['corner'], 'corner') | model(best['edge'], 'edge'); ov = flat.copy(); g = (M2[:-1, :-1] != M2[1:, :-1]) | (M2[:-1, :-1] != M2[:-1, 1:]); ov[:-1, :-1][g] = (0, 0, 255); cv2.imwrite('fit-out/tetra/fit/gear2.png', ov[60:640, 80:720]); print('all', round(dice(M2, st), 4))
