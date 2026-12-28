"""Writes the cameras of proportions.py into tools/assorted/photos.json, in the form lay.py starts from: python tools/twos/cameras.py [name...]"""
import json, sys, io, contextlib, numpy as np
from proportions import jobs, fit
P, C = '../twos10/photos/', '../twos10/cubein/'
FILES = dict(star=('xinglun-star-2x2', [P+'xinglun-star-2x2-1.jpg!mono!turn', P+'xinglun-star-2x2-2.jpg!mono']), horror=('calvins-horror-mirror-2x2', [C+f'supersede-2x2-horror-mirror-black-{i}.jpg' for i in (1, 2)]),
  dart=('lefun-2x2-dart', [P+'lefun-2x2-dart-0.jpg!mono']), minx=('witeden-2x2-megaminx', [P+'witeden-2x2-megaminx-0.jpg!mono', P+'witeden-2x2-megaminx-1.jpg!mono!after=U:121']))
p = 'tools/assorted/photos.json'; d = json.load(open(p, encoding='utf8'))
for k in sys.argv[1:] or FILES:
    name, files = FILES[k]
    with contextlib.redirect_stdout(io.StringIO()): _, cams = fit(*jobs[k])
    out = []
    for f, c, (size, _, _) in zip(files, cams, jobs[k][2]):
        far = 1 / c[6]; s = np.exp(c[5]) * far
        out.append(f + '!cam=' + ','.join(str(round(float(x), 4)) for x in [*c[:3], (c[3] - .5) / s, (.5 - c[4]) * size[1] / size[0] / s, np.log(far), np.log(s)]))
    d[name] = out + [f for f in d[name] if not any(f.split('!')[0].split('@')[0] == g.split('!')[0] for g in files)]
json.dump(d, open(p, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1)
