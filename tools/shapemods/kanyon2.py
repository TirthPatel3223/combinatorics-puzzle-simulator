"""Fits Kanyon's 2x2 Constrained and Bandaged Circle Square-1 to their photos: python tools/shapemods/kanyon2.py
Each photo has its own camera; the layers' heights, the cuts' offset on the edges and the circle's radius are shared.
Marks were read off enlarged photos. Units: half the width. +x green, +y yellow or black, +z red. Photos: dev-assets/kanyon2/photos."""
import json, os
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot

# A mark: pixel, and the point as a function of the unknowns (H half height, h half middle layer, c cut offset).
def box(near, nt, lt, rt, bt, nb, lb, rb):
    """Corners in the order near, left, right, back (top), near, left, right (bottom); `near` = (x, z, left end, right end, up)."""
    (nx, nz), (lx, lz), (rx, rz), up = near
    bx, bz = -nx, -nz
    top = [(nt, nx, nz), (lt, lx, lz), (rt, rx, rz), (bt, bx, bz)]
    bot = [(nb, nx, nz), (lb, lx, lz), (rb, rx, rz)]
    return [(p, lambda q, x=x, z=z: (x, up * q[0], z)) for p, x, z in top] + [(p, lambda q, x=x, z=z: (x, -up * q[0], z)) for p, x, z in bot]
at = lambda p, x, y, z: (p, lambda q: tuple(v(q) if callable(v) else v for v in (x, y, z)))
H, h, c = (lambda q: q[0]), (lambda q: q[1]), (lambda q: q[2])
n = lambda f: (lambda q: -f(q))
PHOTOS = {
    'con-1': dict(size=(800, 600), marks=box(((1, 1), (-1, 1), (1, -1), 1), (635, 225), (414, 186), (779, 174), (566, 140), (629, 500), (418, 445), (770, 427)) + [
        at((491, 201), n(c), H, 1), at((551, 212), c, H, 1), at((693, 207), 1, H, c), at((733, 193), 1, H, n(c)),
        at((635, 318), 1, h, 1), at((633, 410), 1, n(h), 1), at((417, 276), -1, h, 1), at((417, 365), -1, n(h), 1), at((775, 261), 1, h, -1), at((771, 348), 1, n(h), -1),
        at((518, 470), 0, n(H), 1), at((706, 458), 1, n(H), 0)]),
    'con-3': dict(size=(1206, 1206), marks=box(((1, -1), (1, 1), (-1, -1), 1), (602, 472), (209, 335), (996, 322), (600, 225), (616, 1024), (262, 822), (955, 807)) + [
        at((432, 418), 1, H, n(c)), at((328, 379), 1, H, c), at((768, 411), c, H, -1), at((874, 368), n(c), H, -1),
        at((604, 671), 1, h, -1), at((611, 860), 1, n(h), -1), at((229, 513), 1, h, 1), at((247, 677), 1, n(h), 1), at((978, 500), -1, h, -1), at((964, 667), -1, n(h), -1),
        at((418, 910), 1, n(H), 0), at((805, 906), 0, n(H), -1), at((758, 690), c, 0, -1)]),
    'cir-black': dict(size=(1206, 1206), marks=box(((-1, 1), (-1, -1), (1, 1), 1), (487, 655), (271, 299), (1010, 491), (750, 176), (496, 1023), (303, 690), (938, 856)) + [
        at((689, 595), n(c), H, 1), at((830, 550), c, H, 1), at((397, 515), -1, H, c), at((340, 409), -1, H, n(c)),
        at((449, 253), n(c), H, -1), at((578, 219), c, H, -1), at((833, 283), 1, H, n(c)), at((905, 363), 1, H, c),
        at((491, 791), -1, h, 1), at((493, 912), -1, n(h), 1), at((985, 626), 1, h, 1), at((958, 746), 1, n(h), 1),
        at((667, 957), n(c), n(H), 1), at((789, 912), c, n(H), 1)], arc=[(446, 380), (640, 274), (700, 292), (813, 378), (793, 440)]),
    'cir-white-big': dict(size=(1400, 1400), marks=box(((-1, 1), (1, 1), (-1, -1), -1), (820, 641), (239, 480), (1138, 350), (612, 235), (826, 1216), (312, 1026), (1120, 885)) + [
        at((440, 535), c, n(H), 1), at((597, 575), n(c), n(H), 1), at((945, 521), -1, n(H), c), at((1032, 445), -1, n(H), n(c)),
        at((824, 847), -1, n(h), 1), at((828, 1048), -1, h, 1), at((265, 680), 1, n(h), 1), at((290, 860), 1, h, 1), at((1136, 552), -1, n(h), -1), at((1124, 733), -1, h, -1),
        at((489, 1093), c, H, 1), at((625, 1146), n(c), H, 1), at((953, 1076), -1, H, c)], arc=[(488, 415), (650, 330), (505, 455), (915, 395), (890, 460)], up=-1),
    # Frames of the maker's video (youtube utlnO0XfNHE, 1:03 and 1:45), cut out of 1280 x 720: the middle of the picture lies elsewhere.
    # The first is seen so nearly from above that its marks do not settle the camera: it only gives the circle and the cuts.
    'video-63': dict(size=(1036, 863), file='video-sheet.jpg', centre=(620, 80), crop=(342, 4, 678, 336), marks=[
        at((368, 28), -1, H, -1), at((635, 30), 1, H, -1), at((628, 295), 1, H, 1), at((359, 295), -1, H, 1), at((469, 28), n(c), H, -1), at((537, 30), c, H, -1),
        at((457, 295), n(c), H, 1), at((526, 295), c, H, 1), at((363, 126), -1, H, n(c)), at((360, 195), -1, H, c), at((634, 126), 1, H, n(c)), at((631, 196), 1, H, c)], arc=[(500, 73), (587, 160), (497, 243), (566, 95), (561, 214)]),
    'video-105': dict(size=(1036, 863), file='video-sheet.jpg', centre=(580, 550), crop=(342, 344, 678, 676), marks=[
        at((381, 371), -1, H, -1), at((645, 363), 1, H, -1), at((651, 602), 1, H, 1), at((369, 604), -1, H, 1), at((480, 367), n(c), H, -1), at((547, 364), c, H, -1),
        at((471, 605), n(c), H, 1), at((545, 603), c, H, 1), at((379, 452), -1, H, n(c)), at((374, 514), -1, H, c), at((648, 447), 1, H, n(c)), at((650, 509), 1, H, c), at((479, 641), n(c), h, 1), at((553, 641), c, h, 1)], arc=[(530, 404), (600, 480), (518, 561), (582, 425), (575, 540)]),
}
mid = lambda s: np.array(s.get('centre', np.array(s['size']) / 2), float)
def project(cam, P, centre):
    f, rv, t = cam[0] * 1000, cam[1:4], cam[4:7]
    q = Rot.from_rotvec(rv).apply(P) + t
    return q[:, :2] / q[:, 2:] * f + centre
