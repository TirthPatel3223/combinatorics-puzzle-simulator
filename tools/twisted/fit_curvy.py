"""python tools/twisted/fit_curvy.py   cameras, cuts and the arcs on the flat middles of the Curvy Mirror 4x4.
Every side is flat inside four arcs. Each arc starts in a corner, leaves the edge there at a small angle and ends on the next edge: a circle through (1, -1) about (a, b), four times round."""
from edgefit import *; from marks import MARKS
AX = {'y': ((0,1,0), (1,0,0), (0,0,-1)), 'z': ((0,0,1), (1,0,0), (0,1,0)), 'x': ((1,0,0), (0,0,-1), (0,1,0))}   # side, its right, its up
def arcs(a, b, right, up):
    r = math.hypot(1 - a, -1 - b); out = []
    for k in range(4):
        out.append((a * right + b * up, r)); a, b = -b, a
    return out
def model(t, sides='xyz'):
    out = []; L = [np.r_[-9, np.sort(t[3 * k:3 * k + 3]), 9] for k in range(3)]; a, b, w, v, d = t[9:14]
    for s in sides:
        n, right, up = (np.array(q, float) for q in AX[s]); k = 'xyz'.index(s); i, j = [m for m in range(3) if m != k]; A = [('in', c + d * n, r, v) for c, r in arcs(a, b, right, up)]
        for p in range(4):
            for q in range(4):
                e, f = np.eye(3)[i], np.eye(3)[j]; lines = [('line', e, L[i][p + 1], w), ('line', -e, -L[i][p], w), ('line', f, L[j][q + 1], w), ('line', -f, -L[j][q], w)]
                out.append(patch(n, d, [x for x in lines if abs(x[2]) < 9] + A, corner=.05))
    return out
T0 = {'curvy/091642.jpg': [-.35,0,.37, -.47,-.12,.23, -.4,-.07,.25], 'curvy/091723.jpg': [-.45,-.08,.25, -.45,-.1,.26, -.4,-.03,.3],
      'curvy/092520.jpg': [-.528,-.197,.13, -.408,-.071,.266, -.468,-.14,.193], 'curvy/092500.jpg': [-.57,-.23,.12, -.5,-.18,.18, -.27,.08,.4]}
if __name__ == '__main__':
    for k, c in T0.items():
        if len(sys.argv) > 1 and sys.argv[1] not in k: continue
        P = [Photo(k, MARKS[k])]; t0 = np.r_[c, -1.5, -1.0, .038, .045, 1.0]
        t, V = fit(P, model, t0, reach=(.02, .012, .007), rounds=8, free=[*range(12)]); print(k, 'x', t[:3].round(3), 'y', t[3:6].round(3), 'z', t[6:9].round(3), 'circle', t[9:11].round(3), 'r', round(math.hypot(1 - t[9], -1 - t[10]), 3), 'borders, depth', t[11:].round(3), flush=True); draw(P, model(t), 'curvy-' + k[6:], 900)
        json.dump({'t': t.tolist(), 'cam': P[0].cam.tolist()}, open(OUT + 'curvy-' + k[6:-4] + '.json', 'w'))
