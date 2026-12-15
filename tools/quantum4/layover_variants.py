"""Face-on photo layover for the mf8 Quantum Cube V1, V2 and V3 (and V4 as a control).

Each real photo of a face is rectified onto the canonical F face (x right, y up, [-1, 1]^2) from the four outer
plastic corners of that face, then its sticker mask (bright vinyl against black plastic) is compared with the final
sticker outlines exported by `tools/quantum4/export_variants.gen.ts`.

Registration uses only the four outer plastic corners, each free to move by 4% of the face side (the by-eye picks are
good to about 3%), so the sticker shapes and cut lines stay an independent check. Every photo is also scored against the other variants' models: the
photo of a variant must score clearly best against its own model.

Run (after `npx vitest run --config tools/quantum4/vitest.config.ts tools/quantum4/export_variants.gen.ts`):
    python tools/quantum4/layover_variants.py
Outputs go to fit-out/quantum-v123/.
"""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "dev-assets" / "quantum-v123"
PHOTOS = DATA / "photos"
OUT = ROOT / "fit-out" / "quantum-v123"
OUT.mkdir(parents=True, exist_ok=True)
N = 800

# (variant, name, photo, corners in photo pixels (any cyclic start, clockwise: TL, TR, BR, BL when upright), note)
PHOTOS_LIST = [
    ("v1", "compare-1", PHOTOS / "compare-v1-v2-v3.jpg", [(632, 835), (1540, 830), (1630, 1692), (548, 1697)], "shop comparison photo, label 1", 0, "bright"),
    ("v1", "thecubicle-air-black", PHOTOS / "tc-v1-mf8_20Quantum_20Cube_20Air_20-_20Black.png", [(302, 258), (630, 203), (627, 463), (306, 553)], "TheCubicle 'Quantum Cube Air' (V1) black, logo face", 0, "bright"),
    ("v1", "museum-12974-1", PHOTOS / "tp1-1-up.png", [(28, 305), (462, 28), (1030, 298), (530, 592)], "Twisty Puzzles museum item 12974, photo 1 (350 px source)", None, "bright"),
    ("v2", "compare-2", PHOTOS / "compare-v1-v2-v3.jpg", [(1183, 203), (1996, 205), (2031, 822), (1171, 822)], "shop comparison photo, label 2", 0, "bright"),
    ("v2", "thecubicle-Km7", PHOTOS / "tc-v2-1764213578Km7.jpg", [(180, 185), (722, 185), (722, 728), (183, 728)], "TheCubicle V2 product photo (yellow face, front on)", 0, "bright"),
    ("v3", "thecubicle-black04-white", PHOTOS / "tc-v3-mf8QuantumCubeV3black04.jpg", [(153, 802), (1776, 1329), (1747, 2440), (497, 1850)], "TheCubicle V3 black, logo face (3/4 view)", None, "bright"),
    ("v3", "thecubicle-black03-top", PHOTOS / "tc-v3-mf8QuantumCubeV3black03.jpg", [(442, 884), (1547, 349), (2733, 756), (1628, 1640)], "TheCubicle V3 black, top face (3/4 view)", None, "bright"),
    ("v1", "thecubicle-v1-white-body", PHOTOS / "amg-up.png", [(38, 190), (575, 252), (578, 918), (42, 806)], "TheCubicle V1 stickerless-body photo, yellow left face", None, "sat"),
]


def load_model(variant: str) -> list[dict]:
    with open(DATA / f"model_{variant}_F.json", "r", encoding="utf-8") as f:
        return json.load(f)["stickers"]


def raster_model(stickers: list[dict], scale: float = 1.0, dx: float = 0.0, dy: float = 0.0, mirror: bool = False):
    mask = np.zeros((N, N), np.uint8)
    per = []
    for st in stickers:
        pts = np.asarray(st["poly"], np.float64)
        if mirror:
            pts = pts * [-1.0, 1.0]
        pts = pts * scale
        px = (pts[:, 0] + 1) / 2 * (N - 1) + dx
        py = (1 - pts[:, 1]) / 2 * (N - 1) + dy
        ip = np.round(np.stack([px, py], 1)).astype(np.int32).reshape(-1, 1, 2)
        m = np.zeros((N, N), np.uint8)
        cv2.fillPoly(m, [ip], 255, lineType=cv2.LINE_AA)
        mask = np.maximum(mask, m)
        per.append((st["kind"], m))
    return mask, per


