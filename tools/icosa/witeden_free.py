import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from witeden_pose import *
T=[((18,158),'z'),((1042,607),'xy'),((232,1368),'x-y')]
def pts(q,m):
    if m=='d4': xa,za,ax,az=q; x1=x2=y1=y2=xa; z1=za; 
    if m=='free': # every groove crossing at its own height over the planes +-t
        return np.array([(t,t,q[0]),(q[1],t,t),(q[2],-t,t),(t,-t,q[3]),(q[4],t,-t),(q[5],-t,-t),(t,q[6],t),(t,q[7],-t),(-t,q[8],t),(-t,t,q[9]),(t,t,-q[10]),(t,-q[11],t)])
    P=np.array([(t,t,za),(xa,t,t),(xa,-t,t),(t,-t,za),(xa,t,-t),(xa,-t,-t),(t,xa,t),(t,xa,-t),(-t,xa,t),(-t,t,za),(t,t,-za),(t,-xa,t)])
    return np.r_[P,[(0,0,az),(ax,ax,0),(ax,-ax,0)]]
px=np.r_[PX,np.array([p for p,_ in T],float)*S]
b0=fit(P3,PX).x
r=least_squares(lambda x:(proj(x[:7],pts(x[7:],'d4'))-px).ravel(),np.r_[b0,1,1,.7,1.4],loss='soft_l1',f_scale=6,x_scale=np.r_[1,1,1,100,100,100,5,1,1,1,1])
print('xa za ax az',r.x[7:].round(3),'D',r.x[6].round(1),'err',np.linalg.norm(proj(r.x[:7],pts(r.x[7:],'d4'))-px,axis=1).round(0))
# off centre camera (cropped photo): shift
def pj(x,X):
    R=Rot.from_rotvec(x[:3]).as_matrix(); Y=X@R.T; f=1-Y[:,2]/x[6]; a,c=x[7:9]; return np.stack([x[4]+x[3]*((Y[:,0]+a)/f-a),x[5]-x[3]*((Y[:,1]+c)/f-c)],-1)
r=least_squares(lambda x:np.r_[(pj(x[:9],pts(x[9:],'d4'))-px).ravel(),x[7:9]*1],np.r_[r.x[:7],0,0,r.x[7:]],loss='soft_l1',f_scale=6,x_scale=np.r_[1,1,1,100,100,100,5,1,1,1,1,1,1])
print('shifted: xa za ax az',r.x[9:].round(3),'cam',r.x[3:9].round(2),'err',np.linalg.norm(pj(r.x[:9],pts(r.x[9:],'d4'))-px,axis=1).round(0))
b=r.x
f=least_squares(lambda x:np.r_[(pj(x[:9],pts(x[9:],'free'))-PX).ravel(),(x[9:]-1)*60,x[7:9]*20],np.r_[b[:9],np.ones(12)],x_scale=np.r_[1,1,1,100,100,100,5,1,1,np.ones(12)])
print('free',f.x[9:].round(3),'err',np.linalg.norm(pj(f.x[:9],pts(f.x[9:],'free'))-PX,axis=1).round(0))
import cv2
a=cv2.imread('dev-assets/icosa26/photos/witeden-icosahedral-mixup-02.jpg')[140:500,115:445]; a=cv2.resize(a,None,fx=4,fy=4,interpolation=cv2.INTER_LANCZOS4); a=(255*(a/255.)**.6).astype(np.uint8)
x=r.x[:9]; o=[a.copy(),a.copy()]
def line(im,p,q,c):
    u=pj(x,np.array([p,q],float)); cv2.line(im,tuple(int(v) for v in u[0]),tuple(int(v) for v in u[1]),c,2,cv2.LINE_AA)
import itertools
def seen(n): return True
v=np.sqrt(2); R=Rot.from_rotvec(x[:3]).as_matrix(); cam=R.T@np.array([-x[7]*x[6]*0,0,1.])
sq=lambda c,u,w:[c+t*(i*u+j*w) for i,j in ((1,1),(1,-1),(-1,-1),(-1,1))]
for im,k in zip(o,(0,1)):
    for n in [np.array(n,float) for n in itertools.product((-1,0,1),repeat=3) if sum(map(abs,n)) in (1,2)]:
        m=n/np.linalg.norm(n)
        if m@cam<.12: continue
        z=np.array([0,0,1.]); u=np.cross(m,z) if abs(m[2])<.9 else np.array([1.,0,0]); u/=np.linalg.norm(u); w=np.cross(m,u); C=sq(m,u,w)
        for i in range(4): line(im,C[i],C[(i+1)%4],(255,0,255))
        if tuple(np.abs(n)) in ((0,0,1),(1,1,0)):
            if k==0 or abs(n[2])==1:
                for c in C: line(im,c,m*v,(0,0,255))
            else:
                g=(1,2*v-2)
                A=np.array([n[0]*g[0],n[1]*g[1],0]);B=np.array([n[0]*g[1],n[1]*g[0],0]); line(im,A,B,(0,0,255))
                for s in (1,-1): line(im,A,np.array([n[0],n[1]*t,s*t]),(0,0,255)); line(im,B,np.array([n[0]*t,n[1],s*t]),(0,0,255))
cv2.imwrite('fit-out/icosa/b.png',np.hstack(o))
