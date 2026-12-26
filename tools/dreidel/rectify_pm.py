import cv2, numpy as np, json, sys
img = cv2.imread('dev-assets/limcube-dreidel/photos/pm_solved.jpg')
# image-space cube corners (px), picked by eye on the 1501x1600 photo
C = json.load(open('dev-assets/limcube-dreidel/pm_corners.json'))
N = 900
def rect(name, pts):
    src = np.float32(pts)
    dst = np.float32([[0,0],[N,0],[N,N],[0,N]])
    H = cv2.getPerspectiveTransform(src, dst)
    out = cv2.warpPerspective(img, H, (N,N), flags=cv2.INTER_CUBIC)
    cv2.imwrite(f'dev-assets/limcube-dreidel/crops/pm_{name}.png', out)
for k,v in C.items(): rect(k, v)
