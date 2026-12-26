"""Lay the app's final meshes over photos of the real puzzle.

  python tools/voidpent/fit/camera.py                          (cameras)
  npx vitest run -c tools/voidpent/vitest.config.ts export     (the model through them)
  python tools/voidpent/fit/layover.py      -> fit-out/voidpent/layover-<photo>.png, layover.json

Both pictures are reduced to bright (sticker, or background seen through the holes) and dark (black plastic)
inside the puzzle's outline, and compared with Dice. The photo's mask is a plain threshold on brightness; it
knows nothing of the model except the outline. Per family, every pixel of the outline belongs to the nearest
sticker (or see-through patch) of the model. The shop's watermark is left out.
"""
import json
import numpy as np, cv2

OUT = 'fit-out/voidpent'
THRESHOLD = 100
FAMILIES = {2: 'ring', 3: 'tip', 4: 'dot', 0: 'see-through'}
# watermarks, in photo pixels
MASKED = {'mf8-white': [(315, 362, 575, 430)], 'mf8-gray': [(270, 366, 495, 430)], 'mf8-green-scrambled': [(270, 366, 495, 430)]}
# which photos had no part in the choice of any sticker or hole size
HELD_OUT = ['mf8-green-scrambled', 'museum-2', 'museum-3']
S = 3

def dice(a, b):
    return float(2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b)))

def job(name, c):
    photo = cv2.imread(c['file'])
    big = cv2.resize(photo, None, fx=S, fy=S, interpolation=cv2.INTER_CUBIC)
    shape = big.shape[:2]
    res = {}
    for variant in ('right', 'wrong'):
        lab = np.fromfile(f'{OUT}/labels/{name}-{variant}.bin', np.uint8).reshape(shape)
        if variant == 'right':
            hull = cv2.convexHull(cv2.findNonZero((lab > 0).astype(np.uint8)))
            inside = np.zeros(shape, np.uint8)
            cv2.fillConvexPoly(inside, hull, 1)
            inside = cv2.erode(inside, np.ones((3 * S, 3 * S), np.uint8)).astype(bool)
            for x0, y0, x1, y1 in MASKED.get(name, []):
                inside[y0 * S:y1 * S, x0 * S:x1 * S] = False
            bright = (big.max(axis=2) > THRESHOLD) & inside
        model = ((lab >= 2) | (lab == 0)) & inside
        sticker = (lab >= 2) & inside
        # every pixel goes to the family of the nearest bright class of the model
        seeds = (lab != 1) & inside
        _, near = cv2.distanceTransformWithLabels((~seeds).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        table = np.zeros(near.max() + 1, np.uint8)
        table[near[seeds]] = lab[seeds]
        region = table[near]
        see = (lab == 0) & inside
        families = {}
        for k, family in FAMILIES.items():
            zone = (region == k) & inside
            if np.count_nonzero(model & zone) > 150:
                families[family] = round(dice(bright & zone, model & zone), 3)
        # separate bright patches of a fair size (stickers split or merged would show up here)
        parts = []
        for m in (cv2.morphologyEx(bright.astype(np.uint8), cv2.MORPH_OPEN, np.ones((S, S), np.uint8)), model.astype(np.uint8)):
            stats = cv2.connectedComponentsWithStats(m, connectivity=4)[2][1:]
            parts.append(int(np.count_nonzero(stats[:, 4] > 40 * S * S)))
        res[variant] = dict(all=round(dice(bright, model), 3), stickers=round(dice(bright & ~see, sticker), 3),
                            iou=round(float(np.count_nonzero(bright & model) / max(1, np.count_nonzero(bright | model))), 3),
                            families=families, parts=parts)
        if variant == 'right':
            colours = np.array([(235, 235, 235), (30, 30, 30), (90, 170, 40), (40, 90, 220), (30, 200, 230)], np.uint8)
            render = colours[lab]
            blend = np.zeros_like(big)
            blend[bright & model] = (215, 215, 215)
            blend[bright & ~model] = (40, 40, 235)
            blend[model & ~bright] = (235, 140, 30)
            over = big.copy()
            contours, _ = cv2.findContours(sticker.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(over, contours, -1, (255, 0, 255), 1, cv2.LINE_AA)
            ys, xs = np.nonzero(inside)
            box = (slice(max(0, ys.min() - 20), ys.max() + 20), slice(max(0, xs.min() - 20), xs.max() + 20))
            sheet = np.hstack([x[box] for x in (big, render, blend, over)])
            cv2.imwrite(f'{OUT}/layover-{name}.png', sheet)
    res['heldOut'] = name in HELD_OUT
    return res

if __name__ == '__main__':
    cameras = json.load(open(f'{OUT}/cameras.json'))
    out = {}
    for name, c in cameras.items():
        if name == 'cubicle-white':   # a cream body without stickers: nothing to threshold
            continue
        r = out[name] = job(name, c)
        a, b = r['right'], r['wrong']
        print(f"{name:22} {'held out' if r['heldOut'] else 'fitted  '}  Dice {a['all']:.3f} (stickers {a['stickers']:.3f}, IoU {a['iou']:.3f}) parts {a['parts']}"
              f" | wrong {b['all']:.3f} ({b['stickers']:.3f}) | " + ' '.join(f'{k}:{v}' for k, v in a['families'].items()))
    json.dump(out, open(f'{OUT}/layover.json', 'w'), indent=1)
