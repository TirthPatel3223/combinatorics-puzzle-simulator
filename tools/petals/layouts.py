"""Where the turning circles stand (radius 1, y up). All of them are points of one five-fold lattice with step L."""
import numpy as np
PHI=(1+5**.5)/2
def e(k): return np.array([np.cos(k*np.pi/5), np.sin(k*np.pi/5)])
def ring(n, r, k0=0): return [r*np.array([np.cos(a),np.sin(a)]) for a in np.pi/2+np.radians(k0)-np.arange(n)*2*np.pi/n]
def chain(L, ks):
    p=[np.zeros(2)]
    for k in ks: p.append(p[-1]+L*e(k))
    return p
s36,s18=np.sin(np.pi/5),np.sin(np.pi/10)
LAYOUT={
 'mini-geranium': lambda L: [np.zeros(2), L*e(0)],
 'pocket-geranium': lambda L: [np.zeros(2), L/PHI*e(0), (L/PHI+L)*e(0)],
 'geranium-puzzle': lambda L: ring(5, L/PHI/(2*s36)),
 'geranium-plus': lambda L: ring(5, L/PHI/(2*s36)),
 'geranium-v': lambda L: ring(5, L/(2*s36)),
 'geranium-w': lambda L: ring(10, L*PHI, 18)+[np.zeros(2)],
 'olympic-geranium': lambda L: (lambda p: [p[0],p[2],p[4],p[1],p[3]])(chain(L,[-1,1,-1,1])),
 # wing tip, wing, lower wing, and the other half
 'butterfly-geranium': lambda L: chain(L,[-1,-2,0,2,1]),
 'super-geranium': lambda L: ring(5, L*PHI/(2*s36))+ring(5, L/PHI/(2*s36), 36),
}
LAYOUT['super-geranium-plus']=LAYOUT['super-geranium']
