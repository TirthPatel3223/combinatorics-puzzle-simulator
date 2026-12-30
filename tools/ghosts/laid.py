"""python tools/ghosts/laid.py <id> ... [--save] [--vary a,b]   The layover of tools/remold/layover.py in one process; also writes one sheet per puzzle."""
import sys, os, json; sys.path.insert(0, 'tools/remold')
import cv2, numpy as np, layover
layover.raster(np.zeros((3, 3)), np.zeros(1, np.int64), 4, 4)
args = sys.argv[1:]; vary = args[args.index('--vary') + 1].split(',') if '--vary' in args else ['right', 'wrong']; U = layover.USE
for id in [a for a in args if a.startswith(('manish', 'ji'))]:
    got = {}; sheet = []; os.makedirs(f'fit-out/{id}', exist_ok=True)
    for k in [k for k in U if U[k]['puzzle'] == id]:
        for w in vary:
            if not os.path.exists(f'fit-out/remold/mesh/{id}.{w}.bin'): continue
            _, _, r, pic = layover.run((k, w, '--quick' in args)); cv2.imwrite(f'fit-out/{id}/{k}.{w}.png', pic); got.setdefault(k, {})[w] = r; print(f'{k:9} {id:30} {w:7}', ' '.join(f'{a} {r[a]}' for a in ('dice', 'line', 'seam', 'loss', 'faces', 's') if a in r), flush=True)
            if w == vary[0]: s = 1500 / pic.shape[1]; sheet.append(cv2.resize(pic, None, fx=s, fy=s, interpolation=cv2.INTER_AREA))
        if '--vary' not in args: json.dump(got[k], open(f'fit-out/{id}/{k}.json', 'w'), indent=1)
        if '--save' in args and 'right' in got[k]: U[k]['cam'] = got[k]['right']['cam']
    if sheet: W = max(s.shape[1] for s in sheet); cv2.imwrite(f'fit-out/{id}/sheet.jpg', np.vstack([np.pad(s, ((0, 6), (0, W - s.shape[1]), (0, 0)), constant_values=255) for s in sheet]))
if '--save' in args:
    new = json.load(open('tools/remold/layover.json')); [new[k].update(cam=U[k]['cam']) for k in new if k in U and any(U[k]['puzzle'] == a for a in args)]; U = new
    open('tools/remold/layover.json', 'w', newline='\n').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
