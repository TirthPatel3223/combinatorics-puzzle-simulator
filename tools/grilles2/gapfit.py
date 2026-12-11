"""Sub-pixel fit of the cut curves: find the middle of each black gap and least-squares the offsets.

For points along every model curve (slab lines, both circle families) on every visible face, walk
along the curve normal, take the middle of the dark run, and use its offset from the model as the
residual. Unknowns: each photo's camera, plus the shared a and sphere centre c (and, as a check,
independent a / c / radii, to see whether the design coincidences survive).

    python -I tools/grilles2/gapfit.py             (after fit.py)
"""
import json
import os
import sys

import numpy as np
from scipy.optimize import least_squares

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import photos as P  # noqa: E402

T = np.arange(-0.05, 0.0501, 0.0025)  # offsets searched along the normal, face units


def curve_samples(geo):
    """(point, unit normal, family) for samples on a face, away from where curves cross."""
    a, rs, cs, rd, cd = geo
    pts, nrm, fam = [], [], []
    s = np.linspace(-0.96, 0.96, 140)
    for k, side in enumerate((-a, a)):
        pts.append(np.c_[np.full_like(s, side), s]); nrm.append(np.tile([1.0, 0], (len(s), 1))); fam.append(np.full(len(s), 0))
        pts.append(np.c_[s, np.full_like(s, side)]); nrm.append(np.tile([0, 1.0], (len(s), 1))); fam.append(np.full(len(s), 0))
    ang = np.linspace(0, np.pi / 2, 200)
    for f, (r, c) in enumerate(((rs, cs), (rd, cd)), start=1):
        for su in (1, -1):
            for sv in (1, -1):
                d = np.c_[np.cos(ang) * -su, np.sin(ang) * -sv]
                pts.append(np.array([su * c, sv * c]) + r * d); nrm.append(d); fam.append(np.full(len(ang), f))
    pts, nrm, fam = np.vstack(pts), np.vstack(nrm), np.concatenate(fam)
    inside = (np.abs(pts) < 0.955).all(1)
    pts, nrm, fam = pts[inside], nrm[inside], fam[inside]
    # drop samples close to any *other* curve (junction blobs bias the gap centre)
    d = np.stack([np.abs(np.abs(pts[:, 0]) - a), np.abs(np.abs(pts[:, 1]) - a)] +
                 [np.abs(np.hypot(pts[:, 0] - su * c, pts[:, 1] - sv * c) - r)
                  for r, c in ((rs, cs), (rd, cd)) for su in (1, -1) for sv in (1, -1)], axis=1)
    keep = np.sort(d, axis=1)[:, 1] > 0.075
    return pts[keep], nrm[keep], fam[keep]


def measure(img_dark, cam, face, geo):
    """Observed gap-centre points (face coords) matched to model samples."""
    pts, nrm, fam = curve_samples(geo)
    if face == 'F':
        keep = np.abs(pts).sum(1) > 0.30
        pts, nrm, fam = pts[keep], nrm[keep], fam[keep]
    line = pts[:, None, :] + T[None, :, None] * nrm[:, None, :]
    xy = P.project(cam, P.face_points(face, line.reshape(-1, 2))).astype(np.float32)
    pad = (-len(xy)) % 220
    v = P.sample(img_dark, np.vstack([xy, np.zeros((pad, 2), np.float32)]))[:len(xy)].reshape(len(pts), len(T))
    obs, idx = [], []
    mid = len(T) // 2
    for i, row in enumerate(v):
        on = row > 0.5
        if not on.any():
            continue
        j = np.flatnonzero(on)[np.argmin(np.abs(np.flatnonzero(on) - mid))]
        lo = j
        while lo > 0 and on[lo - 1]:
            lo -= 1
        hi = j
        while hi < len(T) - 1 and on[hi + 1]:
            hi += 1
        if lo == 0 or hi == len(T) - 1 or T[hi] - T[lo] > 0.075:
            continue  # run leaves the window, or is too wide to be a single gap
        w = np.clip(row[lo:hi + 1], 0, 1)
        t = (w * T[lo:hi + 1]).sum() / w.sum()
        obs.append(pts[i] + t * nrm[i])
        idx.append(fam[i])
    return np.array(obs), np.array(idx)


def residual_dist(obs, fam, geo):
    a, rs, cs, rd, cd = geo
    au, av = np.abs(obs[:, 0]), np.abs(obs[:, 1])
    r = np.zeros(len(obs))
    m = fam == 0
    du, dv = au[m] - a, av[m] - a
    r[m] = np.where(np.abs(du) < np.abs(dv), du, dv)
    for f, (rr, c) in ((1, (rs, cs)), (2, (rd, cd))):
        m = fam == f
        d = np.stack([np.hypot(obs[m, 0] - su * c, obs[m, 1] - sv * c) - rr for su in (1, -1) for sv in (1, -1)])
        r[m] = d[np.argmin(np.abs(d), axis=0), np.arange(m.sum())]
    return r


