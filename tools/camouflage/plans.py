"""Writes src/bandaged/specs/hiddenPlans.ts from what the searches found: python tools/camouflage/plans.py
Loops keep the solved shape, so they follow each other in any order. Of all that were found, one through each hidden cut comes first if there
is any, then those that move the most pieces for their length and are least like the ones already taken."""
import json, os, re
IDS = re.findall(r"\{ id: '([^']+)'", open('src/bandaged/hiddenIds.ts', encoding='utf8').read())
WALK = {'witeden-camouflage-2x2x3-1': 30, 'witeden-camouflage-2x2x3-2': 30, 'witeden-camouflage-3x3x4': 50, 'xu-mirror-camouflage-2x3x4': 60, 'xu-stealth-4x4x4': 70, 'xu-stealth-3x4x5': 70, 'lee-camouflage-mirror-4x4x4': 70}
SPEND = {'witeden-camouflage-2x2x3-1': 40, 'witeden-camouflage-2x2x3-2': 70}
load = lambda f: json.load(open(f)) if os.path.exists(f) else None
def grips(text): return [re.match(r"\d?[A-Z][wci]?", m).group(0) for m in text.split()]
out = ['/** Scrambles of the boxes with hidden layers. Written by tools/camouflage/plans.py from what the searches found on this engine; nothing here is published. */', "import type { ScramblePlan } from '../spec';", '', 'export const HIDDEN_PLANS: Readonly<Record<string, Partial<ScramblePlan>>> = {']
for i in IDS:
    a = load(f'fit-out/bandaged/algs/{i}.json'); s = load(f'fit-out/camouflage/search/{i}.json'); m = load(f'fit-out/camouflage/meet/{i}.json')
    loops = {x['text']: (x['n'], x['moved']) for x in a['algs']}
    loops.update({b['text']: (b['n'], b['moved']) for p in s['loops'] for b in p['best']}); loops.update({x['text']: (x['n'], x['moved']) for x in (m or {}).get('loops', [])})
    chosen = [x['text'] for x in a['algs'] if x['n'] <= 16 and not (i.endswith('2x2x3-1') and x['text'] in ('Dw', 'Dw2', 'Uw'))]
    if i.endswith('2x2x3-1'): chosen = ['D', '2D'] + chosen
    if i.endswith('2x2x3-2'):
        # Loops that split the trios of the ring, which quarter turns alone never do (ring.gen.ts).
        chosen = ['D'] + [c for c in chosen if len(c.split()) > 1]
        for x in (load('fit-out/camouflage/ring.json') or dict(best=[]))['best']:
            if len(chosen) >= 11: break
            if max(len(set(x['text'].split()) & set(c.split())) / len(set(x['text'].split())) for c in chosen) < .75: chosen.append(x['text'])
    hidden = list(s['openers']); used = lambda: {g for c in chosen for g in grips(c)}
    for g in hidden:
        # In the 2x2x3s they only open with the whole puzzle turned over.
        if g in used() or '2x2x3' in i: continue
        fit = [(t, n, k) for t, (n, k) in loops.items() if g in grips(t) and n <= 12 and k >= 4]
        if fit: chosen.append(max(fit, key=lambda q: q[2] / (q[1] + 5))[0])
    # More of them where the first search found few.
    rest = sorted(((k / (n + 5), t) for t, (n, k) in loops.items() if t not in chosen and 3 < n <= 14), reverse=True)
    for _, t in rest:
        if len(chosen) >= 10 or '2x2x3' in i: break
        if max((len(set(t.split()) & set(c.split())) / len(set(t.split())) for c in chosen), default=0) < .7: chosen.append(t)
    openers = []
    for g in hidden:
        ways = [w for w in s['openers'][g] if not re.search(r'[A-Z][ci]', w)]
        if re.search(r'[ci]$', g): continue
        # Some ways already turn it.
        openers += [w if g in grips(w) else f'{w} {g}' for w in ways[:2]]
    if i.endswith('2x2x3-2'): openers = []
    mean = sum(len(c.split()) for c in chosen) / max(1, len(chosen)); rounds = max(len(chosen), round(SPEND.get(i, 60) / mean)) if chosen else 0
    openers = list(dict.fromkeys(openers))
    q = lambda t: '"' + t + '"' if "'" in t else "'" + t + "'"
    out += [f"  '{i}': {{", f'    moves: {WALK[i]},', '    single: 6,']
    if chosen: out += [f'    rounds: {rounds},', '    algorithms: ['] + [f'      {q(c)},' for c in chosen] + ['    ],']
    if openers: out += ['    openers: ['] + [f'      {q(c)},' for c in openers] + ['    ],']
    out += ['  },']; print(i, len(chosen), 'loops', rounds, 'rounds', len(openers), 'openers; hidden cuts without a loop:', [g for g in hidden if g not in used()])
open('src/bandaged/specs/hiddenPlans.ts', 'w', encoding='utf8', newline='\n').write('\n'.join(out + ['};']) + '\n')
