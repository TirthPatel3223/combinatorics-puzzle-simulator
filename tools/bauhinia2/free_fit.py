"""Check on the cut sphere: fit its centre distance and radius together with the camera, on each photo by
itself and over all its visible faces. Run from the repo root: python tools/bauhinia2/free_fit.py"""
import json
from multiprocessing import Pool
import cv2, numpy as np
from scipy.optimize import least_squares
from layover import C, OUT, P, PHOTOS, R, model, sticker_mask

def go(a):
    name, cam = a
    im = cv2.imread(P + PHOTOS[name][0]); c0 = (cam['cx'], cam['cy'])
    q0 = np.r_[cv2.Rodrigues(np.array(cam['R']).reshape(3, 3))[0].ravel(), cam['t'][:2], np.log(cam['t'][2]), np.log(cam['f']), C, R]
    sc = np.array([.01, .01, .01, .01, .01, .02, .02, .02, .02])
    t = cv2.GaussianBlur(sticker_mask(im), (0, 0), 1.5); yy, xx = np.mgrid[0:im.shape[0]:7, 0:im.shape[1]:7]
    def res(u):
        q = q0 + sc * (u - 1); mk, hit = model(q[:7], xx, yy, c0, c=q[7], r=q[8]); return np.where(hit, mk - t[yy, xx], 0).ravel()
    s = least_squares(res, np.ones(9), diff_step=3e-3, loss='soft_l1', max_nfev=15)
    return name, (q0 + sc * (s.x - 1))[7:]

if __name__ == '__main__':
    with Pool(3) as pool:
        for n, p in pool.imap(go, zip(PHOTOS, json.load(open(OUT + 'cams.json')))): print(n, 'centre %.3f radius %.3f' % tuple(p), flush=True)
