"""Proportions of the other puzzles from points marked on shop photos (tools/twos/camfit.py). Lengths in the units of src/assorted/families/twos.ts."""
import numpy as np, sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from camfit import fit
A = lambda *v: np.array(v, float)
S = {'U': A(0,1,0), 'D': A(0,-1,0), 'F': A(0,0,1), 'B': A(0,0,-1), 'R': A(1,0,0), 'L': A(-1,0,0)}
at = lambda n: sum(S[c] for c in n)
W9 = (900, 600)
def star(p):  # tips at (1, 1, 0), the hollows at the cube's corners at c
    return type('P', (dict,), {'__missing__': lambda s, k: at(k) * (p[0] if len(k) == 3 else 1)})()
def horror(p):  # corners, and points with x, y or z for a cut
    x, y, z = p[:3]
    def pt(k):
        v = np.zeros(3)
        for c in k: v += {'x': A(x,0,0), 'y': A(0,y,0), 'z': A(0,0,z)}.get(c, S.get(c))
        return v
    return type('P', (dict,), {'__missing__': lambda s, k: pt(k)})()
def house(p):  # roof half width 1, half depth d, ridge height h; base half width w, half depth e, depth b
    d, h, w, e, b = p
    return dict(rf=A(0,h,d), rb=A(0,h,-d), rm=A(0,h,0), efl=A(-1,0,d), efr=A(1,0,d), ebl=A(-1,0,-d), ebr=A(1,0,-d), eml=A(-1,0,0), emr=A(1,0,0), fm=A(0,0,d),
      tfl=A(-w,0,e), tfr=A(w,0,e), tbl=A(-w,0,-e), bfl=A(-w,-b,e), bfr=A(w,-b,e), bbl=A(-w,-b,-e))
def dart(p):  # tips at 1, notches at n, half height h, disc r; azimuths from the front
    n, h, r = p
    az = lambda a, q, y: A(q*np.sin(np.radians(a)), y, q*np.cos(np.radians(a)))
    out = {}
    for i in range(6): out['n%d' % (60*i)] = az(60*i, n, h); out['t%d' % (60*i+30)] = az(60*i+30, 1, h); out['N%d' % (60*i)] = az(60*i, n, -h); out['T%d' % (60*i+30)] = az(60*i+30, 1, -h); out['m%d' % (60*i)] = az(60*i, n, 0)
    return out
def wheel(p):  # cube 1; layers of half width s from 1 to 1 + h
    s, h = p; H = 1 + h
    return dict(UFR=A(1,1,1), UFL=A(-1,1,1), UBR=A(1,1,-1), DFR=A(1,-1,1), Ftl=A(-s,s,H), Ftr=A(s,s,H), Fbr=A(s,-s,H), Fbl=A(-s,-s,H), Ufl=A(-s,H,s), Ufr=A(s,H,s), Ubr=A(s,H,-s),
      ufl=A(-s,1,s), ufr=A(s,1,s), ubr=A(s,1,-s), Rft=A(H,s,s), Rbt=A(H,s,-s), Rbb=A(H,-s,-s), Rfb=A(H,-s,s), rft=A(1,s,s), rfb=A(1,-s,s))
PHI = (1 + 5**.5) / 2
def minx(p):  # inradius 1, cuts at p
    d = p[0]; N = dict(green=(0,1,PHI), sky=(0,-1,PHI), purple=(-PHI,0,1), white=(-1,PHI,0), red=(1,PHI,0), yellow=(PHI,0,1), gray=(1,-PHI,0), orange=(-1,-PHI,0), gold=(-PHI,0,-1), blue=(0,1,-PHI), pink=(PHI,0,-1), lime=(0,-1,-PHI))
    N = {k: A(*v) / np.hypot(1, PHI) for k, v in N.items()}
    def pt(k):  # 'a b c' = vertex; 'g:a b' = where the cuts of a and b cross on face g
        if ':' in k: g, r = k.split(':'); a, b = r.split(); return np.linalg.solve([N[g], N[a], N[b]], [1, d, d])
        return np.linalg.solve([N[q] for q in k.split()], [1, 1, 1])
    return type('P', (dict,), {'__missing__': lambda s, k: pt(k)})()
