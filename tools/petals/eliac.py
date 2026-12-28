import cv2,sys,json; import camera
from layouts import *; from outline import apply
camera.LAYOUT=dict(LAYOUT,**{'eliac-puzzle':lambda L:[np.zeros(2),(L-1.39+.62)*e(0)]}); camera.P['eliac-puzzle']=[(647,320),(730,320)]; camera.R['eliac-puzzle']=108
camera.MASK=dict(camera.MASK,**{'eliac-puzzle-0':(70,110)}); camera.run('eliac-puzzle')
D=sys.argv[1].rsplit('/',1)[0]; j=json.load(open(f'{D}/fit/eliac-puzzle-0.json')); H=np.array(j['H']); d=j['L']-1.39+.62; print('distance',d)
img=cv2.imread(f'{D}/photos/eliac-puzzle-0.jpg'); S=450
A=np.array([[S,0,S*1.1],[0,-S,S*1.1],[0,0,1.]]); v=cv2.warpPerspective(img,A@H,(int(S*(2.2+d)),int(S*2.2)),flags=cv2.INTER_CUBIC); cv2.imwrite(f'{D}/fit/q.png',v)
