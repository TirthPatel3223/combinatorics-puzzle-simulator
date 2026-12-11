"""Lay the app's rendered meshes over the real photos, and score them.

Face-on sheet, one row per real face:   photo (rectified) | 3D render (orthographic) | 50/50 |
photo with the render's sticker outlines.  Whole-cube sheet: the same four columns through each
photo's fitted camera.

Scores: Dice of the sticker masks (photo: everything that is not black plastic; model: the rendered
stickers), and silhouette IoU for the whole-cube views.

    python -I tools/grilles2/fit.py && python -I tools/grilles2/gapfit.py
    npx vitest run -c tools/grilles2/vitest.config.ts render
    python -I tools/grilles2/layover.py
"""
import json
import os
import sys

import cv2
import numpy as np
from scipy.optimize import minimize

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import photos as P  # noqa: E402

S = 600
GRID = 220

# The near face-on frame of the tutorial video (a scrambled cube; another camera and another puzzle
# copy than the shop photos): rough pixels of the four slab-line crossings (+-0.5, +-0.5), TL TR BR BL.
VIDEO = ('yt-tutorial-faceon-full', [(355, 264), (652, 281), (640, 512), (334, 503)])


def read(name):
    return cv2.imread(os.path.join(P.OUT, name))


def sticker_pixels(img):
    return img.max(axis=2) > 118


def dice(a, b):
    return 2 * (a & b).sum() / (a.sum() + b.sum())


def outline(img, mask, colour=(255, 0, 255)):
    out = img.copy()
    contours = cv2.findContours(mask.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]
    cv2.drawContours(out, contours, -1, colour, 2, cv2.LINE_AA)
    return out


