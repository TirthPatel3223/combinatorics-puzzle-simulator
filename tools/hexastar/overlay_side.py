"""Predict the cut lines on one side face of the Hexastar Prism and draw them over a photo.

Model: hexagonal prism, circumradius R = side length s = 1, height h. For each of the 12 prism
corners v the plane v.x = D*|v|^2 cuts the corner cap off. Usage:
  python overlay_side.py h D [out.png]
"""
import sys
import numpy as np
import cv2

ASSETS = 'C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/hexastar-prism'
PHOTO = ASSETS + '/photos/cubein-3.jpg'
# Image corners of the green front face (top-left, top-right, bottom-right, bottom-left)
IMG = np.float32([[213, 262], [527, 252], [527, 718], [230, 718]])


def corners(h):
    out = []
    for k in range(6):
        a = np.radians(60 * k)
        for z in (h / 2, -h / 2):
            out.append(np.array([np.cos(a), np.sin(a), z]))
    return out


def side_lines(h, D):
    """Lines on the front face y = -a, as segments in (x, z) face coordinates."""
    a = np.sqrt(3) / 2
    segs = []
    for v in corners(h):
        d = D * (v @ v)
        rhs = d + v[1] * a
        nx, nz = v[0], v[2]
        n2 = nx * nx + nz * nz
        if n2 < 1e-9:
            continue
        p0 = np.array([nx, nz]) * rhs / n2
        dirv = np.array([-nz, nx]) / np.sqrt(n2)
        pts = []
        for t in np.linspace(-4, 4, 8001):
            p = p0 + dirv * t
            if abs(p[0]) <= 0.5 + 1e-9 and abs(p[1]) <= h / 2 + 1e-9:
                pts.append(p)
        if len(pts) > 2:
            segs.append((pts[0], pts[-1]))
    return segs


def main():
    h = float(sys.argv[1])
    D = float(sys.argv[2])
    out = sys.argv[3] if len(sys.argv) > 3 else ASSETS + '/work/overlay.png'
    im = cv2.imread(PHOTO)
    src = np.float32([[-0.5, h / 2], [0.5, h / 2], [0.5, -h / 2], [-0.5, -h / 2]])
    H = cv2.getPerspectiveTransform(src, IMG)
    for p, q in side_lines(h, D):
        P = cv2.perspectiveTransform(np.float32([[p, q]]), H)[0]
        cv2.line(im, tuple(int(x) for x in P[0]), tuple(int(x) for x in P[1]), (0, 0, 255), 2)
    cv2.imwrite(out, im)


if __name__ == '__main__':
    main()
