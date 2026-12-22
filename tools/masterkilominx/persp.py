"""Fit the Master Kilominx's cuts and sticker margins to whole photos, through a perspective camera.

fit.py looks at one face, flattened by a homography. That settles which surfaces the cuts are (a flat outer
cut, a cone for the inner one) but not their exact size: one face alone cannot tell a small margin at the
dodecahedron's edges from a slightly bigger face. The neighbouring faces can, since their stickers sit
across a fold. Here a pinhole camera looks at the whole dodecahedron, every pixel is cast onto it, and the
sticker mask of all the faces in view is compared with the photo's.

Only the puzzle may count as sticker: the photos' white backgrounds and the box behind would otherwise
pass for stickers and let the model swell into them. Each photo is cut to the puzzle's outline (GrabCut
from a rough polygon, then its convex hull), and everything outside it is "no sticker".

Fitted per photo: the camera (rotation, translation, focal length, and the lens centre, since the shop
photos are crops). The hand-picked face corners only say which way round the puzzle is: some are a sticker
border or more out, so the camera starts from the outline and ends on the stickers. Fitted for all photos together: the
outer cut's plane, the inner cut's cone angle, the sticker margins and corner radius.

    python -I tools/masterkilominx/persp.py          # fits, and writes fit-out/master-kilominx/persp.json
"""

import itertools
import json
import os

import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull

import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit  # noqa: E402

ALPHA = fit.ALPHA
NAMES = ('k00', 'k01', 'k03', 'k04')

# the 12 face normals, the face in view first: x right, y up, z towards the camera
_front = np.array([0.0, 0.0, 1.0])
_ring = [np.cos(ALPHA) * _front + np.sin(ALPHA) * np.array([ex, -ey, 0]) for ex, ey in fit.EDGE_N]
NORMALS = np.array([_front, *_ring, -_front, *[-n for n in _ring]])


def face_basis(n):
    """(right, down) on the face of normal n, with the top edge of its pentagon towards a neighbour."""
    m = next(m for m in NORMALS if 0.3 < m @ n < 0.9)
    up = m - (m @ n) * n
    up /= np.linalg.norm(up)
    return np.cross(up, n), -up


BASES = np.array([face_basis(n) for n in NORMALS])  # (12, 2, 3)
FRONT_VERTS = np.array([[x, -y, 1.0] for x, y in fit.PENT])
# the 20 corners of the dodecahedron: where three faces meet
CORNERS = np.unique(np.round([np.linalg.solve(NORMALS[list(t)], np.ones(3))
                              for t in itertools.combinations(range(12), 3)
                              if all(NORMALS[a] @ NORMALS[b] > 0.3 for a, b in itertools.combinations(t, 2))], 9), axis=0)

# any sticker: white, or a saturated colour
ANY = lambda h, s, v: ((v > 150) & (s < 70)) | ((s > 100) & (v > 60))

# rough outline of the puzzle in each photo as resized here
ROUGH = {
    'k00': [(165, 288), (345, 263), (505, 292), (615, 435), (655, 622), (560, 755), (365, 855), (165, 790), (50, 650),
            (72, 435)],
    'k01': [(180, 135), (400, 112), (590, 130), (700, 250), (765, 495), (665, 670), (430, 785), (190, 735), (40, 525),
            (85, 330)],
    'k03': [(230, 155), (475, 93), (668, 172), (772, 335), (797, 560), (660, 800), (440, 897), (215, 780), (102, 600),
            (95, 345)],
    'k04': [(300, 125), (575, 97), (795, 165), (942, 410), (900, 640), (760, 860), (470, 907), (205, 790), (98, 580),
            (140, 430), (215, 250)],
}


def outline(im, name):
    """The puzzle's silhouette in the resized photo (a dodecahedron's is convex)."""
    h, w = im.shape[:2]
    rough = np.zeros((h, w), np.uint8)
    cv2.fillPoly(rough, [np.array(ROUGH[name], np.int32)], 1)
    m = np.full((h, w), cv2.GC_BGD, np.uint8)
    m[cv2.dilate(rough, np.ones((41, 41), np.uint8)) > 0] = cv2.GC_PR_BGD
    m[rough > 0] = cv2.GC_PR_FGD
    m[cv2.erode(rough, np.ones((91, 91), np.uint8)) > 0] = cv2.GC_FGD
    cv2.setRNGSeed(1)
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    found = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.uint8)
    _, labels, stats, _ = cv2.connectedComponentsWithStats(found)
    found = (labels == 1 + stats[1:, cv2.CC_STAT_AREA].argmax()).astype(np.uint8)
    sil = np.zeros_like(found)
    cv2.fillConvexPoly(sil, cv2.convexHull(cv2.findNonZero(found)), 1)
    return sil


