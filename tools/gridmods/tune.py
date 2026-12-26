"""Finds the numbers of a puzzle on its photos with the final meshes: pattern search over a few numbers, the camera touched up
for every try, the photos' losses added up.  python tools/gridmods/tune.py '<json>'
{"id": puzzle, "keys": [photos], "x": {name: [start, step]}, "make": python expression of the change, with the names in it, "rounds": 3}"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from concurrent.futures import ProcessPoolExecutor
if __name__ == '__main__':
    from layover import run
    job = json.loads(sys.argv[1]); names = list(job['x']); x = {n: job['x'][n][0] for n in names}; step = {n: job['x'][n][1] for n in names}; seen = {}; tmp = f"fit-out/gridmods/tune-{job['id']}.json"
    def score(xs, ex):
        new = [v for v in xs if tuple(v.values()) not in seen]
        if new:
            json.dump({f't{i}': eval(job['make'], dict(v)) for i, v in enumerate(new)}, open(tmp, 'w')); subprocess.run(f"npx vite-node tools/gridmods/export.gen.ts {job['id']} --many {tmp}", shell=True, capture_output=True); jobs = [(k, f't{i}', True) for i in range(len(new)) for k in job['keys']]; got = list(ex.map(run, jobs)); n = len(job['keys'])
            for i, v in enumerate(new): r = [g[2] for g in got[i * n:(i + 1) * n]]; seen[tuple(v.values())] = (sum(q['loss'] for q in r) / n, [q['dice'] for q in r], [q.get('seam') for q in r])
        return [seen[tuple(v.values())] for v in xs]
    with ProcessPoolExecutor(8) as ex:
        best = score([x], ex)[0]; print('start', x, best, flush=True)
        for r in range(job.get('rounds', 3)):
            tries = [{**x, n: round(x[n] + s * step[n], 5)} for n in names for s in (-1, 1)]; got = score(tries, ex); d = {}
            for i, n in enumerate(names):   # the best of a parabola through three values, each number by itself
                a, b = got[2 * i][0], got[2 * i + 1][0]; q = a + b - 2 * best[0]; d[n] = max(-1.5, min(1.5, (a - b) / (2 * q))) if q > 1e-6 else (1 if b < a else -1) * (min(a, b) < best[0])
            both = [{n: round(x[n] + f * d[n] * step[n], 5) for n in names} for f in (1, .5)] + tries; got = score(both, ex); i = min(range(len(both)), key=lambda i: got[i][0])
            if got[i][0] < best[0]: x, best = both[i], got[i]
            step = {n: step[n] * .5 for n in names}; print(r, x, best, flush=True)