def design(a, c):
    return np.array([a, (c - a) * np.sqrt(2), c, np.hypot(c, c - a), c])


def solve(darks, cams, geo0, expand):
    """expand(x) -> (a, rs, cs, rd, cd). Returns geometry, cameras, rms residual (face units), stderr."""
    names = list(cams)
    x = np.array(geo0, float)
    for _ in range(4):
        geo = expand(x)
        data = []
        for n in names:
            for face in ('F', 'U', 'R'):
                obs, fam = measure(darks[n], cams[n], face, geo)
                if len(obs):
                    # keep the observation as image pixels, so refitting the camera moves it
                    xy = P.project(cams[n], P.face_points(face, obs))
                    data.append((n, face, xy, fam))
        base = np.concatenate([cams[n] for n in names])
        sc = np.r_[np.tile([0.01, 0.01, 0.01, 0.03, 0.03, 0.3, 40.0], len(names)), np.full(len(x), 0.01)]

        def res(d):
            q = np.r_[base, x] + d * sc
            cm = {n: q[7 * i:7 * i + 7] for i, n in enumerate(names)}
            g = expand(q[7 * len(names):])
            out = []
            for n, face, xy, fam in data:
                out.append(residual_dist(unproject(cm[n], face, xy), fam, g))
            return np.concatenate(out)

        sol = least_squares(res, np.zeros(len(base) + len(x)), loss='cauchy', f_scale=0.008, max_nfev=60)
        q = np.r_[base, x] + sol.x * sc
        cams = {n: q[7 * i:7 * i + 7] for i, n in enumerate(names)}
        x = q[7 * len(names):]
    r = res(sol.x)
    inl = np.abs(r) < 0.02
    J = sol.jac
    cov = np.linalg.pinv(J.T @ J) * np.var(r[inl])
    err = np.sqrt(np.diag(cov))[-len(x):] * sc[-len(x):]
    return x, cams, float(np.sqrt(np.mean(r[inl] ** 2))), err, float(inl.mean()), len(r)


def unproject(cam, face, xy):
    """Image pixels -> face coordinates (ray / face-plane intersection)."""
    import cv2
    R, _ = cv2.Rodrigues(np.asarray(cam[:3], float))
    rays = np.c_[(xy - P.PP) / cam[6], np.ones(len(xy))] @ R  # world direction
    o = -R.T @ cam[3:6]  # camera centre in the cube frame
    axis, sign, au, av = P.FACES[face]
    k = (sign - o[axis]) / rays[:, axis]
    p = o + rays * k[:, None]
    return p[:, [au, av]]


def main():
    path = os.path.join(P.OUT, 'fit.json')
    data = json.load(open(path))
    darks = {n: P.darkness(P.load(n), 0.6) for n in data['cameras']}
    cams0 = {n: np.array(c) for n, c in data['cameras'].items()}

    x, cams, rms, err, inl, n = solve(darks, cams0, [0.5, 1.11], lambda q: design(q[0], q[1]))
    print(f'design model : a={x[0]:.4f}±{err[0]:.4f}  c={x[1]:.4f}±{err[1]:.4f}  rms={rms:.5f}  inliers={inl:.2f}  n={n}')
    best = x
    free = design(x[0], x[1])
    xf, _, rmsf, errf, inlf, _ = solve(darks, cams, free, lambda q: q)
    print('free model   : a=%.4f rs=%.4f cs=%.4f rd=%.4f cd=%.4f' % tuple(xf), f' rms={rmsf:.5f} inliers={inlf:.2f}')
    print('  stderr     :', np.round(errf, 4))
    print('  coincidences predicted from free c: rs=%.4f (from cs), rd=%.4f (from cd)' %
          ((xf[2] - xf[0]) * np.sqrt(2), np.hypot(xf[4], xf[4] - xf[0])))
    for label, cfix in (('c=1.00', 1.0), ('c=1.08', 1.08), ('c=1.125', 1.125), ('c=1.16', 1.16)):
        y, _, rm, _, il, _ = solve(darks, cams, [0.5], lambda q: design(q[0], cfix))
        print(f'  fixed {label}: a={y[0]:.4f} rms={rm:.5f} inliers={il:.2f}')
    data.update(a_gap=best[0], c_gap=best[1], cameras={n: list(c) for n, c in cams.items()})
    json.dump(data, open(path, 'w'), indent=1)


if __name__ == '__main__':
    main()
