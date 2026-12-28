"""python tools/duo/seed.py: writes the photos and cameras of the five Duo puzzles into tools/gridmods/photos.json and layover.json."""
from fit import *
HERE = ROOT + '/tools/gridmods'; use = json.load(open(HERE + '/layover.json')); ph = json.load(open(HERE + '/photos.json'))
def add(key, photo, puzzle, R, cam, **more):
    im = load(photo); R = (Rn.from_rotvec(cam[:3]) * R).as_rotvec(); ph[key] = [f'duo/photos/{photo}.jpg', None]
    use[key] = {'puzzle': puzzle, 'cam': [round(float(x), 5) for x in (*R, *cam[3:6], cam[6] + math.log(2000 / max(im.shape[:2])))], **more}
ID = {'axis2': 'wu-duo-axis-cube-ii', 'slice': 'wu-duo-slice-cube', 'trapezoid': 'wu-duo-trapezoid-edge-cube', 'ghost': 'aj-duo-ghost-cube'}
for k, id in ID.items():
    for p, (top, left, _) in PHOTOS[k].items():
        light = p in ('axis2_07', 'axis2_08') or k == 'slice'
        add('duo-' + p.replace('_', '-'), p, id, Rn.from_matrix(turnto(top, left).T), json.load(open(f'{OUT}/cam2_{p}.json'))['cam'], **({'light': True} if light else {}))
for p, turn in (('hexcyl_00', 0), ('hexcyl_01', 120), ('hexcyl_02', 120)):
    add('duo-' + p.replace('_', '-'), p, 'wu-duo-hexagonal-cylinder', Rn.from_euler('y', turn, degrees=True), json.load(open(f'{OUT}/cam_{p}.json'))['cam'], light=True)
open(HERE + '/layover.json', 'w', newline='\n').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in use.items()) + '\n}\n')
open(HERE + '/photos.json', 'w', newline='\n').write(json.dumps(ph, indent=0))
