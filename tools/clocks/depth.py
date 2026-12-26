"""How thick is the body? The dials give the camera; the outline of the back is drawn for several depths over the photo."""
import sys; sys.path.insert(0, 'tools/clocks')
from fit import *
from PIL import ImageDraw
def camera(H, size):
    """Focal length and pose from a homography, with the principal point in the middle of the picture."""
    C = np.array([[1, 0, -size[0] / 2], [0, 1, -size[1] / 2], [0, 0, 1.]]) @ H
    a, b = C[:, 0], C[:, 1]
    f2 = [-(a[0] * b[0] + a[1] * b[1]) / (a[2] * b[2]), (b[0]**2 + b[1]**2 - a[0]**2 - a[1]**2) / (a[2]**2 - b[2]**2)]
    # Least squares over both conditions, linear in 1/f2.
    A = np.array([a[0] * b[0] + a[1] * b[1], a[0]**2 + a[1]**2 - b[0]**2 - b[1]**2]); B = -np.array([a[2] * b[2], a[2]**2 - b[2]**2])
    w = (A @ B) / (A @ A); f = np.sqrt(1 / w) if w > 0 else 1e5
    K = np.diag([f, f, 1.]); R = np.linalg.inv(K) @ C; n = np.sqrt(np.linalg.norm(R[:, 0]) * np.linalg.norm(R[:, 1])); R = R / n
    r3 = np.cross(R[:, 0], R[:, 1])
    if r3 @ R[:, 2] > 0: r3 = -r3   # towards the camera
    return f, lambda p: (lambda q: q[:, :2] / q[:, 2:] + np.array(size) / 2)((np.c_[p[:, :2], np.ones(len(p))] @ R.T + np.outer(p[:, 2], r3)) @ K.T)
def show(name, f, seedH, disc, depths, out, pitch=100):
    im0 = Image.open(f).convert('RGB'); im = np.array(im0).astype(float); H = seedH; D = np.array(L[name]['dials'])
    for _ in range(6):
        got, *_ = find(im, H, D); ok = [i for i, g in enumerate(got) if g and g[2] > .15]
        H, keep = cv2.findHomography(D[ok].astype(np.float32), np.array([got[i][:2] for i in ok], np.float32), cv2.RANSAC, 4)
    foc, P = camera(H, im0.size); print(name, 'inliers', keep.sum(), 'focal', round(foc), 'of', im0.size)
    big = im0.resize((1400, int(1400 * im0.height / im0.width))); z = 1400 / im0.width; d = ImageDraw.Draw(big)
    t = np.linspace(0, 2 * np.pi, 300); c = np.c_[disc * np.sin(t), disc * np.cos(t)]
    for h, col in zip([0] + depths, ['white', 'red', 'yellow', 'lime', 'magenta', 'orange']): d.line([tuple(q * z) for q in P(np.c_[c, np.full(300, -h)])], fill=col, width=2)
    big.save(out)
if __name__ == '__main__':
    A = 'dev-assets/clocks/'
    f = lambda x, y: ((x - 1288) / .976 / .53, (y - 874) / .976 / .53)
    hexc = sorted([d for d in L['cube4you-hexagram-19-clock']['dials'] if abs(np.hypot(*d) - 2) < .01], key=lambda d: np.arctan2(d[0], d[1]) % 6.28)
    px = [f(1532, 945), f(1643, 1025), f(1613, 1147), f(1456, 1188), f(1342, 1091), f(1389, 976)]
    H = cv2.findHomography(np.array(hexc), np.array(px))[0]
    show('cube4you-hexagram-19-clock', A + 'cubein/cube4you-unicycle-19-magnetic-clock-4.img', H, 2.455, [.7, .85, 1.0, 1.15], 'fit-out/clocks/depth1.png')
    for n, k, disc in (('qiyi-magnetic-clock', 1, 1.8), ('qiyi-pentagram-clock', 0, 2.03)):
        p = PHOTOS[n][k]; show(n, p[0], fit(n, p)['H'], disc, [.8, 1.0, 1.2, 1.4], f'fit-out/clocks/depth-{n}.png')
