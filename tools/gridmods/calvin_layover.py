"""layover.py for Calvin's houses, one fit after another (no pool of workers), picking up where it stopped.
  python -u tools/gridmods/calvin_layover.py <photo key|id> ... [--vary a,b] [--save]"""
import os, sys, json
import layover as L
import numpy as np, cv2

args = sys.argv[1:]; save = '--save' in args; names = args[args.index('--vary') + 1].split(',') if '--vary' in args else ['right', 'wrong']
keys = [k for k in L.USE if any(a in (k, L.USE[k]['puzzle']) for a in args)]
L.raster(np.zeros((3, 3)), np.zeros(1, np.int64), 4, 4)
for k in keys:
    id = L.USE[k]['puzzle']; out = f'fit-out/gridmods/layover/{id}'; os.makedirs(out, exist_ok=True)
    for w in names:
        mesh = f'fit-out/gridmods/mesh/{id}.{w}.bin'
        if not os.path.exists(mesh): continue
        done = f'{out}/{k}.{w}.json'
        if os.path.exists(done) and os.path.getmtime(done) > os.path.getmtime(mesh):
            res = json.load(open(done))
        else:
            _, _, res, pic = L.run((k, w, False)); cv2.imwrite(f'{out}/{k}.{w}.png', pic); json.dump(res, open(done, 'w'))
        print(f'{k:12} {id:44} {w:8}', ' '.join(f'{a} {res[a]}' for a in ('dice', 'seam', 'loss', 'faces', 's') if a in res), flush=True)
        if save and w == 'right': L.USE[k]['cam'] = res['cam']
if save:
    open(L.HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in L.USE.items()) + '\n}\n')
