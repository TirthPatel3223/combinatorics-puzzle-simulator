"""Writes src/bandaged/specs/scrambles.ts from what algs.gen.ts found."""
import json, glob, re
ids = re.findall(r"\{ id: '([^']+)'", open('src/bandaged/ids.ts', encoding='utf8').read())
# Walk length, and turns to spend on algorithms; big puzzles get more.
WALK = {'calvins-4x4-challenger': 70, 'witeden-ai-bandaged-cube': 70, 'witeden-camouflage-3x3x3': 55, 'evgeniy-fence-4x4': 55, 'z-bandaged-cube-b': 45, 'calvins-maze-300-cube': 45, 'okamoto-lattice-cube': 45, 'verypuzzle-slip-3x3': 50, 'muscle-man': 70, 'x-cube-master': 60, 'devil-twin-5x5': 60, 'harley-jammed-512': 110, 'evgeniy-spiral-5x5': 75, 'chimera-5x5-asymmetric': 60, 'justin-pocket-change': 60, 'witeden-roadblock-1': 60, 'witeden-roadblock-2': 60, 'eitans-tricube': 50}
ALG = {'calvins-maze-300-cube': 70, 'evgeniy-spiral-5x5': 110, 'harley-jammed-512': 70, 'devil-twin-5x5': 90, 'evgeniy-bricks-4x4': 90, 'evgeniy-fence-4x4': 90, 'evgeniy-spiral-3x3': 80, 'evgeniy-spiral-4x4': 100, 'z-bandaged-cube-b': 70, 'calvins-evil-twin-4x4': 90, 'chimera-5x5-asymmetric': 80, 'justin-pocket-change': 80}
over = json.load(open('tools/bandaged/plans.json')) if glob.glob('tools/bandaged/plans.json') else {}
out = ["/**", " * How each puzzle is scrambled. The algorithms were found by tools/bandaged/algs.gen.ts on this engine, none is published: each", " * leaves bars, blocks, arrows and buttons lying as in the solved puzzle and moves the colours on, so they follow in any order.", " * Written by tools/bandaged/plans.py.", " */", "", "import type { BandagedId } from '../ids';", "import type { ScramblePlan } from '../spec';", "", "export const PLANS: Partial<Readonly<Record<BandagedId, Partial<ScramblePlan>>>> = {"]
for i in ids:
    d = json.load(open(f'fit-out/bandaged/algs/{i}.json'))
    algs = [] if d['whole'] and d['shapes'] == 1 else [a for a in d['algs'] if a['n'] > 1]
    walk, turns = WALK.get(i, 35), ALG.get(i, 60)
    o = over.get(i, {})
    if 'algs' in o: algs = o['algs']
    if not algs:
        out.append(f"  '{i}': {{ moves: {o.get('moves', walk)} }},"); continue
    mean = sum(a['n'] for a in algs) / len(algs)
    rounds = o.get('rounds', max(len(algs), round(turns / mean)))
    q = lambda t: '"' + t + '"' if "'" in t else "'" + t + "'"
    out += [f"  '{i}': {{", f"    moves: {o.get('moves', walk)},", f"    rounds: {rounds},", "    algorithms: ["] + [f"      {q(a['text'])}," for a in algs] + ["    ],", "  },"]
out.append("};")
open('src/bandaged/specs/scrambles.ts', 'w', encoding='utf8', newline='\n').write('\n'.join(out) + '\n')