def washed_out(hsv, sil):
    """The shop's cut-out has faded the underside of k03 to white: white that runs in from the outline."""
    white = ((hsv[..., 2] > 235) & (hsv[..., 1] < 25)) | (sil == 0)
    _, labels = cv2.connectedComponents(white.astype(np.uint8))
    out = (labels == labels[0, 0]) & (sil > 0)
    out[:500] = False
    return cv2.dilate(out.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0


class Shot:
    def __init__(self, name, samples=30000):
        cfg = fit.PHOTO_SET[name]
        im = cv2.imread(os.path.join(fit.PHOTOS, name + '.jpg'))
        width = 1000 if name == 'k04' else 900
        if name == 'k04':
            # the puzzle is small in this frame: work on the part around it
            im = im[90:440, 520:880]
            self.offset = np.array([520.0, 90.0])
        else:
            self.offset = np.zeros(2)
        sc = width / im.shape[1]
        self.sc = sc
        self.name = name
        self.im = cv2.resize(im, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA if sc < 1 else cv2.INTER_CUBIC)
        hsv = cv2.cvtColor(self.im, cv2.COLOR_BGR2HSV).astype(np.int32)
        mask = ANY(hsv[..., 0], hsv[..., 1], hsv[..., 2]).astype(np.uint8)
        self.sil = outline(self.im, name)
        self.mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) & self.sil
        self.skip = washed_out(hsv, self.sil) if name == 'k03' else np.zeros_like(self.sil, dtype=bool)
        self.verts = (np.array(cfg['verts'], float) - self.offset) * sc
        self.ignore = [((np.array(b[:2]) - self.offset) * sc, (np.array(b[2:]) - self.offset) * sc)
                       for b in cfg.get('ignore', [])]
        h, w = self.mask.shape
        self.centre = np.array([w / 2, h / 2])
        self.samples = samples
        # which of the 20 corners are the face in view's, in the picks' order
        self.front = [int(np.linalg.norm(CORNERS - v, axis=1).argmin()) for v in FRONT_VERTS]
        self.init_pose()

    def rim_distance(self, pose):
        """Signed distance in pixels of the photo's outline from the outline of the dodecahedron."""
        R, _ = cv2.Rodrigues(pose[:3])
        q = CORNERS @ R.T + pose[3:6]
        q = q[:, :2] / q[:, 2:3] * np.exp(pose[6]) + self.centre + pose[7:9] * 100
        hull = q[ConvexHull(q).vertices]  # counter-clockwise in (x, y)
        edge = np.roll(hull, -1, axis=0) - hull
        n = np.c_[edge[:, 1], -edge[:, 0]] / np.linalg.norm(edge, axis=1)[:, None]
        return (self.rim @ n.T - (hull * n).sum(axis=1)).max(axis=1)

    def init_pose(self):
        """The camera that puts the dodecahedron's outline on the photo's. The face in view alone is flat and
        cannot give the focal length; the outline can."""
        h, w = self.mask.shape
        cs, _ = cv2.findContours(self.sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        self.rim = cs[0][::6, 0].astype(float)

        def residuals(p):
            R, _ = cv2.Rodrigues(p[:3])
            front = (CORNERS[self.front] @ R.T + p[3:6])
            front = front[:, :2] / front[:, 2:3] * np.exp(p[6]) + self.centre + p[7:9] * 100
            out = self.rim_distance(p)
            # the rim; weakly, the picks (which way round); weakly, a centred lens
            return np.r_[out * (8 / np.sqrt(len(out))), (front - self.verts).ravel() * 0.15, p[7:9]]

        best = None
        for f in (2.0 * w, 4.0 * w, 8.0 * w):
            K = np.array([[f, 0, self.centre[0]], [0, f, self.centre[1]], [0, 0, 1.0]])
            _, rvec, tvec = cv2.solvePnP(FRONT_VERTS, self.verts, K, None, flags=cv2.SOLVEPNP_ITERATIVE)
            x0 = np.r_[rvec.ravel(), tvec.ravel(), np.log(f), 0.0, 0.0]
            sol = least_squares(residuals, x0, x_scale=POSE_SCALE, loss='soft_l1', f_scale=2.0, diff_step=1e-7, max_nfev=300)
            if best is None or sol.cost < best.cost:
                best = sol
        self.pose = best.x
        print(f'{self.name}: camera from the outline, focal {np.exp(best.x[6]) / w:.1f} widths, outline error '
              f'{np.sqrt((self.rim_distance(best.x) ** 2).mean()):.1f} px rms', flush=True)

    def cast(self, pose, pix):
        """The face each pixel's ray meets first (-1 for none), the 3D point, and the face's tilt from the eye."""
        R, _ = cv2.Rodrigues(pose[:3])
        t, f = pose[3:6], np.exp(pose[6])
        eye = -R.T @ t
        d = np.c_[(pix - self.centre - pose[7:9] * 100) / f, np.ones(len(pix))] @ R
        d /= np.linalg.norm(d, axis=1)[:, None]
        nd = d @ NORMALS.T
        ne = NORMALS @ eye
        with np.errstate(divide='ignore', invalid='ignore'):
            tt = (1 - ne) / nd
        entering = nd < 0
        t_in = np.where(entering, tt, -np.inf)
        t_out = np.where(~entering, tt, np.inf)
        face = t_in.argmax(axis=1)
        t0 = t_in[np.arange(len(pix)), face]
        hit = t0 < t_out.min(axis=1)
        face = np.where(hit, face, -1)
        P = eye + d * t0[:, None]
        tilt = -nd[np.arange(len(pix)), np.maximum(face, 0)]
        return face, P, tilt

    def choose(self, pose, front_only, blur=1.4):
        """The pixels compared: those on the dodecahedron as the camera `pose` sees it, and, past the face in
        view, any of the photo's puzzle that the dodecahedron misses."""
        h, w = self.mask.shape
        ys, xs = np.mgrid[0:h, 0:w]
        pix = np.c_[xs.ravel(), ys.ravel()].astype(float)
        face, _, tilt = self.cast(pose, pix)
        if front_only:
            ok = face == 0
        else:
            ok = ((face >= 0) & (tilt > 0.3)) | ((face < 0) & (self.sil.ravel() > 0))
        roi = ok.reshape(h, w).astype(np.uint8)
        roi = cv2.erode(roi, np.ones((5, 5), np.uint8))
        for (x0, y0), (x1, y1) in self.ignore:
            roi[max(int(y0), 0):int(y1), max(int(x0), 0):int(x1)] = 0
        roi[self.skip] = 0
        ys, xs = np.nonzero(roi)
        stride = max(1, int(round(np.sqrt(len(xs) / self.samples))))
        keep = (xs % stride == 0) & (ys % stride == 0)
        self.roi = roi
        self.pix = np.c_[xs[keep], ys[keep]].astype(float)
        self.blur = blur
        soft = cv2.GaussianBlur(self.mask.astype(np.float32), (0, 0), 0.7 * blur)
        self.target = soft[ys[keep], xs[keep]].astype(float)

    def model(self, pose, shape, pix=None, blur=None):
        pix = self.pix if pix is None else pix
        blur = self.blur if blur is None else blur
        d1, theta, m_out, m_cut, radius = shape
        face, P, tilt = self.cast(pose, pix)
        out = np.zeros(len(pix))
        on = face >= 0
        d = P[on] - NORMALS[face[on]]
        u = np.einsum('nij,nj->ni', BASES[face[on]], d)
        sd = fit.sticker_sdf(('plane', 'cone'), [d1], [theta], (m_out, m_cut, radius), u)
        R, _ = cv2.Rodrigues(pose[:3])
        size = np.exp(pose[6]) / np.linalg.norm(pose[3:6])  # pixels per model unit
        out[on] = np.clip(0.5 + sd * size * np.sqrt(np.maximum(tilt[on], 0.05)) / blur, 0, 1)
        return out

    def dice(self, pose, shape):
        ys, xs = np.nonzero(self.roi)
        pix = np.c_[xs, ys].astype(float)
        a = self.model(pose, shape, pix, 1.0) > 0.5
        b = self.mask[ys, xs] > 0
        return 2 * (a & b).sum() / (a.sum() + b.sum())


NPOSE = 9  # rotation, translation, log focal length, lens centre (in hundreds of pixels)
POSE_SCALE = np.array([0.01, 0.01, 0.01, 0.02, 0.02, 0.2, 0.05, 0.1, 0.1])
# d1: the outer cut on a face, from its middle towards the neighbour; theta: the inner cone; margins
SHAPE0 = np.array([0.37, np.radians(58.5), 0.04, 0.028, 0.038])
SHAPE_LO = np.array([0.2, 0.9, 0.0, 0.0, 0.003])
SHAPE_HI = np.array([0.55, 1.2, 0.15, 0.06, 0.12])
SHAPE_SCALE = np.array([0.005, 0.005, 0.005, 0.003, 0.005])


def run(fun, x0, lo, hi, scale, nfev):
    return least_squares(fun, np.clip(x0, lo, hi), bounds=(lo, hi), x_scale=scale, loss='soft_l1', f_scale=0.5,
                         diff_step=1e-6, max_nfev=nfev, ftol=1e-7, xtol=1e-7)


def misfit(shot, pose, shape):
    """What one photo's camera and the shape are judged by: the stickers, and weakly the outline."""
    out = shot.rim_distance(pose)
    return np.r_[(shot.model(pose, shape) - shot.target) * (100 / np.sqrt(len(shot.pix))), out * (2 / np.sqrt(len(out)))]


def fit_pose(shot, shape, nfev=60):
    free = np.full(NPOSE, np.inf)
    sol = run(lambda p: misfit(shot, p, shape), shot.pose, -free, free, POSE_SCALE, nfev)
    shot.pose = sol.x


def solve(shots, shape0=SHAPE0):
    n = len(shots)
    x0 = np.r_[shape0, np.concatenate([s.pose for s in shots])]
    lo = np.r_[SHAPE_LO, np.full(NPOSE * n, -np.inf)]
    hi = np.r_[SHAPE_HI, np.full(NPOSE * n, np.inf)]
    scale = np.r_[SHAPE_SCALE, np.tile(POSE_SCALE, n)]

    def residuals(x):
        return np.concatenate([misfit(s, x[5 + NPOSE * i:5 + NPOSE * (i + 1)], x[:5]) for i, s in enumerate(shots)])

    sol = run(residuals, x0, lo, hi, scale, 80)
    poses = [sol.x[5 + NPOSE * i:5 + NPOSE * (i + 1)] for i in range(n)]
    return sol.x[:5], poses, float(sol.cost)


def align(shot):
    """The camera from every face in view, from a coarse blur to a fine one, so that stickers that start
    more than their border out still find their places."""
    for blur in (12.0, 6.0, 3.0, 1.4):
        shot.choose(shot.pose, False, blur)
        fit_pose(shot, SHAPE0)
    shot.choose(shot.pose, False)


def describe(shape):
    d1, theta, m_out, m_cut, radius = shape
    return (f'outer cut x={d1:.4f} (plane d={np.cos(ALPHA) + d1 * np.sin(ALPHA):.4f}) inner cone {np.degrees(theta):.2f} '
            f'margins edge {m_out:.4f} cut {m_cut:.4f} radius {radius:.4f}')


def main():
    out = {}
    shots = []
    for name in NAMES:
        s = Shot(name)
        align(s)
        shape, poses, cost = solve([s])
        s.pose = poses[0]
        d = s.dice(s.pose, shape)
        print(f'{name}: {describe(shape)} | cost {cost:.1f} dice {d:.3f}', flush=True)
        out[name] = dict(shape=shape.tolist(), pose=s.pose.tolist(), dice=float(d))
        shots.append(s)
    for label, group in (('fit k00+k01', shots[:2]), ('all four', shots)):
        shape, poses, cost = solve(group)
        d = {s.name: float(s.dice(p, shape)) for s, p in zip(group, poses)}
        print(f'{label}: {describe(shape)} | cost {cost:.1f} dice ' + ' '.join(f'{k} {v:.3f}' for k, v in d.items()), flush=True)
        out[label] = dict(shape=shape.tolist(), dice=d, poses={s.name: p.tolist() for s, p in zip(group, poses)})
    for s in shots:
        overlay = s.im.copy()
        h, w = s.mask.shape
        ys, xs = np.mgrid[0:h, 0:w]
        pix = np.c_[xs.ravel(), ys.ravel()].astype(float)
        shape, pose = out['all four']['shape'], np.array(out['all four']['poses'][s.name])
        a = (s.model(pose, np.array(shape), pix, 1.0) > 0.5).reshape(h, w).astype(np.uint8)
        cs, _ = cv2.findContours(a, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(overlay, cs, -1, (255, 0, 255), 1)
        cs, _ = cv2.findContours(s.sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(overlay, cs, -1, (0, 255, 255), 1)
        cv2.imwrite(os.path.join(fit.OUT, f'persp_{s.name}.png'), overlay)
    json.dump(out, open(os.path.join(fit.OUT, 'persp.json'), 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
