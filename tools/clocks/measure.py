"""Measures the outline, the ring of hour marks and the pins on the fitted photos, and saves each photo seen straight on."""
import os, sys; sys.path.insert(0, 'tools/clocks')
from fit import *
OUT = 'fit-out/clocks'; os.makedirs(OUT, exist_ok=True)
for name in sys.argv[1:] or PHOTOS:
    for k, ph in enumerate(PHOTOS[name]):
        if ph[1] is None or 'maze-4x4' in name: continue
        r = fit(name, ph); im = r['im'].astype(np.uint8); H = r['H']
        D = np.array(L[name]['dials']); far = np.hypot(*D.T).max() + .9
        S = 1100; s = S / 2 / far
        M = H @ np.array([[1 / s, 0, -far], [0, -1 / s, far], [0, 0, 1.]])
        flat = cv2.warpPerspective(im, M, (S, S), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_AREA, borderValue=(255, 255, 255))
        Image.fromarray(flat).save(f'{OUT}/{name}-flat{k}.png')
        # Outline: the biggest thing that is not background white.
        mask = (255 * 3 - flat.astype(int).sum(2) > 75).astype(np.uint8)
        c = max(cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype(float)
        p = np.c_[c[:, 0] / s - far, far - c[:, 1] / s]
        rad, ang = np.hypot(*p.T), np.degrees(np.arctan2(p[:, 0], p[:, 1])) % 360
        prof = [np.median(rad[(ang >= a) & (ang < a + 10)]) if ((ang >= a) & (ang < a + 10)).any() else np.nan for a in range(0, 360, 10)]
        # Hour marks: mean colour change against the plate by distance from a dial, over all dials.
        yy, xx = np.mgrid[0:S, 0:S]; X, Y = xx / s - far, far - yy / s
        d = np.min(np.hypot(X[..., None] - D[:, 0], Y[..., None] - D[:, 1]), axis=2)
        f = flat.astype(float); yellow = np.minimum(f[..., 0], f[..., 1]) - f[..., 2]
        rr = np.arange(.36, .52, .01); yl = [np.percentile(yellow[(d >= a) & (d < a + .01)], 97) for a in rr]
        print(f"{name} {k} err {r['err'].mean():.4f} dialR {np.median(r['r']):.3f} ring {rr[int(np.argmax(yl))] + .005:.3f} yellow {max(yl):.0f}")
        print('   outline', ' '.join(f'{v:.2f}' for v in prof))
        far_d = np.hypot(*D.T); tips = D[far_d > far_d.max() - .02]; disc = np.percentile(rad, 30)
        out = []
        for t in tips:
            q = np.hypot(*(p - t).T); on = (q < .62) & (rad > disc + .04)
            out.append(f'{np.degrees(np.arctan2(*t)) % 360:.0f}:{np.median(q[on]):.3f}' if on.sum() > 8 else f'{np.degrees(np.arctan2(*t)) % 360:.0f}:-')
        print(f'   disc {disc:.3f} lobes', ' '.join(out))
