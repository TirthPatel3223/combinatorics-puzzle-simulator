"""python tools/dodeca/mklayover.py: gathers the cameras that fit.py and seams.py found into layover.json."""
import json, os
D = 'fit-out/dodeca/'
P = {}
def add(key, puzzle, file, **more):
    if not os.path.exists(D + file): return print('missing', file)
    d = json.load(open(D + file)); P[key] = dict(puzzle=puzzle, photo=d['photo'].replace('\\', '/').split('dodeca27/')[1], box=d.get('box'), cam=[round(x, 5) for x in d['cam']], **more)
add('crystal-s', 'pyraminx-crystal', 'crystal-00-s.json', starts=5)
for k in ('01', '03', '04'): add('crystal-' + k, 'pyraminx-crystal', f'crystal-00652-{k}.json', starts=5, **({'light': True} if k == '03' else {}))
add('star1-01', 'mf8-starminx-1', 'star1-01760-01.json', light=True); add('star1-2007', 'mf8-starminx-1', 'star1-02007-01.json', light=True); add('star1-07', 'mf8-starminx-1', 'star1-01760-07.json')
add('star1-04', 'mf8-starminx-1', 'star1-01760-04.json'); add('star1-s', 'mf8-starminx-1', 'star1-00-s.json')
add('star2-01', 'mf8-starminx-2', 'star2-01759-01.json')
for k in ('01', '04'): add('star2-c' + k, 'mf8-starminx-2', f'star2-star2-{k}-s.json')
add('cstar-01', 'mf8-curvy-starminx', 'curvystar-ball-04344-01.json'); add('cstar-03', 'mf8-curvy-starminx', 'curvystar-ball-04344-03.json')
add('evg-s', 'evgeniy-curvy-megaminx', 'evg-00-s.json')
add('evg-s2', 'evgeniy-curvy-megaminx', 'evg-01-s.json')
add('rex-01', 'mf8-bauhinia-rex-dodecahedron', 'rex-ball-03423-01.json'); add('rex-04', 'mf8-bauhinia-rex-dodecahedron', 'rex-ball-03423-04.json')
add('bball-05', 'mf8-bauhinia-ball', 'bauball-08573-05.json', light=True); add('bball-06', 'mf8-bauhinia-ball', 'bauball-08573-06.json', light=True, starts=4)
add('heli-01', 'mf8-helicopter-dodecahedron', 'heli-ball-02318-01.json'); add('heli-03', 'mf8-helicopter-dodecahedron', 'heli-ball-02318-03.json')
add('hball-s', 'mf8-helicopter-ball', 'heliball-00-s.json', starts=6)
add('hanoi-06', 'hanoiminx', 'hanoi-05279-06.json', light=True); add('hanoi-05', 'void-hanoiminx', 'hanoi-05279-05.json')
add('hanoi-s', 'hanoiminx', 'hanoi-hanoi-black-s.json'); add('void-s', 'void-hanoiminx', 'hanoi-void-black-s.json')
for k in ('05', '07', '09'): add('lanlan-' + k, 'lanlan-12-axis-dodecahedron', f'comet3-01523-{k}.json')
add('petal-07', 'yuxin-petal-dodecahedron', 'seams-petal-cone-museum-07126-07.json', bare=True); add('petal-c03', 'yuxin-petal-dodecahedron', 'seams-petal-cone-cut-petal-03.json', bare=True); add('petal-s', 'yuxin-petal-dodecahedron', 'seams-petal-ball-yuxin-petal-dodecahedron-00.json', bare=True)
add('redi-04', 'meilong-rediminx', 'seams-rediminx-ball-museum-07436-04.json', bare=True); add('redi-05', 'meilong-rediminx', 'seams-rediminx-ball-museum-07436-05.json', bare=True); add('redi-s', 'meilong-rediminx', 'seams-rediminx-ball-mfjs-meilong-rediminx-00.json', bare=True)
add('clover-01', 'verypuzzle-clover-dodecahedron', 'clover-cone-06084-01.json'); add('clover-03', 'verypuzzle-clover-dodecahedron', 'clover-cone-06084-03.json')
add('plus-s', 'andromeda-dodecahedron-plus', 'plus3-00.json')
for k in ('02', '06'): add('plus-c' + k, 'andromeda-dodecahedron-plus', f'andro3-cone-plus-{k}-s.json', light=True)
for k in ('02', '06'): add('andro-c' + k, 'andromeda-dodecahedron', f'andro3-cone-andro-{k}-s.json')
add('andro-s', 'andromeda-dodecahedron', 'andro3-cone-00-s.json')
for k in ('04', '06', '01'): add('multi-' + k, 'mf8-multi-dodecahedron', f'mpent-06671-{k}.json', deep=.5, **({'light': True} if k == '06' else {}))
for k in ('01', '02'): add('skewby-' + k, 'mf8-skewby-multi-dodecahedron', f'pent-09043-{k}.json', deep=.5, starts=5)
for k in ('02', '03'): add('skewby-c' + k, 'mf8-skewby-multi-dodecahedron', f'pent-skewby-{k}-s.json', deep=.5, starts=5)
add('multi-s', 'mf8-multi-dodecahedron', 'mpent-multi-black-s.json', deep=.5, starts=5); add('skewby-s', 'mf8-skewby-multi-dodecahedron', 'pent-00-s.json', deep=.5, starts=5)
for k in ('01', '02'): add('constr-' + k, 'mf8-constrained-megaminx', f'mega-04058-{k}.json', bare=True)
for k in ('01', '02', '04'): add('split-' + k, 'aj-split-megaminx', f'mega-12479-{k}.json', turns='dodeca', **({'light': True} if k == '04' else {}))
for key, puzzle in (('exa-s', 'examinx'), ('exa-04', 'examinx'), ('zet-01', 'zettaminx'), ('zet-02', 'zettaminx'), ('yot-03', 'yottaminx'), ('yot-s', 'yottaminx'), ('ron-06a', 'ronnaminx'), ('ron-06b', 'ronnaminx')):
    r = json.load(open(D + f'rows-{key}.json')); w = json.load(open(D + f'lines-{key}-p0.6.json')); P[key] = dict(puzzle='shengshou-' + puzzle, photo=r['photo'].split('dodeca27/')[1], box=r['box'], cam=[round(x, 5) for x in w['cam']], bare=True, rows=True)
# cameras found on the cut-outs; scored on the photos themselves
for v in P.values():
    if 'photos/cut/' in v['photo']: v['photo'] = v['photo'].replace('photos/cut/', 'photos/crop/' if '-black' in v['photo'] else 'photos/cubein/').replace('.png', '.jpg')
json.dump(P, open('tools/dodeca/layover.json', 'w'), indent=1)
