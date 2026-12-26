"""The outline of the pointers: half its width at each height, averaged over the solved dials of a photo."""
import sys; sys.path.insert(0, 'tools/clocks')
from fit import *
def run(name, k, isred):
    r = fit(name, PHOTOS[name][k]); T = 300; w = .5; s = T / 2 / w; A = []
    for p in L[name]['dials']:
        M = r['H'] @ np.array([[1 / s, 0, p[0] - w], [0, -1 / s, p[1] + w], [0, 0, 1.]])
        A.append(cv2.warpPerspective(r['im'].astype(np.uint8), M, (T, T), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_CUBIC).astype(float))
    f = np.median(A, axis=0); m = isred(f)
    yy, xx = np.mgrid[0:T, 0:T]; X, Y = xx / s - w, w - yy / s
    ok = m & (np.hypot(X, Y) < .33)
    print(name, [(round(y, 3), round(ok[int((w - y) * s)].sum() / s / 2, 3), round(float(X[int((w - y) * s)][ok[int((w - y) * s)]].mean()), 3) if ok[int((w - y) * s)].any() else 0) for y in np.arange(.34, -.2, -.02)])
    Image.fromarray(f.astype(np.uint8)).save(f'fit-out/clocks/dial-{name}.png')
red = lambda f: (f[..., 0] - np.maximum(f[..., 1], f[..., 2])) > 20
for n in ('cube4you-5x5-clock-plus', 'cube4you-hexagram-22-clock', 'cube4you-5x5-uni-wheel-clock', 'cube4you-triangle-10-clock', 'cube4you-6x6-uni-wheel-clock'): run(n, 0, red)
for n, k in (('qiyi-magnetic-clock', 1), ('qiyi-triangle-clock', 0)): run(n, k, lambda f: f[..., 0] < 130)
