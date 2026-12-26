"""Lays the app's 2x2x6 SQ2 over photographs: python tools/camosq2/layover.py. Colour by colour, as tools/super-cuboids/boxed.py does."""
import json, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'super-cuboids'))
from boxed import OUT, run


def job(name, photo, roi, points, **k): return dict(name=name, photo=photo, roi=roi, circles='', alg='', partial=[], body='black', half=(.5, .5), points=points, **k)


A, B, H = .998, .515, 1.5
def z(p, s, x, y): return [(a, b, c, x + u / s, y + v / s) for a, b, c, u, v in p]


JOBS = [
    job('sq2-a', 'ji2/1.jpg', (60, 55, 760, 735), z([(0, 1, 1, 545, 603), (0, .5, 1, 755, 512), (0, 0, 1, 950, 435), (0, -.5, 1, 1150, 345), (0, -1, 1, 1310, 275), (-1, 1, 0, 878, 1262), (-1, .5, 0, 1062, 1175),
        (-1, 0, 0, 1262, 1088), (-1, -.5, 0, 1450, 992), (-1, -1, 0, 1627, 905), (-1, H, 1, 668, 918), (1, H, 1, 25, 475), (-1, -H, 1, 1832, 412), (1, -H, 1, 1192, 20)], 2.643, 60, 55), up='F'),
    job('sq2-b', 'ji2/4.jpg', (60, 65, 725, 735), [(1, -H, 1, 70, 295), (1, -H, -1, 345, 440), (-1, -H, -1, 350, 725), (1, H, -1, 715, 200), (1, H, 1, 462, 78), (-1, H, -1, 715, 475), (0, -H, 0, 210, 505)], up='R'),
    job('sq2-c', 'photos/ji-camouflage-2x2x6-sq2-1.jpg', (300, 15, 565, 340), z([(1, H, 1, 575, 205), (1, -H, 1, 615, 1325), (-1, H, 1, 42, 140), (-1, -H, 1, 122, 1150), (1, H, -1, 1033, 100), (1, -H, -1, 1003, 1095),
        (0, 1, 1, 295, 370), (0, -1, 1, 335, 1070), (1, 1, 0, 838, 350), (1, -1, 0, 832, 1060)], 4.151, 300, 15), skip=[(300, 355, 375, 322, 440, 338, 565, 338, 565, 360, 300, 360)]),
]

if __name__ == '__main__':
    r = subprocess.run('npx vitest run -c tools/camosq2/vitest.config.ts', shell=True, env={**os.environ, 'JOBS': json.dumps([[j['name'], ''] for j in JOBS])}, capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit(r.stdout[-3000:])
    res = {}
    with ProcessPoolExecutor(len(JOBS)) as ex:
        for name, s, sc, bad, _, _, cam, first in ex.map(run, JOBS):
            print(f'{name} all {s:.3f} |', ' '.join(f'{k} {v:.3f}' for k, v in sc.items()), f'| wrong layers {bad:.3f} | start {first:.1f}px dist {cam[5]:.0f}', flush=True); res[name] = dict(score=s, colours=sc, wrong=bad)
    json.dump(res, open(f'{OUT}/scores-sq2.json', 'w'), indent=1)
