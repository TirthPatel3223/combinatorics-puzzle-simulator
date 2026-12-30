"""python tools/twisted/place_curvy.py   how the Curvy Mirror stands in each of its photos, with the sizes of twisted.ts; writes curvy.json"""
from fit_curvy import *
C0, U, R = np.array([-.2, -.063, -.135]), .331, 2.47
cuts = [np.array([-U, 0, U]) + c for c in C0]
def body(t):
    """The model of fit_curvy.py in the body's own frame, all six sides."""
    a, b = t; out = []; w, v = .038, .045
    for s, k, sg in ((s, k, sg) for k, s in enumerate('xyz') for sg in (1, -1)):
        n, right, up = (np.array(q, float) for q in AX[s]); n, right = sg * n, sg * right; i, j = [m for m in range(3) if m != k]; L = [np.r_[-9, c, 9] for c in cuts]; A = [('in', c + n, r, v) for c, r in arcs(a, b, right, up)]
        for p in range(4):
            for q in range(4):
                e, f = np.eye(3)[i], np.eye(3)[j]; lines = [('line', e, L[i][p + 1], w), ('line', -e, -L[i][p], w), ('line', f, L[j][q + 1], w), ('line', -f, -L[j][q], w)]
                out.append(patch(n, 1, [x for x in lines if abs(x[2]) < 9] + A, corner=.05))
    return out
if __name__ == '__main__':
    M = body((-1.47, -.96)); P = [place(Photo(k, MARKS[k]), M) for k in ('curvy/092520.jpg', 'curvy/092500.jpg', 'curvy/091642.jpg', 'curvy/091723.jpg')]
    draw(P, M, 'curvy.jpg', 900); json.dump({'t': [], 'cams': {p.name: [p.cam.tolist(), p.turn.tolist()] for p in P}}, open(OUT + 'curvy.json', 'w'))
