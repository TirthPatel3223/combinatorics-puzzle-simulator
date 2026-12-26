"""Draw and count the pieces of one face for a cut depth c (inradius 1). usage: arrangement.py out.png c1 c2 ..."""
import sys, numpy as np
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union, polygonize
from PIL import Image, ImageDraw
R = 0.7639320; r = R*np.cos(np.pi/5)
V = [np.array([R*np.sin(2*np.pi*k/5+np.pi/5), R*np.cos(2*np.pi*k/5+np.pi/5)]) for k in range(5)]  # edge on top
face = Polygon(V)
def cells(c):
    a = c*1.1180340
    lines = [face.exterior]
    for i in range(5):
        u = np.array([np.sin(2*np.pi*i/5), np.cos(2*np.pi*i/5)]); t = np.array([u[1], -u[0]])
        for d in (-0.5+a, -0.5-a):
            lines.append(LineString([u*d - t*2, u*d + t*2]))
    U = unary_union(lines)
    return [p for p in polygonize(U) if face.buffer(1e-6).contains(p)]
if __name__ == '__main__':
    out, cs = sys.argv[1], [float(x) for x in sys.argv[2:]]
    W = Image.new('RGB', (500*len(cs), 520), 'white'); d = ImageDraw.Draw(W)
    for j, c in enumerate(cs):
        ps = cells(c)
        for p in ps:
            d.polygon([(500*j+250+300*x, 260-300*y) for x, y in p.exterior.coords], outline='black', fill=(200,60,60), width=4)
        from collections import Counter
        keys = Counter((len(p.simplify(1e-6).exterior.coords)-1, round(np.hypot(*p.centroid.coords[0]), 3), round(p.area, 4)) for p in ps)
        print(c, len(ps), sorted(keys.items(), key=lambda kv: kv[0][1]))
        d.text((500*j+10, 500), f'c={c} n={len(ps)}', fill='black')
    W.save(out)
