"""ZePuzzles J2 Triangular Prism: thickness and side cut from two photos. Inradius of the triangle = 1, y along the prism."""
import json, numpy as np
from PIL import Image
from posefit import fit
A = 'dev-assets/prisms13/'; C = 'cubein/zepuzzles-j2-triangular-prism-cube-%d.jpg'
def m(s): return [(tuple(i.split()[0].split(',')), float(i.split()[1]), float(i.split()[2])) for i in s.replace('\n', ';').split(';') if i.strip()]
MARKS = {C % 2: m("""T,L,R 388 200;T,L,F 113 697;T,F,R 722 640;T,cL,cR 407 415;T,cF,cL 313 574;T,cF,cR 509 554;T,L,cR 320 318;T,R,cL 476 309;T,L,cF 174 591;T,R,cF 655 545;T,F,cL 260 687;T,F,cR 578 650
L,R,y0 380 130;B,L,R 367 59;L,y0,cR 307 248;R,y0,cL 467 240;R,y0,cF 644 464;L,y0,cF 172 504"""),
 C % 7: m("""T,F,L 77 170;T,F,R 608 573;T,R,L 714 28;T,cF,cL 346 209;T,cF,cR 506 320;T,cL,cR 551 160;T,F,cL 196 248;T,F,cR 465 456;T,L,cF 239 137;T,L,cR 573 62;T,R,cF 648 421;T,R,cL 699 132
F,y0,cL 211 369;F,y0,cR 467 585;F,R,y0 602 678;B,F,R 595 770;B,F,cL 225 484;B,F,cR 467 675;B,F,L 135 412;F,L,y0 110 303""")}
U = np.array([0, 1., 0]); N = {k: np.array([np.sin(t), 0, np.cos(t)]) for k, t in zip('FRL', np.radians([0, 120, 240]))}
def surf(p):
    S = {'T': ('p', U, p[0]), 'B': ('p', -U, p[0]), 'y0': ('p', U, 0.)}
    for k, n in N.items(): S[k] = ('p', n, 1.); S['c' + k] = ('p', n, p[1])
    return S
if __name__ == '__main__':
    p, cams, sd = fit(surf, [.7, .3], {f: dict(size=Image.open(A + f).size, marks=k) for f, k in MARKS.items()}, starts=20)
    json.dump(dict(params=p.tolist(), cams=cams), open('fit-out/prisms/j2.json', 'w'), indent=1)
