"""python tools/eto/run.py [photo ...]   the app's final meshes over the photos -> fit-out/edgeturn/layover
Before it: python tools/eto/fitgrooves.py (cameras) and npx vitest run -c tools/eto/vitest.config.ts export (meshes).
The work is done by tools/octahedra/layover.py: a camera of its own for the right model and for one with every cut 10%
further out, Dice of the sticker pixels over the whole puzzle and over the faces seen at less than 60 degrees."""
import json, os, sys
import common
if __name__ == '__main__':
    W = common.fit.WORK; g = json.load(open(f'{W}/grooves.json'))
    json.dump({k: dict(cam=v['half']['x'][:9], skipped=[], px=v['px']) for k, v in g.items()}, open(f'{W}/refit.json', 'w'))
    src = open(os.path.join(common.HERE, '..', 'octahedra', 'layover.py'), encoding='utf8').read()
    exec(compile(src[src.index("if __name__ == '__main__':"):], 'layover', 'exec'), {**vars(common.layover), '__name__': '__main__'})
