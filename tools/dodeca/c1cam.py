"""From the cameras of c1fit.py to entries of layover.json for the Megaminx Ball C1.
  python tools/dodeca/c1cam.py          prints, for every fitted photo, the moves that bring the app's model to what it shows,
                                        and writes the entries c1-<photo> into layover.json
Which neighbour of the hexagon is which is read off the colours: of the five ways round the best match with the app's colours."""
import json, os, re, numpy as np, cv2
from scipy.spatial.transform import Rotation
import c1fit as f
G = (1 + 5 ** .5) / 2; D = f.D
az = lambda a, up: np.array([np.sin(a) * np.sin(f.T), up * np.cos(f.T), np.cos(a) * np.sin(f.T)])   # F faces +z, U is +y
APP = {'U': np.array([0, 1., 0]), 'D': np.array([0, -1., 0]), **{n: az(72 * i * D, 1) for i, n in enumerate(['F', 'R', 'BR', 'BL', 'L'])}, **{n: az((36 + 72 * i) * D, -1) for i, n in enumerate(['DR', 'DBR', 'B', 'DBL', 'DL'])}}
RING = {'U': (['F', 'R', 'BR', 'BL', 'L'], 'F'), 'D': (['DR', 'DBR', 'B', 'DBL', 'DL'], 'DR')}
src = open('src/dodeca/hexball.ts', encoding='utf8').read(); HUES = [(a.split(), int(b, 16)) for a, b in re.findall(r"\['([A-Z ]+)', 0x([0-9a-f]{6})\]", src)]
lab = lambda rgb: cv2.cvtColor(np.array([[[rgb & 255, rgb >> 8 & 255, rgb >> 16]]], np.float32) / 255, cv2.COLOR_BGR2LAB)[0, 0]
SPOTS = []
for i, (names, hue) in enumerate(HUES):
    a, b, c = (APP[n] for n in names); SPOTS += [(a + b + c, hue), (5 * a + b + c, hue), (a + 5 * b + c, hue), (a + b + 5 * c, hue)]
frame = lambda n, m: np.stack([n, (m - n * (n @ m)) / np.linalg.norm(m - n * (n @ m)), np.cross(n, m) / np.linalg.norm(np.cross(n, m))], 1)
if __name__ == '__main__':
    use = json.load(open('tools/dodeca/layover.json')); jobs = []
    for key in f.PHOTOS:
        p = f'{f.OUT}{key}.json'
        if not os.path.exists(p): continue
        j = json.load(open(p)); z = np.array(j['z']); R = Rotation.from_rotvec(z[:3]).as_matrix(); im, _ = f.photo(key, 640); L = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); h = 'D' if key in ('br1', 'br4', 'mk1', 'mk2') else 'U'; got = []
        for face in RING[h][0]:
            M = frame(APP[h], APP[face]) @ frame(f.H[0], f.PENT[0]).T; Q = R @ M.T; e = []   # Q: app to camera
            for v, hue in SPOTS:
                v = v / np.linalg.norm(v); q = z.copy(); q[:3] = Rotation.from_matrix(Q).as_rotvec(); (x, y), depth = f.pixel(q, v)
                if j['turn'] and np.arccos(np.clip((M.T @ v) @ f.PENT[j['turn'][0]], -1, 1)) < z[8] + .05: continue
                if depth > .35: e.append(min(np.linalg.norm(np.median(L[int(y * 640) - 5:int(y * 640) + 6, int(x * 640) - 5:int(x * 640) + 6].reshape(-1, 3), 0) - lab(hue)), 60))
            got.append((np.mean(e), face, M, Q, len(e)))
        got.sort(key=lambda g: g[0]); e, face, M, Q, n = got[0]
        axis = M @ f.sph(np.array(f.T), np.array(z[7])); u, v, w = frame(APP[h], APP[RING[h][1]]).T; a = np.arctan2(axis @ w, axis @ v) / D % 60; k = round(a / 12) % 5; moves = [f'{h}-{k if k > 1 else ""}'] if k else []
        if j['turn']: t = M @ f.PENT[j['turn'][0]]; moves.append(max(APP, key=lambda x: APP[x] @ t) + ("'" if j['turn'][1] > 0 else ''))
        x, y, zz, ww = Rotation.from_matrix(Q).as_quat(); p = np.clip(abs(z[6]), .02, .45); cam = [ww, x, y, zz, 2 * z[3] - 1, 2 * z[4] - 1, float(np.log(2 * z[5] * np.sqrt(1 - p * p))), p, 0, 0]
        use['c1-' + key] = dict(puzzle='c1-' + key, photo='photos/' + f.PHOTOS[key][0], **{'from': 'megaminx-balls'}, cam=[round(float(c), 5) for c in cam]); jobs.append((key, ' '.join(moves)))
        print(f"{key}: loss {j['loss']:.3f} colours off by {e:.1f} over {n} spots, next best {got[1][0]:.1f}; pentagon 0 is {face}; hexagon {a:.1f} deg on, off a stop by {abs((a + 6) % 12 - 6):.1f}; moves '{' '.join(moves)}'")
    json.dump(use, open('tools/dodeca/layover.json', 'w'), indent=1); open(f.OUT + 'moves.txt', 'w').write('\n'.join(f'{k}|{m}' for k, m in jobs) + '\n')
