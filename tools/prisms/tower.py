"""ShengShou pyramid towers: marks on the photos and the fit of the dome and the curved cuts. Inradius of the domed tetrahedron = 1.
Cut i of face X is Xi, 1 nearest the face; the middle cut of an even tower is shared by the picture of two axes."""
import sys, json, numpy as np
from PIL import Image
from posefit import fit
A = 'dev-assets/prisms13/'
def m(ox, oy, sc, s):
    out = []
    for line in s.strip().splitlines():
        for item in line.split(';'):
            if not item.strip(): continue
            n, x, y = item.split(); out.append((tuple(n.split(',')), ox + float(x) / sc, oy + float(y) / sc))
    return out
P = 'photos/shengshou-%d-layer-pyramid-tower-1.jpg'
MARKS = {
 't4': {
  'cubein/shengshou-4x4-magic-tower-pyramid-3.jpg': m(60, 100, 1.5493, """F,R,L1 693 198;F,L,R1 411 195;F,L,D2 232 457;F,R,D2 873 457;F,L,D1 98 738;F,R,D1 1007 742
F,L1,R1 553 344;F,L1,D1 298 786;F,R1,D1 806 786;F,D,L2 553 1012;F,D,L1 238 990;F,D,R1 865 990;F,D,R2 551 1010
F,D2,L1 412 543;F,D2,R1 693 540;F,D2,MD 553 610;F,R2,D1 535 806;F,L2,D1 572 806;F,R2,L1 392 578;F,L2,R1 716 578"""),
  P % 4: m(505, 140, 2.857, """F,L,R1 488 203;F,L,D2 474 517;F,L,D1 458 852;F,R1,L1 617 300;F,L1,D1 597 820;F,D1,R1 828 630
L,F1,R1 335 280;L,F1,D1 312 798;L,D1,R1 80 590;F,D,L1 598 1030;F,D,L2 760 915;F,D,R1 868 775;F,R,L1 628 128
F,D2,L1 609 527;F,D2,R1 737 452;F,D2,MD 690 565;F,R2,L1 608 582;F,R2,D1 730 738;F,L2,R1 748 475;F,L2,D1 745 725;L,D2,F1 330 527;L,D2,R1 195 410;L,R2,F1 330 560;L,R2,D1 183 690"""),
 },
 't5': {
  'cubein/shengshou-5x5-pyramid-magic-tower-5.jpg': m(30, 410, 1.5068, """F,L,R1 440 148;F,L,R2 333 285;F,L,D2 160 592;F,L,D1 88 752;F,R,L1 685 148;F,R,L2 790 285;F,R,D2 968 590;F,R,D1 1032 750
F,D,L1 215 970;F,D,L2 387 990;F,D,R2 740 990;F,D,R1 908 968;F,L1,R1 565 270;F,L1,R2 467 395;F,R1,L2 668 395;F,L2,R2 570 515;F,L1,D2 328 648;F,L2,D2 485 667;F,R2,D2 657 662;F,R1,D2 810 645
F,L1,D1 262 802;F,L2,D1 425 820;F,R2,D1 715 820;F,R1,D1 868 795"""),
  P % 5: m(505, 135, 2.857, """F,L,R1 383 165;F,L,R2 328 330;F,L,D2 215 695;F,L,D1 175 880;F,L1,R1 523 278;F,L1,R2 472 428;F,R1,L2 628 385;F,L2,R2 578 535;F,L1,D2 385 713;F,L2,D2 525 705;F,R2,D2 668 668;F,R1,D2 780 608
F,L1,D1 345 885;F,L2,D1 487 872;F,R2,D1 725 803;F,R1,D1 840 743;F,D,L1 312 1077;F,D,L2 472 1055;F,D,R2 762 965;F,D,R1 885 900;F,R,L1 590 128;F,R,L2 702 252;F,R,D2 882 525;F,R,D1 945 672
L,F1,R1 283 240;L,F1,R2 235 388;L,F2,R1 213 312;L,F2,R2 168 457;L,F1,D2 155 657;L,F2,D2 125 608;L,F1,D1 115 825;L,F2,D1 83 765"""),
 },
 't6': {
  'cubein/shengshou-6x6-magic-tower-3.jpg': m(60, 120, 1.5493, """F,L,R1 437 140;F,L,R2 327 275;F,L,D3 232 425;F,L,D2 152 580;F,L,D1 88 742;F,R,L1 678 140;F,R,L2 787 275;F,R,D3 880 425;F,R,D2 960 580;F,R,D1 1022 742
F,D,L1 208 950;F,D,L2 377 970;F,D,L3 551 978;F,D,R2 726 972;F,D,R1 893 955;F,L1,R1 556 265;F,L1,R2 472 368;F,R1,L2 640 368;F,L2,R2 558 440;
F,L1,D2 300 650;F,L2,D2 412 686;F,R2,D2 697 686;F,R1,D2 803 655;F,L1,D1 262 780;F,L2,D1 382 798;F,R2,D1 724 797;F,R1,D1 850 780
F,D3,L1 400 493;F,D3,L2 488 532;F,D3,MD 556 580;F,D3,R2 625 532;F,D3,R1 716 492;F,R3,L1 372 522;F,R3,L2 450 585;F,R3,D2 543 702;F,R3,D1 540 800;F,L3,R1 742 522;F,L3,R2 660 580;F,L3,D2 576 700;F,L3,D1 578 800"""),
  P % 6: m(512, 115, 2.558, """F,L,R1 500 178;F,L,R2 496 340;F,L,D3 488 520;F,L,D2 480 706;F,L,D1 468 892;L,F1,R1 367 243;L,F1,R2 358 373;L,F2,R1 270 318;L,F2,R2 280 410;L,F1,D2 342 703;L,F1,D1 330 848;L,F2,D2 262 693;L,F2,D1 243 803
L,D1,R1 48 603;L,D1,R2 90 665;L,D2,R1 98 515;L,D2,R2 130 582
F,L1,R1 610 258;F,L1,R2 607 385;F,L2,R1 683 340;F,L2,R2 668 435;F,L1,D2 590 724;F,L1,D1 587 868;F,L2,D2 652 720;F,L2,D1 660 828;F,D1,R1 830 655;F,D1,R2 795 710
L,D3,F1 352 522;L,D3,F2 285 530;L,R3,F1 345 560;L,R3,F2 275 570"""),
 },
 't7': {
  'cubein/ss-7t-2.jpg': m(110, 200, 1.8033, """F,L,R1 440 130;F,L,R2 372 208;F,L,R3 310 290;F,L,D3 148 547;F,L,D2 106 642;F,L,D1 65 742;F,R,L1 679 138;F,R,L2 744 225;F,R,L3 801 308;F,R,D3 942 577;F,R,D2 981 668;F,R,D1 1016 772
F,D,L1 175 955;F,D,L2 282 975;F,D,L3 382 988;F,D,R3 686 998;F,D,R2 783 990;F,D,R1 890 975;F,L1,R1 558 257;F,L1,R2 496 328;F,R1,L2 617 332;F,L2,R2 555 400;F,L1,R3 440 400;F,R1,L3 668 408;F,L2,R3 496 466;F,R2,L3 608 468;F,L3,R3 549 542
F,L1,D3 305 612;F,L2,D3 390 635;F,L3,D3 483 652;F,R3,D3 613 652;F,R2,D3 703 645;F,R1,D3 787 628;F,L1,D2 268 698;F,L2,D2 355 722;F,L3,D2 445 738;F,R3,D2 645 742;F,R2,D2 732 733;F,R1,D2 818 712
F,L1,D1 232 790;F,L2,D1 326 807;F,L3,D1 415 820;F,R3,D1 670 827;F,R2,D1 757 820;F,R1,D1 852 803"""),
  P % 7: m(520, 85, 2.3656, """F,L,R1 572 150;F,L,R2 598 247;F,L,R3 610 343;F,L,D3 655 652;F,L,D2 667 760;F,L,D1 680 880;L,F1,R1 423 243;L,F1,R2 437 328;L,F1,R3 454 413;L,F1,D3 487 667;L,F1,D2 497 766;L,F1,D1 505 862
L,F2,R1 347 303;L,F2,R2 365 382;L,F2,R3 380 463;L,F2,D3 411 663;L,F2,D2 415 752;L,F2,D1 418 850;L,F3,R1 280 362;L,F3,R2 297 438;L,F3,R3 314 525;L,F3,D3 331 647;L,F3,D2 340 742;L,F3,D1 338 835
L,D3,R3 238 618;L,D3,R2 179 583;L,D3,R1 128 545;L,D2,R3 189 692;L,D2,R2 135 657;L,D2,R1 85 618;L,D1,R3 149 768;L,D1,R2 95 732;L,D1,R1 42 692;L,D,F1 512 1060;L,D,F2 412 1032;L,D,F3 327 1018;L,D,R3 100 930"""),
 },
}
N = {'D': np.array([0, -1., 0])}
for k, t in zip('FRL', np.radians([0, 120, 240])): N[k] = np.array([np.sin(t) * np.sqrt(8), 1, np.cos(t) * np.sqrt(8)]) / 3
def side(n):
    u = np.cross(n, [1., 0, 0] if abs(n[0]) < .8 else [0, 1., 0]); u /= np.linalg.norm(u); return u, np.cross(n, u)
