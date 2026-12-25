"""Unwarps the faces a photo shows with its fitted pose and averages them over the solid's symmetry: where a cut really runs.
Use: from flat import flat; img, (P, mask) = flat('petalplus10', kind='F')   (P = surface point of every pixel)"""
import json, numpy as np, cv2, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from geom import V, F, E, G, unit
import models
def quat(q):
    w, x, y, z = np.array(q) / np.linalg.norm(q); return np.array([[1-2*(y*y+z*z), 2*(x*y-w*z), 2*(x*z+w*y)], [2*(x*y+w*z), 1-2*(x*x+z*z), 2*(y*z-w*x)], [2*(x*z-w*y), 2*(y*z+w*x), 1-2*(x*x+y*y)]])
def frame(kind, A=None):
    """Face normal, x and y direction of the canonical face: y to a corner (icosahedron), long diagonal up (rhombus)."""
    if kind == 'F': n = F[0]; v = max(V, key=lambda v: v @ n)
    elif kind == 'E': n = E[0]; v = max(V, key=lambda v: v @ n)
    else: n = V[0]; v = max(F, key=lambda v: v @ n)
    y = unit(v - (v @ n) * n); return n, np.cross(y, n), y
def project(P, r):
    R = quat(r['q']); X = P @ R.T; cx, cy, s, D, sa, sb = (r['cam'] + [0, 0])[:6]; k = (D - X[..., 2]) / D
    return cx + s * ((X[..., 0] + sa * D) / k - sa * D), cy - s * ((X[..., 1] + sb * D) / k - sb * D)
def flat(key, kind='F', size=1.1, N=700, dist=1., mincos=.55, mirror=True, norm=True):
    r = json.load(open(f'fit-out/icosa/{key}.json')); p = models.PHOTOS[key]; img = cv2.imread('dev-assets/icosa26/' + p['file']); crop = p.get('crop')
    if crop: img = img[crop[1]:crop[3], crop[0]:crop[2]]
    g = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[..., 2].astype(np.float32); n, x, y = frame(kind); u = np.linspace(-size, size, N); U, W = np.meshgrid(u, -u); P = dist * n + U[..., None] * x + W[..., None] * y
    R = quat(r['q']); eye = np.array([-r['cam'][4] * r['cam'][3], -r['cam'][5] * r['cam'][3], r['cam'][3]]) if len(r['cam']) > 4 else np.array([0, 0, r['cam'][3]])
    tot = np.zeros((N, N)); k = 0
    for g0 in G:
        for m in ((False, True) if mirror else (False,)):
            q = dist * n + (-U if m else U)[..., None] * x + W[..., None] * y; Q = q @ g0.T; c = R @ (g0 @ n); v = eye - R @ (dist * (g0 @ n)); co = c @ v / np.linalg.norm(v)
            if co < mincos: continue
            a, b = project(Q, r); im = cv2.remap(g, a.astype(np.float32), b.astype(np.float32), cv2.INTER_CUBIC, borderValue=255); 
            med = np.median(im[N//2-N//4:N//2+N//4, N//2-N//4:N//2+N//4]) if norm else 255
            tot += co * np.clip(im / max(med, 30), 0, 1.3); k += co
    return np.clip(tot / max(k, 1e-9) / 1.15 * 255, 0, 255).astype(np.uint8), P
def draw(img, P, funcs, up=2):
    """Zero lines of functions of the surface point, in colours."""
    out = cv2.cvtColor(cv2.resize(img, None, fx=up, fy=up, interpolation=cv2.INTER_CUBIC), cv2.COLOR_GRAY2BGR)
    for f, col in funcs:
        d = cv2.resize(f(P).astype(np.float32), None, fx=up, fy=up); cs, _ = cv2.findContours((d < 0).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(out, cs, -1, col, 1)
    return out
def cone(a, w, t): return lambda P: np.sqrt(np.maximum((P * P).sum(-1) - (P @ a) ** 2, 0)) * np.cos(w) - (P @ a - t) * np.sin(w)
