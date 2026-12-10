"""Make the sticker masks the fits read. Run first, then fit_face.py, fit_ball.py and fit_radius.py.

    python -I tools/multiskewb/masks.py <photo folder>

The photo folder (not part of the repository) holds:
  face185.jpg  screenshot of youtube.com/watch?v=0u6YsuEowrI at 3:05, cropped to the video
  cz_desc.png  the mechanism photo from the Cubezz listing (images/upload/Image/YX1056B-1.png)
"""
import os
import sys

import cv2
import numpy as np


def white(img, max_saturation, min_value):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    mask = ((hsv[:, :, 1] < max_saturation) & (hsv[:, :, 2] > min_value)).astype(np.uint8) * 255
    return cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))


def main(folder):
    # The face-on frame: its white areas, less the background (which touches the picture's edge).
    mask = white(cv2.imread(os.path.join(folder, "face185.jpg"))[:, :836], 70, 120)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=4)
    height, width = mask.shape
    out = np.zeros_like(mask)
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area > 600 and x > 0 and y > 0 and x + w < width and y + h < height:
            out[labels == i] = 255
    cv2.imwrite(os.path.join(folder, "face_white.png"), out)

    # The mechanism photo: the ball, enlarged three times.
    crop = cv2.imread(os.path.join(folder, "cz_desc.png"))[150:430, 200:460]
    ball = cv2.resize(crop, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    cv2.imwrite(os.path.join(folder, "ball.png"), ball)
    cv2.imwrite(os.path.join(folder, "ball_white.png"), white(ball, 60, 200))


if __name__ == "__main__":
    main(sys.argv[1])
