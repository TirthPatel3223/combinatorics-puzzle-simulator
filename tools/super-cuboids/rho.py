"""The radius that fits a photo best: python rho.py name,name from to steps (only for tuning; layover.py uses the app's value)."""
import json, os, subprocess, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(__file__))
from layover import *

if __name__ == '__main__':
    names = sys.argv[1].split(','); rs = np.linspace(float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4])); jobs = []
    for n in names:
        j = next(j for j in JOBS if j['name'] == n)
        for r in rs: jobs.append({**j, 'name': f'scan-{n}-{r:.3f}', 'over': {'circles': {**j['bad']['circles'], 'rho': float(r)}}, 'what': (n, r)})
    spec = [[j['id'], j['alg'], j['name'], j.get('partial', []), j['over']] for j in jobs]
    subprocess.run('npx vitest run -c tools/super-cuboids/vitest.config.ts dump', shell=True, env={**os.environ, 'JOBS': json.dumps(spec)}, capture_output=True, check=True)
    with ProcessPoolExecutor(8) as ex: R = list(ex.map(run, jobs))
    for n in names: print(n, '  '.join(f"{j['what'][1]:.3f}: {r[1]['all']:.3f} {r[1].get('in circle', 0):.2f} {r[1].get('round circle', 0):.2f}" for j, r in zip(jobs, R) if j['what'][0] == n))
    for j in jobs:
        for s in ('.bin', '-fit.bin', '-layover.png'): os.remove(f"{OUT}/{j['name']}{s}")
