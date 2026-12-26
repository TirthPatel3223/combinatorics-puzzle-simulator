"""python tools/dodeca/table.py: writes the layover results into docs/dodecahedra-27.md and docs/big-minxes.md."""
import json, os, re
D = 'fit-out/dodeca/layover/'; U = json.load(open('tools/dodeca/layover.json')); rows = {'docs/dodecahedra-27.md': [], 'docs/big-minxes.md': []}
SKIP = {'crystal-s', 'star1-s', 'petal-s', 'redi-05'}   # photos that cannot be scored, named in the text
for k, u in sorted(U.items(), key=lambda a: (a[1]['puzzle'], a[0])):
    if k in SKIP or not os.path.exists(D + k + '.json'): print('left out', k); continue
    r = json.load(open(D + k + '.json')); a, b = r['right'], r.get('wrong') or {}; big = u.get('rows'); f = lambda x, n: f'{x[n]:.3f}' if n in x else ''
    p = u['photo'].replace('museum/', 'museum ').replace('photos/cubein/', 'CubeIn ').replace('photos/crop/', 'store ').replace('photos/', 'store ').rsplit('.', 1)[0]
    if big: rows['docs/big-minxes.md'].append(f"| {u['puzzle']} | {p} | {f(a, 'dice')} | {f(a, 'match')} | {f(b, 'match')} |")
    else: rows['docs/dodecahedra-27.md'].append(f"| {u['puzzle']} | {p} | {f(a, 'dice')} | {f(b, 'dice')} | " + (f"{a['seam']:.2f} % / {b['seam']:.2f} %" if u.get('bare') and 'seam' in a and 'seam' in b else '') + ' |')
HEAD = {'docs/dodecahedra-27.md': '| Puzzle | Photo | Dice | Dice, wrong cuts | Seams, right / wrong |\n|---|---|---|---|---|\n', 'docs/big-minxes.md': '| Puzzle | Photo | Dice | Match | Match, wrong cuts |\n|---|---|---|---|---|\n'}
for doc, r in rows.items():
    s = open(doc, encoding='utf-8').read(); s = re.sub(r'<!-- layover -->.*<!-- /layover -->', lambda _: '<!-- layover -->\n' + HEAD[doc] + '\n'.join(r) + '\n<!-- /layover -->', s, flags=re.S); open(doc, 'w', encoding='utf-8', newline='\n').write(s); print(doc, len(r), 'rows')
