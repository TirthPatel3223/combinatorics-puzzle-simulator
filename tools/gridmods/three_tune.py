"""tune.py for bodies in one colour or painted ones: outline and grooves (silhouette.py) instead of the stickers' colours.
python tools/gridmods/three_tune.py '{"id":..., "keys":[...], "x":{name:[start, step]}, "make": "...", "rounds": 2}'"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from concurrent.futures import ProcessPoolExecutor
if __name__ == '__main__':
    from silhouette import one
    job = json.loads(sys.argv.pop(1)); names = list(job['x']); x = {n: job['x'][n][0] for n in names}; step = {n: job['x'][n][1] for n in names}; seen = {}
    def export(new):
        def run(k): f = f"fit-out/gridmods/tune-{job['id']}-{k}.json"; json.dump({f't{i}': eval(job['make'], dict(v)) for i, v in enumerate(new) if i % 4 == k}, open(f, 'w')); return subprocess.Popen(f"npx vite-node tools/gridmods/export.gen.ts {job['id']} --many {f}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for p in [run(k) for k in range(min(4, len(new)))]: p.wait()
    def score(xs, ex):
        new = [v for v in xs if tuple(v.values()) not in seen]
        if new:
            export(new); got = list(ex.map(one, [(k, True, f't{i}') for i in range(len(new)) for k in job['keys']])); n = len(job['keys'])
            for i, v in enumerate(new): r = got[i * n:(i + 1) * n]; seen[tuple(v.values())] = (round(sum(g[5] for g in r) / n, 4), [round(g[1], 3) for g in r], [round(g[2], 2) for g in r])
        return [seen[tuple(v.values())] for v in xs]
    with ProcessPoolExecutor(8) as ex:
        best = score([x], ex)[0]; print('start', x, best, flush=True)
        for r in range(job.get('rounds', 2)):
            tries = [{**x, n: round(x[n] + s * step[n], 5)} for n in names for s in (-1, 1)]; got = score(tries, ex); d = {}
            for i, n in enumerate(names):
                a, b = got[2 * i][0], got[2 * i + 1][0]; q = a + b - 2 * best[0]; d[n] = max(-1.5, min(1.5, (a - b) / (2 * q))) if q > 1e-6 else (1 if b < a else -1) * (min(a, b) < best[0])
            both = [{n: round(float(x[n] + f * d[n] * step[n]), 5) for n in names} for f in (1, .5)] + tries; got = score(both, ex); i = min(range(len(both)), key=lambda i: got[i][0])
            if got[i][0] < best[0]: x, best = both[i], got[i]
            step = {n: step[n] * .5 for n in names}; print(r, x, best, flush=True)
