import sys, cv2, numpy as np
S, O = 270.0, 300.0
canon = lambda p: (O + S * p[0], O - S * p[1])
photo, out = sys.argv[1], sys.argv[2]
pts = [tuple(map(float, a.split(','))) for a in sys.argv[3:7]]
img = cv2.imread(photo)
T, L, R, C = pts
H = cv2.getPerspectiveTransform(np.float32([T, L, R, C]),
    np.float32([canon((0, 1)), canon((-0.8660254, -0.5)), canon((0.8660254, -0.5)), canon((0, 0))]))
Z = 2
rect = cv2.warpPerspective(img, H, (600, 600), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255))
rect = cv2.resize(rect, (600 * Z, 600 * Z), interpolation=cv2.INTER_CUBIC)
for k in range(-4, 5):
    u = k * 0.25
    x = int(O * Z + S * Z * u); y = int(O * Z - S * Z * u)
    cv2.line(rect, (x, 0), (x, 600 * Z), (255, 255, 255) if k else (0, 0, 255), 1)
    cv2.line(rect, (0, y), (600 * Z, y), (255, 255, 255) if k else (0, 0, 255), 1)
    cv2.putText(rect, f'{u:.2f}', (x + 2, 12), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 0, 0), 1)
    cv2.putText(rect, f'{u:.2f}', (2, y - 2), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 0, 0), 1)
cv2.imwrite(out, rect[40:1160, 120:1100])
