"""Layovers for the wedge cubes and the SQ224 Plus: corners give the pose, then outline and stickers refine it. bodyfit.py <photo key> ..."""
import sys,json,os,numpy as np; from PIL import Image; from scipy.optimize import least_squares,minimize; from scipy.spatial.transform import Rotation as Ro
sys.path.insert(0,'tools/assorted'); import rast
P='dev-assets/shells/photos/'; M='fit-out/newbodies/mesh/'
SQ1=[((-1,1,1),(583,143)),((-1,1,-1),(558,606)),((1,1,-1),(233,462)),((-1,-1,1),(816,62)),((-1,-1,-1),(778,440)),((0,1,0),(383,328)),((-1,1,0),(570,385))]
K={
'sq1':dict(f='sq224-plus-cube-ji-mod-1.jpg',m='sq224-plus',p=SQ1),
'sq2':dict(f='sq224-plus-cube-ji-mod-2.jpg',m='sq224-plus',p=[((1,-1,-1),(583,143)),((-1,-1,-1),(565,606)),((-1,-1,1),(233,468)),((1,1,-1),(816,62)),((-1,1,-1),(780,440)),((0,-1,0),(383,325))]),
'wa':dict(f='../../sq224/photos/cn_black.webp',m='witeden-sq224',p=[((-1,1.5,1),(234.7,236)),((-1,1.5,-1),(71,105.5)),((1,1.5,1),(429,119.5)),((1,1.5,-1),(259,14)),((0,1.5,0),(246.7,111)),((-1,-1.5,1),(235,484.7)),((-1,-1.5,-1),(103.9,353.3)),((1,-1.5,1),(398.9,372.8)),((0,0.5,1),(332.8,269.4)),((0,-0.5,1),(325,354.2)),((-1,0.5,0),(151,262.5)),((-1,-0.5,0),(158.3,345.8))]),
'wb':dict(f='../../sq224/photos/cz_3802_p_1377609775167.jpg',m='witeden-sq224',p=[((1,-1.5,1),(110,79.5)),((0,-1.5,1),(243.3,89.7)),((-1,-1.5,1),(380.8,103.6)),((1,1.5,1),(111.4,517.5)),((0,-1.5,0),(311.4,67.5)),((-1,-0.5,1),(382.2,256.4)),((-1,0.5,1),(383.6,412.8)),((0,-0.5,1),(245.6,240.3)),((0,0.5,1),(245.6,395.3)),((1,-0.5,1),(115.6,227.2)),((1,0.5,1),(114.2,377.2))]),
'v2c':dict(f='ccc-i-2.webp',m='calvins-x-2x2-v2',p=[((1,1,1),(812,440)),((1,-1,1),(812,1245)),((-1,1,1),(40,280)),((-1,-1,1),(70,1065)),((1,1,-1),(1225,148)),((-1,1,-1),(475,3)),((1,-1,-1),(1205,900)),((0,0,1),(440,760))]),
'v2s':dict(f='sk-ii-35546.jpg',m='calvins-x-2x2-v2',p=[((-1,1,1),(414,245)),((1,1,1),(414,742)),((-1,-1,1),(70,186)),((1,-1,1),(93,612)),((-1,1,-1),(731,165)),((1,1,-1),(716,608)),((0,0,1),(247,442))]),
'v3c':dict(f='ccc-i-3.webp',m='calvins-x-2x2-v3',p=[((1,-1,1),(840,448)),((-1,-1,1),(810,1248)),((1,1,1),(48,292)),((-1,1,1),(73,1070)),((1,-1,-1),(1209,149)),((1,1,-1),(459,6)),((-1,-1,-1),(1193,908)),((0,0,1),(437,766))]),
'v3s':dict(f='sk-iii-35545.jpg',m='calvins-x-2x2-v3',p=[((1,-1,-1),(145,145)),((1,1,-1),(655,150)),((-1,-1,-1),(145,652)),((-1,1,-1),(655,652)),((0,0,-1),(397,398))]),
}
def cam(x): return Ro.from_rotvec(x[:3]).as_matrix(),x[3:5],x[5]*np.exp(x[6]),np.exp(x[6])
def pose(k):
    X=np.array([a for a,_ in K[k]['p']],float); U=np.array([b for _,b in K[k]['p']],float); best=None; s=np.ptp(U[:,0])/2.6
    def F(x):
        W,c,f,D=cam(x); q=X@W.T; z=np.maximum(D-q[:,2],.3); return np.concatenate([(np.stack([c[0]+f*q[:,0]/z,c[1]-f*q[:,1]/z],1)-U).ravel()/s*10,[(x[6]-1.9)*.7]])
    for q in Ro.random(16,random_state=2).as_rotvec():
        o=least_squares(F,[*q,*U.mean(0),s,1.9]); best=o if best is None or o.cost<best.cost else best
    return best.x,np.sqrt(np.mean(F(best.x)[:-1]**2))/10
