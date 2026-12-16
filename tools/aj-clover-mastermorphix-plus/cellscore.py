"""Fast analytic cell raster of the model through a camera, scored (Dice) against a photo's sticker mask."""
import itertools, sys
import numpy as np, cv2
sys.path.insert(0, 'tools/aj-clover-mastermorphix-plus')
from body import balls, CEN

class Scorer:
    def __init__(self, photo_path, hull_path, SC=0.5, black_thr=75):
        img = cv2.imread(photo_path); self.img = cv2.resize(img, None, fx=SC, fy=SC, interpolation=cv2.INTER_AREA)
        self.H, self.W = self.img.shape[:2]; self.SC = SC
        hull = cv2.imread(hull_path, 0)[:img.shape[0]]
        self.hull = cv2.resize(hull, (self.W, self.H), interpolation=cv2.INTER_AREA) > 127
        self.photo = (self.img.max(axis=2) >= black_thr) & self.hull
        self.photo = cv2.morphologyEx(self.photo.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
        yy, xx = np.mgrid[0:self.H, 0:self.W]; self.xx, self.yy = xx, yy

    def raster(self, p, radii, margin_px):
        """p = [rvec(3), tvec(3), f_full, b]; f_full in full-res px of the crop (scaled by SC here)."""
        rv, tv, f, b = p[:3], p[3:6], p[6] * self.SC, p[7]
        R, _ = cv2.Rodrigues(np.asarray(rv, float))
        d = np.stack([(self.xx - self.W / 2) / f, (self.yy - self.H / 2) / f, np.ones((self.H, self.W))], -1)
        d /= np.linalg.norm(d, axis=-1, keepdims=True)
        o = -R.T @ tv; d = d @ R
        t0 = np.full((self.H, self.W), -1e9); t1 = np.full((self.H, self.W), 1e9); face = np.zeros((self.H, self.W), np.int8)
        for i, (c, Rd) in enumerate(balls(b)):
            oc = o - c; B = d @ oc; C = oc @ oc - Rd * Rd; disc = B * B - C; ok = disc > 0
            sq = np.sqrt(np.where(ok, disc, 0)); lo = np.where(ok, -B - sq, 1e9); hi = np.where(ok, -B + sq, -1e9)
            upd = lo > t0; face = np.where(upd, i, face); t0 = np.maximum(t0, lo); t1 = np.minimum(t1, hi)
        valid = t1 > t0
        P = o + d * t0[..., None]
        key = np.zeros((self.H, self.W), np.int64); bit = 0
        for r in radii:
            for c in CEN:
                key |= ((np.linalg.norm(P - c, axis=-1) < r).astype(np.int64) << bit); bit += 1
        key = key * 4 + face
        key[~valid] = -1
        edge = np.zeros((self.H, self.W), bool)
        edge[:-1] |= key[:-1] != key[1:]; edge[:, :-1] |= key[:, :-1] != key[:, 1:]
        edge[~valid] = True
        dist = cv2.distanceTransform((~edge).astype(np.uint8), cv2.DIST_L2, 3)
        sticker = valid & (dist > margin_px)
        return sticker, valid, key

    def score(self, p, radii, margin_px):
        st, valid, _ = self.raster(p, radii, margin_px)
        a, b = st & self.hull, self.photo
        return 2 * (a & b).sum() / max(1, a.sum() + b.sum()), st

def load_pose(path):
    q = np.load(path); S = 0.5
    return np.r_[q[:6], q[6] / S, q[9]], q[7], q[8]
