"""Fit the Son-Mum V1 face pattern (cut lines a, b, sticker inset m) to one photo of a face.

Forward model: the 17 stickers of one face in face coordinates [-1,1]^2, warped by an 8-DOF
homography and compared with the photo's sticker mask.  Calibrated against the outer cube edge
(the face square is [-1,1]^2), not the son grid.
usage: python fit_face.py <photo> <dark|light> x0,y0,x1,y1,x2,y2,x3,y3  (initial face corners TL,TR,BR,BL in photo px)
"""
import sys, json
import numpy as np, cv2
from scipy.optimize import minimize

R = 360  # face raster size over [-1.1, 1.1]

def face_mask(b, a, m, sx=1.0):
    """Soft raster of the 17 stickers (axis-aligned rects shrunk by m)."""
    xs_out = [-1, -b, b, 1]
    xs_in = [-b, -a, a, b]
    rects = []
    for i in range(3):
        for j in range(3):
            if i != 1 or j != 1:
                rects.append((xs_out[i], xs_out[i + 1], xs_out[j], xs_out[j + 1]))
    for i in range(3):
        for j in range(3):
            rects.append((xs_in[i], xs_in[i + 1], xs_in[j], xs_in[j + 1]))
    img = np.zeros((R, R), np.float32)
    s = R / 2.2
    for (x0, x1, y0, y1) in rects:
        X0, X1 = x0 + m, x1 - m
        Y0, Y1 = y0 + m, y1 - m
        if X1 <= X0 or Y1 <= Y0:
            continue
        p0 = (int(round((X0 + 1.1) * s)), int(round((Y0 + 1.1) * s)))
        p1 = (int(round((X1 + 1.1) * s)), int(round((Y1 + 1.1) * s)))
        cv2.rectangle(img, p0, (p1[0] - 1, p1[1] - 1), 1.0, -1)
    return img

S0 = np.array([[0, 0], [R, 0], [R, R], [0, R]], np.float32)  # unused helper

def homog(params):
    return np.append(params, 1.0).reshape(3, 3)

def face_to_raster(sz):
    s = sz / 2.2
    return np.array([[s, 0, 1.1 * s], [0, s, 1.1 * s], [0, 0, 1]], np.float64)

def main():
    path, polarity, pts = sys.argv[1], sys.argv[2], list(map(float, sys.argv[3].split(',')))
    im = cv2.imread(path)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    if polarity == 'blue':
        hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
        photo = ((hsv[..., 0] > 95) & (hsv[..., 0] < 130) & (hsv[..., 1] > 120) & (hsv[..., 2] > 80)).astype(np.float32)
    elif polarity == 'dark':
        photo = (g < 95).astype(np.float32)
    else:
        photo = (g > 170).astype(np.float32)
    photo = cv2.GaussianBlur(photo, (0, 0), 1.2)
    h, w = photo.shape
    quad = np.array(pts, np.float32).reshape(4, 2)
    # initial homography: face coords (corners (-1,1)->TL, ...) to photo
    face_c = np.array([[-1, 1], [1, 1], [1, -1], [-1, -1]], np.float32)  # y up
    H0 = cv2.getPerspectiveTransform(face_c, quad)
    H0 = H0 / H0[2, 2]
    x0 = np.concatenate([H0.flatten()[:8], [0.5224, 0.2612, 0.045]])
    # region of the photo that belongs to the face: inside warped [-1.02,1.02]^2
    def region(H):
        poly = np.array([[-1.03, 1.03], [1.03, 1.03], [1.03, -1.03], [-1.03, -1.03]], np.float32)
        wp = cv2.perspectiveTransform(poly[None], H)[0]
        r = np.zeros((h, w), np.uint8)
        cv2.fillConvexPoly(r, wp.astype(np.int32), 1)
        return r.astype(np.float32)
    area0 = cv2.contourArea(quad.astype(np.float32)) * 1.06
    def render(x):
        H = homog(x[:8])
        b, a, m = x[8], x[9], x[10]
        fm = face_mask(b, a, m)
        # raster pixel -> face coords -> photo
        Rm = face_to_raster(R)
        # face coords y up: raster row increases with y here (we drew y as row) -> consistent flip handled by symmetry of pattern
        M = H @ np.linalg.inv(Rm)
        wm = cv2.warpPerspective(fm, M, (w, h), flags=cv2.INTER_LINEAR)
        return wm, H
    def cost(x, fixed=None):
        xx = x.copy()
        if fixed is not None:
            for k, v in fixed.items():
                xx[k] = v
        if not (0.3 < xx[8] < 0.8 and 0.05 < xx[9] < xx[8] - 0.05 and 0 <= xx[10] < 0.12):
            return 1e3
        wm, H = render(xx)
        reg = region(H)
        if reg.sum() < 0.6 * area0 or reg.sum() > 1.6 * area0:
            return 1e3
        diff = (wm - photo) * reg
        return float((diff ** 2).sum() / reg.sum())
    def fit(fixed=None):
        x = x0.copy()
        best = None
        for it in range(4):
            res = minimize(lambda v: cost(v, fixed), x, method='Powell', options={'xtol': 1e-5, 'ftol': 1e-9, 'maxiter': 6000})
            x = res.x
            best = res
        xx = x.copy()
        if fixed:
            for k, v in fixed.items():
                xx[k] = v
        return xx, best.fun
    out = {}
    x_free, c_free = fit()
    out['free'] = dict(b=x_free[8], a=x_free[9], m=x_free[10], cost=c_free)
    for name, (b, a) in {'plus_2a': (2 / (1 + 2 * 2 ** .5), 1 / (1 + 2 * 2 ** .5)), 'half': (0.5, 0.25), 'b0.55': (0.55, 0.275), 'b0.6': (0.6, 0.3)}.items():
        xf, cf = fit({8: b, 9: a})
        out[name] = dict(b=b, a=a, m=xf[10], cost=cf)
    print('init cost', cost(x0)); print(json.dumps(out, indent=1))
    # save overlay of free fit
    wm, H = render(x_free)
    ov = im.copy().astype(np.float32)
    ov[..., 2] = np.clip(ov[..., 2] + 150 * wm, 0, 255)
    cv2.imwrite(path.replace('photos', 'son-mum-v1/work').replace('.jpg', '_fit.png') if False else 'dev-assets/son-mum-v1/work/fit_' + path.split('/')[-1].replace('.jpg', '.png'), ov.astype(np.uint8))
    np.save('dev-assets/son-mum-v1/work/H_' + path.split('/')[-1].replace('.jpg', '.npy'), H)

main()
