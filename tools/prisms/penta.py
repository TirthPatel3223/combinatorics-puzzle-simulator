"""Pentahedra: marks on the photos and the fit of dome radii, height and layers. Inradius of the prism at half height = 1."""
import sys, json, numpy as np
from PIL import Image
from posefit import fit
A = 'dev-assets/prisms13/'
def m(s):
    out = []
    for line in s.strip().splitlines():
        n, x, y = line.split(); out.append((tuple(n.split(',')), float(x), float(y)))
    return out
MARKS = {
 'ss2': {
  'museum/10915-02.jpg': m("""T,F,L 102 226\nT,F,cL 185 193\nT,F,cR 272 122\nT,F,R 318 66\nT,L,cF 63 158\nT,L,cR 43 64\nT,L,R 48 2\nT,R,cL 133 6\nT,R,cF 242 31
T,cF,cL 157 96\nF,cL,y1 176 276\nF,cR,y1 274 200\nF,L,y1 89 311\nF,L,B 89 348\nL,cF,y1 47 237\nB,F,cL 160 320\nB,F,cR 241 261"""),
  'photos/shengshou-2-layer-pentahedron-1.jpg': m("""T,F,L 569 233\nT,F,cL 674 226\nF,L,y1 562 411\nF,L,B 558 545\nF,cL,y1 668 388\nF,cR,y1 778 354\nT,F,cR 774 207\nT,F,R 803 193
T,L,cF 513 214\nL,cF,y1 498 370\nB,F,cL 652 521\nB,L,cF 505 493"""),
 },
 'ss3': {
  'cubein/shengshou-pentahedron-2-3-4-5-layer-series-8.jpg': m("""T,F,L 596 248\nT,F,cL 530 380\nT,F,cR 468 562\nT,F,R 445 700\nT,L,cF 662 308\nT,L,cR 721 408\nT,L,R 747 503\nT,R,cL 662 583\nT,R,cF 541 664\nT,cL,cR 598 482
F,L,y1 470 152\nF,cL,y1 393 303\nF,cR,y1 318 520\nF,R,y1 293 690\nF,L,y2 308 85\nF,cL,y2 237 237\nF,cR,y2 160 447\nF,R,y2 128 602\nB,F,L 200 88\nB,F,cL 143 212\nB,F,cR 80 387\nB,F,R 55 508"""),
  'photos/shengshou-3-layer-pentahedron-1.jpg': m("""T,F,L 598 168\nT,F,cL 675 162\nT,F,cR 745 147\nT,F,R 766 134\nT,L,cF 536 165\nT,L,cR 487 147\nT,L,R 473 136
F,L,y1 598 293\nF,cL,y1 684 280\nF,cR,y1 772 254\nF,R,y1 800 238\nF,L,y2 600 450\nF,cL,y2 687 433\nF,cR,y2 772 397\nF,R,y2 800 378\nF,L,B 604 555\nF,cL,B 676 533
L,cF,y1 522 278\nL,cF,y2 525 430\nL,cR,y1 463 258\nL,cR,y2 463 395\nL,cF,B 543 530\nF,cR,B 747 498"""),
 },
 'ss4': {
  'museum/11847-01.jpg': m("""T,F,L 35 56\nT,F,dL 62 72\nT,F,cL 98 85\nT,F,cR 204 115\nT,F,dR 252 123\nT,F,R 299 128
F,L,y1 20 110\nF,dL,y1 53 122\nF,cL,y1 87 139\nF,cR,y1 203 171\nF,dR,y1 251 181\nF,R,y1 305 188
F,L,y2 17 165\nF,dL,y2 50 182\nF,cL,y2 85 197\nF,cR,y2 202 230\nF,dR,y2 251 240\nF,R,y2 307 248
F,L,y3 21 221\nF,dL,y3 55 238\nF,cL,y3 91 253\nF,cR,y3 203 286\nF,dR,y3 251 296\nF,R,y3 302 303
F,L,B 36 270\nF,dL,B 62 285\nF,cL,B 98 303\nF,cR,B 203 333\nF,dR,B 249 343\nF,R,B 294 349
T,cF,cR 207 57\nT,dR,dF 252 91\nT,dR,cF 252 69\nT,dR,cL 252 49\nT,dR,dL 251 28"""),
  'museum/11847-03.jpg': m("""T,F,L 191 135\nT,L,dF 154 122\nT,L,cF 120 107\nT,L,cR 54 61\nT,L,dR 39 41\nT,L,R 29 22\nT,F,dL 222 118\nT,F,cL 252 98\nT,F,cR 301 44\nT,F,dR 313 24\nT,F,R 318 7
F,L,y1 195 196\nF,L,y2 198 254\nF,L,y3 201 307\nF,L,B 201 349\nF,dL,y1 230 176\nF,cL,y1 261 154\nF,dL,y2 237 232\nF,cL,y2 266 211\nF,dL,y3 239 285\nF,cL,y3 266 266\nB,F,dL 232 328
L,dF,y1 152 181\nL,cF,y1 116 163\nL,dF,y2 154 237\nL,cF,y2 117 221\nL,dF,y3 159 291\nL,cF,y3 124 274\nB,L,dF 165 334\nB,L,cF 131 315\nL,cR,y1 46 114\nL,dR,y1 30 94\nL,cR,y2 45 172\nL,dR,y2 29 147
T,cF,cL 177 49\nT,dF,dL 183 90"""),
  'photos/shengshou-4-layer-pentahedron-1.jpg': m("""T,L,R 580 176\nT,R,dL 612 217\nT,R,cL 654 274\nT,R,cF 722 403\nT,R,dF 747 471\nT,F,R 761 520\nT,F,dR 708 526\nT,F,cR 638 526\nT,F,cL 507 515\nT,F,dL 444 499\nT,F,L 400 480
T,L,dR 547 211\nT,L,cR 505 263\nT,L,cF 435 377\nT,L,dF 412 435\nT,cF,cL 580 392\nT,dL,dR 578 273\nT,dL,cR 541 330\nT,dL,cF 511 383\nT,dL,dF 476 443\nT,dR,cL 612 336\nT,dR,cF 648 397\nT,dR,dF 672 461\nT,dF,cR 604 457\nT,dF,cL 546 448
R,dL,y1 645 187\nR,cL,y1 687 243\nR,cF,y1 763 391\nR,dF,y1 789 457\nR,dL,y2 667 174\nR,cL,y2 708 226\nR,cF,y2 789 372\nR,dF,y2 813 439"""),
 },
 'mf3': {
  'cubein/dayan-crazy-pentahedron-eight-planets-3-layer-5-layer-13.jpg': m("""T,F,L 470 293\nT,F,cL 585 222\nT,F,cR 625 163\nT,F,R 612 95\nT,L,cF 308 255\nT,L,cR 200 218\nT,L,R 138 152\nT,R,cL 300 113\nT,R,cF 443 98
T,cR,cL 360 171\nT,cL,cF 420 196\nT,cR,cF 448 158\nF,L,y1 487 452\nF,L,y2 495 603\nF,L,B 492 717\nF,cL,y1 598 397\nF,cL,y2 605 535\nB,F,cL 601 632
L,cF,y1 322 431\nL,cF,y2 333 577\nB,L,cF 335 677\nL,cR,y1 148 352\nL,cR,y2 162 495\nB,L,cR 230 626"""),
  'photos/mf8-crazy-pentahedron-standard-2.jpg': m("""T,F,L 447 208\nT,F,cL 535 220\nT,F,cR 635 226\nT,F,R 765 226\nF,L,y1 419 305\nF,cL,y1 494 324\nF,cR,y1 660 338\nF,R,y1 785 340\nF,L,y2 419 402\nF,cL,y2 495 424\nF,cR,y2 660 443\nF,R,y2 787 443
F,L,B 450 494\nF,cL,B 540 518\nF,cR,B 632 531\nF,R,B 757 538\nT,cL,cF 595 202\nT,cL,cR 640 197\nT,cF,cR 655 206\nT,R,cF 757 206\nT,R,cL 742 190\nT,L,cF 525 192\nT,L,cR 600 185"""),
  'cubein/dayan-crazy-pentahedron-eight-planets-3-layer-5-layer-14.jpg': m("""T,F,R 205 230\nT,F,cR 277 365\nT,F,cL 343 497\nT,F,L 372 655\nT,L,cR 190 600\nT,R,cL 100 390\nT,R,cF 128 300\nT,L,cF 278 645\nT,L,R 92 520\nT,cR,cF 210 423\nT,cR,cL 195 480\nT,cF,cL 250 500
F,R,y1 305 135\nF,cR,y1 393 262\nF,cL,y1 493 492\nF,L,y1 518 640\nF,R,y2 420 92\nF,cR,y2 505 213\nF,cL,y2 600 445\nF,L,y2 625 583\nF,R,B 525 92\nF,cR,B 612 222\nF,L,B 697 507\nF,cL,B 663 345"""),
 },
 'mf5': {
  'cubein/dayan-crazy-pentahedron-eight-planets-3-layer-5-layer-9.jpg': m("""T,F,L 552 265\nT,F,cL 462 437\nT,F,cR 437 525\nT,F,R 418 680\nT,R,cL 607 585\nT,L,cR 690 375\nT,R,cF 548 622\nT,L,cF 650 330\nT,L,R 722 490\nT,cR,cF 570 482\nT,cR,cL 570 482\nT,cF,cL 570 482
F,L,y1 525 243\nF,L,y2 420 153\nF,L,y3 325 103\nF,L,y4 228 93\nF,cL,y1 427 400\nF,cL,y2 332 285\nF,cL,y3 242 230\nF,cL,y4 148 225\nF,cR,y1 395 530\nF,cR,y2 258 517\nF,cR,y3 160 447\nF,cR,y4 112 345\nF,R,y1 378 675\nF,R,y2 252 650\nF,R,y3 163 585"""),
  'photos/mf8-5-layer-pentahedron-standard-2.jpg': m("""T,F,L 572 168\nT,F,cL 675 158\nF,L,y1 563 197\nF,L,y2 555 302\nF,L,y3 556 401\nF,L,y4 568 490\nF,L,B 575 508\nF,cL,y1 677 190\nF,cL,y2 663 297\nF,cL,y3 665 393\nF,cL,y4 680 480\nF,cL,B 682 490
F,cR,y1 748 180\nF,cR,y2 781 274\nF,cR,y3 781 365\nF,cR,y4 737 457\nL,cF,y1 516 185\nL,cF,y2 502 285\nL,cF,y3 504 378\nL,cF,y4 525 462\nT,cF,cL 624 148"""),
 },
}
U = np.array([0, 1., 0]); N = {k: np.array([np.sin(t), 0, np.cos(t)]) for k, t in zip('FRL', np.radians([0, 120, 240]))}
def surf(p, layers, inner, curved=0):
    """p: half height, curvature of the sides across and up, of the ends, then cut heights from the top, then the second cut's depth."""
    S = {}; h, kh, kv, kt, x4, q4 = p[:6]; c = list(p[6:]); inner_d = c[-1 - 2 * bool(curved)] if inner else 0
    for k, n in N.items(): S[k] = ('q', n, 1., np.cross(U, n), kh, U, kv, q4, x4); S['c' + k] = [('p', n, 0.), ('q', n, c[-2], np.cross(U, n), -c[-1], U, -c[-1], 0, 0), ('b', n * (c[-2] - 1 / c[-1]), 1 / c[-1]), ('c', n * c[-2], n, -c[-1])][curved]
    X, Z = np.eye(3)[0], np.eye(3)[2]
    S['T'] = ('q', U, h, X, kt, Z, kt, 0, 0); S['B'] = ('q', -U, h, X, kt, Z, kt, 0, 0)
    ys = {2: lambda: [0.], 3: lambda: [c[0], -c[0]], 4: lambda: [c[0], 0., -c[0]], 5: lambda: [c[1], c[0], -c[0], -c[1]]}[layers]()
    for i, y in enumerate(ys): S[f'y{i + 1}'] = ('p', U, y)
    if inner:
        for k, n in N.items(): S['d' + k] = ('q', n, inner_d, np.cross(U, n), c[-1], U, c[-1], 0, 0) if curved else ('p', n, inner_d)
    return S
