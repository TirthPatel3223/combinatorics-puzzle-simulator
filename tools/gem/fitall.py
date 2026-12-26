"""Fit photos in parallel: python tools/gem/fitall.py <tag> <gem:free,free|gem> ... ; writes fit-out/gem/<tag>-<photo>.png and <tag>.json"""
import sys, os, json
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit
P = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'photos.json')))
def job(a):
    tag, k, free, fixed = a; p = P[k]
    try: r = fit.run(p['gem'], 'dev-assets/dayan-gem/' + p['file'], p.get('crop'), free, fixed, p.get('dark', 95), f'fit-out/gem/{tag}-{k}.png', verbose=False, hull=p.get('hull', False), starts=9, tries=12000)
    except Exception as e: return k, dict(error=repr(e))
    return k, r
if __name__ == '__main__':
    tag = sys.argv[1]; jobs = []
    for s in sys.argv[2:]:
        g, *f = s.split(':'); free = tuple(x for x in f[0].split(',') if x) if f else (); fixed = dict((q.split('=')[0], float(q.split('=')[1])) for q in f[1].split(',')) if len(f) > 1 else {}
        jobs += [(tag, k, free, fixed) for k, p in P.items() if str(p['gem']) == g or k == g]
    out = {}
    with ProcessPoolExecutor(min(len(jobs), max(2, os.cpu_count() - 2))) as ex:
        for k, r in ex.map(job, jobs):
            out[k] = r; print(k, r.get('error') or f"Dice {r['dice']:.3f} outline {r['outline']:.3f} margin {r['cam'][7]:.4f} " + ' '.join(f'{a}={b:.4f}' for a, b in r['geo'].items()), flush=True)
    json.dump(out, open(f'fit-out/gem/{tag}.json', 'w'), indent=1)
