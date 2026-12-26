"""Pictures of meshes written by export.gen.ts.  python tools/gridmods/render.py <out.png> <tile> <cols> <id[.name][@view|@az,el]> ..."""
import sys, json, numpy as np, cv2, numba
@numba.njit(cache=True)
def raster(p, lab, H, W):
    out = np.full((H, W), -1, np.int32); z = np.full((H, W), -1e9)
    for t in range(len(lab)):
        x0, y0, z0 = p[3 * t]; x1, y1, z1 = p[3 * t + 1]; x2, y2, z2 = p[3 * t + 2]; a = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if a >= -1e-9: continue
        for y in range(max(0, int(np.ceil(min(y0, y1, y2)))), min(H - 1, int(np.floor(max(y0, y1, y2)))) + 1):
            for x in range(max(0, int(np.ceil(min(x0, x1, x2)))), min(W - 1, int(np.floor(max(x0, x1, x2)))) + 1):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / a; v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / a
                if u < -1e-9 or v < -1e-9 or u + v > 1 + 1e-9: continue
                d = z0 + u * (z1 - z0) + v * (z2 - z0)
                if d > z[y, x]: z[y, x] = d; out[y, x] = t
    return out
class Mesh:
    def __init__(s, id, name='right'):
        raw = open(f'fit-out/gridmods/mesh/{id}.{name}.bin', 'rb').read(); n = int(np.frombuffer(raw[:4], np.uint32)[0]); s.P = np.frombuffer(raw[4:4 + 36 * n], np.float32).reshape(-1, 3).astype(float); t = np.frombuffer(raw[4 + 36 * n:], np.uint16).reshape(-1, 3).astype(np.int32); s.piece, s.lab, s.face = t[:, 0], t[:, 1], t[:, 2]; s.info = json.load(open(f'fit-out/gridmods/mesh/{id}.{name}.json'))
        if s.info.get('core'):   # what shows through the gaps
            r, m = s.info['core']['r'], 40; a = np.linspace(0, np.pi, m // 2 + 1); b = np.linspace(0, 2 * np.pi, m + 1); q = np.stack([np.outer(np.sin(a), np.sin(b)), np.outer(np.cos(a), np.ones_like(b)), np.outer(np.sin(a), np.cos(b))], -1) * r; T = np.concatenate([np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:]], 2).reshape(-1, 3), np.stack([q[:-1, :-1], q[1:, 1:], q[:-1, 1:]], 2).reshape(-1, 3)]); s.P = np.vstack([s.P, T]); k = len(T) // 3; s.piece = np.r_[s.piece, np.full(k, 999)]; s.lab = np.r_[s.lab, np.zeros(k, int)]; s.face = np.r_[s.face, np.zeros(k, int)]
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], float)
def shot(m, dir, up, S):
    D = 6.5; mid = np.array(m.info['middle']); z = np.array(dir) / np.linalg.norm(dir); x = np.cross(up, z); x /= np.linalg.norm(x); y = np.cross(z, x); Q = (m.P - mid) / m.info['radius'] @ np.stack([x, y, z], 1); w = D / (D - Q[:, 2]); p = np.stack([S / 2 + Q[:, 0] * w * S * .47, S / 2 - Q[:, 1] * w * S * .47, w], 1); t = raster(p, m.lab, S, S); T = Q.reshape(-1, 3, 3); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    pal = np.stack([rgb((m.info.get('core') or {'color': '#000000'})['color']), rgb(m.info['plastic'])] + [rgb(c) for c in m.info['colors']]); li = .55 + .45 * np.clip(n @ np.array([.35, .6, .72]), 0, 1); im = np.full((S, S, 3), 255.); k = t >= 0; im[k] = np.clip(pal[m.lab[t[k]]] * li[t[k], None] + 12 * np.clip(n[t[k], 2:], 0, 1), 0, 255); return im.astype(np.uint8)
if __name__ == '__main__':
    out, tile, cols, *what = sys.argv[1:]; tile, cols = int(tile), int(cols); S = np.full(((len(what) + cols - 1) // cols * tile, cols * tile, 3), 255, np.uint8)
    for i, w in enumerate(what):
        id, _, v = w.partition('@'); id, _, name = id.partition('.'); m = Mesh(id, name or 'right'); v = v or 'corner'
        if ',' in v: a, e = [np.radians(float(x)) for x in v.split(',')]; d, up = [np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], [0, 1, 0]
        else: d, up = m.info['views'][v]['dir'], m.info['views'][v]['up']
        im = shot(m, d, up, tile * 2); im = cv2.resize(im, (tile, tile), interpolation=cv2.INTER_AREA); cv2.putText(im, w, (4, tile - 5), 0, .4, (0, 0, 255), 1); y, x = i // cols * tile, i % cols * tile; S[y:y + tile, x:x + tile] = im
    cv2.imwrite(out, S)
