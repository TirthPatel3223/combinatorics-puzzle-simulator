"""python tools/crazyminx/mklayover.py: puts the cameras that tools/crazyminx/fit.py found into tools/dodeca/layover.json."""
import json
D = 'fit-out/crazyminx/'; J = 'tools/dodeca/layover.json'; P = json.load(open(J, encoding='utf-8'))
def add(key, puzzle, file, **more):
    d = json.load(open(D + file + '.json')); P[key] = {'puzzle': puzzle, 'from': 'crazyminx', 'photo': d['photo'].replace('\\', '/').split('crazyminx/')[1], 'box': d.get('box'), 'cam': [round(x, 5) for x in d['cam']], **more}
for k in ('02', '03', '04'): add('planet-' + k, 'dayan-crazy-megaminx-mars', 's1p-mus-02890-' + k, bare=True)
add('scrazy-b04', 'shengshou-crazy-megaminx', 's1c-ss1b-04', bare=True); add('scrazy-c01', 'shengshou-crazy-megaminx', 's1b-ss1c-01', bare=True)
add('calvin-s', 'calvins-crazy-megaminx', '1b-calvins-full-function--00', starts=4)
for k in ('01', '04'): add('calvin-' + k, 'calvins-crazy-megaminx', '1b-asp84-adv-' + k, starts=4, mesh='nolock')   # the Advance edition: same moulds, locks on other faces
for k in ('05', '01'): add('ajd-' + k, 'aj-double-crazy-megaminx', '2b-aj2-' + k, light=True, starts=4)
for k in ('01', '02', '08'): add('triple-' + k, 'mf8-triple-crazy-megaminx', '3b-mus-12499-' + k, starts=4, **({'light': True} if k == '08' else {}))
for k in ('02', '03', '04'): add('ccurvy-' + k, 'mf8-crazy-curvy-megaminx', '1b-c1-' + k, starts=4)
json.dump(P, open(J, 'w', encoding='utf-8', newline='\n'), indent=1)
