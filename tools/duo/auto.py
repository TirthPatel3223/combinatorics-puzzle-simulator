from lib import *
for k in sys.argv[1:]:
    im = load(k); h = hexagon(im); print(k, len(h), h.round().tolist())
    if len(h) != 6: continue
    top = h[h[:, 1].argmin()]; bot = h[h[:, 1].argmax()]; r = sorted([p for p in h if p is not top and p is not bot], key=lambda p: p[0])
    L = sorted([p for p in h if p[0] < bot[0] and not (p == top).all()], key=lambda p: p[1])[:2]; R = sorted([p for p in h if p[0] > bot[0] and not (p == top).all()], key=lambda p: p[1])[:2]
    q = [top, L[0], (np.nan, np.nan), R[0], L[1], bot, R[1]]
    cam, e = solve(q, (im.shape[1], im.shape[0])); print(cam.round(3).tolist(), e.round(1))
    row = np.concatenate([np.pad(flat(im, cam, f), ((0, 0), (0, 8), (0, 0)), constant_values=1) for f in FACES], 1)
    save(f'{OUT}/flat_{k}.png', row); json.dump({'cam': cam.tolist()}, open(f'{OUT}/cam_{k}.json', 'w'))
