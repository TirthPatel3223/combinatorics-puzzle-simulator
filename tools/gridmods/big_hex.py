"""Finds the six outline corners of a cube in a product photo on a light ground; draws them for a check."""
import sys, json
import cv2, numpy as np

def silhouette(im):
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    h, w = im.shape[:2]
    # grabCut seeded by darkness and colour: the ground is light and dull, the cube dark or saturated.
    chroma = np.hypot(lab[..., 1] - 128, lab[..., 2] - 128)
    seed = ((lab[..., 0] < 95) | (chroma > 35)).astype(np.uint8)
    seed = cv2.morphologyEx(seed, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    n, lbl, st, _ = cv2.connectedComponentsWithStats(seed)
    big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    seed = (lbl == big).astype(np.uint8)
    cnt, _ = cv2.findContours(seed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    fill = np.zeros((h, w), np.uint8)
    cv2.fillPoly(fill, [cv2.convexHull(max(cnt, key=cv2.contourArea))], 1)
    mask = np.where(fill > 0, cv2.GC_PR_FGD, cv2.GC_BGD).astype(np.uint8)
    mask[cv2.erode(seed, np.ones((9, 9), np.uint8)) > 0] = cv2.GC_FGD
    mask[cv2.dilate(fill, np.ones((25, 25), np.uint8)) == 0] = cv2.GC_BGD
    bgd, fgd = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(im, mask, None, bgd, fgd, 4, cv2.GC_INIT_WITH_MASK)
    out = ((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype(np.uint8)
    n, lbl, st, _ = cv2.connectedComponentsWithStats(out)
    big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    return (lbl == big).astype(np.uint8)

def hexagon(mask):
    cnt, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    hull = cv2.convexHull(max(cnt, key=cv2.contourArea))
    lo, hi = 0.001, 0.1
    best = None
    for _ in range(40):
        mid = (lo + hi) / 2
        poly = cv2.approxPolyDP(hull, mid * cv2.arcLength(hull, True), True)
        if len(poly) > 6: lo = mid
        else:
            hi = mid
            if len(poly) == 6: best = poly
    return None if best is None else best[:, 0, :]

if __name__ == '__main__':
    out = {}
    for f in sys.argv[2:]:
        im = cv2.imread(f)
        m = silhouette(im)
        p = hexagon(m)
        name = f.replace('\\', '/').split('/')[-1]
        if p is None:
            print(name, 'no hexagon')
            continue
        # From the top-most corner round, clockwise on screen.
        c = p.mean(0)
        ang = np.arctan2(p[:, 1] - c[1], p[:, 0] - c[0])
        p = p[np.argsort(ang)]
        top = int(np.argmin(p[:, 1]))
        p = np.roll(p, -top, 0)
        out[name] = p.tolist()
        show = im.copy()
        show[m == 0] = (show[m == 0] * 0.5 + 0.5 * np.array([0, 200, 255])).astype(np.uint8)
        cv2.polylines(show, [p.reshape(-1, 1, 2)], True, (255, 0, 255), 2)
        for i, q in enumerate(p):
            cv2.circle(show, tuple(int(v) for v in q), 5, (255, 0, 0), 2)
            cv2.putText(show, str(i), (int(q[0]) + 4, int(q[1]) - 4), 0, 0.8, (255, 0, 0), 2)
        cv2.imwrite(sys.argv[1] + '/' + name.replace('.jpg', '.hex.jpg'), show)
        print(name, p.tolist())
    json.dump(out, open(sys.argv[1] + '/hex.json', 'w'))
