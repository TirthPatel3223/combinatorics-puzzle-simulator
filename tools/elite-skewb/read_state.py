"""Read the colour of every visible sticker off TheCubicle's photo, which shows a real puzzle a few
turns from solved (green top, white front, orange right). match.gen.ts then looks for the turns.

    python tools/elite-skewb/fit.py --cameras
    python tools/elite-skewb/read_state.py
    npx vitest run -c tools/elite-skewb/vitest.config.ts match
"""
import json

import cv2
import numpy as np

from fit import OUT, PHOTOS, SCALE, project

def sticker_points():
    """The middle of each of the 25 stickers of a face, in the face's own coordinates (p, q)."""
    # centre, strips and small squares: given along the face diagonals u = p + q, v = p - q
    # (the centre is sampled off its middle, where the white one carries the mf8 logo)
    bands = [(0.6, 0), *((s * k, 0) for k in (0.75, 1.25) for s in (1, -1)),
             *((0, s * k) for k in (0.75, 1.25) for s in (1, -1)),
             *((s * 0.75, t * 0.75) for s in (1, -1) for t in (1, -1))]
    out = [((u + v) / 2, (u - v) / 2) for u, v in bands]
    # corner triangles, then the two small triangles beside the middle of each side
    for s, t in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        out += [(s * 5 / 6, t * 5 / 6), (s * 0.9, t * 0.25), (s * 0.25, t * 0.9)]
    return out


def colour(hsv):
    h, s, v = np.median(hsv.reshape(-1, 3), axis=0)
    if s < 70:
        return "white" if v > 120 else "black"
    return "green" if 30 < h < 90 else "orange" if 5 < h <= 30 else f"hue{int(h)}"


def main():
    cam = next(c for c in json.loads((OUT / "cameras.json").read_text()) if c["name"] == "cubicle-corner")
    hsv = cv2.cvtColor(cv2.imread(str(PHOTOS / "cubicle-corner.png")), cv2.COLOR_BGR2HSV)
    R, t = np.array(cam["R"]).reshape(3, 3), np.array(cam["t"])
    f, c = np.array(cam["f"]) / SCALE, np.array(cam["c"]) / SCALE
    seen = []
    for axis, face in ((1, "+y"), (2, "+z"), (0, "+x")):
        for p, q in sticker_points():
            x = np.ones(3)
            x[[k for k in range(3) if k != axis]] = p, q
            y = R @ x + t
            u, v = (f * y[:2] / y[2] + c).round().astype(int)
            seen.append({"face": face, "at": x.tolist(), "colour": colour(hsv[v - 2:v + 3, u - 2:u + 3])})
    (OUT / "state.json").write_text(json.dumps(seen))
    for face in ("+y", "+z", "+x"):
        names = [s["colour"] for s in seen if s["face"] == face]
        print(face, len(names), "stickers:", {n: names.count(n) for n in sorted(set(names))})


if __name__ == "__main__":
    main()
