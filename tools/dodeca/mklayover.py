"""python tools/dodeca/mklayover.py: gathers the cameras that fit.py and seams.py found into layover.json."""
import json, os
D = 'fit-out/dodeca/'
P = {}
def add(key, puzzle, file, **more):
    if not os.path.exists(D + file): return print('missing', file)
    d = json.load(open(D + file)); P[key] = dict(puzzle=puzzle, photo=d['photo'].replace('\\', '/').split('dodeca27/')[1], box=d.get('box'), cam=[round(x, 5) for x in d['cam']], **more)
add('crystal-s', 'pyraminx-crystal', 'crystal-00-s.json', starts=5)
add('star1-04', 'mf8-starminx-1', 'star1-01760-04.json'); add('star1-s', 'mf8-starminx-1', 'star1-00-s.json')
add('star2-01', 'mf8-starminx-2', 'star2-01759-01.json')
add('cstar-01', 'mf8-curvy-starminx', 'curvystar-ball-04344-01.json'); add('cstar-03', 'mf8-curvy-starminx', 'curvystar-ball-04344-03.json')
add('evg-s', 'evgeniy-curvy-megaminx', 'evg-00-s.json')
add('rex-01', 'mf8-bauhinia-rex-dodecahedron', 'rex-ball-03423-01.json'); add('rex-04', 'mf8-bauhinia-rex-dodecahedron', 'rex-ball-03423-04.json')
add('bball-05', 'mf8-bauhinia-ball', 'bauball-08573-05.json', light=True); add('bball-06', 'mf8-bauhinia-ball', 'bauball-08573-06.json', light=True, starts=4)
add('heli-01', 'mf8-helicopter-dodecahedron', 'heli-ball-02318-01.json'); add('heli-03', 'mf8-helicopter-dodecahedron', 'heli-ball-02318-03.json')
add('hball-s', 'mf8-helicopter-ball', 'heliball-00-s.json', starts=6)
add('petal-07', 'yuxin-petal-dodecahedron', 'seams-petal-cone-museum-07126-07.json', bare=True); add('petal-s', 'yuxin-petal-dodecahedron', 'seams-petal-ball-yuxin-petal-dodecahedron-00.json', bare=True)
add('redi-04', 'meilong-rediminx', 'seams-rediminx-ball-museum-07436-04.json', bare=True); add('redi-05', 'meilong-rediminx', 'seams-rediminx-ball-museum-07436-05.json', bare=True); add('redi-s', 'meilong-rediminx', 'seams-rediminx-ball-mfjs-meilong-rediminx-00.json', bare=True)
add('clover-01', 'verypuzzle-clover-dodecahedron', 'clover-cone-06084-01.json'); add('clover-03', 'verypuzzle-clover-dodecahedron', 'clover-cone-06084-03.json')
add('andro-s', 'andromeda-dodecahedron', 'andro3-cone-00-s.json')
for key, puzzle in (('exa-s', 'examinx'), ('zet-01', 'zettaminx'), ('zet-02', 'zettaminx'), ('yot-03', 'yottaminx'), ('yot-s', 'yottaminx'), ('ron-06a', 'ronnaminx'), ('ron-06b', 'ronnaminx')):
    r = json.load(open(D + f'rows-{key}.json')); w = json.load(open(D + f'lines-{key}-p0.6.json')); P[key] = dict(puzzle='shengshou-' + puzzle, photo=r['photo'].split('dodeca27/')[1], box=r['box'], cam=[round(x, 5) for x in w['cam']], bare=True, rows=True)
json.dump(P, open('tools/dodeca/layover.json', 'w'), indent=1)
