"""The scores of layover.py as a table for docs/cubemods.md: python tools/cubemods/table.py"""
import json, os, re, sys
sys.stdout.reconfigure(encoding="utf8")
for i, name in re.findall(r"id: '([^']+)', title: '([^']+)'", open('src/cubemods/ids.ts', encoding='utf8').read()):
    f = f'fit-out/{i}/scores.json'
    if not os.path.exists(f): print('| missing', i); continue
    for s in json.load(open(f)):
        kind = next((k for k in ('stickers', 'faces') if f'right_{k}' in s), None); fam = s.get('families') or {}
        lo = f" (families {min(fam.values()):.2f}–{max(fam.values()):.2f})" if fam else ''
        print(f"| {name} | {s['photo'].split('.img')[0][-34:]} | {s['outline']:.3f} | " + (f"{kind} {s[f'right_{kind}']:.3f}{lo} | {s[f'wrong_{kind}']:.3f}" if kind else '– | –') + f" | {s['right_lines']:.3f} | {s['wrong_lines']:.3f} |")