KIND = 1
def surf(p):
    """p: dome curvature, quartic term, then per cut its place at distance 1 from the axis and its curvature."""
    S = {'MD': ('p', np.array([1., 0, 0]), 0.)}; e = p[-1] if len(p) % 2 else 0.; c = p[2:len(p) - len(p) % 2].reshape(-1, 2)
    for k, n in N.items():
        u, w = side(n); S[k] = ('q', n, 1., u, p[0], w, p[0], p[1], 0)
        for i, (d, c1) in enumerate(c):
            top = d + c1 / 2
            S[f'{k}{i + 1}'] = ('q', n, top + (e if i == len(c) - 1 else 0) / 4, u, c1, w, c1, e if i == len(c) - 1 else 0, 0) if KIND == 1 else ('b', n * (top - 1 / c1), 1 / c1) if KIND == 2 else ('c', n * (d + c1), n, -c1)
    return S
START = {'t4': [.55, .2], 't5': [.6, .3], 't6': [.6, .4, .2], 't7': [.7, .5, .35]}
if __name__ == '__main__':
    key, KIND = sys.argv[1], int(sys.argv[2])
    ph = {f: dict(size=Image.open(A + f).size, marks=k, noise=Image.open(A + f).size[0] / 800) for f, k in MARKS[key].items()}
    p, cams, sd = fit(surf, [.35, 0, *sum(([d, .3] for d in START[key]), []), *([.01] if key in ('t4', 't6') else [])], ph, starts=16, prior=lambda q: 30 * q[1:2])
    json.dump(dict(params=p.tolist(), cams=cams), open(f'fit-out/prisms/{key}-{KIND}.json', 'w'), indent=1)
