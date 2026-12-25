"""Fit the cut depth, borders and camera to each photo by itself. python tools/pentagram/fit.py"""
import json, sys
from multiprocessing import Pool
from scipy.optimize import least_squares
from model import *
def from_points(obj, px, W, H):
    """Camera from the corners read off the photo."""
    c0 = (W / 2, H / 2); best = None
    for iz in (.12, .22, .32):
        f = 1 / iz * (np.ptp(px[:, 0]) / 2.3); K = np.array([[f, 0, c0[0]], [0, f, c0[1]], [0, 0, 1]]); _, rv, tv = cv2.solvePnP(obj, px, K, None, flags=cv2.SOLVEPNP_SQPNP); tv = tv.ravel()
        q0 = np.r_[rv.ravel(), f * tv[0] / tv[2] + c0[0], f * tv[1] / tv[2] + c0[1], np.log(f / tv[2]), 1 / tv[2], 0, 0]; sc = np.array([.02, .02, .02, 5, 5, .02, .02, .05, .05])
        s = least_squares(lambda u: np.r_[(project(q0 + sc * u, obj, c0) - px).ravel() / 2, u[7:] * .1], np.zeros(9), loss='soft_l1', bounds=(np.r_[np.full(6, -50), (.02 - q0[6]) / .02, -20, -20], np.r_[np.full(6, 50), (.5 - q0[6]) / .02, 20, 20]))
        if best is None or s.cost < best[0]: best = s.cost, q0 + sc * s.x
    q = best[1]; return q, float(np.sqrt(((project(q, obj, c0) - px) ** 2).sum(1).mean()))
def go(name):
    im, obj, px = load(name); H, W = im.shape[:2]; c0 = (W / 2, H / 2); cam, rms = from_points(obj, px, W, H)
    q0 = np.r_[cam, CRIT, .03, .03]; sc = np.array([.01, .01, .01, 2, 2, .01, .01, .03, .03, .01, .005, .005])
    t = cv2.GaussianBlur(sticker_mask(im), (0, 0), 1.2); u = np.zeros(12)
    for ww, st in ((.03, 8), (.01, 6), (.006, 4)):
        yy, xx = np.mgrid[st // 2:H:st, st // 2:W:st]
        def res(u):
            q = q0 + sc * u; mk, hit = model(q[:9], xx, yy, c0, d=q[9], m=q[10], me=q[11], w=ww); return np.r_[np.where(hit, mk - t[yy, xx], 0).ravel(), u[7:9] * .05]
        s = least_squares(res, u, diff_step=1e-2, x_scale=1., loss='soft_l1', max_nfev=15); u = s.x
        u = np.where(np.abs(u) < 1e-6, 1e-3, u)
    q = q0 + sc * u; b = sticker_mask(im) > .5; yy, xx = np.mgrid[0:H, 0:W]
    a, hit = model(q[:9], xx, yy, c0, d=q[9], m=q[10], me=q[11]); a = (a > .5) & hit; dice = 2 * (a & b & hit).sum() / (a.sum() + (b & hit).sum())
    v = im.copy(); cs, _ = cv2.findContours(a.astype(np.uint8), 1, 1); cv2.drawContours(v, cs, -1, (255, 0, 255), 1); cv2.imwrite(OUT + 'fit_' + name.replace(' ', '_') + '.png', v)
    return name, q.tolist(), rms, float(s.cost), float(dice)
if __name__ == '__main__':
    best = {}
    with Pool(3) as pool:
        for r in pool.imap(go, sys.argv[1:] or list(PHOTOS)):
            best[r[0]] = r; q = r[1]
            print('%-18s corners %.1f px cost %.1f dice %.3f | depth/critical %.4f cut border %.2f mm ridge border %.2f mm, z %.2f off %.2f %.2f' % (r[0], r[2], r[3], r[4], q[9] / CRIT, q[10] / MM, q[11] / MM, 1 / q[6], q[7], q[8]), flush=True)
    json.dump(best, open(OUT + 'fit.json', 'w'))
