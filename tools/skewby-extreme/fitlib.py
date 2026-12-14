"""Shared helpers: unit-face <-> photo homography, cut curves on the face z=1, gap-map scoring."""
import itertools
import numpy as np, cv2
from scipy.ndimage import map_coordinates, gaussian_filter

F = {'U': (0, 1, 0), 'D': (0, -1, 0), 'F': (0, 0, 1), 'B': (0, 0, -1), 'R': (1, 0, 0), 'L': (-1, 0, 0)}
def norm(v): v = np.array(v, float); return v / np.linalg.norm(v)
EDGE_AXES = [norm(np.add(F[a], F[b])) for a, b in itertools.combinations('UDFBRL', 2)
             if F[a] != tuple(-np.array(F[b]))]
def xaxis(face, corner):
    face = np.array(face, float); corner = np.array(corner, float)
    perp = corner - face * corner.dot(face)
    return norm(4 * face - perp)
X_AXES = [xaxis(f, c) for f in F.values() for c in itertools.product((1, -1), repeat=3) if np.dot(c, f) > 0]
SKEWB = [norm(c) for c in [(1, 1, 1), (1, 1, -1), (1, -1, 1), (-1, 1, 1)]]

N = 360
_g = np.linspace(-1, 1, N)
GX, GY = np.meshgrid(_g, _g[::-1])
P = np.stack([GX, GY, np.ones_like(GX)], -1)
P /= np.linalg.norm(P, axis=-1, keepdims=True)

def curve_points(axis, c):
    """Points (x, y) in unit face coords on the cone/plane axis.p = c (c = cos half-angle)."""
    f = P @ axis - c
    m = (f > 0).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    out = []
    for k in cs:
        k = k[:, 0, :].astype(float)
        k = k[(k[:, 0] > 2) & (k[:, 0] < N - 3) & (k[:, 1] > 2) & (k[:, 1] < N - 3)]
        if len(k):
            out.append(np.stack([k[:, 0] / (N - 1) * 2 - 1, 1 - k[:, 1] / (N - 1) * 2], 1))
    return np.concatenate(out) if out else np.zeros((0, 2))

def homography(corners, size):
    """photo -> unit coords is the inverse; corners = photo px of unit (-1,1) (1,1) (1,-1) (-1,-1)."""
    dst = np.float32([(-1, 1), (1, 1), (1, -1), (-1, -1)])
    return cv2.getPerspectiveTransform(dst, np.float32(corners))   # unit -> photo

def to_photo(Hup, pts):
    q = np.c_[pts, np.ones(len(pts))] @ Hup.T
    return q[:, :2] / q[:, 2:3]

def gap_map(path, blur=1.2):
    g = cv2.imread(path, cv2.IMREAD_GRAYSCALE).astype(float)
    bg = gaussian_filter(g, 12)
    d = np.clip((bg - g) / 255.0 * 3, 0, 1)      # dark relative to local plastic = groove
    return gaussian_filter(d, blur), g

def score(G, Hup, pts):
    if len(pts) == 0: return 0.0
    q = to_photo(Hup, pts)
    return map_coordinates(G, [q[:, 1], q[:, 0]], order=1, mode='nearest').sum()
