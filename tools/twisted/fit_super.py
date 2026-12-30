"""Lee's Super Mirror 4x4 (JuMo): python tools/twisted/fit_super.py"""
from edgefit import *
cells = [((i, j, k), (i + 1, j + 1, k + 1)) for i in range(4) for j in range(4) for k in range(4) if {i, j, k} & {0, 3}]
MARKS = {
 'super/cubein-1.jpg': [(385.5,66),(69,168),(446,292),(743,171),(80,593),(423.5,750),(703,586)],
 'super/cubein-2.jpg': [(395,58),(64,163),(427,268),(746,153),(82,602),(425,750),(726,580)],
 'super/cubein-4.jpg': [(391,56.6),(73,197.5),(432.5,338.5),(727.5,184),(95,586),(420,754),(710,563)],
 'super/cubein-6.jpg': [(358,60),(77,207),(458,330),(711,163),(107,600),(456,740),(690,535)],
 'super/cubein-8.jpg': [(410,37),(60,210),(396,485),(737,240),(127,515),(391,757),(665,515)],
 'super/cubein-12.jpg': [(411,45),(65,238),(397,513),(734,262),(125,520),(391,760),(663,520)]}
# s: middle of the core on each axis, m: the hidden middle layer, i: an inner layer, b, e: borders at cuts and at edges, h: half sizes
def cuts(t): s, (m, i) = t[:3], t[3:5]; o = m / 2 + 2 * i; return [[s[0] - o, s[0] + m / 2, s[0] + o], [s[1] - o, s[1] + m / 2, s[1] + o], [s[2] - o, s[2] - m / 2, s[2] + o]]
def model(t): return boxes(cuts(t), cells, t[6], h=(1, t[7], t[8]), border=t[5])
t0 = [.167, .026, -.104, .19, .195, .043, .055, .99, .99]
if __name__ == '__main__':
    P = [place(Photo(n, q), model(t0)) for n, q in MARKS.items()]
    t, _ = fit(P, model, t0); print('middle', t[:3].round(4), 'layers', t[3:5].round(4), 'borders', t[5:7].round(4), 'half sizes', t[7:].round(4)); print(np.round(cuts(t), 4).tolist()); draw(P, model(t), 'super.jpg'); json.dump({'t': t.tolist(), 'cams': {p.name: [p.cam.tolist(), p.turn.tolist()] for p in P}}, open(OUT + 'super.json', 'w'))
