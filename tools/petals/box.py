import camera,sys,cv2,json,numpy as np
from layouts import *
camera.LAYOUT=dict(LAYOUT); camera.LAYOUT['pocket-geranium']=lambda L:[np.zeros(2),L*e(0),(L/PHI+L)*e(0)]
camera.P['pocket-geranium']=[(341,336),(540,336),(655,336)]; camera.R['pocket-geranium']=131
camera.MASK=dict(camera.MASK); camera.MASK['pocket-geranium-1']=(75,40)
camera.run('pocket-geranium',1)
D=sys.argv[1].rsplit('/',1)[0]
j=json.load(open(f'{D}/fit/pocket-geranium-1.json')); H=np.array(j['H']); img=cv2.imread(f'{D}/photos/pocket-geranium-1.jpg'); L=j['L']; S=400
A=np.array([[S,0,S*1.1],[0,-S,S*1.1],[0,0,1.]]); v=cv2.warpPerspective(img,A@H,(int(S*4.5),int(S*2.2)),flags=cv2.INTER_CUBIC); cv2.imwrite(f'{D}/fit/q.png',v)
