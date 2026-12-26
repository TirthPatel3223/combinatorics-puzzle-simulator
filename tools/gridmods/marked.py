"""First cameras from points marked by hand, for photos where colours and outline mislead: python tools/gridmods/marked.py [key ...]
Every point: pixel in the photo's box enlarged as below, then the point of the solved model it shows."""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
A = sys.argv[1:]; sys.argv = ['x']
from seed import solve, turn, look
def pillow(green, white, top): return [((x, y), (0, 1 - .5 * i, 1)) for i, (x, y) in enumerate(green)] + [((x, y), (.5, h, z)) for x, y, h, z in white] + [((x, y), (0, 1.5, .5 - .5 * i)) for i, (x, y) in enumerate(top)]
def squished():
    s = .187; N = np.array([[1, s, s], [s, 1, s], [s, s, 1]]) / np.sqrt(1 + 2 * s * s); P = [((260, 340), (1, 1, 1)), ((22, 110), (-1, 1, 1)), ((240, 68), (-1, 1, -1)), ((488, 282), (1, 1, -1)), ((272, 607), (1, -1, 1)), ((52, 385), (-1, -1, 1)), ((480, 550), (1, -1, -1))]
    return [(p, np.linalg.solve(N, np.array(v, float))) for p, v in P]
def dome(marks, h=1.69, m=2.18, ball=2.8):
    """Crossings on the domed tetrahedron: x, y, z of two cuts, None for the coordinate that the surface gives."""
    T = np.array([[1, 1, 1], [-1, -1, 1], [1, -1, -1], [-1, 1, -1]]) / np.sqrt(3) / h; out = []
    for p, v in marks:
        k = v.index(None); lo, hi = -1.0, 3.5
        for _ in range(50):
            z = (lo + hi) / 2; q = np.array([z if c is None else c for c in v]); f = (np.maximum(T @ q, 0) ** m).sum() + (np.linalg.norm(q) / ball) ** m
            if f < 1: lo = z
            else: hi = z
        q = np.array([lo if c is None else c for c in v]); out.append((p, q))
    return out
a, b, t = .2976, .9547, .5655
GIGA = [((x * .64, y * .64), v) for x, y, v in [(436, 547, (.6, None, .6)), (522, 547, (None, .6, .6)), (478, 628, (.6, .6, None)), (582, 738, (.6, .2, None)), (682, 825, (.6, -.2, None)), (380, 738, (.2, .6, None)), (288, 825, (-.2, .6, None)), (485, 835, (.2, .2, None)),
  (285, 570, (.2, None, .6)), (160, 605, (-.2, None, .6)), (680, 570, (None, .2, .6)), (808, 607, (None, -.2, .6)), (395, 405, (.6, None, .2)), (380, 268, (.6, None, -.2)), (572, 403, (None, .6, .2)), (622, 275, (None, .6, -.2)), (255, 425, (.2, None, .2)), (720, 430, (None, .2, .2)), (842, 485, (None, -.2, .2)), (150, 460, (-.2, None, .2))]]
PTS = {
 'pillowed-1': pillow([(100, 230), (103, 300), (106, 370), (110, 437), (115, 500)], [(288, 272, 1, .5), (290, 345, .5, .5), (295, 415, 0, .5), (298, 490, -.5, .5), (302, 560, -1, .5), (362, 385, 0, 0), (365, 460, -.5, 0), (370, 530, -1, 0), (428, 355, 0, -.5), (430, 430, -.5, -.5)], [(165, 132), (250, 92), (330, 55)]),
 'pillowed-1w': pillow([(110, 232), (113, 316), (115, 398), (117, 477), (120, 550)], [(310, 262, 1, .5), (312, 345, .5, .5), (315, 423, 0, .5), (315, 500, -.5, .5), (313, 570, -1, .5), (372, 397, 0, 0), (370, 480, -.5, 0)], [(162, 128), (233, 95), (302, 62)]),
 'pillowed-2': pillow([(110, 250), (113, 335), (115, 420), (117, 505), (120, 585)], [(320, 375, .5, .5), (323, 455, 0, .5), (323, 540, -.5, .5), (390, 340, .5, 0), (392, 425, 0, 0), (390, 507, -.5, 0)], [(180, 130), (255, 98), (330, 65)]),
 'mega5': dome(GIGA),
 'lefun-3x3x2-pie-1': [((245, 248), (a, a, t)), ((140, 313), (-a, a, t)), ((217, 448), (-a, -a, t)), ((322, 390), (a, -a, t)), ((368, 178), (b, a, t)), ((455, 320), (b, -a, t)), ((443, 135), (b, a, 0)), ((527, 278), (b, -a, 0)), ((612, 232), (b, -a, -t)), ((530, 97), (b, a, -t)), ((158, 92), (a, b, t)), ((415, 555), (a, -b, t)), ((55, 165), (-a, b, t)), ((303, 610), (-a, -b, t))],
}
if __name__ == '__main__':
    P = json.load(open(HERE + '/photos.json')); F = HERE + '/layover.json'; U = json.load(open(F))
    for k in A or PTS:
        box = P[k][1]; w, h = box[2] - box[0], box[3] - box[1]; q = np.array([p for p, _ in PTS[k]], float) * max(w, h) / 640; X = np.array([v for _, v in PTS[k]], float)
        ups = [(1, 1, -2)] if 'mega' in k else [(0, 1, 0)] if 'pie' not in k else [(np.cos(x), np.sin(x), 0) for x in np.radians(range(0, 360, 30))]
        c, e = solve(q, X, w, h, [turn(look(z, l), u) for u in ups for z in (25, 40, 55) for l in (0, 25)]); U[k]['cam'] = [round(float(x), 5) for x in c]; print(k, 'off by', round(e, 1), '%')
    open(F, 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
