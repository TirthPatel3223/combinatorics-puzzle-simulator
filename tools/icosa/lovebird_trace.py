"""Traces the Lovebird's stickers off its flattened faces and works out its cuts. Writes src/icosa/lovebird.ts."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
import numpy as np, cv2
from scipy.optimize import least_squares
from lovebird_pose import *
hexs=np.stack([flat(f0,1.,p,s) for p in (p0,p1,p2) for s in (1,-1)]).astype(np.float32); h=np.median(hexs,0)
to=lambda c: np.stack([(c[:,0]-(N-1)/2)/N,((N-1)/2-c[:,1])/N],-1)
def smooth(c,keep):
    n=len(c); f=np.fft.fft(c[:,0]+1j*c[:,1]); k=np.abs(np.fft.fftfreq(n,1/n)); z=np.fft.ifft(f*np.exp(-(k/keep)**2)); return np.stack([z.real,z.imag],-1)
def loops(m,least):
    cs,_=cv2.findContours(m,cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE); return [c[:,0].astype(float) for c in cs if cv2.contourArea(c)>least]
def thin(c,eps): return cv2.approxPolyDP(c.astype(np.float32).reshape(-1,1,2),eps,True)[:,0]
# birds: light blue; the one on the right of the pentagon's edge
blue=(h[...,0]>150)&(h[...,1]>120); m=(blue*255).astype(np.uint8)
g=np.linspace(-L,L,N); X,Y=np.meshgrid(g,-g); ang=np.degrees(np.arctan2(X,Y)); m[(ang<0)|(ang>60)]=0
m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); EYE=(.0127,.177); ec,es=np.cos(np.radians(-30)),np.sin(np.radians(-30)); ex,ey=EYE[0]*ec-EYE[1]*es,EYE[0]*es+EYE[1]*ec
cv2.circle(m,(int((N-1)/2+ex*N),int((N-1)/2-ey*N)),int(.027*N),255,-1); full=max(loops(m,3000),key=len)
print('bird area px',cv2.contourArea(full.astype(np.float32)))
# claws: one median over the five ways round, no mirror
one=np.median(np.stack([flat(p0,P,f) for f in r]).astype(np.float32),0); w=(one.min(-1)>120); w=(w*255).astype(np.uint8)
rad=np.hypot(X,Y); w[(ang<0)|(ang>72)|(rad>.33)]=0; claws=sorted(loops(w,60),key=lambda c:-cv2.contourArea(c.astype(np.float32)))[:3]
# into the frame of the corner: up is the way from the middle of the face to it
def turn(c,deg): a=np.radians(deg); return np.stack([c[:,0]*np.cos(a)-c[:,1]*np.sin(a),c[:,0]*np.sin(a)+c[:,1]*np.cos(a)],-1)
bird=turn(to(smooth(full,45)),30); claw=[turn(to(smooth(c,9)),36) for c in claws]
print('bird box',bird.min(0).round(3),bird.max(0).round(3)); print('claws',[(c.min(0).round(3),c.max(0).round(3)) for c in claw])
# cuts
hexmid=np.array([-.3305,.1908]); a0=unit(up(f0,p0)); b0=np.cross(f0,a0); on=lambda x,y:f0+x*(-b0)+y*a0
def cone(axis,pts):
    def e(x): wv,t=x; return [np.arctan2(np.linalg.norm(np.cross(axis,q-t*axis)),(q-t*axis)@axis)-wv for q in pts]
    s=least_squares(e,[1.,.3],bounds=([.1,-3],[1.55,1.02])); return s.x,np.abs(s.fun).max()
hexn=max((f for f in F if f@f0<.99 and f@f0>.7),key=lambda f:-f@p0)
def ball(axis,pts):
    q1,q2=pts; c=(q1@q1-q2@q2)/(2*(q1@axis-q2@axis)); return round(c,4),round(np.linalg.norm(q1-c*axis),4)
SHORT=.013 # the pieces stop short of the middle of an edge
petal=lambda q,axis,c,r:(np.linalg.norm(q-c*axis)-r)
for y0 in (.075,.08,.085,.09): print('ball pentagon',y0,ball(p0,[on(*(hexmid+SHORT*np.array([.5,np.sqrt(3)/2]))),on(0,y0)]))
for y1 in (-.075,-.08,-.085,-.09):
    b_=ball(hexn,[on(-.3305+SHORT*.5,-.1908-SHORT*np.sqrt(3)/2),on(0,y1)]); pn=max(V,key=lambda v:v@hexn+v@f0+(v@np.cross(hexn,f0))*.01)
    a2=unit(up(pn,hexn)); s=np.linspace(-.3,.3,2001); d_=[petal(pn*P+t*a2,hexn,*b_) for t in s]; print('ball hexagon',y1,b_,'crosses the pentagon at',s[np.argmin(np.abs(d_))].round(3))
for y0 in (.07,.085,.1): print('pentagon',y0,cone(p0,[on(*hexmid),on(0,y0)]))
for y1 in (-.05,-.065,-.08): print('hexagon',y1,cone(hexn,[on(-.3305,-.1908),on(0,y1)]))
fmt=lambda c:'['+', '.join(f'[{x:.4f}, {y:.4f}]' for x,y in c)+']'
open('src/icosa/lovebird.ts','w',encoding='utf8',newline='\n').write(f'''/**
 * Outlines of the VeryPuzzle Lovebird, traced off museum photo 5649-01 laid flat (tools/icosa/lovebird_trace.py). Seen
 * from outside, in units, from the middle of the face, with y towards the corner the piece sits at.
 */

type Loop = ReadonlyArray<readonly [x: number, y: number]>;

/** The sticker on a hexagon: a bird, here the one with the pentagon on its left. The other is its mirror image. */
export const BIRD: Loop = {fmt(thin(bird,.0008))};

/** Its eye: a round hole in the sticker. */
export const EYE = {{ x: {EYE[0]}, y: {EYE[1]}, r: 0.0175 }};

/** The three claws on a pentagon. */
export const CLAWS: readonly Loop[] = [
{chr(10).join('  '+fmt(thin(c,.0006))+',' for c in claw)}
];
''')
v=np.zeros((900,1800,3),np.uint8)
q=lambda c,o:np.stack([o+450+c[:,0]*1100,650-c[:,1]*1100],-1).astype(np.int32)
cv2.fillPoly(v,[q(bird,0)],(230,190,150)); [cv2.fillPoly(v,[q(c,900)],(255,255,255)) for c in claw]
im=cv2.resize(np.hstack([h,one]).astype(np.uint8),(1800,900)); cv2.imwrite('fit-out/icosa/b.png',np.vstack([im,v]))
