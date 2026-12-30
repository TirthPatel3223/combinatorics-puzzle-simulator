"""Lays photos out in tiles for marking their corners by eye.  python tools/remold/views.py <out.png> <tile> <cols> <key> ...
Each key names a photo in photos.json: its file and the box that holds the puzzle. A mark is given in tile pixels."""
import sys, os, json, cv2, numpy as np
ROOT = 'dev-assets/mods30/'; HERE = os.path.dirname(os.path.abspath(__file__)); PHOTOS = json.load(open(HERE + '/photos.json'))
def raw(k):
    f, box = PHOTOS[k]; im = cv2.imdecode(np.fromfile(('dev-assets/' if f[:9] in ('skewbs34/', 'solids10/', 'chunk23/p') or f.startswith('chunk22/') else ROOT) + f, np.uint8), cv2.IMREAD_UNCHANGED)
    if im.ndim == 3 and im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    box = box or (0, 0, im.shape[1], im.shape[0]); return im[box[1]:box[3], box[0]:box[2]], box
def scale(k, tile=600): im, b = raw(k); return tile / max(im.shape[:2]), b
def place(k, marks, tile=600): s, b = scale(k, tile); return [(b[0] + x / s, b[1] + y / s) for x, y in marks]
if __name__ == '__main__':
    out, tile, cols, *keys = sys.argv[1:]; tile, cols = int(tile), int(cols); S = np.full(((len(keys) + cols - 1) // cols * tile, cols * tile, 3), 255, np.uint8)
    for i, k in enumerate(keys):
        im, _ = raw(k); s = tile / max(im.shape[:2]); im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)[:tile, :tile]; y, x = i // cols * tile, i % cols * tile; S[y:y + im.shape[0], x:x + im.shape[1]] = im; cv2.rectangle(S, (x, y), (x + tile - 1, y + tile - 1), (200, 200, 200), 1); cv2.putText(S, k, (x + 5, y + tile - 6), 0, .5, (0, 0, 255), 1)
    cv2.imwrite(out, S)
