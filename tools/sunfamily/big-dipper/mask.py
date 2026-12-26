"""Body mask of a photo by GrabCut, seeded from the photo's saturated and dark pixels."""
import cv2
import numpy as np


def body_mask(img):
    img = img.copy()
    if img.shape[:2] == (800, 800):
        img[660:745, 535:765] = 250  # the shop's watermark
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    seed = (((hsv[:, :, 1] > 90) & (hsv[:, :, 2] > 40)) | (hsv[:, :, 2] < 80)).astype(np.uint8)
    seed = cv2.morphologyEx(seed, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    cs, _ = cv2.findContours(seed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    big = [c for c in cs if cv2.contourArea(c) > 400]
    hull = cv2.convexHull(np.vstack(big))
    inside = np.zeros_like(seed)
    cv2.drawContours(inside, [hull], 0, 1, -1)
    m = np.full(seed.shape, cv2.GC_BGD, np.uint8)
    m[cv2.dilate(inside, np.ones((25, 25), np.uint8)) > 0] = cv2.GC_PR_BGD
    m[inside > 0] = cv2.GC_PR_FGD
    m[cv2.erode(seed, np.ones((3, 3), np.uint8)) > 0] = cv2.GC_FGD
    bg, fg = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(img, m, None, bg, fg, 6, cv2.GC_INIT_WITH_MASK)
    out = (((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.uint8)) * 255
    out = cv2.morphologyEx(out, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    cs, _ = cv2.findContours(out, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    res = np.zeros_like(out)
    cv2.drawContours(res, [max(cs, key=cv2.contourArea)], 0, 255, -1)
    return res
