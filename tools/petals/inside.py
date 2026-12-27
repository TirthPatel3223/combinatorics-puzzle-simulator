"""Lattice circles that fit wholly inside the outline: the only ones a hand could turn."""
import sys; from pieces import *
RT=2*np.sin(np.radians(36)); S=L/PHI
for n in sys.argv[1:]:
    _,real,hid=pieces(n); ds=discs(n,L)
    reg=unary_union([disc(c) for c in real]+[disc(c) for c in hid]).buffer(2e-3)
    if n=='geranium-w': reg=disc((0,0),1.6).union(reg)
    reg=prep(reg); pts={}
    fr=[np.array(c) for c in real]
    for _ in range(3):
        new=[]
        for b in fr:
            for r,o in ((L,0),(S,0)):
                for a in range(10):
                    q=b+pol(r,36*a+18*((round(ds[0][1]/18))%2)); k=tuple(np.round(q,2))
                    if k not in pts and np.linalg.norm(q)<4.2: pts[k]=q; new.append(q)
        fr=new[:4000]
    f=[q for q in pts.values() if reg.contains(disc(q,.999)) and np.linalg.norm(np.array(real)-q,axis=1).min()>.02]
    print(n,len(pts),'extra inside:',[(round(float(q[0]),2),round(float(q[1]),2)) for q in f][:30],len(f))
