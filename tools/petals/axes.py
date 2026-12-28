"""Which way each disc's axis points on a photo and which lenses are flipped: the darkest cuts, disc by disc."""
import cv2,sys,json
from grooves import *; from model import *
from scipy.ndimage import map_coordinates
def find(n,photo=None,step=18,near=6,out=None):
    photo=photo or n; img=cv2.imread(glob.glob(f'{D}/photos/{photo if photo[-1].isdigit() else photo+"-0"}.*')[0]); H=np.array(json.load(open(f'{D}/fit/{photo}-g.json'))['H'])
    V=cv2.GaussianBlur(np.minimum(img.max(2),160).astype(np.float32),(0,0),1); Hi=np.linalg.inv(H); L=1.3925
    for i,m in enumerate(np.array([d[0] for d in discs(n,L)])[:REAL.get(n,99)]):
        r=[]
        for f in ((),(1,),(-1,),(1,-1)):
            P=[(np.array(q)-m,k) for q,k in cuts([(m,0,f)],L,n in PLUS).items() if np.linalg.norm(np.array(q)-m)>.01]
            for a in np.arange(0,360,near):
                s=c=0
                for q,k in P:
                    p=turned(q,a)+ (U[k][::6]@np.array([[np.cos(np.radians(a)),np.sin(np.radians(a))],[-np.sin(np.radians(a)),np.cos(np.radians(a))]])); p=apply(Hi,p+m)
                    v=map_coordinates(V,[p[:,1],p[:,0]],order=1); s+=v.sum(); c+=len(v)
                r.append((round(float(s/c),1),int(a),f))
        r.sort(); print(n,i,[q for q in r[:3]],'->',[(q-r[0][1]) for q in ()] or '')
if __name__=='__main__':
    for n in sys.argv[2:]: find(n)