jobs = dict(
 star=(star, [.5], [(W9, (35, 20), dict(UF=(500,197), FR=(625,383), UR=(733,200), FL=(369,324), DF=(487,514), DR=(714,516), BR=(812,340), UFR=(616,264), DFR=(605,461), UFL=(455,236), DFL=(450,422), UBR=(742,255), DBR=(731,418))),
   (W9, (25, 15), dict(UF=(543,199), FL=(394,343), FR=(692,379), DF=(540,523), UFR=(657,264), DFR=(652,453), UFL=(480,245), DFL=(475,433), DR=(731,511)))]),
 horror=(horror, [.2, -.2, .2], [((800,800), (35, 45), dict(Uxz=(409,310), UFx=(329,420), UFL=(59,313), UFR=(530,507), UBR=(731,170), URz=(608,390), ULz=(152,217), UBx=(553,110), FDx=(343,683), DFL=(141,593), DFR=(500,757), FLy=(112,488), FRy=(507,660), Fxy=(341,597))),
   ((800,800), (135, -45, 180), dict(Dxz=(510,233), DBR=(397,577), DBL=(68,257), DFR=(758,283), DBx=(252,433), DRz=(657,363), DLz=(327,97), DFx=(610,173), UBR=(400,757), BRy=(400,670), BLy=(112,381), Bxy=(273,550), Rzy=(625,480), FRy=(707,410)))]),
 house=(house, [1, .8, .7, .7, .5], [((800,600), (0, 12), dict(rf=(590,186), rm=(594,154), efl=(415,359), efr=(773,352), ebl=(447,272), ebr=(749,265), eml=(432,309), emr=(759,303), tfl=(465,361), tfr=(722,357), bfl=(472,474), bfr=(721,470))),
   ((668,677), (-35, 15), dict(rf=(411,245), rb=(260,220), rm=(324,231), efl=(264,456), efr=(536,398), ebl=(123,400), eml=(188,424), fm=(411,426), tfl=(306,452), bfl=(306,576), tfr=(503,408), bfr=(502,521), tbl=(163,422), bbl=(164,509)))]),
 dart=(dart, [.75, .3, .35], [((900,601), (0, 40), dict(n0=(450,313), n300=(238,260), n60=(663,257), n240=(251,139), n120=(645,135), n180=(450,86), t330=(281,343), t30=(628,339), t270=(128,200), t90=(773,192), t210=(298,66), t150=(598,63), N0=(454,522), T330=(292,548), T30=(622,547), T270=(138,398), T90=(763,389), m0=(452,419)))]),
 wheel=(wheel, [.7, .4], [(W9, (35, 25), dict(UFR=(654,119), UFL=(469,85), UBR=(742,63), DFR=(644,318), Ftl=(473,133), Ftr=(624,151), Fbr=(596,299), Fbl=(473,260), Ufl=(513,41), Ufr=(645,62), Ubr=(705,29), ufl=(513,77), ufr=(643,101), ubr=(704,62), Rft=(712,152), Rbt=(763,107), Rbb=(751,229), Rfb=(698,289), rft=(673,144), rfb=(667,282)))]),
 minx=(minx, [.75], [((900,577), (0, 32, 90), {'green yellow red': (615,222), 'green yellow sky': (765,238), 'green sky purple': (789,377), 'green purple white': (667,439), 'green white red': (564,351), 'green:red yellow': (651,276), 'green:yellow sky': (715,283), 'green:sky purple': (730,340), 'green:purple white': (673,376), 'green:white red': (630,333), 'yellow sky gray': (817,173), 'yellow red pink': (597,151), 'yellow gray pink': (713,122), 'red white blue': (509,347), 'purple sky orange': (861,392)}),
   # After U: the half that did not turn.
   ((700,592), (60, -25, 30), {'yellow gray pink': (404,178), 'yellow sky gray': (447,388), 'gray sky orange': (585,402), 'gray pink lime': (526,100), 'gray orange lime': (620,220), 'sky orange purple': (500,513), 'green yellow sky': (281,477), 'green sky purple': (318,561)})]))
if __name__ == '__main__':
    for k in (sys.argv[1:] or jobs):
        print('==', k); fit(*jobs[k])