def rectify(img: np.ndarray, corners: list[tuple[float, float]], rot: int = 0) -> np.ndarray:
    c = list(corners)
    c = c[rot:] + c[:rot]
    src = np.float32(c)
    dst = np.float32([[0, 0], [N - 1, 0], [N - 1, N - 1], [0, N - 1]])
    return cv2.warpPerspective(img, cv2.getPerspectiveTransform(src, dst), (N, N), flags=cv2.INTER_CUBIC)


def sticker_mask(rect: np.ndarray, mode: str = "bright") -> np.ndarray:
    """Vinyl against plastic. `bright`: vinyl against black plastic, thresholded at 45% of the face's 90th-percentile
    brightness. `sat`: saturated coloured vinyl against white plastic."""
    if mode == "sat":
        hsv = cv2.cvtColor(cv2.GaussianBlur(rect, (0, 0), 1.5), cv2.COLOR_BGR2HSV)
        m = (((hsv[:, :, 1] > 85) & (hsv[:, :, 2] > 110)).astype(np.uint8)) * 255
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        return m
    v = cv2.GaussianBlur(np.max(rect, axis=2), (0, 0), 2.0)
    thr = max(60.0, 0.45 * float(np.percentile(v, 90)))
    _, m = cv2.threshold(v, thr, 255, cv2.THRESH_BINARY)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    return m


def dice(a: np.ndarray, b: np.ndarray) -> float:
    a, b = a > 0, b > 0
    return 2.0 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))


def best_registration(photo_mask: np.ndarray, stickers: list[dict], mirror: bool = False):
    """Small shift/scale search around the corner registration. Returns (dice, scale, dx, dy)."""
    best = (-1.0, 1.0, 0.0, 0.0)
    for s in (0.975, 0.99, 1.0, 1.01, 1.025):
        for dx in range(-10, 11, 5):
            for dy in range(-10, 11, 5):
                mask, _ = raster_model(stickers, s, dx, dy, mirror)
                d = dice(mask, photo_mask)
                if d > best[0]:
                    best = (d, s, dx, dy)
    return best


def refine_corners(img: np.ndarray, corners, rot: int, stickers: list[dict], mirror: bool = False, span_frac: float = 0.04, mode: str = "bright"):
    """Let the four outer corners move by up to 4% of the face side each (Powell on the sticker-mask Dice).

    The corner picks are by eye (+-15 px), so this removes the pick error; the sticker shapes, cut lines and piece
    pattern are not fitted. The same refinement is applied to every model a photo is scored against.
    """
    from scipy import optimize

    base = np.float64(corners[rot:] + corners[:rot])
    side = float(np.mean([np.linalg.norm(base[i] - base[(i + 1) % 4]) for i in range(4)]))
    span = span_frac * side
    model_mask, _ = raster_model(stickers, mirror=mirror)
    model_blur = cv2.GaussianBlur(model_mask, (0, 0), 2.0)

    def rect_for(x: np.ndarray) -> np.ndarray:
        c = base + np.clip(x, -span, span).reshape(4, 2)
        src = np.float32(c)
        dst = np.float32([[0, 0], [N - 1, 0], [N - 1, N - 1], [0, N - 1]])
        return cv2.warpPerspective(img, cv2.getPerspectiveTransform(src, dst), (N, N), flags=cv2.INTER_LINEAR)

    def cost(x: np.ndarray) -> float:
        pm = cv2.GaussianBlur(sticker_mask(rect_for(x), mode), (0, 0), 2.0)
        return -dice(model_blur > 127, pm > 127)

    res = optimize.minimize(cost, np.zeros(8), method="Powell", options={"xtol": 0.5 * span / 22.0, "ftol": 1e-4, "maxfev": 900})
    return -res.fun, rect_for(res.x)


def best_rotation(rect_img_fn, stickers, mode="bright"):
    """The face may be photographed with any corner up: pick the rotation of the corner list that fits best."""
    results = []
    for rot in range(4):
        rect = rect_img_fn(rot)
        pm = sticker_mask(rect, mode)
        mask, _ = raster_model(stickers)
        results.append((dice(mask, pm), rot))
    return max(results)


