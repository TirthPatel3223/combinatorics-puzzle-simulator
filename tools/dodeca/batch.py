"""python tools/dodeca/batch.py <<< "spec photo [x0 y0 x1 y1]" lines; # starts a comment. One process, so torch loads once."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit import fit
D = 'dev-assets/dodeca27/'
for l in sys.stdin:
    a = l.split('#')[0].split()
    if len(a) < 2: continue
    try: fit(a[0], D + a[1], [float(x) for x in a[2:6]] or None)
    except Exception as e: print(l.strip(), 'FAILED', repr(e)[:200], flush=True)
