"""Dodecahedron geometry for the photo fit: the frame of src/voidmasterpent/geometry.ts (inradius 1)."""
import numpy as np, itertools
E = np.arctan(0.5)
def ring(az, s):
    a = np.radians(az)
    return np.array([np.cos(E)*np.sin(a), s*np.sin(E), np.cos(E)*np.cos(a)])
FACES = [np.array([0,1,0.])] + [ring(72*i,1) for i in range(5)] + [np.array([0,-1,0.])] + [ring(36+72*i,-1) for i in range(5)]
N = np.array(FACES)
def _verts():
    out = []
    for a,b,c in itertools.combinations(range(12),3):
        M = N[[a,b,c]]
        if abs(np.linalg.det(M)) < 1e-6: continue
        v = np.linalg.solve(M, np.ones(3))
        if (N@v).max() <= 1+1e-9 and not any(np.linalg.norm(v-w)<1e-6 for w in out): out.append(v)
    return np.array(out)
VERTS = _verts()
def face_polygon(f):
    """The 5 vertices of face f, clockwise as seen from outside."""
    n = N[f]
    idx = [i for i,v in enumerate(VERTS) if abs(v@n-1)<1e-9]
    c = VERTS[idx].mean(0)
    u = VERTS[idx[0]]-c; u /= np.linalg.norm(u); w = np.cross(n,u)
    idx.sort(key=lambda i: -np.arctan2((VERTS[i]-c)@w, (VERTS[i]-c)@u))
    return VERTS[idx]
def clip(p0, p1, planes):
    """Part of the segment with n.x <= d for all planes."""
    t0, t1 = 0.0, 1.0
    for n,d in planes:
        a, b = n@p0-d, n@p1-d
        if a>0 and b>0: return None
        if a>0: t0 = max(t0, a/(a-b))
        if b>0: t1 = min(t1, a/(a-b))
    if t1<=t0: return None
    return p0+(p1-p0)*t0, p0+(p1-p0)*t1
def cut_segments(f, c):
    """Every line the cuts n_g.x = +-c draw on face f, as 3D segments."""
    n = N[f]; poly = face_polygon(f)
    sides = []
    for i in range(5):
        a, b = poly[i], poly[(i+1)%5]
        out = np.cross(b-a, n)
        if out @ (a-poly.mean(0)) < 0: out = -out
        out /= np.linalg.norm(out)
        sides.append((out, out@a))
    segs = []
    for g in range(6):
        m = N[g]
        if abs(abs(m@n)-1) < 1e-6: continue
        for d in (c, -c):
            direction = np.cross(n, m); direction /= np.linalg.norm(direction)
            # point on both planes
            p = np.linalg.solve(np.array([n,m,direction]), np.array([1,d,0]))
            s = clip(p-direction*3, p+direction*3, sides)
            if s: segs.append(s)
    return segs
