"""The cuts of a Geranium, from its lattice alone. Directions are in steps of 18 degrees, lengths in units of the circles' radius."""
import numpy as np
from layouts import LAYOUT, PHI
Q=1440
ang=(np.arange(Q)+.5)*2*np.pi/Q
U=np.c_[np.cos(ang),np.sin(ang)]
RH=2*np.sin(np.radians(36))
def pol(r,deg): return r*np.array([np.cos(np.radians(deg)),np.sin(np.radians(deg))])
def rules(L,plus,flips=()):
    """Cuts of a disc whose axis points to 0 degrees: circle, circles it must be inside of, circles it must be outside of.
    `flips`: which of the lenses at +126 (1) and -126 (-1) are filled the other way round."""
    S=L/PHI; l=lambda a:pol(L,a); s=lambda a:pol(S,a)
    out=[(l(a),[],[]) for a in (18,-18,126,-126)]
    out+=[(s(54*g),[],[l(126*g)] if g in flips else []) for g in (1,-1)]
    for g in (1,-1):
        # what fills the lenses at +-126 and +-18
        turn=1 if g in flips else -1
        out+=[(s(a*g),[l(126*g)],[]) for a in (162,90,126+72*turn)]+[(l((126+36*turn)*g),[l(126*g)],[]),(s(-18*g),[l(18*g)],[])]
    out.append((pol(RH*S,0),[s(54),s(-54)],[]))
    if plus:
        o=[l(a) for a in (18,-18,126,-126)]
        out+=[(pol(RH*L,a),[],o) for a in (180,72,-72)]
    return out
def turned(p,deg):
    c,s=np.cos(np.radians(deg)),np.sin(np.radians(deg)); return np.array([c*p[0]-s*p[1],s*p[0]+c*p[1]])
def cuts(discs,L,plus):
    """discs: (middle, axis, flips). Gives {circle: which of its Q bits are cut}."""
    P={}
    def put(c,m):
        for k in P:
            if abs(k[0]-c[0])+abs(k[1]-c[1])<1e-4: P[k]|=m; return
        if m.any(): P[(float(c[0]),float(c[1]))]=m.copy()
    for mid,axis,*more in discs:
        put(mid,np.ones(Q,bool))
        for c,ins,outs in rules(L,plus,more[0] if more else ()):
            q=mid+turned(c,axis); p=q+U; m=np.linalg.norm(p-mid,axis=1)<1
            for i in ins: m&=np.linalg.norm(p-mid-turned(i,axis),axis=1)<1
            for i in outs: m&=np.linalg.norm(p-mid-turned(i,axis),axis=1)>1
            put(q,m)
    return P
def ringdiscs(n,r,k0,axis): return [(pol(r,k0-360/n*i),(k0-360/n*i+axis)%360) for i in range(n)]
def discs(n,L):
    s36=np.sin(np.radians(36)); z=np.zeros(2); S=L/PHI
    if n=='mini-geranium': return [(z,126),(pol(L,0),54)]
    if n=='pocket-geranium': return [(z,342),(pol(L,0),306),(pol(S+L,0),234)]
    if n in('geranium-puzzle','geranium-plus'): return ringdiscs(5,S/2/s36,90,180)
    if n=='geranium-v': return ringdiscs(5,L/2/s36,90,0)
    if n.startswith('super'): return ringdiscs(5,L*PHI/2/s36,90,180)+ringdiscs(5,S/2/s36,126,180)
    at=[np.array(q) for q in LAYOUT[n](L)]
    if n=='olympic-geranium': return list(zip(at,(198,90,90,270,270),((),(),(),(1,),(1,-1))))
    if n=='butterfly-geranium': return list(zip(at,(306,162,234,306,18,234),((1,-1),(),(),(),(),(-1,))))+[(at[2]+pol(L/2/s36,54)+pol(L/2/s36,90),90)]
    if n=='geranium-w': return list(zip(at,[(342-36*i)%360 for i in range(10)]+[270],[(1,)]*11))
    raise KeyError(n)
# How many of the discs given by discs() are really there (the Butterfly's last one only lends its cuts to the middle).
REAL={'butterfly-geranium':6}
PLUS={'geranium-plus','super-geranium-plus','geranium-v','geranium-w','butterfly-geranium'}

def hidden(n,L):
    """Circles that turn although no colour shows them."""
    s36=np.sin(np.radians(36))
    if n=='geranium-v': return [pol(.32492*L,90+36+72*i) for i in range(5)]
    if n=='butterfly-geranium':
        at=discs(n,L); top=at[6][0]-pol(L/2/s36,90); return [top+pol(.32492*L,270)]
    if n=='geranium-w': return [pol(L,108-36*i) for i in range(10)]
    return []
