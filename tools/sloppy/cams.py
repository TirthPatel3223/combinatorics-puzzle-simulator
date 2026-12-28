"""Cameras for tools/gridmods/layover.py from the corners of the cube, read off a sheet of 480 px tiles.  python tools/sloppy/cams.py"""
import json, sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
sys.path.insert(0, 'tools/drums'); from cams import shoot
S = 'sloppy/sl2/20260119180'
VIEWS = {   # corners as (right, top, front) signs
 'sloppy-1': (S + '838_539_171.jpg', {'+--': (228, 16), '++-': (30, 125), '+-+': (456, 125), '+++': (267, 270), '-++': (250, 468), '-+-': (50, 351), '--+': (437, 328)}),
 'sloppy-2': (S + '843_540_171.jpg', {'-++': (243, 16), '-+-': (30, 125), '--+': (447, 125), '---': (255, 275), '+--': (249, 462), '++-': (54, 337), '+-+': (435, 320)}),
 'sloppy-3': ('sloppy/museum/mus10.jpg', {'--+': (240, 7), '+-+': (20, 101), '-++': (459, 101), '+++': (248, 241), '++-': (237, 478), '+--': (34, 337), '-+-': (437, 335)}),
}
H = 'tools/gridmods/'; photos, use = json.load(open(H + 'photos.json')), json.load(open(H + 'layover.json'))
for k, (file, marks) in VIEWS.items():
    P = np.array([[1. if s == '+' else -1. for s in c] for c in marks]); Q = np.array(list(marks.values()), float) / 240 - 1; best = None
    for az in range(0, 360, 45):
        for el in (-60, -20, 20, 60):
            r = least_squares(lambda c: np.r_[(shoot(c, P) - Q).ravel(), .02 * (c[6] - 1.2)], [*(Rn.from_euler('x', el, degrees=True) * Rn.from_euler('y', az, degrees=True)).as_rotvec(), 0, 0, 7, 1.2], loss='soft_l1', f_scale=.03, max_nfev=100)
            if best is None or r.cost < best.cost: best = r
    print(k, 'px of 480:', np.round(np.hypot(*(shoot(best.x, P) - Q).T) * 240, 1).tolist())
    photos[k] = [file, None]; use[k] = {'puzzle': 'oskar-sloppy-3x3x3', 'inks': True, 'cam': [round(float(x), 5) for x in best.x]}
open(H + 'photos.json', 'w', newline='\n').write(json.dumps(photos, indent=0))
open(H + 'layover.json', 'w', newline='\n').write('{\n' + ',\n'.join(f' {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}' for k, v in use.items()) + '\n}\n')
