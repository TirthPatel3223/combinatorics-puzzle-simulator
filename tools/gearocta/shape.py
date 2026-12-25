"""Parametric gears and stickers in the face plane (px of the rectified 900 square), as shapely polygons.
A gear outline lives in the plane at distance 1 along the gear's own axis (r = tan of the angle from the axis);
the gear is the cone from the centre of the puzzle over it. Eight equal teeth: a disc plus an ellipse per tooth, with a
round fillet between them."""
import numpy as np
from shapely.geometry import Polygon, Point, MultiPolygon
from shapely.affinity import scale, translate, rotate
from shapely.ops import unary_union
from rectify import TRI
U2PX = 820 / np.sqrt(2)      # px per unit (corner of the octahedron = 1)
def gear(root, tip, b, inner, fil, phase, n=8):
    """root: disc radius; tooth ellipse from inner to tip with half width b; fil: fillet radius"""
    a = (tip - inner) / 2
    e = translate(scale(Point(0, 0).buffer(1, quad_segs=24), a, b), (tip + inner) / 2, 0)
    g = unary_union([Point(0, 0).buffer(root, quad_segs=48)] + [rotate(e, phase + 360 / n * k, origin=(0, 0)) for k in range(n)])
    return g.buffer(fil, quad_segs=16).buffer(-fil, quad_segs=16)
def to_face(poly, axis, u, w):
    """gnomonic (x along u, y along w at distance 1) -> barycentric on face x+y+z=1 -> px. Points beyond the face stay valid while the ray meets the plane."""
    P = np.array(poly.exterior.coords); d = axis + P[:, :1] * u + P[:, 1:] * w
    s = d.sum(1); assert s.min() > 0.02
    return Polygon((d / s[:, None]) @ TRI).buffer(0)
s2 = 2 ** -.5
VG = [(np.eye(3)[k], np.eye(3)[(k + 1) % 3], np.eye(3)[(k + 2) % 3]) for k in range(3)]
EG = [(s2 * (np.eye(3)[(k + 1) % 3] + np.eye(3)[(k + 2) % 3]), s2 * (np.eye(3)[(k + 1) % 3] - np.eye(3)[(k + 2) % 3]), np.eye(3)[k]) for k in range(3)]
FACE = Polygon(TRI)
def bodies(p):
    v = gear(*p['v'], 22.5); e = gear(*p['e'], 0)
    # keep only the half that can reach this face (rays with a positive sum)
    from shapely.geometry import box
    big = box(-.95, -.95, 2, 2)
    return [to_face(v.intersection(big), *VG[k]).intersection(FACE) for k in range(3)], [to_face(e.intersection(box(-2, -.05, 2, 2)), *EG[k]).intersection(FACE) for k in range(3)]
def stickers(p):
    m = p['m'] * U2PX; r = p.get('r', 0.006) * U2PX
    f = lambda b: b.buffer(-(m + r), quad_segs=8).buffer(r, quad_segs=8)
    V, E = bodies(p); c = TRI.mean(0)
    t = Polygon(c + (TRI - c) * p['t'])
    return [f(b) for b in V] + [f(b) for b in E] + [f(t)]
def polys(g): return [q for q in (g.geoms if isinstance(g, MultiPolygon) else [g]) if q.area > 20]
def raster(gs, S=900, k=1.0):
    import cv2
    im = np.zeros((int(S * k), int(S * k)), np.uint8)
    for g in gs:
        for q in polys(g): cv2.fillPoly(im, [np.round(np.array(q.exterior.coords) * k * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return im
def unpack(x):
    return dict(v=x[0:5], e=x[5:10], m=x[10], t=x[11])
X0 = [np.tan(np.radians(16.2)), np.tan(np.radians(25.6)), .062, .17, .02, np.tan(np.radians(16.)), np.tan(np.radians(25)), .056, .15, .03, .02, .135]
