"""Fenz's Bermuda Flower and Pyraminx, from first principles: axes, bodies, line patterns; a small ray caster and a camera fit."""
import numpy as np
D=np.pi/180
unit=lambda v:np.asarray(v,float)/np.linalg.norm(v)
def rot(a,t):
    x,y,z=a;c,s=np.cos(t),np.sin(t);C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
class Puzzle:
    """`n` steps to a turn; a face's direction 0 looks at its first neighbour, counted clockwise from outside."""
    def __init__(s,kind,rho):
        s.kind=kind
        if kind=='flower':
            s.n=7;A=2*2*np.pi/7;ca=np.cos(A)/(1-np.cos(A));t=np.arccos(ca)
            # Three axes round the upright, at the angle t to each other.
            sp=np.sqrt((1-ca)*2/3);cp=np.sqrt(1-sp*sp)
            s.ax=[np.array([sp*np.sin(-2*np.pi/3*i),cp,sp*np.cos(-2*np.pi/3*i)]) for i in range(3)]
            a,b,c=s.ax
            # which order runs clockwise by two steps
            if np.linalg.norm(rot(a,-A)@b-c)>1e-6: s.ax=[a,c,b]
            s.nb=[[1,2],[2,0],[0,1]]
            s.apo=np.tan(t/2)
        else:
            s.n=6;s.ax=[unit(v) for v in ([1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1])]
            s.nb=[]
            for i in range(4):
                o=[j for j in range(4) if j!=i]
                b,c=o[0],o[1]
                if np.linalg.norm(rot(s.ax[i],-2*np.pi/3)@s.ax[b]-s.ax[c])>1e-6:o=[o[0],o[2],o[1]]
                s.nb.append(o)
            ca=-1/3;s.apo=np.tan(np.arccos(ca)/2)
        s.ca=ca;s.sa=np.sqrt(1-ca*ca);s.step=2*np.pi/s.n
        s.setrho(rho)
    def dirax(s,f,k): return rot(s.ax[f],-k*s.step)@s.ax[s.nb[f][0]]
    def inplane(s,f,k): # unit vector in the face towards direction k
        d=s.dirax(f,k);return (d-s.ca*s.ax[f])/s.sa
    def pt(s,f,k,r): return s.ax[f]+r*s.inplane(f,k)
    def setrho(s,rho):
        s.rho=rho;a=s.ax[0];b=s.ax[s.nb[0][0]]
        # Kinks one step to either side of the line's direction; ends 1.5 steps from it.
        K=s.pt(0,1,rho*s.apo);s.er=s.apo/np.cos(np.pi/s.n)
        E=s.pt(0,1.5,s.er)
        P=[]
        for t in np.linspace(0,1.6,41):
            p=K+t*(E-K);h=p@b;P.append((np.sqrt(max(0,p@p-h*h)),h))
        s.line=np.array([(0,P[0][1])]+P)
    def layer(s,axis,p):
        h=p@axis;r=np.sqrt(np.maximum(0,(p*p).sum(-1)-h*h))
        return h-np.interp(r,s.line[:,0],s.line[:,1])
if __name__=='__main__':
    for k in('flower','pyraminx'):
        p=Puzzle(k,.45 if k=='flower' else .2);print(k,p.ca,p.apo,np.arccos(p.ca)/D,p.er,p.line[[0,1,20,40]])
