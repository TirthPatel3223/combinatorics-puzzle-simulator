"""Layovers of the Devil Fruits, whose cameras were fitted to their cut lines and stems (fruit-poses.json): outline, and grooves or spots.
   fruitlay.py       needs the meshes of quicklook.gen.ts; writes fit-out/newbodies/fruit-<photo>.png"""
import sys,json,numpy as np; from PIL import Image; from scipy import ndimage as nd
sys.path.insert(0,'tools/assorted'); import rast
F=json.load(open('tools/assorted/fruit-poses.json')); P='dev-assets/shells/photos/'; W=520
def otsu(x):
    h,e=np.histogram(x,128); c=np.cumsum(h); m=np.cumsum(h*(e[1:]+e[:-1])/2); n,t=c[-1],m[-1]; w=c*(n-c); s=np.where(w>0,(t*c-n*m)**2/np.maximum(w,1),0); return e[1:][np.argmax(s)]
def dice(a,b): return 2*(a&b).sum()/max(1,a.sum()+b.sum())
def parts(rgb,body,kind):
    """Grooves of the purple fruit, spots of the pink one; the green stem and the yellow middle belong to neither."""
    r,g,b=[rgb[...,i] for i in range(3)]; hi,lo=rgb.max(2),rgb.min(2); skin=body&(r>=g*.98)&(b>g*.75)
    if kind=='v1': v=rgb.sum(2); m=nd.gaussian_filter(np.where(skin,v,0),W/14)/np.maximum(nd.gaussian_filter(skin.astype(float),W/14),1e-3); return nd.binary_opening(skin&(v<.72*m)),skin
    v=(r-g)/np.maximum(r,1); return skin&(v>otsu(v[skin])),skin
for kind,mesh,keys in (('v1','zepuzzles-devil-fruit-2x2-v1',('P1','P3','G1','G4')),('v2','zepuzzles-devil-fruit-2x2-v2',('K1','K10','K8','K9'))):
    me=rast.load(f'fit-out/newbodies/mesh/{mesh}.mesh')
    for k in keys:
        q=F[k]; im=Image.open(P+q['f']).convert('RGB'); s=im.size[0]/W; H=int(im.size[1]/s); rgb=np.array(im.resize((W,H),2)).astype(float)
        body=(rgb.max(2)-rgb.min(2))/np.maximum(rgb.max(2),1)>.2; body=nd.binary_opening(nd.binary_closing(body,iterations=2),iterations=2); l,n=nd.label(body); body=nd.binary_fill_holes(l==1+np.argmax(np.bincount(l.ravel())[1:]))
        f=q['R']*np.sqrt(q['D']**2-1)/s; c=np.array(q['c'])/s; R=q['R']/s; yy,xx=np.mgrid[:H,:W]; inner=np.hypot(xx-c[0],yy-c[1])<.86*R
        def score(turn):
            a,hit=rast.draw(me,np.array(q['W'])@turn,c,f,q['D'],W,H,ss=1,shade=False); hit=hit>0
            near=np.hypot(xx-c[0],yy-c[1])<1.03*R
            m,_=parts(a,hit,kind); p,_=parts(rgb,body,kind); grow=lambda z:nd.binary_dilation(z,iterations=max(1,int(R*.012)))
            p,m=p&inner,m&inner
            return a,hit,m,p,dice(hit&near,body&near),dice(grow(m),grow(p))
        green=lambda z:nd.binary_opening((z[...,1]>z[...,0]*1.12)&(z[...,1]>z[...,2]*1.08)&(z.max(2)-z.min(2)>25)); a,hit,m,p,o,d=score(np.eye(3)); st=dice(green(a)&hit,green(rgb)); t=np.array([[0,0,1],[0,1,0],[-1,0,0]],float); wrong=[score(np.linalg.matrix_power(t,i))[5] for i in (1,2,3)]
        print(f'{mesh} {k} {q["f"]}: ball {o:.3f} {"grooves" if kind=="v1" else "spots"} {d:.3f} stem {st:.3f}; turned by quarters {" ".join(f"{x:.2f}" for x in wrong)}',flush=True)
        ov=np.stack([np.where(p,60,235),np.where(m,60,235),np.full(p.shape,235)],2)
        Image.fromarray(np.concatenate([rgb,a,(rgb+a)/2,ov],1).clip(0,255).astype(np.uint8)).save(f'fit-out/newbodies/fruit-{k}.png')
