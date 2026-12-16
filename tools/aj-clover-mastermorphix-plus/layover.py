"""Photo layover: compare rendered sticker mask (render.gen.ts) with the photo's sticker mask.

usage: layover.py photo render_prefix silhouette_mask sheet_out
"""
import sys
import numpy as np, cv2

def read_pnm(path):
    with open(path, 'rb') as f:
        magic = f.readline().strip(); w, h = map(int, f.readline().split()); f.readline()
        d = np.frombuffer(f.read(), np.uint8)
    return d.reshape(h, w, 3) if magic == b'P6' else d.reshape(h, w)

photo = cv2.imread(sys.argv[1]); H, W = photo.shape[:2]
rend = read_pnm(sys.argv[2] + '.ppm')[:, :, ::-1]
rmask = read_pnm(sys.argv[2] + '_mask.pgm'); rid = read_pnm(sys.argv[2] + '_id.pgm')
hull = cv2.imread(sys.argv[3], 0) > 127
hsv = cv2.cvtColor(photo, cv2.COLOR_BGR2HSV)
sat = hsv[..., 1] / 255.0; val = hsv[..., 2] / 255.0
pm = (sat > 0.45) & (val > 0.30) & hull
pm = cv2.morphologyEx(pm.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
rm = rmask == 255
# restrict to where the model has body so a pose offset is not double counted outside it
body = rmask > 0
region = body | hull
def dice(a, b):
    i = (a & b).sum(); return 2 * i / max(1, a.sum() + b.sum())
def iou(a, b):
    return (a & b).sum() / max(1, (a | b).sum())
print('overall Dice %.3f IoU %.3f' % (dice(pm & region, rm & region), iou(pm & region, rm & region)))
# per rendered piece: IoU against photo mask
per = []
for pid in np.unique(rid[rm]):
    m = rm & (rid == pid)
    if m.sum() < 80: continue
    near = cv2.dilate(m.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
    per.append((int(pid), int(m.sum()), (m & pm).sum() / max(1, (m | (pm & near)).sum())))
per.sort(key=lambda t: -t[1])
v = np.array([p[2] for p in per])
print('pieces scored %d, median IoU %.3f, mean %.3f, <0.5: %d' % (len(per), np.median(v), v.mean(), (v < 0.5).sum()))
# 4-panel sheet
blend = (0.5 * photo + 0.5 * rend).astype(np.uint8)
edges = photo.copy()
cnt, _ = cv2.findContours(rm.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
cv2.drawContours(edges, cnt, -1, (0, 0, 255), 1)
sheet = np.hstack([cv2.resize(x, None, fx=0.5, fy=0.5) for x in (photo, rend, blend, edges)])
cv2.imwrite(sys.argv[4], sheet)
cv2.imwrite(sys.argv[4].replace('.png', '_edges.png'), edges)
cv2.imwrite(sys.argv[4].replace('.png', '_masks.png'), np.dstack([rm * 255, pm * 255, np.zeros_like(rm, np.uint8)]).astype(np.uint8))
