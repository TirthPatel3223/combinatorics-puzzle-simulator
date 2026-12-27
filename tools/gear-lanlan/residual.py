"""Where model and photo differ: red = sticker only in the model, blue = sticker only in the photo. python residual.py state.json out.png photo.."""
import fit
from fit import *  # noqa
fit.WORK = int(os.environ.get('WORK', 760)); S = json.load(open(os.path.join(OUT, sys.argv[1]))); tiles = []
for n in sys.argv[3:]:
    sp = load_play(S['spin'].get(n, {})); sh = PHOTOS[n][0]; K = S.get('KS', {}).get(sh) or S['K']; cam = S['cams'][n]
    crop, al, wt, _ = setup(n, S['cols'][n], 1); m = np.minimum(draw(cam, solid(n, sp, K, S['SH'], S['RI'], visible(cam, Shell(sh, S['SH'][sh]), .06)), crop), 1)
    g = crop[0].mean(2) * .35 + 40; im = np.stack([g, g, g], 2); d = m - al * wt
    im += np.maximum(d, 0)[..., None] * np.array([0, 0, 190]) + np.maximum(-d, 0)[..., None] * np.array([190, 60, 0]) + np.minimum(m, al)[..., None] * np.array([40, 70, 40])
    q = np.full((fit.WORK, fit.WORK, 3), 255, np.uint8); q[:im.shape[0], :im.shape[1]] = im.clip(0, 255).astype(np.uint8); tiles.append(q)
c = int(np.ceil(len(tiles) ** .5)); tiles += [tiles[0] * 0 + 255] * (-len(tiles) % c)
cv2.imwrite(os.path.join(OUT, sys.argv[2]), np.vstack([np.hstack(tiles[i:i + c]) for i in range(0, len(tiles), c)]))
