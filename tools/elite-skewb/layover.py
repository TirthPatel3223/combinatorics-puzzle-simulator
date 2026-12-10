"""Lay the app's rendered meshes over the photos of the real puzzle and score them.

Columns: photo | render | 50/50 | photo with the render's sticker outlines. Scores, in the pixels of the
fitted camera: sticker Dice (the whole pattern), the mean and worst Dice of single stickers (each against
the photo just around it), and how far each sticker's middle is from the photo's, in millimetres.

    python tools/elite-skewb/fit.py --cameras
    npx vitest run -c tools/elite-skewb/vitest.config.ts render
    python tools/elite-skewb/layover.py          # fit-out/elite-skewb/layover-sheet.png, flat-*.png
"""
import json

import cv2
import numpy as np

from fit import CUBE, FACE_PHOTO, OUT, PHOTOS, SCALE, CornerPhoto, FacePhoto

WIDTH = 520
FACE = 600


def outlines(mask):
    return cv2.findContours(mask.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]


def flatten(cam, image):
    """The photographed faces flattened to squares, as seen straight on."""
    squares = []
    if cam["kind"] == "face":
        H = np.array(cam["H"]).reshape(3, 3)
        to_square = np.array([[FACE / 2, 0, FACE / 2], [0, -FACE / 2, FACE / 2], [0, 0, 1]])
        return [cv2.warpPerspective(image, to_square @ np.linalg.inv(H), (FACE, FACE),
                                    borderValue=(255, 255, 255))]
    R, t = np.array(cam["R"]).reshape(3, 3), np.array(cam["t"])
    # top, left and right faces, each as its corners top left, top right, bottom right, bottom left
    for names in (("ac", "c", "near", "a"), ("a", "near", "b", "ab"), ("near", "c", "bc", "b")):
        corners = np.array([CUBE[n] for n in names], float)
        p = corners @ R.T + t
        uv = (np.array(cam["f"]) * p[:, :2] / p[:, 2:] + np.array(cam["c"])).astype(np.float32)
        square = np.float32([[0, 0], [FACE, 0], [FACE, FACE], [0, FACE]])
        squares.append(cv2.warpPerspective(image, cv2.getPerspectiveTransform(uv, square), (FACE, FACE)))
    return squares


def score(cam, photo_mask, model):
    """Sticker by sticker: overlap, and the offset of the middles in mm (66 mm cube, flattened faces)."""
    dices, offsets, where = [], [], []
    names = ["only"] if cam["kind"] == "face" else ["top", "left", "right"]
    for face, flat_photo, flat_model in zip(names, flatten(cam, photo_mask), flatten(cam, model)):
        seen = flat_photo > 128
        count, labels, stats, middles = cv2.connectedComponentsWithStats((flat_model > 128).astype(np.uint8))
        for k in range(1, count):
            one = labels == k
            x, y, w, h = stats[k, :4]
            if one.sum() < 600 or x <= 1 or y <= 1 or x + w >= FACE - 1 or y + h >= FACE - 1:
                continue
            near = cv2.dilate(one.astype(np.uint8), np.ones((13, 13))).astype(bool)
            found = seen & near
            if found.sum() < 0.3 * one.sum():  # hidden (a thumb) or taken off
                continue
            dices.append(2 * (one & found).sum() / (one.sum() + found.sum()))
            ys, xs = np.nonzero(found)
            offsets.append(np.hypot(xs.mean() - middles[k][0], ys.mean() - middles[k][1]) * 66 / FACE)
            # only the triangles have their middle this close to the face's border
            x_at, y_at = middles[k][0] / FACE, middles[k][1] / FACE
            kind = "triangle" if min(x_at, y_at, 1 - x_at, 1 - y_at) < 0.12 else "large"
            where.append(f"{kind} sticker on the {face} face at ({middles[k][0] / FACE:.2f}, {middles[k][1] / FACE:.2f})")
    worst = where[int(np.argmin(dices))]
    return np.array(dices), np.array(offsets), worst


def main():
    rows = []
    for cam in json.loads((OUT / "cameras.json").read_text()):
        name = cam["name"]
        img = cv2.imread(str(PHOTOS / f"{name}.png"))
        photo = cv2.resize(img, None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_CUBIC)
        render = cv2.imread(str(OUT / f"{name}.ppm"))
        mask = cv2.imread(str(OUT / f"{name}.pgm"), cv2.IMREAD_GRAYSCALE)
        source = FacePhoto(name) if name == FACE_PHOTO else CornerPhoto(name)
        sticker_photo = cv2.resize(source.mask, photo.shape[1::-1], interpolation=cv2.INTER_CUBIC) > 0.5

        compare = mask > 0
        if cam["kind"] == "face":
            region = np.zeros(mask.shape, np.uint8)
            cv2.fillPoly(region, [np.array(cam["region"]).astype(np.int32)], 1)
            compare &= region.astype(bool)
        a, b = sticker_photo & compare, (mask > 128) & compare
        dice = 2 * (a & b).sum() / (a.sum() + b.sum())
        model = ((mask > 128) * 255).astype(np.uint8)
        dices, offsets, worst = score(cam, ((sticker_photo & compare) * 255).astype(np.uint8), model)
        print(f"{name:22s} sticker Dice {dice:.3f}   single stickers: n={len(dices)} mean {dices.mean():.3f} "
              f"worst {dices.min():.3f}   middle offset median {np.median(offsets):.2f} mm, "
              f"95% {np.percentile(offsets, 95):.2f} mm   (worst: {worst})")

        # draw only where the render is: everything else stays the photo
        shown = np.where(compare[..., None], render, photo)
        blend = cv2.addWeighted(photo, 0.5, shown, 0.5, 0)
        lines = photo.copy()
        cv2.drawContours(lines, outlines((mask > 128) & compare), -1, (255, 0, 255), 2)
        ys, xs = np.nonzero(compare)
        crop = lambda i: i[max(0, ys.min() - 16): ys.max() + 16, max(0, xs.min() - 16): xs.max() + 16]
        columns = [crop(i) for i in (photo, shown, blend, lines)]
        h = round(WIDTH * columns[0].shape[0] / columns[0].shape[1])
        row = np.hstack([cv2.resize(i, (WIDTH, h), interpolation=cv2.INTER_AREA) for i in columns])
        cv2.putText(row, f"{name}  Dice {dice:.3f}", (WIDTH + 8, h - 10), 0, 0.6, (0, 0, 0), 2)
        rows.append(row)
        cv2.imwrite(str(OUT / f"layover-{name}.png"), row)

        # flattened faces: photo with the model's outlines
        flat = []
        for face, flat_model in zip(flatten(cam, photo), flatten(cam, model)):
            face = face.copy()
            cv2.drawContours(face, outlines(flat_model > 128), -1, (255, 0, 255), 2)
            flat.append(cv2.copyMakeBorder(face, 8, 8, 8, 8, cv2.BORDER_CONSTANT, value=(255, 255, 255)))
        cv2.imwrite(str(OUT / f"flat-{name}.png"), np.hstack(flat))

    height = max(r.shape[0] for r in rows)
    rows = [cv2.copyMakeBorder(r, 0, height - r.shape[0], 0, 0, cv2.BORDER_CONSTANT, value=(255, 255, 255)) for r in rows]
    cv2.imwrite(str(OUT / "layover-sheet.png"), np.vstack(rows))


if __name__ == "__main__":
    main()
