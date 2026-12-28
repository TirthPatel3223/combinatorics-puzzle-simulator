"""Dice piece by piece for puzzles in one shiny colour, where neither stickers nor sides tell a moved cut:
  python tools/assorted/pieces.py <id> ...   (after layover.gen.ts and lay.py, whose cameras it takes)
The photo is divided along its own lines: a watershed over their strength floods from a seed in the middle of every piece the
model shows (its innermost part, a third as deep as the piece). Each region is then compared with that piece on the model. The
moved model gets seeds of its own, so it is given the same help. Pieces that show less than 0.4% of the puzzle are left out.
Writes fit-out/<id>/pieces.json."""
import sys, json, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from pose import load
from layover import render, dice
from lay import grooves, posed
OUT = 'fit-out/assorted'
def score(mesh, cam, im):
    h, w = im.shape[:2]; tag, who = render(mesh, cam, (w, h), 2, lambda p: p); who = who[::2, ::2]; solid = who >= 0; seeds = np.zeros((h, w), np.int32); use = []
    # A piece may show on several sides or in several parts: every part is a region of its own.
    for k in np.unique(who[solid]):
        n, lab, st, _ = cv2.connectedComponentsWithStats((who == k).astype(np.uint8), connectivity=4)
        for j in range(1, n):
            if st[j, 4] < .004 * solid.sum(): continue
            d = cv2.distanceTransform(np.pad((lab == j).astype(np.uint8), 1), cv2.DIST_L2, 5)[1:-1, 1:-1]; use.append(lab == j); seeds[d > .67 * d.max()] = len(use)
    d = cv2.distanceTransform((~solid).astype(np.uint8), cv2.DIST_L2, 5); back = len(use) + 1; seeds[d > max(3, w / 90)] = back
    g = cv2.GaussianBlur(grooves(im, w), (0, 0), w / 500); g = np.clip(g / np.percentile(g[solid], 97), 0, 1); flood = cv2.watershed(cv2.merge([(255 * g).astype(np.uint8)] * 3), seeds.copy())
    # What the lines between regions take is given to neither.
    line = cv2.dilate((flood < 0).astype(np.uint8), np.ones((3, 3))) > 0
    each = [dice(m & ~line, (flood == i + 1) & ~line) for i, m in enumerate(use)]; size = np.array([m.sum() for m in use]); return float((np.array(each) * size).sum() / size.sum()), len(use)
if __name__ == '__main__':
    for name in sys.argv[1:]:
        rows = []
        for arg, cam in json.load(open(f'fit-out/{name}/cameras.json')).items():
            f, _, b = arg.partition('!')[0].partition('@'); im = load(f, [float(x) for x in b.split(',')] if b else None); M = posed(json.load(open(f'{OUT}/mesh/{name}.json')), arg); (a, n), (c, _) = score(M['right'], cam, im), score(M['wrong'], cam, im) if M['wrong'] else (0, 0)
            rows.append(dict(photo=arg.split('!')[0].split('/')[-1], pieces=round(a, 3), moved=round(c, 3), regions=n)); print(name, rows[-1])
        json.dump(rows, open(f'fit-out/{name}/pieces.json', 'w'), indent=1)
