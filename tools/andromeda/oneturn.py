"""Compare the app's model after each single turn with a photo of the real puzzle after one turn.

    python -I tools/andromeda/oneturn.py camera    # fit the photo's camera
    npx vitest run -c tools/andromeda/vitest.config.ts turned
    python -I tools/andromeda/oneturn.py           # find the turn and its angle, write oneturn.png

The photo (ziicube/zc_04.jpg) shows the puzzle with F (green) up, L (orange) left and D (yellow)
right, one cap near the F-L-D corner turned. Its six outline corners are those hexagon.py finds.
Result: the Dfl cap at 54 degrees clockwise. The first stop is 65.19, so presumably photographed
mid-turn. This confirms the cap and the pieces it carries, not the stop angles.
"""

from __future__ import annotations

import base64
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize

sys.path.insert(0, str(Path(__file__).resolve().parent))
from camera import HEX_MODEL
from common import OUT, PHOTOS, project

CORNERS = np.array([[71, 222], [387, 68], [822, 171], [815, 659], [512, 858], [85, 715]], float)
BACKGROUND, BLACK, ORANGE, YELLOW, GREEN, OTHER = range(6)
PAINT = {BACKGROUND: (255, 255, 255), BLACK: (22, 20, 20), ORANGE: (19, 106, 255), YELLOW: (31, 210, 255), GREEN: (79, 169, 17), OTHER: (200, 60, 180)}


def fit(w: int, h: int) -> tuple[np.ndarray, float]:
    best = None
    for f in (1.5 * w, 3 * w, 6 * w, 12 * w):
        K = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1]], float)
        ok, r, t = cv2.solvePnP(HEX_MODEL, CORNERS, K, None, flags=cv2.SOLVEPNP_ITERATIVE)
        if not ok:
            continue
        res = optimize.least_squares(
            lambda c: (project(HEX_MODEL, c, (w, h)) - CORNERS).ravel(), np.concatenate([r.ravel(), t.ravel(), [f]]), method="lm", x_scale="jac"
        )
        rms = float(np.sqrt(np.mean(res.fun**2)))
        if res.x[5] > 0 and res.x[6] > 0 and (best is None or rms < best[1]):
            best = (res.x, rms)
    assert best is not None
    return best


def photo_classes(img: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    hue, sat, val = (hsv[..., i].astype(int) for i in range(3))
    out = np.full(hue.shape, BACKGROUND, np.uint8)
    out[val < 95] = BLACK
    vivid = (sat > 120) & (val >= 95)
    out[vivid & (hue >= 3) & (hue < 21)] = ORANGE
    out[vivid & (hue >= 21) & (hue < 38)] = YELLOW
    out[vivid & (hue >= 38) & (hue < 95)] = GREEN
    return out


def agreement(photo: np.ndarray, model: np.ndarray, where: np.ndarray) -> float:
    """Share of the cube's pixels (in either image) with the same colour."""
    area = where & ((photo != BACKGROUND) | (model != BACKGROUND))
    area[860:] = False  # the shop's watermark band
    return float(np.mean(photo[area] == model[area]))


if __name__ == "__main__":
    img = cv2.imread(str(PHOTOS / "ziicube" / "zc_04.jpg"))
    h, w = img.shape[:2]
    if sys.argv[1:] == ["camera"]:
        cam, rms = fit(w, h)
        r, _ = cv2.Rodrigues(cam[:3])
        (OUT / "oneturn_camera.json").write_text(json.dumps({"r": r.ravel().tolist(), "t": cam[3:6].tolist(), "f": cam[6], "w": w, "h": h}))
        print(f"camera fit rms {rms:.1f} px, focal {cam[6]:.0f}")
        sys.exit()

    states = {k: np.frombuffer(base64.b64decode(v), np.uint8).reshape(h, w) for k, v in json.loads((OUT / "oneturn_states.json").read_text()).items()}
    photo = photo_classes(img)
    # Only where the candidates differ from one another can the photo tell them apart.
    stack = np.stack(list(states.values()))
    differ = (stack != stack[0]).any(axis=0)
    everywhere = np.ones((h, w), bool)
    sweep = {int(n.split("@")[1]): agreement(photo, s, differ) for n, s in states.items() if "@" in n}
    top = sorted(sweep, key=lambda d: -sweep[d])[:5]
    print("Dfl at any angle (degrees, negative = clockwise):", ", ".join(f"{d} -> {sweep[d]:.3f}" for d in top))
    ranked = sorted((n for n in states if "@" not in n), key=lambda n: -agreement(photo, states[n], differ))
    print("state   agreement where states differ / over the whole cube")
    for name in ranked[:6] + (["solved"] if "solved" not in ranked[:6] else []):
        print(f"  {name:6s} {agreement(photo, states[name], differ):.3f} / {agreement(photo, states[name], everywhere):.3f}")

    # The sheet shows the cap at the angle that fits the photo, which need not be a stop.
    best = states[f"Dfl@{top[0]}"]
    painted = np.zeros_like(img)
    for k, bgr in PAINT.items():
        painted[best == k] = bgr
    outlines = img.copy()
    stickers = (best >= ORANGE).astype(np.uint8)
    cv2.drawContours(outlines, cv2.findContours(stickers, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)[0], -1, (255, 0, 255), 1)
    sheet = np.hstack([img, painted, outlines])
    for i, text in enumerate(("photo", f"3D model, Dfl at {-top[0]} deg clockwise", "photo + 3D sticker outlines")):
        cv2.putText(sheet, text, (i * w + 12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 2)
    cv2.imwrite(str(OUT / "oneturn.png"), sheet)
