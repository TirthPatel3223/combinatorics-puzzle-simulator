"""
Line-and-arc sketches of the Gear Ball's tiles (the same construction as src/gear3/render/ballSketch.ts).

A sketch is a closed list of corners (x, y, r) plus one `bulge` per edge (tan of a quarter of the arc angle, 0 =
straight). Corners are rounded with exact tangent arcs, so every outline is G1-smooth by construction.
"""
import numpy as np


def _edge(a, b, bulge):
    """('line', point, unit dir) or ('arc', centre, radius, sign) with sign +1 for counter-clockwise travel."""
    d = b - a
    L = np.hypot(*d)
    t = d / L
    if abs(bulge) < 1e-4:
        return ('line', a, t)
    n = np.array([-t[1], t[0]])
    h = L * (1 - bulge * bulge) / (4 * bulge)
    c = (a + b) / 2 + n * h
    return ('arc', c, np.hypot(*(a - c)), 1.0 if bulge > 0 else -1.0)


def _offset(e, s):
    """Edge moved by s to the left of its travel direction."""
    if e[0] == 'line':
        return ('line', e[1] + s * np.array([-e[2][1], e[2][0]]), e[2])
    return ('arc', e[1], e[2] - e[3] * s, e[3])


def _meet(e, f, near):
    if e[0] == 'line' and f[0] == 'line':
        A = np.stack([e[2], -f[2]], 1)
        s = np.linalg.solve(A, f[1] - e[1])
        return e[1] + s[0] * e[2]
    if e[0] == 'arc' and f[0] == 'line':
        e, f = f, e
    if e[0] == 'line':
        w = e[1] - f[1]
        b = w @ e[2]
        q = max(b * b - (w @ w - f[2] ** 2), 0.0) ** 0.5
        c = [e[1] + (-b + k * q) * e[2] for k in (1, -1)]
    else:
        w = f[1] - e[1]
        D = np.hypot(*w)
        x = (D * D + e[2] ** 2 - f[2] ** 2) / (2 * D)
        y = max(e[2] ** 2 - x * x, 0.0) ** 0.5
        u = w / D
        c = [e[1] + x * u + k * y * np.array([-u[1], u[0]]) for k in (1, -1)]
    return min(c, key=lambda p: np.hypot(*(p - near)))


def _foot(e, p):
    if e[0] == 'line':
        return e[1] + ((p - e[1]) @ e[2]) * e[2]
    d = p - e[1]
    return e[1] + d / np.hypot(*d) * e[2]


def outline(corners, bulges, n_edge=14, n_arc=7):
    """Sampled outline (N, 2) with a fixed number of points, so it varies smoothly with the parameters."""
    P = [np.array(c[:2], float) for c in corners]
    R = [c[2] for c in corners]
    N = len(P)
    E = [_edge(P[i], P[(i + 1) % N], bulges[i]) for i in range(N)]
    start, stop, cen = [None] * N, [None] * N, [None] * N
    for i in range(N):
        a, b = E[i - 1], E[i]
        ta = a[2] if a[0] == 'line' else a[3] * np.array([-(P[i] - a[1])[1], (P[i] - a[1])[0]]) / a[2]
        tb = b[2] if b[0] == 'line' else b[3] * np.array([-(P[i] - b[1])[1], (P[i] - b[1])[0]]) / b[2]
        turn = np.sign(ta[0] * tb[1] - ta[1] * tb[0])
        c = _meet(_offset(a, turn * R[i]), _offset(b, turn * R[i]), P[i])
        cen[i] = (c, turn)
        stop[i], start[i] = _foot(a, c), _foot(b, c)
    out = []
    for i in range(N):
        c, turn = cen[i]
        a0 = np.arctan2(*(stop[i] - c)[::-1])
        a1 = np.arctan2(*(start[i] - c)[::-1])
        da = (a1 - a0 + np.pi) % (2 * np.pi) - np.pi
        for k in range(n_arc):
            a = a0 + da * k / n_arc
            out.append(c + R[i] * np.array([np.cos(a), np.sin(a)]))
        p, q = start[i], stop[(i + 1) % N]
        e = E[i]
        if e[0] == 'line':
            for k in range(n_edge):
                out.append(p + (q - p) * k / n_edge)
        else:
            b0 = np.arctan2(*(p - e[1])[::-1])
            b1 = np.arctan2(*(q - e[1])[::-1])
            db = (b1 - b0 + np.pi) % (2 * np.pi) - np.pi
            for k in range(n_edge):
                a = b0 + db * k / n_edge
                out.append(e[1] + e[2] * np.array([np.cos(a), np.sin(a)]))
    return np.array(out)


S2, S3, S6 = 2 ** 0.5, 3 ** 0.5, 6 ** 0.5
# chart = rows (ex, ey, n); a chart point (x, y) is the direction x ex + y ey + n
CHART_F = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1.0]])
CHART_EDGE = np.array([[-1, 0, 0], [0, -1 / S2, 1 / S2], [0, 1 / S2, 1 / S2]])  # y from the UF hub toward the F centre
CHART_CORNER = np.array([[1 / S2, -1 / S2, 0], [1 / S6, 1 / S6, -2 / S6], [1 / S3, 1 / S3, 1 / S3]]) * np.array([[-1], [-1], [1]])


def to_dirs(chart, xy):
    d = xy[:, :1] * chart[0] + xy[:, 1:] * chart[1] + chart[2]
    return d / np.linalg.norm(d, axis=1, keepdims=True)


