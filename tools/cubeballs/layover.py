"""Lays the app's FINAL meshes over the photos, each under the camera ball.py fitted to that photo's grooves (or 24 turns of it: the one whose
colours agree). The model itself is never fitted. Meshes: npx vite-node tools/assorted/export.gen.ts <ids>, and the wrong one, every cut
0.05 out: ... <ids> wrong '{"swell":0.05}'. python tools/cubeballs/layover.py 76-1 76-3 ...
Writes fit-out/cubeballs/lay-<photo>.png (photo, model, the model's outlines on the photo) and layover.json. Dice against the photo for
the stickers of every kind of part, and the share of the coloured outside whose colour agrees."""
import sys; sys.path.insert(0, 'tools/cubeballs')
from ball import *
from colors import G
IDS = {'76': 'verypuzzle-stingray', '77': 'verypuzzle-cord', '78': 'verypuzzle-crazy-chopper', '79': 'verypuzzle-crazy-chopper-f1'}
def mesh(id, name):
    raw = open(f'fit-out/gridmods/mesh/{id}.{name}.bin', 'rb').read(); n = int(np.frombuffer(raw, np.uint32, 1)[0]); P = np.frombuffer(raw, np.float32, 9 * n, 4).reshape(n, 3, 3).astype(float); T = np.frombuffer(raw, np.uint16, 3 * n, 4 + 36 * n).reshape(n, 3)
    info = json.load(open(f'fit-out/gridmods/mesh/{id}.{name}.json')); return P, T[:, 0].astype(int), T[:, 1].astype(int) - 2, info
def draw(P, piece, color, info, R, cam, W, H, s):
    """The outside, stickers over plastic and marks over stickers: colour index + 1, and the piece, at every pixel."""
    D = cam[3]; o = np.array([-cam[4] * D, -cam[5] * D, D]); top = (color >= 0) & (np.linalg.norm(P, axis=2).min(1) > 1.001); Q = P[top] @ R.T; c, k = color[top], piece[top]
    nor = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]); m = Q.mean(1); see = ((nor * (o - m)).sum(1) > 0) & (m @ o > 1); Q, c, k, m = Q[see], c[see], k[see], m[see]
    v = Q - o; t = -D / v[..., 2]; px = np.stack([(v[..., 0] * t - cam[4] * D) * cam[2] + cam[0], -(v[..., 1] * t - cam[5] * D) * cam[2] + cam[1]], -1) * s
    A, B = np.zeros((int(H * s), int(W * s)), np.int32), np.full((int(H * s), int(W * s)), -1, np.int32); black = info['colors'][-1] == info['plastic']; last = len(info['colors']) - 1
    for marks in (False, True):
        sel = (c == last) if black else np.zeros(len(c), bool)
        for q, a, b in zip(np.round(px[sel == marks] * 16).astype(np.int32), c[sel == marks], k[sel == marks]): cv2.fillConvexPoly(A, q, 0 if marks else int(a) + 1, 8, 4); cv2.fillConvexPoly(B, q, int(b), 8, 4)
    return A, B
