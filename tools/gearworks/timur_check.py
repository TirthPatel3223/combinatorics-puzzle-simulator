import outlines as o, cv2, numpy as np, json
o.PUZZLES['timurx']=dict(sym='D4',pieces=dict(edge=dict(axis=(0,1,1),x=(1,0,0),fold=2,seeds=[(0,.85)],rim=0,r=.72),corner=dict(axis=(1,1,1),x=(0,0,1),fold=3,seeds=[(.8,.8)],rim=0,r=.8)))
o.FACES['timurx']=o.FACES['timur']; o.run('timurx')
for n in ('edge','corner'):
    p=np.array(json.load(open(o.OUT+'/timurx.json'))['pieces'][n]['points']); r=np.hypot(*p.T); a=np.degrees(np.arctan2(p[:,1],p[:,0]))%360
    q=np.arange(0,360,1.); i=np.argsort(a); R=np.array([r[(abs((a-t+180)%360-180)<4)].max() if (abs((a-t+180)%360-180)<4).any() else 0 for t in q])
    pk=[(int(t),round(float(R[k]),3)) for k,t in enumerate(q) if R[k]>=max(R[(k+np.arange(-12,13))%360])-1e-9 and R[k]>R[(k-9)%360]*1.02]
    print(n,pk)
