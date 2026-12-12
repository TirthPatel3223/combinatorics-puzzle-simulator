"""Rectify a face-on-ish photo of one tetrahedron face into the canonical face frame.

usage: rectify.py photo.jpg out.png  Tx,Ty  Lx,Ly  Rx,Ry  Cx,Cy  [hue_lo hue_hi]
The canonical frame has the face centroid at the origin and circumradius 1 (T up, R right, L left).
Output: 600x600, 270 px per unit, with the segmented sticker colour mask in the second image.
"""
import sys
import cv2
import numpy as np

S = 270.0
O = 300.0


def canon(p):
    return (O + S * p[0], O - S * p[1])


def main():
    photo, out = sys.argv[1], sys.argv[2]
    pts = [tuple(map(float, a.split(','))) for a in sys.argv[3:7]]
    hlo, hhi = (int(sys.argv[7]), int(sys.argv[8])) if len(sys.argv) > 8 else (40, 85)
    img = cv2.imread(photo)
    T, L, R, C = pts
    src = np.float32([T, L, R, C])
    dst = np.float32([canon((0, 1)), canon((-0.8660254, -0.5)), canon((0.8660254, -0.5)), canon((0, 0))])
    H = cv2.getPerspectiveTransform(src, dst)
    rect = cv2.warpPerspective(img, H, (600, 600), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255))
    hsv = cv2.cvtColor(rect, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(hsv, (hlo, 90, 90), (hhi, 255, 255))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    overlay = rect.copy()
    # canonical triangle outline for reference
    tri = np.int32([canon((0, 1)), canon((0.8660254, -0.5)), canon((-0.8660254, -0.5))])
    cv2.polylines(overlay, [tri], True, (0, 0, 255), 1)
    cv2.circle(overlay, (int(O), int(O)), 3, (0, 0, 255), -1)
    n, lab, stats, cent = cv2.connectedComponentsWithStats(mask)
    comps = [(i, stats[i, cv2.CC_STAT_AREA], cent[i]) for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] > 300]
    for i, a, c in comps:
        cv2.putText(overlay, str(i), (int(c[0]) - 6, int(c[1]) + 4), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0), 1)
    sheet = np.hstack([overlay, cv2.cvtColor(mask, cv2.COLOR_GRAY2BGR)])
    cv2.imwrite(out, sheet)
    np.save(out.replace('.png', '_mask.npy'), mask)
    print(len(comps), 'components; areas', sorted(a for _, a, _ in comps))
    for i, a, c in comps:
        print(i, a, ((c[0] - O) / S).round(3), ((O - c[1]) / S).round(3))


main()
