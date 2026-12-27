"""Small helper: one perspective camera a photo and shared shape parameters from points marked by hand.
fit(shape, start, photos): shape(params) -> {name: xyz}; photos = [(size, start direction (azimuth, elevation, roll), {name: (x, y)})]."""
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
def look(az, el, roll=0):
    a, e = np.radians([az, el]); d = np.array([np.sin(a)*np.cos(e), np.sin(e), np.cos(a)*np.cos(e)])
    up = np.array([0, 1, 0.]) if abs(d[1]) < .99 else np.array([0, 0, -1.])
    x = np.cross(up, d); x /= np.linalg.norm(x); y = np.cross(d, x)
    return (R.from_euler('z', roll, degrees=True) * R.from_matrix(np.array([x, y, d]))).as_rotvec()
def project(c, P, size):
    """c = rotation vector, middle x and y (shares of the picture), log scale, 1/distance."""
    Q = R.from_rotvec(c[:3]).apply(P); k = 1 / (1 - Q[:, 2] * c[6]); s = np.exp(c[5]) * size[0]
    return np.c_[c[3] * size[0] + s * Q[:, 0] * k, c[4] * size[1] - s * Q[:, 1] * k]
def fit(shape, start, photos, reg=0.0, verbose=True):
    n = len(start); x0 = list(start)
    for size, d, marks in photos:
        m = np.array(list(marks.values())); x0 += [*look(*d), *(m.mean(0) / size), np.log(.3), .12]
    def res(x):
        S = shape(x[:n]); out = []
        for i, (size, d, marks) in enumerate(photos):
            c = x[n + 7*i: n + 7*i + 7]; P = np.array([S[k] for k in marks]); out.append((project(c, P, size) - np.array(list(marks.values()))).ravel() / size[0] * 800)
        return np.concatenate(out + [reg * (x[:n] - np.array(start))]) if n else np.concatenate(out)
    r = least_squares(res, x0, loss='soft_l1', f_scale=3, max_nfev=2000)
    if verbose:
        J = np.linalg.pinv(r.jac.T @ r.jac) * (r.fun @ r.fun) / max(1, len(r.fun) - len(r.x))
        print('params', np.round(r.x[:n], 4), '+-', np.round(np.sqrt(np.diag(J))[:n], 4), 'rms', round(float(np.sqrt(np.mean(res(r.x)**2))), 2))
        S = shape(r.x[:n])
        for i, (size, d, marks) in enumerate(photos):
            c = r.x[n+7*i:n+7*i+7]; e = project(c, np.array([S[k] for k in marks]), size) - np.array(list(marks.values()))
            print(i, 'cam', np.round(c, 3), {k: tuple(np.round(v).astype(int)) for k, v in zip(marks, e)})
    return r.x[:n], [r.x[n+7*i:n+7*i+7] for i in range(len(photos))]
