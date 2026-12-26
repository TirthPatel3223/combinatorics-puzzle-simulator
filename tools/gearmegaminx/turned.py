"""kewbz-8.jpg (part way through R2, state from decode.gen.ts): camera and turn angles from the centroids of the stickers,
then the meshes posed at that angle and laid over the photo, for several cog spins."""
import sys; sys.path.insert(0,'tools/gearmegaminx')
from layover import *
from decode_cam import p as P0
import re
mesh=json.load(open(OUT+'mesh-k8.json')); seen=re.findall(r"\['(\w+)', (\d+), (\d+)\]",open('tools/gearmegaminx/decode.gen.ts').read())
PH['k8']=dict(file='kewbz-8.jpg',thr=(75,120)); img=cv2.imread(P+'kewbz-8.jpg'); h,w=img.shape[:2]; pp=np.array([365.,365.])
def rot(ax,a): return cv2.Rodrigues(np.asarray(ax,float)/np.linalg.norm(ax)*a)[0]
def pose(rL,sl,spin,ms=mesh):   # clockwise turn of the R layer and of its slice, cog spin about the outward axis
    o=[]
    for m in ms:
        X=np.array(m['positions']).reshape(-1,3); x=m['at'][0]
        if m['family']!='core':
            if x==0 and m['family']=='cog': X=X@rot(m['at'],spin).T
            if x>-.5: X=X@rot([1,0,0],-(rL if x>.5 else sl)).T
        o.append(dict(m,positions=X.ravel()))
    return o
hsv=cv2.cvtColor(img,cv2.COLOR_BGR2LAB).astype(float); obs=[]
for c,x,y in seen:
    x,y=int(x),int(y); ref=np.median(hsv[y-3:y+4,x-3:x+4].reshape(-1,3),0); m=(np.linalg.norm(hsv-ref,axis=2)<28).astype(np.uint8); n,lab,st,ce=cv2.connectedComponentsWithStats(m,connectivity=4)
    l=lab[y,x]; obs.append((x,y)+((ce[l][0],ce[l][1],st[l][4]) if l else (x,y,0)))
obs=np.array(obs,float); stick=[i for i,m in enumerate(mesh) if m['color']]
def area_c(X,I,cam):
    q=project(cam,X,pp); a,b,c=q[I[:,0]],q[I[:,1]],q[I[:,2]]; ar=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0]); return ((a+b+c)/3*ar[:,None]).sum(0)/ar.sum(),abs(ar.sum()/2)
def proj(q):
    po=pose(q[7],q[8],0,[mesh[i] for i in stick]); return [area_c(m['positions'].reshape(-1,3),np.array(m['indices']).reshape(-1,3),q[:7]) for m in po]
q0=np.r_[P0[:7],np.pi/2-P0[8],np.pi/4-P0[7]]; pr=proj(q0); fr=cv2.Rodrigues(q0[:3])[0]
back=[(fr@pose(q0[7],q0[8],0,[mesh[i]])[0]['positions'].reshape(-1,3).mean(0))[2]>0 for i in stick]
pal={}; pairs=[]
for k,(x,y,cx,cy,a) in enumerate(obs):
    j=min((j for j in range(len(stick)) if not back[j]),key=lambda j:np.hypot(*(pr[j][0]-(x,y)))); 
    if a and .75<a/pr[j][1]<1.3: pairs.append((j,cx,cy))
print(len(pairs),'of',len(obs),'stickers cut out cleanly')
J=[p[0] for p in pairs]; C=np.array([p[1:] for p in pairs])
f2=lambda q:np.r_[(np.array([z[0] for z in (lambda r:[r[j] for j in J])(proj(q))])-C).ravel()]
r=least_squares(f2,q0,x_scale=[.1,.1,.1,.1,.1,3,.1,.1,.1],loss='soft_l1',f_scale=2,max_nfev=40); q=r.x
print('rms px',round(float(np.sqrt((f2(q)**2).mean())),2),'R layer',round(np.degrees(q[7]),1),'slice',round(np.degrees(q[8]),1),'ratio',round(q[7]/q[8],3)); np.save(OUT+'k8-cam.npy',q[:7])
best=None; t=(q[7]/np.pi+q[8]/(np.pi/2))/2
for s in range(0,60,6):
    d=compare('k8',pose(q[7],q[8],np.radians(s)),q[:7],quiet=True); print('cog phase',s,'cog dice',round(d['cog'],3),'all',round(d['all'],3))
print('turn',round(t,3),'-> +300 per half turn gives phase',round(300*t%60,1),', the other way',round(-300*t%60,1))
print('as in the app:'); compare('k8',pose(q[7],q[8],np.radians(300*t)),q[:7],OUT+'layover-k8.png')
print('spinning the wrong way:'); compare('k8',pose(q[7],q[8],np.radians(-300*t)),q[:7])
