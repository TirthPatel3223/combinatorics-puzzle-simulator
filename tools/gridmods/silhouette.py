"""Outline and grooves of a cube in one colour, each by itself:  python tools/gridmods/silhouette.py <puzzle or photo key> ... [--fit] [--save] [--which wrong]
layover.py calls every pixel under a painted model its colour, so its Dice misses a model that is too large. Here the photo's
outline is found without the model, or taken from corners marked by hand ("outline" in layover.json). `seam`: how far (in % of the picture) the photo's groove lines lie from the model's; --fit
moves the camera until both agree best, --save writes it to layover.json."""
import sys, json
from layover import *
from concurrent.futures import ProcessPoolExecutor
def body(L):
    """The puzzle: dark or coloured on a light ground, or a warm white on a cold one."""
    bg = np.median(np.concatenate([L[:4].reshape(-1, 3), L[:, :4].reshape(-1, 3)]), 0); d = G(L[..., 1:], 2) - bg[1:]; dark = L[..., 0] < bg[0] - 25; warm = d[..., 1] > max(4, .55 * np.percentile(d[..., 1], 90)); a = (dark | warm | (np.linalg.norm(d, axis=-1) > 14)).astype(np.uint8)
    a = cv2.morphologyEx(cv2.morphologyEx(a, cv2.MORPH_CLOSE, np.ones((15, 15))), cv2.MORPH_OPEN, np.ones((9, 9))); n, lab, st, _ = cv2.connectedComponentsWithStats(a); a = cv2.copyMakeBorder((lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8), 60, 60, 60, 60, cv2.BORDER_CONSTANT); return cv2.morphologyEx(a, cv2.MORPH_CLOSE, np.ones((25, 25)))[60:-60, 60:-60] > 0
def bright(L, hull=False):
    """The puzzle by its strong colours alone, where a shadow or a logo lies beside it; small pale parts inside it are filled in."""
    a = (np.linalg.norm(G(L[..., 1:], 1), axis=-1) > 24).astype(np.uint8); a = cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((3, 3))); n, lab, st, _ = cv2.connectedComponentsWithStats(a); a = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8); c, _ = cv2.findContours(a, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); return cv2.fillPoly(np.zeros_like(a), [cv2.convexHull(np.vstack(c))] if hull else c, 1) > 0
def paper(L):
    """A pale puzzle on a page that is white throughout: everything that is not exactly paper."""
    a = ((L[..., 0] < 98.2) | (np.linalg.norm(L[..., 1:], axis=-1) > 1.6)).astype(np.uint8); a = cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((3, 3))); n, lab, st, _ = cv2.connectedComponentsWithStats(a); c, _ = cv2.findContours((lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); return cv2.fillPoly(np.zeros_like(a), c, 1) > 0
def one(a):
    k, fit, which = a; u = USE[k]; m = Mesh(u['puzzle'], which if which[0] == 't' else file_of(u, which)); im, _ = raw(k); v = View(m, '', im.shape[:2]); S = 400
    L = cv2.cvtColor(cv2.resize(im, None, fx=S / max(im.shape[:2]), fy=S / max(im.shape[:2]), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, cv2.COLOR_BGR2LAB); A = (paper(L) if u.get('bright') == 'paper' else bright(L, u['bright'] == 'hull') if u.get('bright') else body(L)) if 'outline' not in u else cv2.fillPoly(np.zeros(L.shape[:2], np.uint8), [np.round(np.array(u['outline']) * S / max(im.shape[:2])).astype(np.int32)], 1) > 0; H = hat(L[..., 0]); H = np.minimum(H / max(4, np.percentile(H[A], 96)), 1.5) * er(A, 7)
    def see(c): r, own = v.see(c, S); return r[:A.shape[0], :A.shape[1]] > 0, own[:A.shape[0], :A.shape[1]]
    def pad(x): return cv2.copyMakeBorder(x.astype(np.uint8), 0, A.shape[0] - x.shape[0], 0, A.shape[1] - x.shape[1], cv2.BORDER_CONSTANT) > 0
    def dice(r): r = pad(r); return 2 * (A & r).sum() / (A.sum() + r.sum())
    c = np.array(u['cam'], float); v.aim(c); f = 0
    if fit:
        FA = G(A, 1.3); area = float(np.count_nonzero(A)); st = np.array([.012, .012, .012, .01, .01, .05, .012])
        def loss(d): r, own = see(near(c, d)); s = G(pad(seams(own)), 1.3) * 3; return 6 * np.abs(G(pad(r), 1.3) - FA).sum() / area - (s * H).sum() / np.sqrt((s * s).sum() * (H * H).sum() + 1) + 2 * max(0, abs(d[5]) - .5)
        for z in (.5, .3): f, d = nm(loss, np.zeros(7), st * z, 120); c = near(c, d); v.aim(c)
    r, own = see(c); g = (H > np.percentile(H[er(A, 15)], 95)) & er(A, 15); far = cv2.distanceTransform((~pad(seams(own))).astype(np.uint8), cv2.DIST_L2, 5)[g]
    p = np.clip(cv2.cvtColor(L, cv2.COLOR_LAB2BGR) * 255, 0, 255).astype(np.uint8); e = cv2.morphologyEx(pad(r).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0; q = p.copy(); q[e | pad(seams(own))] = (255, 0, 255); q[cv2.morphologyEx(A.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0] = (0, 160, 0)
    return k, float(dice(r)), float(np.median(far)) / S * 100, [round(float(x), 5) for x in c], np.hstack([p, q]), float(f)
if __name__ == '__main__':
    a = sys.argv[1:]; which = a[a.index('--which') + 1] if '--which' in a else 'right'; keys = [k for k in USE if any(x in (k, USE[k]['puzzle']) for x in a)]
    with ProcessPoolExecutor(6) as ex:
        for k, d, s, c, pic, _ in ex.map(one, [(k, '--fit' in a, which) for k in keys]): print(k, which, 'outline', round(d, 3), 'seam', round(s, 2)); USE[k]['cam'] = c if which == 'right' else USE[k]['cam']; cv2.imwrite(f"fit-out/gridmods/layover/{USE[k]['puzzle']}/{k}.outline{'' if which == 'right' else '-' + which}.png", pic)
    if '--save' in a and which == 'right': open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in USE.items()) + '\n}\n')
