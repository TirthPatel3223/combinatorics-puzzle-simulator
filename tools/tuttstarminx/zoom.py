"""Native-size crops of a photo with the model's sticker outlines (magenta) and cut / edge lines (cyan), from layover.json."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from layover import *
from camera import CELLS, D
def zoom(k, box, out, z=1):
    c = json.load(open(OUT + 'cams.json'))[k]; img = cv2.imread(c['path']); p = np.array(json.load(open(OUT + 'layover.json'))[k]['right']['p'])
    s = SIZE / max(img.shape[:2]); p[6:9] /= s; o = img.copy(); f = facing(p)
    for q in RIGHT:
        if f[q['face']] > .2: cv2.polylines(o, [np.round(project(q['at'], p) * 16).astype(int)], True, (255, 0, 255), 2, cv2.LINE_AA, 4)
    x0, y0, x1, y1 = box; cv2.imwrite(out, np.hstack([img[y0:y1, x0:x1], o[y0:y1, x0:x1]]))
if __name__ == '__main__': zoom('cubicle-5', (850, 700, 1850, 1800), OUT + 'zoom5.png'); zoom('cubicle-6', (850, 700, 1850, 1800), OUT + 'zoom6.png')
