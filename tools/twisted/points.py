"""python tools/twisted/points.py ghost   sizes and cameras together from points marked in the photos: corners of the body and crossings of its cuts.
Where a sticker's edge lies off its place by more than its border, edgefit.py catches the wrong line; marks do not. Writes crazy-ghost.json."""
from fit_crazy import *
def ray(cam, q, size):
    """Eye and direction, in the body, of what is seen at a pixel."""
    R = cv2.Rodrigues(np.asarray(cam[:3], float))[0]; f = math.exp(cam[6]) * max(size); T = np.array([cam[3], cam[4], -math.exp(cam[5])]); d = np.array([(q[0] - size[0] / 2) / f, (size[1] / 2 - q[1]) / f, -1.]); return -T @ R, d @ R
def ghost():
    P = [Photo(k, marks=m) for k, m in GHOST.items()]; ix = {p.name: i for i, p in enumerate(P)}; s = start(P); t0 = np.r_[s[:7], s[7], 1, 1]
    def res(x, full=False):
        t = x[:10]; X, Y, Z, X2, Z2 = frames(np.r_[t[:7], 0, t[7]]); q, c = t[3:6], t[6]; h = np.array([1, t[8], t[9]]); cam = x[10:38].reshape(-1, 7); mid = x[38:].reshape(-1, 2); out = {}
        px = lambda k, p: project(cam[ix[k]], p, P[ix[k]].size) + 100 * mid[ix[k]]
        for p in P: out[p.name + ' corners'] = (px(p.name, np.array([m[1] for m in GHOST[p.name]]) * h) - [m[0] for m in GHOST[p.name]]).ravel()
        def side(k, m, a, sg): e, d = ray(cam[ix[k]], m - 100 * mid[ix[k]], P[ix[k]].size); return e + d * (sg * h[a] - e[a]) / d[a]
        for k, (sg, L) in CROSS.items():
            p = [q + i * c * X + j * c * Z for _, i, j in L]; p = np.array([r + Y * (sg * h[1] - r[1]) / Y[1] for r in p]); out[k + ' crossings'] = (px(k, p) - [m[0] for m in L]).ravel()
        u = 180.   # about so many pixels to the unit
        out['middle layer'] = np.array([u * Y @ (side(k, m, a, sg) - q) for k, L in MID.items() for m, a, sg in L])
        out['ring'] = np.array([u * min((ax @ (side('g332/cubein-10.jpg', m, 1, -1) - q) - sg * c for sg in (1, -1)), key=abs) for ax, l in ((X2, RING[0]), (X2, RING[1]), (Z2, RING[2]), (Z2, RING[3])) for m in l])
        out['picture middles'] = 3 * mid.ravel() * [1, 1, 1, 1, 8, 8, 8, 8]   # the shop's white pictures are straightened: their middle is not where the lens looked
        return out if full else np.concatenate(list(out.values()))
    b = least_squares(res, np.r_[t0, np.concatenate([p.cam for p in P]), np.zeros(8)], loss='soft_l1', f_scale=3, x_scale='jac'); t = b.x[:10]
    for k, e in res(b.x, True).items(): print(k, np.abs(e).round(1))
    print('tilt', t[:3].round(4), 'middle', t[3:6].round(4), 'cut', t[6].round(4), 'askew', np.degrees(t[7]).round(2), 'half sizes', t[8:].round(4))
    for p, c in zip(P, b.x[10:38].reshape(-1, 7)): p.cam = c
    
    for p, m in zip(P, b.x[38:].reshape(-1, 2) * 100):   # a copy with its lens in the middle
        w, h = p.size; a, c = (int(round(2 * abs(v))) for v in m); im = Image.new('RGB', (w + a, h + c), p.im.getpixel((2, 2))); im.paste(p.im, (a if m[0] < 0 else 0, c if m[1] < 0 else 0)); print(p.name, 'lens off the middle by', m.round(1))
        if a + c > 8: p.name = p.name[:-4] + '-lens.jpg'; im.save(PH + p.name, quality=95); p.cam[6] += math.log(max(p.size) / max(im.size)); p.im, p.size = im, im.size
    T = np.r_[t[:7], .575, t[7], .0353, .037, .042, t[8:]]; draw(P, model(T), 'crazy-ghost.jpg', 800); json.dump({'t': T.tolist(), 'cams': {p.name: [p.cam.tolist(), p.turn.tolist()] for p in P}}, open(OUT + 'crazy-ghost.json', 'w'))
if __name__ == '__main__': ghost()
