"""How the 1x3x3 of the Gemini Pyraminx lies in its tetrahedron: camera and tilt from corner points and cut lines read off two photos."""
import itertools, math, numpy as np, cv2
from scipy.optimize import least_squares
s2, s6 = math.sqrt(2), math.sqrt(6)
V = np.array([[0, 1, 0], [-s6 / 3, -1 / 3, s2 / 3], [s6 / 3, -1 / 3, s2 / 3], [0, -1 / 3, -2 * s2 / 3]])
A, B = -V[3], -V[1]   # faces left and right of the edge U-R
# corners U, L, R, B in the picture; then for each cut: (which axis, side), lines as (face, two points)
PHOTOS = {
 'shop': ([(415, 28), (-33, 529), (450, 892), (712, 535)], [((0, 1), [(A, (405, 240), (240, 735)), (B, (430, 205), (670, 600))]), ((0, -1), [(A, (285, 190), (140, 665))]), ((1, 1), [(A, (55, 440), (440, 695)), (B, (545, 250), (460, 640))]), ((1, -1), [(B, (608, 355), (522, 795))])]),
 'museum': ([(520, -5), (152, 425), (625, 905), (745, 318)], [((0, 1), [(A, (205, 375), (560, 420)), (B, (585, 425), (725, 285))]), ((0, -1), [(A, (240, 515), (590, 612)), (B, (605, 605), (728, 418))]), ((1, 1), [(A, (400, 150), (500, 775))]), ((1, -1), [(B, (608, 118), (665, 730))])])}
def rays(c, px):
    w = max(abs(c[6]), 1e-4); eye = np.array([-c[7] / w, -c[8] / w, 1 / w]); M = cv2.Rodrigues(c[:3])[0]; p = np.atleast_2d(np.asarray(px, float)); d = np.stack([(p[:, 0] - c[3] * 100) / c[5] / 100, -(p[:, 1] - c[4] * 100) / c[5] / 100, np.zeros(len(p))], 1) - eye; return eye @ M, d @ M
def shown(c, P): w = max(abs(c[6]), 1e-4); M = cv2.Rodrigues(c[:3])[0]; Q = P @ M.T; eye = np.array([-c[7] / w, -c[8] / w, 1 / w]); t = -eye[2] / (Q[:, 2] - eye[2]); q = eye + (Q - eye) * t[:, None]; return np.stack([c[3] * 100 + q[:, 0] * c[5] * 100, c[4] * 100 - q[:, 1] * c[5] * 100], 1)
def misfit(x, photo, parts=False):
    corners, cuts = photo; c, tilt, h = x[:9], cv2.Rodrigues(x[9:12])[0], x[12]; a = (shown(c, 3 * V) - np.array(corners)).ravel() / 100; out = []
    for (axis, side), lines in cuts:
        for f, *px in lines:
            o, d = rays(c, px); P = o + d * ((1 - o @ f) / (d @ f))[:, None]; n = tilt[:, axis] * side; out += list((P @ n - h) / math.sqrt(1 - min(.97, (n @ f) ** 2)))
    return (a, np.array(out)) if parts else np.r_[a * .5, out, x[7:9] * .02]
group = [np.array([V[i] for i in p]).T @ np.linalg.pinv(V.T) for p in itertools.permutations(range(4))]; group = [g for g in group if np.linalg.det(g) > .9]
if __name__ == '__main__':
    found = {}
    for name, photo in PHOTOS.items():
        rng = np.random.default_rng(1); best = None
        for _ in range(60):
            v = rng.normal(size=3); v *= rng.uniform(0, math.pi) / np.linalg.norm(v); r = least_squares(misfit, np.r_[rng.normal(size=3) * .6, 4.5, 4.5, 1.9, .06, 0, 0, v, .45], args=(photo,), loss='soft_l1', f_scale=.1, max_nfev=300, bounds=([-7] * 3 + [-9, -9, .5, 0, -.6, -.6] + [-7] * 3 + [.1], [7] * 3 + [20, 20, 5, .25, .6, .6] + [7] * 3 + [.9]))
            if best is None or r.cost < best.cost: best = r
        a, b = misfit(best.x, photo, True); R = cv2.Rodrigues(best.x[9:12])[0]; found[name] = (R, best.x[12]); print(name, 'corners off by', np.round(np.abs(a).max() * 100, 1), 'px, cuts off by', np.round(np.abs(b).mean(), 3), 'max', np.round(np.abs(b).max(), 3), 'cut', round(best.x[12], 3), 'persp', round(best.x[6], 3)); print('  axes', np.round(R[:, :2].T, 3).tolist(), 'in terms of the corners', np.round(R[:, :2].T @ V.T, 3).tolist())
    (R, h), (S, g) = found['shop'], found['museum']; res = []
    for m in group:
        for p in itertools.product((0, 1), (1, -1), (1, -1)):
            T = m @ S; T = np.stack([T[:, p[0]] * p[1], T[:, 1 - p[0]] * p[2]], 1); res.append((max(math.degrees(math.acos(min(1, T[:, i] @ R[:, i]))) for i in (0, 1)), T))
    res.sort(key=lambda r: r[0]); print('the two photos agree within', [round(r[0], 1) for r in res[:3]], 'degrees'); T = (res[0][1] + R[:, :2]) / 2; u, _, w = np.linalg.svd(T, full_matrices=False); T = u @ w; T = np.c_[T, np.cross(T[:, 0], T[:, 1])]; print('mean axes', np.round(T[:, :2].T, 4).tolist(), 'turn', np.round(cv2.Rodrigues(T)[0].ravel(), 4).tolist(), 'cut', round((g + h) / 2, 3), 'corners', np.round(T.T @ V.T, 3).tolist())