def uv_to_chart(chart, u, v):
    d = np.array([u, v, 1.0])
    k = chart @ d
    return k[:2] / k[2]


def arc_bulge(p, q, R):
    """Bulge magnitude of an arc of radius R about the origin between two points on that circle."""
    a = abs((np.arctan2(q[1], q[0]) - np.arctan2(p[1], p[0]) + np.pi) % (2 * np.pi) - np.pi)
    return np.tan(a / 4)


def rot(a, p):
    c, s = np.cos(a), np.sin(a)
    return np.array([c * p[0] - s * p[1], s * p[0] + c * p[1]])


# ---- the four tiles ------------------------------------------------------------------------------------------
P0 = {
    'centre': dict(h=0.214, r=0.03, b=0.0),
    # chart EDGE, y = distance from the hub toward the face centre
    'bracket': dict(tx=0.24, ty=0.335, tr=0.012, lx=0.235, ly=0.62, lr=0.03, mx=0.095, my=0.62, mr=0.03, sx=0.075, sy=0.45, sr=0.012, lb=0.0),
    # one gear tooth in polar form about the hub, plus the end along the black bar
    'crown': dict(tipR=0.35, tipA=0.14, tr=0.025, rootR=0.23, rootA=0.18, rr=0.015, tb=0.12, fb=0.0,
                  ex=0.2, ey=0.09, er=0.02, hx=0.11, hy=0.045),
    # chart CORNER, y toward the face centre
    'cross': dict(ny=0.0, nr=0.012, ax=0.0, ay=0.0, ar=0.02, bx=0.0, by=0.0, br=0.02, cx=0.0, cy=0.0, cr=0.012,
                  dx=0.0, dy=0.0, dr=0.008, ex=0.0, ey=0.0, tb=0.08, fa=0.0, fb=0.0),
}


def _init_cross():
    k = P0['cross']
    k['ny'] = float(uv_to_chart(CHART_CORNER, 0.389, 0.389)[1])
    for name, uv in dict(a=(0.42, 0.255), b=(0.56, 0.265), c=(0.603, 0.425), d=(0.80, 0.475), e=(0.80, 0.645)).items():
        x, y = uv_to_chart(CHART_CORNER, *uv)
        k[name + 'x'], k[name + 'y'] = float(abs(x)), float(y)


_init_cross()


def sk_centre(k):
    h, r, b = k['h'], k['r'], k['b']
    return [(h, -h, r), (h, h, r), (-h, h, r), (-h, -h, r)], [b] * 4


def sk_bracket(k):
    R = [(k['tx'], k['ty'], k['tr']), (k['lx'], k['ly'], k['lr']), (k['mx'], k['my'], k['mr']), (k['sx'], k['sy'], k['sr'])]
    L = [(-x, y, r) for x, y, r in R[::-1]]
    t = R[0][:2]
    b = -arc_bulge(t, (-t[0], t[1]), np.hypot(*t))
    return R + L, [0, k['lb'], 0, 0, 0, k['lb'], 0, b]


def tooth(k, a):
    """Corners of the tooth centred at angle `a` (counter-clockwise): root, tip, tip, root."""
    pol = lambda R, t: (R * np.cos(t), R * np.sin(t))
    return [pol(k['rootR'], a - k['rootA']), pol(k['tipR'], a - k['tipA']), pol(k['tipR'], a + k['tipA']), pol(k['rootR'], a + k['rootA'])]


def sk_crown(k):
    q = np.pi / 3
    A, B, C = (tooth(k, np.pi / 2 + s * q) for s in (-1, 0, 1))
    rr, tr = k['rr'], k['tr']
    pts = [(k['hx'], k['hy'], 0.004), (k['ex'], k['ey'], k['er']), (*A[1], tr), (*A[2], tr), (*A[3], rr),
           (*B[0], rr), (*B[1], tr), (*B[2], tr), (*B[3], rr),
           (*C[0], rr), (*C[1], tr), (*C[2], tr), (-k['ex'], k['ey'], k['er']), (-k['hx'], k['hy'], 0.004)]
    rb = np.tan((np.pi / 3 - 2 * k['rootA']) / 4)
    t, f = k['tb'], k['fb']
    hb = -arc_bulge((k['hx'], k['hy']), (-k['hx'], k['hy']), 1)
    return pts, [0, 0, t, f, rb, f, t, f, rb, f, t, 0, 0, hb]


def sk_cross(k):
    R = [(k['ex'], k['ey'], 0.006), (k['dx'], k['dy'], k['dr']), (k['cx'], k['cy'], k['cr']), (k['bx'], k['by'], k['br']), (k['ax'], k['ay'], k['ar'])]
    L = [(-x, y, r) for x, y, r in R[::-1]]
    e = R[0][:2]
    b = -arc_bulge(e, (-e[0], e[1]), 1)
    if e[1] > 0:
        b = -b if False else b
    pts = R + [(0.0, k['ny'], k['nr'])] + L
    return pts, [0, 0, k['fb'], k['tb'], k['fa'], k['fa'], k['tb'], k['fb'], 0, 0, b]


SK = {'centre': (sk_centre, CHART_F), 'bracket': (sk_bracket, CHART_EDGE), 'crown': (sk_crown, CHART_EDGE), 'cross': (sk_cross, CHART_CORNER)}


def tile_dirs(name, k, **kw):
    f, ch = SK[name]
    return to_dirs(ch, outline(*f(k), **kw))
