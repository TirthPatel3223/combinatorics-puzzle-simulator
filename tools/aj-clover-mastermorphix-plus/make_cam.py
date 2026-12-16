"""Pose .npy (fit_pose format, scale S=0.5) -> camera JSON for render.gen.ts."""
import sys, json
import numpy as np, cv2
p = np.load(sys.argv[1]); S = 0.5
W, H = int(sys.argv[3]), int(sys.argv[4])
R, _ = cv2.Rodrigues(p[:3])
json.dump({'R': R.ravel().tolist(), 't': p[3:6].tolist(), 'f': float(p[6] / S), 'cx': W / 2, 'cy': H / 2, 'W': W, 'H': H,
           'rs': float(p[7]), 'rb': float(p[8]), 'b': float(p[9])}, open(sys.argv[2], 'w'))
print(open(sys.argv[2]).read())
