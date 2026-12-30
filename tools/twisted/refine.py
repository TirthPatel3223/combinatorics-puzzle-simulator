"""python tools/twisted/refine.py penrose|crazy-mirror|crazy-ghost   goes on from points.py and points2.py with the stickers' edges, a short way only."""
from edgefit import *
job = sys.argv[1]; d = json.load(open(OUT + job + '.json')); t0 = np.array(d['t'])
if job == 'penrose': from fit_penrose import model; free, hold = [*range(12), 15, 16], [3] * 9 + [1, 5, 5, 0, 0, 0, 1, 1]
elif job == 'crazy-ghost': from fit_crazy import model; t0[12:] = 1; free, hold = [*range(12)], [3] * 12 + [0, 0]
else: from fit_crazy import model; free, hold = [3, 4, 5, 6, 7, 9, 10, 11, 12, 13], [0, 0, 0, 3, 10, 3, 3, 3, 0, 3, 3, 3, 20, 20]
P = []
for k, (cam, turn) in d['cams'].items():
    if job == 'crazy-ghost' and 'lens' in k: continue   # straightened pictures: poor for sizes
    p = Photo(k, corners=[(np.nan,) * 2] * 6 + [(1, 1)]); p.cam, p.turn = np.array(cam), np.array(turn); P.append(p)
t, V = fit(P, model, t0, reach=(.01, .007, .005), rounds=8, hold=hold, free=free, soft=.4); print(job, t0.round(4).tolist(), '->', t.round(4).tolist())
draw(P, model(t), job + '-refined.jpg', 900); d['cams'].update({p.name: [p.cam.tolist(), p.turn.tolist()] for p in P}); json.dump({'t': t.tolist(), 'cams': d['cams']}, open(OUT + job + '-refined.json', 'w'))
