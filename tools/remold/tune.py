"""Fits values of FIT (src/remold/config.ts) to photos with the final meshes.
  python tools/remold/tune.py <id> <photo,photo…> <rounds> <path>=<value>:<step> ... [<path>=<value>] ... [--fast]
Without a step a value stays as given.
Each round builds the puzzle with every value moved up and down by its step, lays all of them over the photos (from the
cameras in layover.json, which --save should have brought up to date), steps to where a parabola through the losses has
its bottom, and halves the steps. Prints the values; writing them into config.ts is up to you."""
import sys, json, subprocess, os, numpy as np
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import layover
FIXED = {}; FAST = '--fast' in sys.argv
def losses(id, photos, variants):
    def build(i):
        part = {k: {**v, **FIXED} for k, v in list(variants.items())[i::4]}; f = f'fit-out/remold/many-{id}-{i}.json'; json.dump(part, open(f, 'w'))
        if part: subprocess.run(f'npx vite-node tools/remold/export.gen.ts {id} --many {f}' + ' --fast' * FAST, check=True, shell=True, stdout=subprocess.DEVNULL)
    with ThreadPoolExecutor(4) as ex: list(ex.map(build, range(4)))
    with ProcessPoolExecutor(4) as ex: got = list(ex.map(layover.run, [(p, v, True) for v in variants for p in photos]))
    out = {v: [0, []] for v in variants}
    for k, v, r, _ in got: out[v][0] += r['loss'] / len(photos) - 20 * r['dice'] / len(photos); out[v][1].append(r['dice'])
    return out
if __name__ == '__main__':
    id, photos, rounds, *ps = [a for a in sys.argv[1:] if a != '--fast']; photos = photos.split(','); x = {}; st = {}
    for p in ps:
        k, _, v = p.partition('='); a, c, b = v.partition(':')
        if c: x[k] = float(a); st[k] = float(b)
        else: FIXED[k] = json.loads(a)
    for r in range(int(rounds)):
        V = {'t0': dict(x)}
        for i, k in enumerate(x): V[f't{i}p'] = {**x, k: x[k] + st[k]}; V[f't{i}m'] = {**x, k: x[k] - st[k]}
        L = losses(id, photos, V); f0 = L['t0'][0]; print(f'round {r}', {k: round(v, 4) for k, v in x.items()}, 'score', round(f0, 3), 'dice', L['t0'][1], flush=True); new = {}
        for i, k in enumerate(x):
            a, b = L[f't{i}m'][0], L[f't{i}p'][0]; c = a + b - 2 * f0; d = np.clip((a - b) / 2 / c if c > 1e-6 else (1 if b < a else -1) * 1.5, -1.5, 1.5); new[k] = x[k] + float(d) * st[k]; print('  ', k, round(a - f0, 3), round(b - f0, 3), '->', round(new[k], 4), flush=True)
        x = new; st = {k: v * .6 for k, v in st.items()}
    L = losses(id, photos, {'t0': x}); print('end', {k: round(v, 4) for k, v in x.items()}, 'score', round(L['t0'][0], 3), 'dice', L['t0'][1])
