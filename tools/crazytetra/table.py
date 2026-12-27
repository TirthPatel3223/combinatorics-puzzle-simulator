"""The layover table of docs/crazy-tetrahedra.md from the scores.json of layover.py and tools/tetra/layover.py."""
import json, re
NAMES = {**{f'mf8-crazy-tetrahedron-plus-{p.lower()}': p + ' *' for p in 'Mercury Venus Earth Mars Jupiter Saturn Uranus Neptune'.split()}, 'calvins-full-function-crazy-tetrahedron': "Calvin's Full-Function", 'aj-double-crazy-pyramid': 'AJ Double'}
out = ['| Puzzle | Outline | Dice | Moved | Lines | Lines, moved |', '|---|---|---|---|---|---|']; c = lambda l: ', '.join(f'{x:.3f}' for x in l)
for id, n in NAMES.items():
    s = json.load(open(f'fit-out/{id}/scores.json')); k = 'faces' if '*' in n else 'stickers'
    out.append(f"| {n} | {c([r['outline'] for r in s])} | {c([r['right_' + k] for r in s])} | {c([r['wrong_' + k] for r in s])} | {c([r['right_lines'] for r in s])} | {c([r['wrong_lines'] for r in s])} |")
s = [json.load(open(f'fit-out/tetra/layover/crazy{i}.json')) for i in (1, 2, 3)]
out.append(f"| Calvin's Crazy Pyraminx | {c([r['right']['outline'] for r in s])} | {c([r['right']['dice'] for r in s])} | {c([r['wrong']['dice'] for r in s])} | | |")
p = 'docs/crazy-tetrahedra.md'; t = open(p, encoding='utf8').read(); T = '<!-- layovers -->\n' + '\n'.join(out) + '\n<!-- end -->'
t = t.replace('LAYOVER_TABLE', T) if 'LAYOVER_TABLE' in t else re.sub(r'<!-- layovers -->.*?<!-- end -->', lambda _: T, t, flags=re.S); open(p, 'w', encoding='utf8', newline='\n').write(t); print(T)
