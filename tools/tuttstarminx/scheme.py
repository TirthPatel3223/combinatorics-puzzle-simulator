"""Joins the faces seen in the photos into one colour scheme (names given by eye, places by the fitted cameras)."""
import sys,os,json; sys.path.insert(0,os.path.dirname(__file__))
from camera import *; from colours import tab
from scipy.spatial.transform import Rotation as Ro
N={'cubicle-3':{7:'white',13:'purple',22:'green',27:'orange',25:'darkred',15:'blue',2:'redP',3:'greenP',1:'blueP',9:'violetP',5:'yellowP'},
'cubicle-6':{10:'grey',17:'pink',30:'salmon',28:'mint',19:'sky',31:'lilac',3:'limeP',8:'orangeP',9:'hotP',4:'iceP',11:'creamP'},
'c-1':{14:'magenta',6:'creamP',21:'lilac',1:'iceP',26:'teal',24:'sky',25:'brown',18:'pale',12:'mint',0:'grey',5:'greenP'},
'c-2':{19:'pink',10:'limeP',30:'salmon',9:'grey',31:'periwinkle',11:'orangeP',29:'mint',17:'teal2',28:'violetH'},
'c-5':{23:'violetH',2:'blueP',13:'teal2',3:'limeP',20:'darkred',22:'brown2',8:'yellowP',12:'green',17:'periwinkle'},
'cubicle-1':{16:'orange',4:'white',28:'purple',8:'greenP',24:'blue',31:'green',0:'violetP',20:'brick',18:'darkred',10:'redP',17:'teal3'},
'cubicle-5':{0:'white',21:'purple',24:'orange',12:'green',16:'blue',20:'darkred',6:'greenP',1:'redP',4:'violetP',2:'blueP',8:'yellowP'},
'c-6':{15:'sky',5:'grey',25:'lilac',7:'creamP',29:'salmon',14:'mint',9:'hotP',27:'pale',26:'pink',1:'iceP',22:'magenta'}}
G=[]
v5=pent[0]; seen=[]
import itertools
def add(M):
    for S in seen:
        if np.abs(S-M).max()<1e-6: return False
    seen.append(M); return True
gens=[Ro.from_rotvec(pent[i]*2*np.pi/5).as_matrix() for i in (0,1)]; add(np.eye(3)); q=[np.eye(3)]
while q:
    m=q.pop()
    for g in gens:
        x=g@m
        if add(x): q.append(x)
PERM=[[int(np.argmax(AX@(g@AX[f]))) for f in range(32)] for g in seen]
glob={}; done={}
def merge(k,force=False):
    best=[]
    for i,pm in enumerate(PERM):
        ok=sum(glob.get(pm[f])==n for f,n in N[k].items()); bad=sum(pm[f] in glob and glob[pm[f]]!=n for f,n in N[k].items())+sum(n in glob.values() and glob.get(pm[f])!=n for f,n in N[k].items())
        best.append((ok-3*bad,ok,bad,i))
    best.sort(reverse=True); print(k,best[:3]); 
    if best[0][0]==best[1][0] and glob: print('  ambiguous'); 
    i=best[0][3]; done[k]=i
    for f,n in N[k].items(): glob.setdefault(PERM[i][f],n)
if __name__=='__main__':
    print(len(PERM))
    for k in ('cubicle-3','cubicle-5','cubicle-1','c-5','c-2','cubicle-6','c-6','c-1'): merge(k)
    for f in range(32): print(f,'P' if f<12 else 'H',glob.get(f),'opposite',glob.get(int(np.argmin(AX@AX[f]))),' '.join('%s:#%02x%02x%02x(%.2f)'%(k,*[int(x) for x in tab[k][g][1]],tab[k][g][0]) for k in done for g in range(32) if PERM[done[k]][g]==f and g in tab[k]))
    # The same faces in the app's frame: white on top (y), the green pentagon in front (z).
    glob[26]='turquoise'; glob[29]='amber'   # from cubicle-7 and cubicle-9: beside the violet pentagon
    inv={n:f for f,n in glob.items()}; y=AX[inv['white']]; g=AX[inv['greenP']]; z=g-y*(g@y); z/=np.linalg.norm(z); x=np.cross(y,z)
    M=np.array([x,y,z]); A=AX@M.T; az=np.degrees(np.arctan2(A[:,0],A[:,2]))
    el=np.arctan(.5); ring=lambda a,s:(np.cos(el)*np.sin(np.radians(a)),s*np.sin(el),np.cos(el)*np.cos(np.radians(a)))
    names=['U','F','R','BR','BL','L','D','DR','DBR','B','DBL','DL']; dirs=[(0,1,0)]+[ring(a,1) for a in (0,72,144,216,288)]+[(0,-1,0)]+[ring(a,-1) for a in (36,108,180,252,324)]
    for n,d in zip(names,dirs): print(n,glob[int(np.argmax(A@np.array(d)))],end='  ')
    print(); H=sorted(range(12,32),key=lambda f:-A[f,1])
    for r in range(4): print('ABCD'[r],[glob[f] for f in sorted(H[5*r:5*r+5],key=lambda f:round(720-az[f])%360)])