def label(img, text):
    out = img.copy()
    cv2.rectangle(out, (0, 0), (S - 1, 30), (30, 30, 30), -1)
    cv2.putText(out, text, (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1, cv2.LINE_AA)
    return out


def video_face(model_mask):
    """Flatten the video frame with an 8-parameter homography, refined on the black lines."""
    name, pts = VIDEO
    img = cv2.imread(os.path.join(P.REF, name + '.jpg'))
    if img is None:
        return None
    face = np.float32([(150, 150), (450, 150), (450, 450), (150, 450)])  # +-0.5 in a 600 px face
    gap = (~model_mask).astype(np.float32)
    keep = np.zeros(gap.shape, bool)
    keep[30:-30, 30:-30] = True
    dark = np.clip((125.0 - img.max(axis=2).astype(np.float32)) / 55.0, 0, 1)
    dark = cv2.GaussianBlur(dark, (0, 0), 1.0)

    def warped(d, source):
        H = cv2.getPerspectiveTransform(np.float32(pts) + np.float32(d).reshape(4, 2), face)
        return cv2.warpPerspective(source, H, (S, S), borderMode=cv2.BORDER_CONSTANT)

    def loss(d):
        o = warped(d, dark)[keep]
        g = gap[keep]
        return -np.corrcoef(o, g)[0, 1]

    d = np.zeros(8)
    for _ in range(2):
        d = minimize(loss, d, method='Powell', options={'xtol': 0.1, 'direc': np.eye(8) * 6}).x
    return warped(d, img)


def face_rows():
    rows, scores = [], []
    renders = {f: (read(f'face-{f}.ppm'), cv2.imread(os.path.join(P.OUT, f'face-{f}.pgm'), 0) == 255)
               for f in ('F', 'U', 'R')}
    data = json.load(open(os.path.join(P.OUT, 'fit.json')))
    sources = []
    # Solved faces first: the same colours as the render, so the blend shows geometry only. The second
    # photo shows the three other faces; its colours differ from the render's on purpose.
    for photo, what in (('zii-solved-a', 'solved, white / blue / red'), ('zii-solved-b', 'solved, orange / green / yellow')):
        img = P.load(photo)
        for face in ('F', 'U', 'R'):
            sources.append((f'{what}: face {face}', P.rectify(img, np.array(data['cameras'][photo]), face, S), face))
    video = video_face(renders['F'][1])
    if video is not None:
        sources.append(('tutorial video frame (scrambled)', video, 'F'))
    for title, real, face in sources:
        render, mask = renders[face]
        photo_mask = sticker_pixels(real)
        # the white page around the rectified face is not part of it
        inside = np.zeros(mask.shape, bool)
        inside[6:-6, 6:-6] = True
        score = dice(photo_mask & inside, mask & inside)
        scores.append((title, score))
        blend = cv2.addWeighted(real, 0.5, render, 0.5, 0)
        rows.append(np.hstack([
            label(real, f'real photo - {title}'),
            label(render, '3D model, face-on'),
            label(blend, '50 / 50 layover'),
            label(outline(real, mask), f'model outlines on photo   Dice {score:.3f}'),
        ]))
    return rows, scores


def view_rows():
    rows, scores = [], []
    for photo, what in (('zii-solved-a', 'solved'), ('zii-solved-b', 'solved, other corner'),
                        ('zii-turned-a', 'after UFR, ufr'), ('zii-turned-b', 'after UFR, ufr (2nd photo)')):
        render = read(f'view-{photo}.ppm')
        mask = cv2.imread(os.path.join(P.OUT, f'view-{photo}.pgm'), 0)
        if render is None:
            continue
        img = P.load(photo)
        body = mask > 0
        ys, xs = np.nonzero(body)
        pad = 25
        x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, img.shape[1])
        y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, img.shape[0])
        crop = lambda a: a[y0:y1, x0:x1]  # noqa: E731
        near = cv2.dilate(body.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        # sticker pixels, scored inside the model's silhouette (the backdrop is bright too)
        inner = cv2.erode(body.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        d = dice(sticker_pixels(img) & inner, (mask == 255) & inner)
        # silhouette: the cube is the one large thing with black plastic on the pale backdrop
        dark = (img.max(axis=2) < 118).astype(np.uint8)
        dark[~(cv2.dilate(near.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0)] = 0
        closed = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((21, 21), np.uint8))
        outer = max(cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
        sil = np.zeros(mask.shape, np.uint8)
        cv2.drawContours(sil, [outer], -1, 1, cv2.FILLED)
        iou = ((sil > 0) & body).sum() / ((sil > 0) | body).sum()
        # colour agreement of sticker pixels both call sticker (checks which pieces moved where)
        both = (mask == 255) & sticker_pixels(img) & inner
        hsv_p = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[both].astype(int)
        hsv_m = cv2.cvtColor(render, cv2.COLOR_BGR2HSV)[both].astype(int)
        white_p, white_m = hsv_p[:, 1] < 70, hsv_m[:, 1] < 70
        dh = np.abs(hsv_p[:, 0] - hsv_m[:, 0])
        same = np.where(white_p | white_m, white_p == white_m, np.minimum(dh, 180 - dh) <= 11)
        scores.append((what, d, iou, same.mean()))
        blend = cv2.addWeighted(img, 0.5, render, 0.5, 0)
        row = [crop(img), crop(render), crop(blend), crop(outline(img, mask == 255))]
        h = 520
        row = [cv2.resize(r, (int(r.shape[1] * h / r.shape[0]), h), interpolation=cv2.INTER_AREA) for r in row]
        for r, text in zip(row, (f'real photo - {what}', '3D model, same camera', '50 / 50 layover',
                                 f'outlines  Dice {d:.3f}  colours {same.mean() * 100:.1f}%')):
            cv2.rectangle(r, (0, 0), (r.shape[1] - 1, 26), (30, 30, 30), -1)
            cv2.putText(r, text, (6, 19), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
        rows.append(np.hstack(row))
    width = max(r.shape[1] for r in rows)
    return [cv2.copyMakeBorder(r, 4, 4, 0, width - r.shape[1], cv2.BORDER_CONSTANT, value=(255, 255, 255)) for r in rows], scores


def main():
    rows, scores = face_rows()
    cv2.imwrite(os.path.join(P.OUT, 'layover-faces.png'), np.vstack([cv2.copyMakeBorder(r, 3, 3, 0, 0, cv2.BORDER_CONSTANT, value=(255, 255, 255)) for r in rows]))
    for title, d in scores:
        print(f'face-on  Dice {d:.3f}  {title}')
    rows, scores = view_rows()
    cv2.imwrite(os.path.join(P.OUT, 'layover-views.png'), np.vstack(rows))
    for what, d, iou, colour in scores:
        print(f'3/4 view Dice {d:.3f}  silhouette IoU {iou:.3f}  same colour {colour * 100:.1f}%  {what}')


if __name__ == '__main__':
    main()
