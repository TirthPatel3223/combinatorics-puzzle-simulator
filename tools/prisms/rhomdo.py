"""Rhomdo Plus: camera and cut depth from two photos. Faces 0-5 trapezoids at azimuth 60k, 6-8 upper rhombi, 9-11 lower ones; cN = the cut of face N."""
import json, sys, numpy as np
from PIL import Image
from posefit import fit
from rhomdoface import N
A = 'dev-assets/prisms13/'
def m(s): return [(tuple(i.split()[0].split(',')), float(i.split()[1]), float(i.split()[2])) for i in s.replace('\n', ';').split(';') if i.strip()]
C = 'cubein/mf8-rhomdo-plus-dode-trapezo-rhombus-puzzle-%d.jpg'
MARKS = {C % 1: m("""0,1,6 291 241;0,1,9 523 240;0,5,6 189 548;0,5,9 624 548;0,c1,c6 370 340;0,c1,c9 446 340;0,c5,c6 321 455;0,c5,c9 491 455;0,6,c5 220 455;0,6,c1 257 342;0,9,c1 554 341;0,9,c5 597 455
0,5,c6 290 548;0,5,c9 522 548;5,c0,c8 330 605;5,c0,c11 486 605;5,c4,c8 364 660;5,c4,c11 446 660;5,4,8 300 706;5,4,11 518 706;1,c0,c6 357 195;1,c0,c9 449 195;1,c2,c6 326 149;1,c2,c9 484 149;1,2,6 187 113;1,2,9 600 113"""),
 C % 3: m("""6,c7,c8 432 443;6,c8,c0 322 518;6,c0,c1 425 588;6,c7,c1 527 508;6,8,c7 347 387;6,8,c0 234 459;6,7,c8 529 384;6,7,c1 618 446;6,0,c8 235 578;6,0,c1 341 640;6,1,c0 522 630;6,1,c7 618 571;6,7,8 435 322;6,0,1 435 700
8,c7,c6 325 302;8,c7,c4 311 206;8,c5,c4 217 270;8,c5,c6 228 383;8,7,c6 427 230;8,7,c4 420 133;7,c8,c3 487 195;7,c8,c6 502 293;7,c2,c3 590 262;7,c2,c6 607 354""")}
def surf(p):
    S = {str(i): ('p', n, 1.) for i, n in enumerate(N)}
    for i, n in enumerate(N): S[f'c{i}'] = ('p', n, p[0 if i < 6 else 1])
    return S
if __name__ == '__main__':
    ph = {f: dict(size=Image.open(A + f).size, marks=k) for f, k in MARKS.items()}
    p, cams, sd = fit(surf, [.68, .68], ph, starts=16)
    json.dump(dict(params=p.tolist(), cams=cams), open('fit-out/prisms/rhomdo.json', 'w'), indent=1)
