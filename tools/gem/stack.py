import cv2,sys,numpy as np
ims=[cv2.imread(f) for f in sys.argv[2:]]; W=1600; ims=[cv2.resize(a,(W,int(a.shape[0]*W/a.shape[1])),interpolation=cv2.INTER_AREA) for a in ims]
cv2.imwrite(sys.argv[1],np.vstack(ims))