def masks(k,w):
    im=Image.open(P+K[k]['f']); a=np.array(im.convert('RGBA').resize((w,int(im.size[1]*w/im.size[0])),2)).astype(float); rgb=a[...,:3]; hi,lo=rgb.max(2),rgb.min(2)
    if a[...,3].min()<100: body=a[...,3]>128
    else: body=(lo<200)|(hi-lo>28)
    # Stickers: bright or coloured
    sat=(hi-lo)/np.maximum(hi,1); st=body&((hi>150)|((sat>.45)&(hi>75)))
    from scipy import ndimage as nd
    l,n=nd.label(nd.binary_closing(body,iterations=2)); body=nd.binary_fill_holes(l==1+np.argmax(np.bincount(l.ravel())[1:])); return rgb,body,(st|((lo>200)&body))&body,im.size[0]/w
def dice(a,b): return 2*np.minimum(a,b).sum()/(a.sum()+b.sum())
def shot(mesh,x,s,H,W):
    R,c,f,D=cam(x); im,hit=rast.draw(mesh,R,np.array(c)/s,f/s,D,W,H,ss=1,shade=False); st=hit*(np.abs(im-np.array([23,24,27])).max(2)>40); return im,hit,st
if __name__=='__main__':
    for k in sys.argv[1].split(','):
        x0,e=pose(k); mesh=rast.load(M+(sys.argv[2] if len(sys.argv)>2 else K[k]['m'])+'.mesh'); res=[]
        rgb,body,st,s=masks(k,240); H,W=body.shape
        U=np.array([1/300]*3+[1/2]*2+[1/2,1/40]); step=np.array([.02,.02,.02,3,3,3,.05])*1.0
        def cost(d,B=body,S=st,sc=s,shape=(H,W)):
            _,h,t=shot(mesh,x0+d*step*sc/ s,sc,*shape); return 2-dice(h,B)-dice(t,S)
        o=minimize(cost,np.zeros(7),method='Powell',options=dict(maxfev=330,xtol=1e-2,ftol=1e-4)); x=x0+o.x*step
        rgb,body,st,s=masks(k,600); H,W=body.shape; im,h,t=shot(mesh,x,s,H,W)
        print(k,os.path.basename(sys.argv[2]) if len(sys.argv)>2 else '','corner rms %.3f'%e,'outline %.3f stickers %.3f'%(dice(h,body),dice(t,st)),'D %.1f'%np.exp(x[6]),flush=True)
        json.dump(list(x),open(f'fit-out/newbodies/pose-{k}.json','w'))
        ov=np.stack([np.where(body,120*st+60,255),np.where(h>0,120*t+60,255),np.full(st.shape,255.)],2)
        Image.fromarray(np.concatenate([rgb,im,ov],1).clip(0,255).astype(np.uint8)).save(f'fit-out/newbodies/lay-{k}{("-"+sys.argv[2]) if len(sys.argv)>2 else ""}.png')
