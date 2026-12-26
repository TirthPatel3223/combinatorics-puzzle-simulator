"""Fits the main cut (one per axis (cos t, sin t, 0) and images) to the groove map of the rectified faces."""
import sys; sys.path.insert(0,'tools/cloveroct')
import cv2, numpy as np
from scipy.optimize import least_squares, minimize
from cams import *
def groove(img):
    g = cv2.GaussianBlur(img, (0,0), 1.2).max(2).astype(float); return g
def load():
    out = {}
    for name in PICKS:
        p, im = fit(name, False); o, lam = rectify(p, im, (1,1,1)); out[name] = o
    return out, lam
def consensus(names=None):
    r, lam = load(); names = names or list(r)
    # each face normalised: 0 = groove, 1 = sticker; then averaged with its mirror image
    acc = 0
    for n in names:
        g = groove(r[n]); s = np.clip((g-60)/(90), 0, 1); acc = acc + s + s[:, ::-1]
    return acc/(2*len(names)), lam
def pix(X, n=N):
    """face points (x+y+z=1) to pixels: +x bottom, +y right, +z left."""
    side = n*0.94; H = side*np.sqrt(3)/2; x0 = n/2; yb = n/2+H*.5
    A = np.array([x0, yb]); B = np.array([x0+side/2, yb-H]); C = np.array([x0-side/2, yb-H])
    return X[..., :1]*A + X[..., 1:2]*B + X[..., 2:]*C
def rotm(a, t):
    a = np.asarray(a)/np.linalg.norm(a); K = np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
NF = np.ones(3)/np.sqrt(3)
def sphere_curve(C, r, k=720):
    """circle where the sphere meets the plane x+y+z=1."""
    d = (1 - C.sum())/np.sqrt(3); q = C + d*NF; rr = r*r-d*d
    if rr <= 0: return np.zeros((0,3))
    e1 = np.array([1,-1,0])/np.sqrt(2); e2 = np.cross(NF, e1); t = np.linspace(0, 2*np.pi, k, endpoint=False)
    return q + np.sqrt(rr)*(np.cos(t)[:,None]*e1+np.sin(t)[:,None]*e2)
def cone_curve(a, cosw, k=2000, off=0.0):
    """directions at angle w to a, hit with the plane; cone apex on the axis at distance off."""
    a = a/np.linalg.norm(a); e1 = np.cross(a, [.3,.5,.8]); e1/=np.linalg.norm(e1); e2=np.cross(a,e1); t=np.linspace(0,2*np.pi,k,endpoint=False)
    d = cosw*a + np.sqrt(1-cosw**2)*(np.cos(t)[:,None]*e1+np.sin(t)[:,None]*e2)
    s = (1-off*a.sum())/d.sum(1); return off*a + d*np.where(s>0, s, np.nan)[:,None]
def sample(img, X, margin=.012):
    ok = np.isfinite(X).all(1) & (np.nan_to_num(X, nan=-9).min(1) > margin); X = X[ok]
    if len(X) < 3: return np.zeros(0), X
    q = pix(X)
    return cv2.remap(img.astype(np.float32), q[None,:,0].astype(np.float32), q[None,:,1].astype(np.float32), cv2.INTER_LINEAR)[0], X
if __name__ == '__main__':
    con, lam = consensus(); cv2.imwrite('fit-out/cloveroct/consensus.png', con*255)
    bl = cv2.GaussianBlur(con, (0,0), 5)
    ax = lambda t: np.array([np.cos(t), np.sin(t), 0])
    def cost(X):
        v, Y = sample(bl, X); L = 0 if len(v) < 3 else np.linalg.norm(np.diff(Y, axis=0), axis=1); L = np.sum(L[L < .05]) if len(v) > 2 else 0; return 9 if L < .9 else v.mean()
    fams = {
     'sphere': (lambda q: sphere_curve(q[1]*ax(q[0]), q[2]), [(np.radians(d), c, r) for d in range(8,44,3) for c in np.arange(.4,2.6,.12) for r in np.arange(.2,2.4,.06)]),
     'cone0': (lambda q: cone_curve(ax(q[0]), np.cos(q[1])), [(np.radians(d), w) for d in range(5,45,1) for w in np.arange(.2,1.2,.01)]),
     'cone': (lambda q: cone_curve(ax(q[0]), np.cos(q[1]), 1200, q[2]), [(np.radians(d), w, o) for d in range(10,40,3) for w in np.arange(.1,1.5,.05) for o in np.arange(-1.5,.75,.15)]),
    }
    for nm,(f,grid) in fams.items():
        s = sorted((cost(f(q)), q) for q in grid)[:12]; best = []
        for c0,q in s:
            o = minimize(lambda q: cost(f(q)), q, method='Nelder-Mead', options=dict(xatol=1e-5, fatol=1e-6, maxiter=900)); best.append((o.fun, *o.x))
        best.sort(); print(nm); [print('  ', round(b[0],4), 'deg', round(np.degrees(b[1]),3), np.round(b[2:],4)) for b in best[:5]]