def ray(cam, px, centre, y):
    f, R, t = cam[0] * 1000, Rot.from_rotvec(cam[1:4]).as_matrix(), cam[4:7]
    d = R.T @ np.array([(px[0] - centre[0]) / f, (px[1] - centre[1]) / f, 1]); o = -R.T @ t
    return o + d * (y - o[1]) / d[1]

def fit(names):
    names = list(names)
    def split(v): return v[:4], [v[4 + 7 * i:11 + 7 * i] for i in range(len(names))]
    def res(v, plain=False):
        q, cams = split(v); out = []
        for name, cam in zip(names, cams):
            s = PHOTOS[name]; ctr = mid(s); k = 1000 / s['size'][0]
            P = np.array([m[1](q) for m in s['marks']], float); px = np.array([m[0] for m in s['marks']], float)
            r = (project(cam, P, ctr) - px) * k
            out.append(r.ravel())
            for a in s.get('arc', []):
                p = ray(cam, a, ctr, s.get('up', 1) * q[0]); out.append(np.array([(np.hypot(p[0], p[2]) - q[3]) * 250]))
            if not plain: out.append(np.array([0.02 * (cam[0] - 1.6)]))
        return np.concatenate(out)
    starts = []
    for name in names:
        s = PHOTOS[name]; ctr = mid(s); best = None
        P = np.array([m[1]([1, .34, .268]) for m in s['marks']], float); px = np.array([m[0] for m in s['marks']], float)
        for az in range(0, 360, 45):
            for el in (25, 45, 80):
                for flip in (0, 180):
                    R = Rot.from_euler('z', flip, True) * Rot.from_euler('x', el + 180, True) * Rot.from_euler('y', az, True)
                    v0 = np.r_[1.6 * s['size'][0] / 1000, R.as_rotvec(), 0, 0, 7]
                    r = least_squares(lambda v: (project(v, P, ctr) - px).ravel(), v0, loss='soft_l1', f_scale=10, max_nfev=60)
                    if (r.x[6] > 2) and (best is None or r.cost < best.cost): best = r
        starts.append(best.x)
    v = least_squares(res, np.r_[1, .34, .268, .64, np.concatenate(starts)], loss='soft_l1', f_scale=3).x
    q, cams = split(v); rr = {}
    for name, cam in zip(names, cams):
        s = PHOTOS[name]; ctr = mid(s)
        P = np.array([m[1](q) for m in s['marks']], float); px = np.array([m[0] for m in s['marks']], float)
        e = np.linalg.norm(project(cam, P, ctr) - px, axis=1) * 1000 / s['size'][0]
        rr[name] = (round(float(np.median(e)), 1), round(float(e.max()), 1))
    return q, dict(zip(names, cams)), rr

if __name__ == '__main__':
    os.makedirs('fit-out/kanyon2', exist_ok=True); out = {}
    for name, group in {'constrained': ['con-1', 'con-3'], 'con-1': ['con-1'], 'con-3': ['con-3'], 'circle': ['cir-black', 'cir-white-big', 'video-105'], 'shop': ['cir-black', 'cir-white-big'], 'black': ['cir-black'], 'white': ['cir-white-big'], 'video-63': ['video-63'], 'video-105': ['video-105']}.items():
        q, cams, rr = fit(group)
        print(f'{name:12} H {q[0]:.3f}  h {q[1]:.3f}  cut {q[2]:.3f} = {np.degrees(np.arctan(q[2])):.1f} deg  circle {q[3]:.3f}  residual (median, worst; 1000 px wide) {rr}')
        out[name] = dict(q=list(q), cams={k: list(v) for k, v in cams.items()})
    json.dump(out, open('fit-out/kanyon2/fit.json', 'w'))
