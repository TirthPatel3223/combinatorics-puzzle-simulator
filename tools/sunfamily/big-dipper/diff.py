import json, sys
import numpy as np, cv2
from fit_camera import *
for name in sys.argv[1:]:
    d = json.loads((OUT / (name + '-camera.json')).read_text()); p = np.array(d['params'])
    img = cv2.imread(str(PHOTOS / d['file'])); body = body_mask(img)
    r = render(p, img.shape[:2], [])
    out = img.copy()
    out[(r != -2) & (body == 0)] = (0, 0, 255)
    out[(r == -2) & (body > 0)] = (255, 0, 0)
    R = cv2.Rodrigues(p[:3])[0]; eye = -R.T @ p[3:6]
    for poly, n, c in list(FACE_LIST.values()) + FACETS:
        if n @ (eye - poly[0]) > 0:
            cv2.polylines(out, [np.round(project(p, poly, img.shape[:2])).astype(np.int32)], True, (0, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(str(OUT / (name + '-diff.png')), out)
