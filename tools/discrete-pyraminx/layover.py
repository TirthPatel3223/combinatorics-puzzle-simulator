"""
Lay the app's face-on render (render.gen.ts) over a real photo of the same face.

The photo is rectified to the canonical face frame from four picked points (the three tips and the centre cap),
those points are then refined by a small search that only uses the outer triangle and the cap, and the sticker
masks are compared (Dice). Writes a four-panel sheet:  [photo | render | 50/50 | photo + render outlines].

  python -I tools/discrete-pyraminx/layover.py NAME
"""
import sys
import numpy as np
import cv2

S, O = 270.0, 300.0
canon = lambda p: (O + S * p[0], O - S * p[1])
OUT = 'fit-out/discrete-pyraminx'
PH = 'dev-assets/discrete-pyraminx/photos'

# name: photo, [T, L, R, C] picked points (photo px), render file stem, hue range of the face colour
PHOTOS = {
    'zii04-green': (f'{PH}/zii04.jpg', [(398, 48), (195, 855), (850, 645), (497, 507)], 'face_F_U', (38, 85)),
    # museum photo (350 px): the same green face
    'mus01-green': (f'{PH}/mus01.jpg', [(153, 2), (87, 348), (282, 201), (191, 190)], 'face_F_U', (38, 85)),
    # strongly oblique blue face: its top tip is L, the right edge (to the orange face) runs L-F
    'zii03-blue': (f'{PH}/zii03.jpg', [(490, 30), (65, 605), (640, 860), (385, 495)], 'face_U_L', (88, 125)),
}


def dice(a, b):
    return 2.0 * (a & b).sum() / max(1, (a.sum() + b.sum()))


def rectify(img, pts):
    T, L, R, C = pts
    H = cv2.getPerspectiveTransform(np.float32([T, L, R, C]),
        np.float32([canon((0, 1)), canon((-0.8660254, -0.5)), canon((0.8660254, -0.5)), canon((0, 0))]))
    return cv2.warpPerspective(img, H, (600, 600), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255))


def photo_mask(rect, hue):
    hsv = cv2.cvtColor(rect, cv2.COLOR_BGR2HSV)
    m = cv2.inRange(hsv, (hue[0], 90, 110), (hue[1], 255, 255))
    return (cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0)


def tri_mask():
    m = np.zeros((600, 600), np.uint8)
    tri = np.int32([canon((0, 1)), canon((0.8660254, -0.5)), canon((-0.8660254, -0.5))])
    cv2.fillPoly(m, [tri], 1)
    return m.astype(bool)


def main():
    name = sys.argv[1]
    photo, pts, stem, hue = PHOTOS[name]
    img = cv2.imread(photo)
    render = cv2.imread(f'{OUT}/{stem}.ppm')
    rmask = cv2.imread(f'{OUT}/{stem}_mask.pgm', cv2.IMREAD_UNCHANGED) == 255
    inside = tri_mask()
    pts = [list(map(float, p)) for p in pts]

    def score(p):
        rect = rectify(img, p)
        return dice(photo_mask(rect, hue) & inside, rmask & inside)

    s0 = score(pts)
    # Hill-climb the four picked points (each +-8 px) on the Dice score: an honest bound on how well the
    # model can match this photo, since the picks are only good to a few pixels.
    best, bs = [p[:] for p in pts], s0
    step = 4.0
    while step > 0.5:
        improved = False
        for i in range(4):
            for dx, dy in ((step, 0), (-step, 0), (0, step), (0, -step)):
                cand = [p[:] for p in best]
                cand[i][0] += dx
                cand[i][1] += dy
                if max(abs(cand[i][0] - pts[i][0]), abs(cand[i][1] - pts[i][1])) > 10:
                    continue
                s = score(cand)
                if s > bs + 1e-5:
                    best, bs, improved = cand, s, True
        if not improved:
            step /= 2
    rect = rectify(img, best)
    pmask = photo_mask(rect, hue) & inside
    blend = cv2.addWeighted(rect, 0.5, render, 0.5, 0)
    outline = rect.copy()
    cs, _ = cv2.findContours((rmask & inside).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(outline, cs, -1, (255, 0, 255), 1)
    diff = np.zeros((600, 600, 3), np.uint8)
    diff[pmask & ~rmask] = (0, 0, 255)  # photo only: red
    diff[~pmask & rmask & inside] = (255, 128, 0)  # render only: blue
    diff[pmask & rmask] = (200, 200, 200)
    sheet = np.hstack([rect, render, blend, outline, diff])
    cv2.imwrite(f'{OUT}/layover_{name}.png', sheet)
    # per-region score: centre disc (radius 0.45 of the face circumradius) and the rest
    yy, xx = np.mgrid[0:600, 0:600]
    r = np.hypot(xx - O, yy - O) / S
    for label, sel in (('all', inside), ('centre r<0.45', inside & (r < 0.45)), ('outer r>=0.45', inside & (r >= 0.45))):
        print(f'{name} {label}: Dice {dice(pmask & sel, rmask & sel):.3f}')
    print(f'{name}: picked-points Dice {s0:.3f} -> refined {bs:.3f}; moved ' +
          ', '.join(f'({a[0]-b[0]:+.0f},{a[1]-b[1]:+.0f})' for a, b in zip(best, pts)))
    fam = cv2.imread(f'{OUT}/{stem}_family.pgm', cv2.IMREAD_UNCHANGED)
    for code, label in ((1, 'blades'), (2, 'wings'), (3, 'cap')):
        # the family's footprint in the render, widened by a few px so a slightly misplaced gap still counts
        region = cv2.dilate((fam == code).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & inside
        print(f'{name} {label}: Dice {dice(pmask & region, rmask & region):.3f}')
    np.save(f'{OUT}/best_{name}.npy', np.array(best))
    cv2.imwrite(f'{OUT}/photo_{name}_mask.pgm', (pmask * 255).astype(np.uint8))
    cv2.imwrite(f'{OUT}/inside.pgm', (inside * 255).astype(np.uint8))


main()
