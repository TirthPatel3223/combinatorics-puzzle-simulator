"""Writes the sticker colours of src/gem/specs.ts. python tools/gem/schemes.py
SEEN: read from photos by colours.py (one real puzzle each; views joined by rotation only). FILL: faces no photo shows.
The scheme is turned so that the faces that were seen look towards the viewer in the corner view."""
import os, sys, re
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import proto, fit
from colours import name
S = {
 1: ('R white, B orange, D darkGreen, DBR red, UBR magenta, DBL yellow', 'U blue, F lemon, L maroon, UFR lime, DFR purple, UFL sky, UBL grey, DFL pink'),
 2: ('U darkGreen, R red, F white, UFR blue, UBR grey, DFR mint, UFL maroon', 'L orange, D yellow, B sky, UBL pink, DFL purple, DBL lime, DBR lemon'),
 3: ('R yellow, L green, U white, D red, F orange, B blue, UFR red, UBR green, DFR white, DBR orange, UFL pink, DFL blue', 'UBL purple, DBL yellow'),
 4: ('R orange, D sky, UFR red, UBR grey, DFR mint, DBR white, DFL magenta, DBL orange', 'U yellow, F blue, B red, L white, UFL purple, UBL lime'),
 5: ('L orange, U white, B blue, UFL red, UBL green, DBL white', 'F yellow, D red, R lime, UBR purple, UFR yellow, DFR sky, DBR orange, DFL magenta'),
 6: ('U red, L yellow, F blue, B mint, R white, UfL blue, UbL lime, DfL sky, uFL red, uBL pink, dFL purple, UFr silver, UFl yellow, UBl cream, UBr white, uBR red, dBR purple, UfR sky, UbR mint, uFR pink, dFR orange, DFr white, DFl cream',
     'D orange, dBL orange, DbL mint, DBl yellow, DBr blue, DbR lime, DfR silver'),
 7: ('R blue, U red, F lemon, UR white, FR orange, UF lime, UB grey, BR purple', 'D orange, L green, B white, UL yellow, DF pink, DR darkGreen, DL maroon, FL navy, BL magenta, DB cream'),
 8: ('UFR yellow, UBL red, UFL green, UBR sky', 'DBR green, DFL sky, DBL yellow, DFR red'),
 9: ('L orange, U blue, B yellow, UBL white, DBL silver, UBR pink, UFL darkGreen, F white, UFR magenta, DFR yellow, DFL red', 'R red, D green, DBR purple'),
 10: ('L blue, F yellow, UFL white, UBL green, DFL orange, DBL pink', 'U red, B orange, D green, R white, UFR purple, UBR sky, DFR maroon, DBR grey'),
}
lines = []
for g, (seen, fill) in S.items():
    solid = {name(n): n for n, d in proto.model(g, **fit.DEF.get(g, {}))['solid']}; col = dict(p.split() for p in (seen + ', ' + fill).split(', ')); sv = [p.split()[0] for p in seen.split(', ')]
    assert set(col) == set(solid), (g, set(solid) ^ set(col))
    back = {tuple(np.round(n, 4) + 0.): k for k, n in solid.items()}; view = np.array([1, 1, 1.05]) if g not in (6,) else np.array([-1, 1, 1.05])
    G = proto.TGROUP if g in (5, 8) else proto.GROUP; c = sum(solid[k] / np.linalg.norm(solid[k]) for k in sv)
    M = max(G, key=lambda M: (M @ c) @ np.array([1, 1.02, 1.05])); put = lambda k: back[tuple(np.round(M @ solid[k], 4) + 0.)]
    if g in (6, 8): put = lambda k: k   # Gem VIII already has its seen faces in front
    lines.append(f"  // {'Seen on photos: ' + ' '.join(sorted(map(put, sv), key=lambda k: (len(k), k))) + '.' if fill else 'All seen on photos.'}\n  {g}: {{ " + ', '.join(f'{put(k)}: C.{v}' for k, v in col.items()) + ' },')
p = 'src/gem/specs.ts'; s = open(p, encoding='utf8').read()
a = s.index('/** Filled from the photos') if '/** Filled from the photos' in s else s.index('/** Sticker colours, written by'); b = s.index('// ---------------------------------------------------------------- Gem VI')
s = s[:a] + '/** Sticker colours, written by tools/gem/schemes.py. The faces no photo shows have made-up colours. */\nconst COLOURS: Readonly<Record<number, Colours>> = {\n' + '\n'.join(lines) + '\n};\n\n' + s[b:]
s = re.sub(r"  COLOURS\[6\] = placeholder.*\n", '', s); open(p, 'w', encoding='utf8', newline='\n').write(s); print('\n'.join(lines))
