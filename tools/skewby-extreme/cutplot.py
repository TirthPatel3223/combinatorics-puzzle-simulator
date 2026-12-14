"""Draw candidate cut curves (cones + skewb planes) on the face z=1 over a rectified photo.
python tools/skewby-extreme/cutplot.py <theta_deg> [out.png]"""
import sys, itertools
import numpy as np, cv2
theta = float(sys.argv[1]); out = sys.argv[2] if len(sys.argv) > 2 else 'fit-out/skewby-extreme/cut.png'
S = 1000
img = cv2.imread('dev-assets/skewby-extreme/photos/mus02_big.png')
# approximate face corners in the 1050px upscaled photo: TL TR BR BL
corners = np.float32([(268, 22), (1003, 160), (890, 1018), (8, 738)])
H = cv2.getPerspectiveTransform(corners, np.float32([(0, 0), (S, 0), (S, S), (0, S)]))
rect = cv2.warpPerspective(img, H, (S, S))
def norm(v): v = np.array(v, float); return v / np.linalg.norm(v)
F = {'U':(0,1,0),'D':(0,-1,0),'F':(0,0,1),'B':(0,0,-1),'R':(1,0,0),'L':(-1,0,0)}
edges = [norm(np.add(F[a], F[b])) for a, b in itertools.combinations('UDFBRL', 2) if F[a] != tuple(-np.array(F[b]))]
def xaxis(face, corner):
    face = np.array(face, float); corner = np.array(corner, float)
    perp = corner - face * corner.dot(face)
    return norm(4 * face - perp)
xs = []
for f in F.values():
    for c in itertools.product((1, -1), repeat=3):
        if np.dot(c, f) > 0: xs.append(xaxis(f, c))
planes = [norm(c) for c in [(1,1,1),(1,1,-1),(1,-1,1),(-1,1,1)]]
xx, yy = np.meshgrid(np.linspace(-1, 1, S), np.linspace(1, -1, S))
P = np.stack([xx, yy, np.ones_like(xx)], -1); P /= np.linalg.norm(P, axis=-1, keepdims=True)
c = np.cos(np.radians(theta))
canvas = rect.copy()
def draw(f, col):
    m = (f > 0).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(canvas, cs, -1, col, 1)
for a in edges: draw(P @ a - c, (0, 0, 255))
for a in xs: draw(P @ a - c, (255, 0, 0))
for a in planes: draw(P @ a, (0, 160, 0))
for a in [(1,0,0),(0,1,0)]: draw(P @ np.array(a, float), (255, 0, 255))
if len(sys.argv) > 3: canvas = canvas
cv2.imwrite(out, canvas)
