"""python tools/duo/overlay.py PUZZLE: predicted cuts (red) and possible splits (one colour per axis) over the flattened photos."""
from splits import *
k = sys.argv[1]; x = np.load(f'{OUT}/fit_{k}.npy') if k == 'ghost' else snap(k); D = 2 / 3; n = 300; S = Sides(k, 8); tiles = []; 
rows = []; names = []
i = 0
for ph, (top, left, corners) in PHOTOS[k].items():
    im, cam = camof(ph, corners); M = turnto(top, left)
    for f, d in FACES.items():
        a = flat(im, cam, f, n).copy(); P = grid(f, n).reshape(-1, 3) @ M.T; N = np.tile(M @ np.array(d, float), (n * n, 1)); q, nn = local(x, P, N); cell = cellof(q, x[6]); g = dist(x, P, N).reshape(n, n); inv = 1 / np.sqrt(np.maximum(1 - nn ** 2, 1e-2))
        b = a.copy(); b[g < .008] = (1, 0, 0)
        for j, col in enumerate(((1, 0, 1), (0, 1, 1), (.2, 1, .2))):
            e = (abs(abs(q[:, j]) - D) * inv[:, j] < .007) & (cell[:, j] != 0); b[e.reshape(n, n)] = col
        c = cv2.cvtColor((b * 255).astype(np.uint8), cv2.COLOR_RGB2BGR)
        for cc in {tuple(v) for v in cell.tolist()}:
            m = (cell == cc).all(1).reshape(n, n)
            if m.sum() < 250: continue
            y0, x0 = [int(np.median(v)) for v in np.nonzero(m)]; t = ''.join('-0+'[v + 1] for v in cc); cv2.putText(c, t, (x0 - 14, y0 + 4), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 0, 0), 3); cv2.putText(c, t, (x0 - 14, y0 + 4), cv2.FONT_HERSHEY_SIMPLEX, .42, (255, 255, 255), 1)
        colour = {tuple(v): q for q, v in DIR.items()}[tuple((M @ np.array(d)).round().astype(int).tolist())]; cv2.putText(c, f'{ph} {colour}', (5, 12), cv2.FONT_HERSHEY_SIMPLEX, .4, (0, 0, 255), 1); tiles.append(cv2.copyMakeBorder(c, 0, 6, 0, 6, cv2.BORDER_CONSTANT))
w = 6 if len(tiles) > 6 else 3
while len(tiles) % w: tiles.append(np.zeros_like(tiles[0]))
cv2.imencode('.png', np.concatenate([np.concatenate(tiles[i:i + w], 1) for i in range(0, len(tiles), w)]))[1].tofile(f'{OUT}/overlay_{k}.png')
