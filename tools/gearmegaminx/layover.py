"""Shipped meshes (tools/gearmegaminx/export.gen.ts) laid over a photo through its fitted camera.
   python tools/gearmegaminx/layover.py <photo key> [mesh json]
Sheet: photo | render | 50/50 blend | photo with the render's outlines. Scores: Dice and IoU of the sticker mask over the whole puzzle."""
import sys; sys.path.insert(0,'tools/gearmegaminx')
from refine import *
import json
FAM=['corner','centre','edge','cog']
def zrender(mesh,p,pp,w,h):
    zb=np.full((h,w),1e9,np.float32); idb=np.full((h,w),-1,np.int32); R,_=cv2.Rodrigues(np.asarray(p[:3],float)); f=np.exp(p[6])
    for mi,m in enumerate(mesh):
        X=np.array(m['positions']).reshape(-1,3)@R.T+p[3:6]; I=np.array(m['indices']).reshape(-1,3)
        xy=np.stack([X[:,0]/X[:,2],X[:,1]/X[:,2]],1)*f+pp; iz=1/X[:,2]
        a,b,c=xy[I[:,0]],xy[I[:,1]],xy[I[:,2]]
        den=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0])
        # outward-facing triangles have one sign of the area; both are drawn, the z-buffer sorts it out
        for t in np.nonzero(np.abs(den)>1e-3)[0]:
            A,B,C=a[t],b[t],c[t]; x0=max(int(min(A[0],B[0],C[0])),0); x1=min(int(max(A[0],B[0],C[0]))+1,w-1); y0=max(int(min(A[1],B[1],C[1])),0); y1=min(int(max(A[1],B[1],C[1]))+1,h-1)
            if x1<x0 or y1<y0: continue
            gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1))
            u=((gx-A[0])*(C[1]-A[1])-(gy-A[1])*(C[0]-A[0]))/den[t]; v=((B[0]-A[0])*(gy-A[1])-(B[1]-A[1])*(gx-A[0]))/den[t]
            k=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)
            if not k.any(): continue
            z=1/(iz[I[t,0]]*(1-u-v)+iz[I[t,1]]*u+iz[I[t,2]]*v)
            if m['color']: z=z-.004
            s=zb[y0:y1+1,x0:x1+1]; q=k&(z<s); s[q]=z[q]; idb[y0:y1+1,x0:x1+1][q]=mi
    return zb,idb
def dice(a,b): return 2*(a&b).sum()/max(1,a.sum()+b.sum())
def compare(k,mesh,p,save=None,quiet=False):
    d=PH[k]; img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp=np.array([w/2,h/2])+(p[7:9] if len(p)>7 else 0); M=mask_img(img,*d.get('thr',(70,130)))>.5
    zb,idb=zrender(mesh,p,pp,w,h)
    st=np.array([m['color'] is not None for m in mesh]+[False]); fam=np.array([FAM.index(m['family']) if m['family'] in FAM else 9 for m in mesh]+[9])
    sil=idb>=0; S_=st[idb]; F_=fam[idb]; ph=M&cv2.dilate(sil.astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool)
    r=dict(all=dice(ph,S_),iou=(ph&S_).sum()/(ph|S_).sum())
    # the same on the faces seen within 60 degrees of straight on: a pixel belongs to the face its ray meets first
    Rm,_=cv2.Rodrigues(np.asarray(p[:3],float)); f=np.exp(p[6]); gx,gy=np.meshgrid(np.arange(w),np.arange(h)); ray=np.stack([(gx-pp[0])/f,(gy-pp[1])/f,np.ones((h,w))],-1)@Rm; eye=-Rm.T@p[3:6]
    N=np.array([(a,0,b*PHI) for a in(1,-1) for b in(1,-1)]+[(0,a*PHI,b) for a in(1,-1) for b in(1,-1)]+[(a*PHI,b,0) for a in(1,-1) for b in(1,-1)])/np.sqrt(1+PHI**2); fd=PHI**2/np.sqrt(1+PHI**2)
    den=ray@N.T; num=fd-N@eye; t=np.where(den<-1e-9,num/np.minimum(den,-1e-9),-1e9); fi=t.argmax(-1)
    ang=np.degrees(np.arccos([(eye-n*fd)@n/np.linalg.norm(eye-n*fd) for n in N])); front=(ang<=60)[fi]&(num<0)[fi]
    r['front']=dice(ph&front,S_&front); r['nfront']=int((ang<=60).sum())
    for i,f in enumerate(FAM):
        a=S_&(F_==i); o=S_&(F_!=i); band=cv2.dilate(a.astype(np.uint8),np.ones((9,9),np.uint8)).astype(bool)&~o
        r[f]=dice(ph&band&front,a&front)
    if not quiet: print(k,{a:round(float(b),3) for a,b in r.items()})
    if save:
        col=np.full((len(mesh)+1,3),28,np.uint8); col[-1]=255
        for i,m in enumerate(mesh):
            if m['color']: c=m['color'].lstrip('#'); col[i]=[int(c[4:6],16),int(c[2:4],16),int(c[:2],16)]
        ren=col[idb]; bl=(img*.5+ren*.5).astype(np.uint8); ov=img.copy(); ys,xs=np.nonzero(sil); 
        cs,_=cv2.findContours(S_.astype(np.uint8),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov,cs,-1,(255,0,255),max(1,round(w/900)))
        y0,y1,x0,x1=max(ys.min()-15,0),ys.max()+15,max(xs.min()-15,0),xs.max()+15
        sh=np.hstack([q[y0:y1,x0:x1] for q in (img,ren,bl,ov)]); cv2.imwrite(save,sh if sh.shape[1]<3400 else cv2.resize(sh,None,fx=3400/sh.shape[1],fy=3400/sh.shape[1],interpolation=cv2.INTER_AREA))
    return r
if __name__=='__main__':
    k=sys.argv[1]; mesh=json.load(open(OUT+(sys.argv[2] if len(sys.argv)>2 else 'mesh-solved.json')))
    compare(k,mesh,np.load(OUT+k+'-cam.npy'),OUT+f'layover-{k}.png')
