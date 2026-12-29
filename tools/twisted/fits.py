"""python tools/twisted/fits.py burr4|burr5|ai   cameras and cuts of the box-shaped ones, all their photos together"""
import sys; from edgefit import *; from marks import MARKS; from glue import *
AI = [((2,2,2),(4,4,4)), ((0,2,0),(2,4,2)), ((0,0,2),(2,2,4)), ((2,0,0),(4,2,2))]
AI += [((x,y,z),(x+1,y+1,z+1)) for x in range(4) for y in range(4) for z in range(4) if {x,y,z} & {0,3} and not any(all(l[k] <= (x,y,z)[k] < h[k] for k in range(3)) for l, h in AI)]
JOBS = {
 'burr4': (4, bricks(BURR4, 4), [[-.36,.02,.4], [-.19,.2,.57], [-.28,.1,.48]], (.035, .035), ['burr4/mq-203431', 'burr4/mq-203532', 'burr4/tdp-203350']),
 'burr5': (5, bricks(BURR5, 5), [[-.47,-.21,.03,.28], [-.23,.02,.27,.52], [-.5,-.27,-.02,.24]], (.035, .035), ['burr5/mq-20230508_074044', 'burr5/mq-20230508_074103', 'burr5/mq-20230508_074207', 'burr5/tdp-074257']),
 'ai': (4, AI, [[-.57,-.18,.23], [-.5,-.1,.25], [-.42,-.05,.32]], (.045, .05), ['ai/cubein.jpg', 'ai/cubein-1.jpg'])}
for job in sys.argv[1:]:
    n, cells, cuts, b, files = JOBS[job]; m = n - 1
    def model(t): return boxes([t[k * m:k * m + m] for k in range(3)], cells, t[3 * m + 1], h=(1, t[3 * m + 2], t[3 * m + 3]), border=t[3 * m])
    t0 = np.r_[np.concatenate(cuts), b, 1, 1]; P = [place(Photo(f if '.jpg' in f else f + '.jpg', MARKS[f if '.jpg' in f else f + '.jpg']), model(t0)) for f in files]
    t, _ = fit(P, model, t0); print(job, *(f'{"xyz"[k]} {t[k * m:k * m + m].round(4).tolist()} steps {np.diff(t[k * m:k * m + m]).round(3).tolist()}' for k in range(3)), 'borders and half sizes', t[3 * m:].round(4).tolist(), flush=True)
    draw(P, model(t), job + '.jpg', 800); json.dump({'t': t.tolist(), 'cams': {p.name: [p.cam.tolist(), p.turn.tolist()] for p in P}}, open(OUT + job + '.json', 'w'))