def components(mask: np.ndarray, min_area: int = 150) -> int:
    n, _, stats, _ = cv2.connectedComponentsWithStats((mask > 0).astype(np.uint8), connectivity=8)
    return sum(1 for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] >= min_area)


def family_scores(photo_mask: np.ndarray, per, s: float) -> dict[str, float]:
    out: dict[str, list[float]] = {}
    k = np.ones((13, 13), np.uint8)
    for kind, m in per:
        region = cv2.dilate(m, k)
        out.setdefault(kind, []).append(dice(m, cv2.bitwise_and(photo_mask, region)))
    return {k_: float(np.mean(v)) for k_, v in sorted(out.items())}


def main() -> None:
    models = {v: load_model(v) for v in ("v1", "v2", "v3", "v4")}
    rows = []
    for variant, name, path, corners, note, fixed_rot, mode in PHOTOS_LIST:
        img = cv2.imread(str(path))
        if img is None:
            print("missing", path)
            continue
        # work at <= 1600 px: scale the photo and the corners together
        f = min(1.0, 1600.0 / max(img.shape[:2]))
        if f < 1.0:
            img = cv2.resize(img, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
            corners = [(x * f, y * f) for x, y in corners]
        stickers = models[variant]
        rot = fixed_rot if fixed_rot is not None else best_rotation(lambda r: rectify(img, corners, r), stickers, mode)[1]
        rect0 = rectify(img, corners, rot)
        d0 = dice(raster_model(stickers)[0], sticker_mask(rect0, mode))
        d, rect = refine_corners(img, corners, rot, stickers, mode=mode)
        pm = sticker_mask(rect, mode)
        mask, per = raster_model(stickers)
        d = dice(mask, pm)
        s = 1.0
        # control 1: wrong variants' models on the same photo (each refined the same way)
        cross = {v2: (d if v2 == variant else refine_corners(img, corners, rot, st2, mode=mode)[0]) for v2, st2 in models.items()}
        # control 2: the mirror image of the model
        mir = refine_corners(img, corners, rot, stickers, mirror=True, mode=mode)[0]
        fam = family_scores(pm, per, s)
        rows.append((variant, name, rot, d0, d, cross, mir, components(pm), len(stickers), fam, note))

        # sheet: rectified photo | render | 50/50 blend | outlines on photo
        render = np.full((N, N, 3), (26, 28, 32), np.uint8)
        render[mask > 0] = (235, 235, 235)
        blend = cv2.addWeighted(rect, 0.5, render, 0.5, 0)
        outl = rect.copy()
        cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(outl, cnts, -1, (0, 0, 255), 2)
        sheet = np.hstack([rect, render, blend, outl])
        sheet = cv2.resize(sheet, (sheet.shape[1] // 2, sheet.shape[0] // 2), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(OUT / f"{variant}_{name}.jpg"), sheet)

    print(f"{'variant':7} {'photo':22} rot  raw   refined  | vs v1   v2    v3    v4   | mirror | comps photo/model")
    for variant, name, rot, d0, d, cross, mir, comps, nst, fam, note in rows:
        print(
            f"{variant:7} {name:22} {rot}   {d0:.3f}  {d:.3f}   | "
            + " ".join(f"{cross[v]:.3f}" for v in ("v1", "v2", "v3", "v4"))
            + f" | {mir:.3f}  | {comps}/{nst}"
        )
    print()
    for variant, name, *_rest in rows:
        pass
    for variant, name, rot, d0, d, cross, mir, comps, nst, fam, note in rows:
        print(f"{variant} {name}: " + ", ".join(f"{k} {v:.2f}" for k, v in fam.items()))
    (OUT / "scores.json").write_text(
        json.dumps(
            [
                {"variant": r[0], "photo": r[1], "rotation": r[2], "dice_raw": r[3], "dice_fitted": r[4], "cross": r[5], "mirror": r[6], "components": r[7], "stickers": r[8], "families": r[9], "note": r[10]}
                for r in rows
            ],
            indent=1,
        )
    )


if __name__ == "__main__":
    main()
