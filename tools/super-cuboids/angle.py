"""At what angle was a layer photographed? python angle.py name,name from to steps: the overlap for each angle."""
import json, os, subprocess, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(__file__))
from layover import *

if __name__ == '__main__':
    names = sys.argv[1].split(','); angles = np.linspace(float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4])); jobs = []
    for n in names:
        j = next(j for j in JOBS if j['name'] == n); (tok, d), *more = j['partial']
        for a in angles: jobs.append({**j, 'name': f'scan-{n}-{a:.0f}', 'partial': [[tok, float(np.sign(d) * a)], *more], 'what': (n, a)})
    spec = [[j['id'], j['alg'], j['name'], j['partial'], j.get('over', {})] for j in jobs]
    subprocess.run('npx vitest run -c tools/super-cuboids/vitest.config.ts dump', shell=True, env={**os.environ, 'JOBS': json.dumps(spec)}, capture_output=True, check=True)
    with ProcessPoolExecutor(8) as ex: R = list(ex.map(run, jobs))
    for n in names: print(n, ' '.join(f"{j['what'][1]:.0f}:{r[1]['all']:.3f}" for j, r in zip(jobs, R) if j['what'][0] == n))
    for j in jobs:
        for s in ('.bin', '-fit.bin', '-layover.png'): os.remove(f"{OUT}/{j['name']}{s}")
