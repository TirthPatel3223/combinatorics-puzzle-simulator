"""Controls of the layover: the same photos against models with a wrong cone or disc tilt, each built in its own copy of the sources."""
import re, shutil, subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor
NAMES = sys.argv[1:] or ['zii_03', 'cub_black', 'zii_11']
CASES = {'narrow': ('CONE_ANGLE = 0.5832', 'CONE_ANGLE = 0.566'), 'far': ('APEX = 0.14;', 'APEX = 0.155;')}
def run(tag):
    d = f'fit-out/cloveroct/control_{tag}'; shutil.rmtree(d, ignore_errors=True); shutil.copytree('src', d + '/src'); shutil.copytree('tools/cloveroct', d + '/tools/cloveroct')
    shutil.copy('package.json', d); shutil.copy('tsconfig.json', d); f = d + '/src/cloveroct/config.ts'; s = open(f, encoding='utf-8').read(); a, b = CASES[tag]; assert a in s; open(f, 'w', encoding='utf-8').write(s.replace(a, b))
    for x in ('dev-assets/cloveroct/photos', 'fit-out/cloveroct'): os.makedirs(d + '/' + x, exist_ok=True)
    for n in NAMES: shutil.copy(f'dev-assets/cloveroct/photos/{n}.jpg', d + '/dev-assets/cloveroct/photos')
    for n in ('border.npy', 'cam_cub_black.npy', 'cam_zii_11.npy'): shutil.copy('fit-out/cloveroct/' + n, d + '/fit-out/cloveroct')
    r = subprocess.run([sys.executable, 'tools/cloveroct/layover.py', *NAMES], cwd=d, capture_output=True, text=True, encoding='utf-8', errors='replace')
    shutil.rmtree(d, ignore_errors=True)
    return tag, '\n'.join(l[:58] for l in r.stdout.splitlines() if 'Dice' in l) or (r.stdout + r.stderr)[-1500:].encode('ascii', 'replace').decode()
with ThreadPoolExecutor(3) as ex:
    for tag, out in ex.map(run, CASES): print(tag, CASES[tag][1], '\n' + out, flush=True)