def dice(a, b): return 2 * (a & b).sum() / max(1, a.sum() + b.sum())
def lay(key):
    s = 2; im = cv2.resize(load(key), None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC); H, W = im.shape[0] // s, im.shape[1] // s; r = json.load(open(f'{OUT}/{key}.json')); R, cam = np.array(r['R']), r['cam']; id = IDS[key[:2]]; D = cam[3]; o = np.array([-cam[4] * D, -cam[5] * D, D]); out = {}
    P, piece, color, info = mesh(id, 'right'); rgb = np.array([[0, 0, 0]] + [[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in info['colors']], float); lab = lambda x: cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_BGR2LAB).astype(float)
    yy, xx = np.mgrid[:H * s, :W * s] / s; d = np.stack([(xx - cam[0]) / cam[2], -(yy - cam[1]) / cam[2], np.zeros(xx.shape)], -1) - o; a, b, c = (d * d).sum(-1), 2 * d @ o, o @ o - 1; q = b * b - 4 * a * c; X = o + ((-b - np.sqrt(np.maximum(q, 0))) / (2 * a))[..., None] * d; disc = (q > 0) & ((X @ o - 1) / np.linalg.norm(o - X, axis=-1) > .3)
    sm = cv2.bilateralFilter(im, 7, 30, 5); sat = sm.max(2).astype(int) - sm.min(2); ph = disc & ((sm.max(2) > 78) & ((sat > 34) | (sm.max(2) > 130)))
    best = None
    for g in G:
        A, B = draw(P, piece, color, info, R @ g.T, cam, W, H, s / 4); I = lab(cv2.resize(im, A.shape[::-1], interpolation=cv2.INTER_AREA)); on = (A > 0) & (cv2.resize(disc.astype(np.uint8), A.shape[::-1]) > 0); e = np.linalg.norm((I - lab(rgb[A]))[on] * [.4, 1, 1], axis=1).mean()
        if best is None or e < best[0]: best = (e, g)
    g = best[1]; sheet = None
    # On CORD the grey and the silver foil and the glossy black plastic look the same: the parts of those two edges do not count.
    if key[:2] == '77': own = (X @ R @ g.T @ E.T).argmax(-1); disc = disc & ~np.isin(own, [i for i, e in enumerate(E) if e[1] > .1 and abs(e[0]) > .1])
    ph = ph & disc
    for name in ('right', 'wrong'):
        P, piece, color, info = mesh(id, name); A, B = draw(P, piece, color, info, R @ g.T, cam, W, H, s); on = (A > 0) & disc; out[name] = {'stickers': round(dice(on, ph), 3)}
        if name == 'right':
            both = on & ph; er = cv2.erode(both.astype(np.uint8), np.ones((5, 5))) > 0; e = np.linalg.norm((lab(sm) - lab(rgb[A]))[er] * [.3, 1, 1], axis=1); out['colour'] = round(float((e < 30).mean()), 3)
            sheet = np.hstack([im, np.where(disc[..., None], rgb[A], 255).astype(np.uint8), im.copy()]); cs, _ = cv2.findContours((on).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); cv2.drawContours(sheet[:, 2 * im.shape[1]:], cs, -1, (255, 0, 255), 1)
        # CORD: the edge that faces the camera, in bright foil; the dark colours beside it are hard to tell from the plastic.
        if key[:2] == '77': mid = own[H * s // 2 - 20:H * s // 2 + 20, W * s // 2 - 20:W * s // 2 + 20]; z = own == np.bincount(mid.ravel()).argmax(); out[name]['front edge'] = round(dice(on & z, ph & z), 3)
        # Every kind of part alone: near a sticker of that kind, what the photo has there.
        mid = {k: P[(piece == k) & (color >= 0)].mean(axis=(0, 1)) for k in np.unique(B[B >= 0])}; kinds = {k: tuple(np.sort(np.abs(v)).round(2)) for k, v in mid.items()}; fam = {}
        for k, t in kinds.items(): fam.setdefault(next((f for f in fam if np.abs(np.array(f) - t).max() < .035), t), []).append(k)
        for t, ks in sorted(fam.items(), key=lambda x: x[0][::-1]):
            m = np.isin(B, ks) & on; zone = cv2.dilate(m.astype(np.uint8), np.ones((9, 9))) > 0; other = cv2.dilate((on & ~m).astype(np.uint8), np.ones((3, 3))) > 0; z = zone & disc & ~other
            if m.sum() > 400: out[name]['/'.join(f'{x:.2f}' for x in t)] = round(dice(m & z, ph & z), 3)
    cv2.imwrite(f'{OUT}/lay-{key}.png', cv2.resize(sheet, None, fx=.7, fy=.7, interpolation=cv2.INTER_AREA)); return out
if __name__ == '__main__':
    path = f'{OUT}/layover.json'; all_ = json.load(open(path)) if os.path.exists(path) else {}
    for k in sys.argv[1:]: all_[k] = lay(k); print(k, all_[k]['right'], 'wrong', {a: b for a, b in all_[k]['wrong'].items() if a in ('stickers', 'front edge')}, 'colour', all_[k]['colour'], flush=True); json.dump(all_, open(path, 'w'), indent=1)