LAY = {'ss2': (2, 0), 'ss3': (3, 0), 'ss4': (4, 1), 'mf3': (3, 0, 1), 'mf5': (5, 0, 1)}
P0 = {'ss2': [1, .3, .3, .1, 0, 0], 'ss3': [1.2, .3, .3, .1, 0, 0, .4], 'ss4': [1.2, .3, .3, .1, 0, 0, .55, .45], 'mf3': [1.2, .3, .3, .1, 0, 0, .4, .05, .05], 'mf5': [1.3, .3, .3, .1, 0, 0, .3, 1., 0, 0.01]}
if __name__ == '__main__':
    if sys.argv[1] == 'kind':
        k, c = sys.argv[2], int(sys.argv[3]); LAY[k] = (*LAY[k][:2], c); P0[k][len(P0[k]) - (2 if k[0] == 'm' else 0):] = [(.1, -.1), (.4, .7), (.6, .4)][c - 1]; sys.argv[1:] = [k]
    for key in sys.argv[1:]:
        print('==', key); ph = {f: dict(size=Image.open(A + f).size, marks=k, noise=Image.open(A + f).size[0] / 800) for f, k in MARKS[key].items()}
        p, cams, sd = fit(lambda q: surf(q, *LAY[key]), P0[key], ph, starts=24, prior=lambda q: 60 * q[4:6])
        json.dump(dict(params=p.tolist(), cams=cams), open(f'fit-out/prisms/{key}.json', 'w'), indent=1) if len(sys.argv) < 9 else None
