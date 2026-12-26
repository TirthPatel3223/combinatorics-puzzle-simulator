"""Paint the backdrop (and the other puzzles of a group photo) black, so that the general layover's
sticker mask sees only the puzzle. Model-independent: a hand-drawn outline where the photo has other
things in it, otherwise the light region that reaches the picture's border.
    python tools/sunfamily/big-dipper/clean.py
"""
import cv2
import numpy as np

ROOT = 'dev-assets/dodeca9/mf8-big-dipper/'


def fig2_outline():
    pts = [(250, 40), (395, 135), (870, 135), (1010, 30), (1100, 60), (1258, 380), (1258, 480), (1185, 690),
           (1000, 960), (870, 1122), (420, 1122), (285, 955), (110, 690), (15, 500), (125, 190)]
    return [(440 + x / 3, 450 + y / 3) for x, y in pts]


PHOTOS = {
    'fig2': ('photos/pdf-fig2.png', fig2_outline()),
    'cubein-0': ('shops/cubein-0.jpg', None),
    'cubein-1': ('shops/cubein-1.jpg', None),
    'museum1': ('photos/museum/07189-01.jpg', None),
    'cubicle': ('photos/cubicle-1.jpg', None),
}
# the shop picture of TheCubicle has the box beside the puzzle: outline of the puzzle
PHOTOS['cubicle'] = ('photos/cubicle-1.jpg', [(500 + x / 3, 100 + y / 3) for x, y in [
    (330, 392), (482, 325), (702, 326), (772, 362), (866, 392), (942, 458), (975, 540), (988, 622),
    (1012, 700), (1003, 748), (952, 800), (940, 925), (812, 1045), (700, 1128), (558, 1190), (392, 1112),
    (246, 1050), (135, 920), (76, 822), (62, 780), (92, 718), (184, 560), (258, 445)]])


def backdrop(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    colour = (hsv[:, :, 1] > 55) & (hsv[:, :, 2] > 80)
    light = ((hsv[:, :, 2] > 150) & ~colour).astype(np.uint8)
    _, comp = cv2.connectedComponents(cv2.morphologyEx(light, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)),
                                      connectivity=4)
    edge = np.unique(np.r_[comp[0], comp[-1], comp[:, 0], comp[:, -1]])
    back = cv2.dilate(np.isin(comp, edge[edge > 0]).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    solid = (colour | (hsv[:, :, 2] < 80)).astype(np.uint8)
    if img.shape[:2] == (800, 800):
        solid[690:738, 545:722] = 0  # the shop's watermark
    solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, comp, stats, _ = cv2.connectedComponentsWithStats(solid, connectivity=8)
    big = np.isin(comp, 1 + np.nonzero(stats[1:, cv2.CC_STAT_AREA] > max(img.shape) * 2)[0])
    hull = np.zeros(img.shape[:2], np.uint8)
    cv2.fillConvexPoly(hull, cv2.convexHull(np.argwhere(big)[:, ::-1].astype(np.int32)), 1)
    return back | (hull == 0)


for name, (file, outline) in PHOTOS.items():
    img = cv2.imread(ROOT + file)
    if outline is None:
        img[backdrop(img)] = 0
    else:
        keep = np.zeros(img.shape[:2], np.uint8)
        cv2.fillPoly(keep, [np.round(np.array(outline)).astype(np.int32)], 1)
        img[keep == 0] = 0
    cv2.imwrite(ROOT + 'clean/%s.png' % name, img)
