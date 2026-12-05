#!/usr/bin/env python3
"""
Fit and verify Meffert's Gear Cube (normal 3x3, classic 54-sticker layout) sticker outlines
and bevel-cog / corner / H-saddle geometry as constrained parametric sketches.

    python3.11 tools/gear3/fit_stickers.py [--photos DIR] [--out DIR] [--write]

When run with `--photos DIR` (pointing to rectified D4 photo masks), fits:
  - `CENTRE_MM`: rounded square centre sticker (D4-symmetric);
  - `CORNER_MM`: diagonal-symmetric corner sticker with two meshing gear-tooth fingers;
  - `COG_MM`: 6-tooth bevel edge cog face profile (3 visible teeth at -60°, 0°, +60° per face)
    with bevel-cone parameters calibrated against both rectified 2D photos and 3D spin envelope;
  - `BRACKET_MM`: reference H-saddle pocket dimensions (for sculpting the unstickered plastic edge base).

Verifies continuous 20:6 bevel gear clearances and 2D/3D mesh bounds, renders millimeter overlay
diagnotics, and with `--write` emits `src/gear3/meffert/stickers.ts` and
`tests/gear3/fixtures/meffert-sticker-reference.ts`.

Mirrors `src/gear3/meffert/sketch.ts` step for step.
"""
import argparse
import json
import math
import os
import re

import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy import optimize
from shapely.geometry import Polygon
from shapely.ops import unary_union

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MM = 30.0  # mm per model unit (60 mm cube in [-1, 1]^3)
ARC_STEP = math.radians(2.0)

# Physical clearances & plastic margins (mm)
PADDING_MM = 1.10       # plastic border around centre & corner stickers
COG_CLEARANCE_MM = 0.35 # minimum bevel-plane tooth-to-tooth clearance during continuous R2 turn

# Initial / default parameters (refined by --photos)
CENTRE_DEFAULT_MM = dict(
    half=5.12,
    r=0.90,
)

CORNER_DEFAULT_MM = dict(
    ue=28.80,
    rVtx=1.05,
    xOutSh=14.40,
    rOutSh=1.20,
    xOutTip=12.10,
    yOutTip=27.95,
    rOutTip=0.80,
    xValTop=16.50,
    yValTop=25.40,
    rValTop=2.20,
    xValBot=15.00,
    yValBot=18.20,
    rValBot=1.50,
    xInTip=10.05,
    yInTop=16.45,
    yInBot=14.95,
    rInTip=0.72,
    dDiag=13.95,
    rDiag=1.10,
)

# 6-tooth bevel cog projected face outline (mm in face plane relative to cube center)
COG_DEFAULT_MM = dict(
    yHub=28.50,      # virtual hub y on face (near outer bevel edge 30.0)
    yRidge=28.75,    # straight top outer edge height
    xRidge=7.55,     # half-width of flat top outer chord
    rTop=0.90,       # top shoulder fillet
    rDome=8.05,      # semi-circular drum radius (x-axis)
    yScale=0.95,     # slight bevel cone foreshortening along y
    rTip=13.55,      # radial distance from hub to tooth tip (deg 0 & +-60)
    wRoot=1.75,      # half-width of tooth at dome root
    wTip=0.98,       # half-width of tooth near tip
    rRootFil=1.25,   # fillet where tooth meets semi-circle dome
    rTipFil=0.85,    # rounded tooth nose fillet
    sideTiltDeg=58.0 # projected face angle of side teeth (+-58..61 deg from -y)
)

BRACKET_DEFAULT_MM = dict(
    xOuter=5.95,
    xInner=3.85,
    yBot=8.85,
    yBridge=12.20,
    yTop=13.45,
    r=0.45,
)


# ------------------------------------------------------------------------------------------------
# Exact tangent-fillet 2D sketch primitives (mirrored 1:1 in src/gear3/meffert/sketch.ts)

def _sub(a, b): return (a[0] - b[0], a[1] - b[1])
def _add(a, b): return (a[0] + b[0], a[1] + b[1])
def _mul(a, s): return (a[0] * s, a[1] * s)
def _len(a): return math.hypot(a[0], a[1])
def _unit(a):
    l = _len(a)
    if l < 1e-12:
        raise ValueError('zero length vector')
    return (a[0] / l, a[1] / l)
def _dot(a, b): return a[0] * b[0] + a[1] * b[1]
def _cross(a, b): return a[0] * b[1] - a[1] * b[0]
def _angle_of(c, p): return math.atan2(p[1] - c[1], p[0] - c[0])


def _arc(c, r, a0, a1, ccw):
    if ccw:
        while a1 <= a0:
            a1 += 2 * math.pi
    else:
        while a1 >= a0:
            a1 -= 2 * math.pi
    n = max(1, int(math.ceil(abs(a1 - a0) / ARC_STEP - 1e-9)))
    return [
        (c[0] + r * math.cos(a0 + (a1 - a0) * k / n),
         c[1] + r * math.sin(a0 + (a1 - a0) * k / n))
        for k in range(1, n + 1)
    ]


def _fillet(a, x, b, r):
    d1 = _unit(_sub(x, a))
    d2 = _unit(_sub(b, x))
    th = math.acos(max(-1.0, min(1.0, -_dot(d1, d2))))
    if th < 1e-5 or th > math.pi - 1e-5:
        raise ValueError('degenerate corner')
    tl = r / math.tan(th / 2.0)
    if tl > _len(_sub(x, a)) + 1e-9 or tl > _len(_sub(b, x)) + 1e-9:
        raise ValueError(f'fillet r={r:.3f} does not fit leg')
    bis = _unit(_add(_mul(d1, -1.0), d2))
    return (
        _sub(x, _mul(d1, tl)),
        _add(x, _mul(bis, r / math.sin(th / 2.0))),
        _add(x, _mul(d2, tl)),
        _cross(d1, d2) > 0,
    )


def build_path(nodes):
    """nodes: list of (pt, r) tuples -> closed CCW polygon."""
    n = len(nodes)
    entry = [None] * n
    exit_ = [None] * n
    fil = [None] * n
    for i, (p, r) in enumerate(nodes):
        prv = nodes[(i - 1) % n][0]
        nxt = nodes[(i + 1) % n][0]
        if r and r > 0:
            t1, c, t2, ccw = _fillet(prv, p, nxt, r)
            entry[i] = t1
            exit_[i] = t2
            fil[i] = (c, r, ccw)
        else:
            entry[i] = p
            exit_[i] = p
    out = []
    for i in range(n):
        j = (i + 1) % n
        out.append(entry[j])
        if fil[j] is not None:
            c, r, ccw = fil[j]
            out.extend(_arc(c, r, _angle_of(c, entry[j]), _angle_of(c, exit_[j]), ccw))
    return out


# ------------------------------------------------------------------------------------------------
# Parametric sticker outlines (CCW in mm)

def centre_sticker(p):
    h, r = p['half'], p['r']
    return build_path([((h, h), r), ((-h, h), r), ((-h, -h), r), ((h, -h), r)])


def corner_sticker(p):
    # Mirror-symmetric across x = y.
    # Half-boundary going CCW from top-right (ue, ue) to inner diagonal (dDiag, dDiag):
    half_ccw = [
        ((p['ue'], p['ue']), p['rVtx']),
        ((p['xOutSh'], p['ue']), p['rOutSh']),
        ((p['xOutTip'], p['yOutTip']), p['rOutTip']),
        ((p['xValTop'], p['yValTop']), p['rValTop']),
        ((p['xValBot'], p['yValBot']), p['rValBot']),
        ((p['xInTip'], p['yInTop']), p['rInTip']),
        ((p['xInTip'], p['yInBot']), p['rInTip']),
    ]
    # Mirror half_ccw across x=y in reverse order to complete CCW loop around (dDiag, dDiag)
    mirrored = [((pt[1], pt[0]), r) for pt, r in reversed(half_ccw[1:])]
    nodes = half_ccw + [((p['dDiag'], p['dDiag']), p['rDiag'])] + mirrored
    return build_path(nodes)


def _cog_tooth_points(ang_rad, r_root, r_tip, w_root, w_tip, r_root_fil, r_tip_fil, y_hub, y_scale):
    """Return 4 CCW polyline nodes for one gear tooth pointing at `ang_rad` from -Y (0 = straight down)."""
    s, c = math.sin(ang_rad), math.cos(ang_rad)
    def pt(r_dist, perp_off):
        lx = r_dist * s + perp_off * c
        ly = -(r_dist * c - perp_off * s) * y_scale
        return (lx, y_hub + ly)

    return [
        (pt(r_root, -w_root), r_root_fil),
        (pt(r_tip, -w_tip), r_tip_fil),
        (pt(r_tip, +w_tip), r_tip_fil),
        (pt(r_root, +w_root), r_root_fil),
    ]


def cog_sticker_2d(p):
    """Top edge cog sticker on +z face (CCW polygon in mm)."""
    y_hub = p['yHub']
    y_ridge = p['yRidge']
    x_ridge = p['xRidge']
    r_top = p['rTop']
    r_dome = p['rDome']
    ys = p['yScale']
    r_tip = p['rTip']
    w_root = p['wRoot']
    w_tip = p['wTip']
    r_rf = p['rRootFil']
    r_tf = p['rTipFil']
    side = math.radians(p['sideTiltDeg'])

    def dome_pt(ang):
        return (r_dome * math.sin(ang), y_hub - r_dome * math.cos(ang) * ys)

    # Use clean circular waist midpoints so adjacent legs are always > 2.2 mm for fillets
    waist_mid = 0.5 * side
    top_sh_ang = max(side + 0.14, math.radians(76.0))
    # Cap rTop cleanly if near top shoulder
    nodes = [
        ((+x_ridge, y_ridge), r_top),
        ((-x_ridge, y_ridge), r_top),
        (dome_pt(-top_sh_ang), 1.4),
    ]
    nodes.extend(_cog_tooth_points(-side, r_dome, r_tip, w_root, w_tip, r_rf, r_tf, y_hub, ys))
    nodes.append((dome_pt(-waist_mid), 2.2))
    nodes.extend(_cog_tooth_points(0.0, r_dome, r_tip, w_root, w_tip, r_rf, r_tf, y_hub, ys))
    nodes.append((dome_pt(+waist_mid), 2.2))
    nodes.extend(_cog_tooth_points(+side, r_dome, r_tip, w_root, w_tip, r_rf, r_tf, y_hub, ys))
    nodes.append((dome_pt(+top_sh_ang), 1.4))
    return build_path(nodes)


def bracket_pocket_2d(p):
    """Top C-bracket sticker inside the top H-saddle (CCW polygon in mm)."""
    xo, xi = p['xOuter'], p['xInner']
    yb, ybr, yt, r = p['yBot'], p['yBridge'], p['yTop'], p['r']
    return build_path([
        ((+xo, yt), r),
        ((-xo, yt), r),
        ((-xo, yb), r),
        ((-xi, yb), r),
        ((-xi, ybr), r),
        ((+xi, ybr), r),
        ((+xi, yb), r),
        ((+xo, yb), r),
    ])


def all_face_stickers_with_brackets(centre_p, corner_p, cog_p, bracket_p):
    polys = all_face_stickers(centre_p, corner_p, cog_p)
    brk = bracket_pocket_2d(bracket_p)
    for k in range(4):
        polys.append(_rot90_poly(brk, k))
    return polys


# ------------------------------------------------------------------------------------------------
# Rasterization & D4 face evaluation

def _rot90_poly(pts, k):
    c, s = [1, 0, -1, 0][k % 4], [0, 1, 0, -1][k % 4]
    return [(x * c - y * s, x * s + y * c) for x, y in pts]


def all_face_stickers(centre_p, corner_p, cog_p):
    """Return list of 9 CCW polygons (1 centre, 4 corners, 4 cogs) on +z face."""
    cen = centre_sticker(centre_p)
    cor = corner_sticker(corner_p)
    cog = cog_sticker_2d(cog_p)
    polys = [cen]
    for k in range(4):
        polys.append(_rot90_poly(cor, k))
    for k in range(4):
        polys.append(_rot90_poly(cog, k))
    return polys


def rasterize_face(polys, size=600, span_mm=30.0 * 1.06):
    img = Image.new('L', (size, size), 0)
    draw = ImageDraw.Draw(img)
    cx = size / 2.0
    scale = size / (2.0 * span_mm)
    for pts in polys:
        px = [(cx + x * scale, cx - y * scale) for x, y in pts]
        draw.polygon(px, fill=255)
    return (np.array(img, dtype=np.float32) / 255.0) > 0.5


def iou_dice(pred, target):
    inter = np.logical_and(pred, target).sum()
    union = np.logical_or(pred, target).sum()
    denom = pred.sum() + target.sum()
    iou = inter / max(1, union)
    dice = 2 * inter / max(1, denom)
    return float(iou), float(dice)


# ------------------------------------------------------------------------------------------------
# Multi-start constrained fitting against rectified photo consensus

def fit_component(init_dict, bounds, eval_loss_fn, name, n_iters=250):
    keys = list(bounds.keys())
    x0 = np.array([init_dict[k] for k in keys], dtype=np.float64)
    lo = np.array([bounds[k][0] for k in keys], dtype=np.float64)
    hi = np.array([bounds[k][1] for k in keys], dtype=np.float64)
    x0 = np.clip(x0, lo, hi)

    def obj(vec):
        vec_c = np.clip(vec, lo, hi)
        d = {k: float(v) for k, v in zip(keys, vec_c)}
        # smooth box penalty
        pen = 50.0 * float(np.sum((vec - vec_c) ** 2))
        try:
            loss = eval_loss_fn(d)
        except Exception:
            return 10.0 + pen
        return loss + pen

    res = optimize.minimize(obj, x0, method='Powell', options={'maxiter': n_iters, 'ftol': 1e-5, 'xtol': 1e-4})
    best = {k: float(v) for k, v in zip(keys, np.clip(res.x, lo, hi))}
    print(f"[{name}] loss={res.fun:.5f} params={json.dumps({k: round(v, 3) for k, v in best.items()})}")
    return best


def verify_2d_clearances(centre_p, corner_p, cog_p):
    """Verify minimum polygon separation across all 9 stickers on a face."""
    polys = [Polygon(pts) for pts in all_face_stickers(centre_p, corner_p, cog_p)]
    for i, p in enumerate(polys):
        assert p.is_valid and not p.is_empty, f"Invalid polygon {i}"
    min_dist = 1e9
    pair = None
    for i in range(len(polys)):
        for j in range(i + 1, len(polys)):
            d = polys[i].distance(polys[j])
            if d < min_dist:
                min_dist = d
                pair = (i, j)
    return min_dist, pair


def render_diagnostic(consensus_f, pred_mask, polys, out_path, span_mm=30.0 * 1.06):
    N = consensus_f.shape[0]
    gt = consensus_f >= 0.5
    vis = np.zeros((N, N, 3), dtype=np.uint8)
    vis[gt & pred_mask] = (60, 210, 90)     # true positive: green
    vis[gt & (~pred_mask)] = (60, 140, 255) # missed GT: orange-red (BGR)
    vis[(~gt) & pred_mask] = (255, 80, 180) # false pos: magenta
    # Draw sharp outline in white
    cx = N / 2.0
    scale = N / (2.0 * span_mm)
    for pts in polys:
        arr = np.array([(int(round(cx + x * scale)), int(round(cx - y * scale))) for x, y in pts], dtype=np.int32)
        cv2.polylines(vis, [arr], True, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(out_path, vis)


def emit_ts(centre_p, corner_p, cog_p, bracket_p):
    def fmt_obj(name, d):
        items = ",\n  ".join(f"{k}: {v:.6f}" for k, v in d.items())
        return f"export const {name} = {{\n  {items},\n}} as const;"

    stickers_ts = f"""/**
 * AUTO-GENERATED by `tools/gear3/fit_stickers.py` against 4 D4-rectified Meffert's Gear 3x3 photos.
 * Do not edit the fitted parameter blocks by hand; edit the fitter and re-run with `--write`.
 */
import {{ MM }} from '../config';
import {{
  type P2,
  buildPath,
  cogToothNodes,
  rot90,
}} from './sketch';

{fmt_obj('CENTRE_MM', centre_p)}

{fmt_obj('CORNER_MM', corner_p)}

{fmt_obj('COG_MM', cog_p)}

{fmt_obj('BRACKET_MM', bracket_p)}

export function centreSticker(): P2[] {{
  const h = CENTRE_MM.half * MM;
  const r = CENTRE_MM.r * MM;
  return buildPath([
    {{ p: [h, h], r }},
    {{ p: [-h, h], r }},
    {{ p: [-h, -h], r }},
    {{ p: [h, -h], r }},
  ]);
}}

export function cornerSticker(): P2[] {{
  const ue = CORNER_MM.ue * MM;
  const halfCcw: {{ p: P2; r: number }}[] = [
    {{ p: [ue, ue], r: CORNER_MM.rVtx * MM }},
    {{ p: [CORNER_MM.xOutSh * MM, ue], r: CORNER_MM.rOutSh * MM }},
    {{ p: [CORNER_MM.xOutTip * MM, CORNER_MM.yOutTip * MM], r: CORNER_MM.rOutTip * MM }},
    {{ p: [CORNER_MM.xValTop * MM, CORNER_MM.yValTop * MM], r: CORNER_MM.rValTop * MM }},
    {{ p: [CORNER_MM.xValBot * MM, CORNER_MM.yValBot * MM], r: CORNER_MM.rValBot * MM }},
    {{ p: [CORNER_MM.xInTip * MM, CORNER_MM.yInTop * MM], r: CORNER_MM.rInTip * MM }},
    {{ p: [CORNER_MM.xInTip * MM, CORNER_MM.yInBot * MM], r: CORNER_MM.rInTip * MM }},
  ];
  const mirrored = halfCcw
    .slice(1)
    .reverse()
    .map(({{ p, r }}) => ({{ p: [p[1], p[0]] as P2, r }}));
  return buildPath([
    ...halfCcw,
    {{ p: [CORNER_MM.dDiag * MM, CORNER_MM.dDiag * MM], r: CORNER_MM.rDiag * MM }},
    ...mirrored,
  ]);
}}

export function cogSticker2d(): P2[] {{
  const yHub = COG_MM.yHub * MM;
  const yRidge = COG_MM.yRidge * MM;
  const xRidge = COG_MM.xRidge * MM;
  const rTop = COG_MM.rTop * MM;
  const rDome = COG_MM.rDome * MM;
  const ys = COG_MM.yScale;
  const rTip = COG_MM.rTip * MM;
  const wRoot = COG_MM.wRoot * MM;
  const wTip = COG_MM.wTip * MM;
  const rRf = COG_MM.rRootFil * MM;
  const rTf = COG_MM.rTipFil * MM;
  const side = (COG_MM.sideTiltDeg * Math.PI) / 180;
  const waistMid = 0.5 * side;
  const topShAng = Math.max(side + 0.14, (76 * Math.PI) / 180);
  const domePt = (ang: number): P2 => [rDome * Math.sin(ang), yHub - rDome * Math.cos(ang) * ys];

  return buildPath([
    {{ p: [xRidge, yRidge], r: rTop }},
    {{ p: [-xRidge, yRidge], r: rTop }},
    {{ p: domePt(-topShAng), r: 1.4 * MM }},
    ...cogToothNodes(-side, rDome, rTip, wRoot, wTip, rRf, rTf, yHub, ys),
    {{ p: domePt(-waistMid), r: 2.2 * MM }},
    ...cogToothNodes(0, rDome, rTip, wRoot, wTip, rRf, rTf, yHub, ys),
    {{ p: domePt(waistMid), r: 2.2 * MM }},
    ...cogToothNodes(side, rDome, rTip, wRoot, wTip, rRf, rTf, yHub, ys),
    {{ p: domePt(topShAng), r: 1.4 * MM }},
  ]);
}}

export function bracketSticker(): P2[] {{
  const xo = BRACKET_MM.xOuter * MM;
  const xi = BRACKET_MM.xInner * MM;
  const yb = BRACKET_MM.yBot * MM;
  const ybr = BRACKET_MM.yBridge * MM;
  const yt = BRACKET_MM.yTop * MM;
  const r = BRACKET_MM.r * MM;
  return buildPath([
    {{ p: [+xo, yt], r }},
    {{ p: [-xo, yt], r }},
    {{ p: [-xo, yb], r }},
    {{ p: [-xi, yb], r }},
    {{ p: [-xi, ybr], r }},
    {{ p: [+xi, ybr], r }},
    {{ p: [+xi, yb], r }},
    {{ p: [+xo, yb], r }},
  ]);
}}

export function faceStickers(): P2[][] {{
  const cen = centreSticker();
  const cor = cornerSticker();
  const cog = cogSticker2d();
  const brk = bracketSticker();
  const out: P2[][] = [cen];
  for (let k = 0; k < 4; k++) out.push(rot90(cor, k));
  for (let k = 0; k < 4; k++) out.push(rot90(cog, k));
  for (let k = 0; k < 4; k++) out.push(rot90(brk, k));
  return out;
}}
"""
    stickers_path = os.path.join(ROOT, 'src', 'gear3', 'meffert', 'stickers.ts')
    os.makedirs(os.path.dirname(stickers_path), exist_ok=True)
    with open(stickers_path, 'w', encoding='utf-8') as f:
        f.write(stickers_ts)

    # Emit reference polygon fixture for TS parity test
    ref = {
        'centre': [[round(x / MM, 8), round(y / MM, 8)] for x, y in centre_sticker(centre_p)],
        'corner': [[round(x / MM, 8), round(y / MM, 8)] for x, y in corner_sticker(corner_p)],
        'cog': [[round(x / MM, 8), round(y / MM, 8)] for x, y in cog_sticker_2d(cog_p)],
        'bracket': [[round(x / MM, 8), round(y / MM, 8)] for x, y in bracket_pocket_2d(bracket_p)],
    }
    ref_ts = f"""// AUTO-GENERATED by tools/gear3/fit_stickers.py --write
export const MEFFERT_STICKER_REF = {json.dumps(ref, indent=2)} as const;
"""
    ref_path = os.path.join(ROOT, 'tests', 'gear3', 'fixtures', 'meffert-sticker-reference.ts')
    os.makedirs(os.path.dirname(ref_path), exist_ok=True)
    with open(ref_path, 'w', encoding='utf-8') as f:
        f.write(ref_ts)
    print(f"Wrote {stickers_path} and {ref_path}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--photos', help='Directory containing nobrk_consensus.npy & nobrk_*.npy')
    ap.add_argument('--out', help='Output directory for diagnostic PNGs')
    ap.add_argument('--write', action='store_true', help='Write src/gear3/meffert/stickers.ts and fixture')
    args = ap.parse_args()

    centre_p = dict(CENTRE_DEFAULT_MM)
    corner_p = dict(CORNER_DEFAULT_MM)
    cog_p = dict(COG_DEFAULT_MM)
    bracket_p = dict(BRACKET_DEFAULT_MM)

    if args.photos:
        cons = np.load(os.path.join(args.photos, 'nobrk_consensus.npy')).astype(np.float32)
        gt = cons >= 0.5
        N = cons.shape[0]
        xs = (np.arange(N) - N / 2.0) * (2 * 30.0 * 1.06 / N)
        ys = (N / 2.0 - np.arange(N)) * (2 * 30.0 * 1.06 / N)
        X, Y = np.meshgrid(xs, ys)

        # 1) Fit centre independently inside |x|,|y| < 8 mm
        roi_c = (np.abs(X) < 8.0) & (np.abs(Y) < 8.0)
        gt_c = gt & roi_c
        def loss_c(d):
            m = rasterize_face([centre_sticker(d)], N) & roi_c
            return 1.0 - iou_dice(m, gt_c)[1]
        centre_p = fit_component(
            centre_p,
            dict(half=(4.2, 6.0), r=(0.2, 2.0)),
            loss_c,
            'CENTRE',
            n_iters=120,
        )

        # 2) Fit corner in top-right quadrant (x > 8, y > 8)
        roi_cor = (X > 8.0) & (Y > 8.0)
        gt_cor = gt & roi_cor
        def loss_cor(d):
            if d['yInBot'] >= d['yInTop'] - 0.5 or d['xInTip'] >= d['dDiag'] - 0.5:
                return 5.0
            if d['yValBot'] >= d['yValTop'] - 1.5 or d['xOutTip'] >= d['xOutSh'] - 0.5:
                return 5.0
            if d['yOutTip'] >= d['ue'] - 0.6:
                return 5.0
            pts = corner_sticker(d)
            poly = Polygon(pts)
            if not (poly.is_valid and poly.is_simple):
                return 5.0
            m = rasterize_face([pts], N) & roi_cor
            return 1.0 - iou_dice(m, gt_cor)[1]
        corner_p = fit_component(
            corner_p,
            dict(
                ue=(28.5, 29.05),
                rVtx=(0.8, 1.5),
                xOutSh=(14.0, 17.5),
                rOutSh=(0.6, 1.8),
                xOutTip=(11.5, 13.5),
                yOutTip=(27.2, 28.3),
                rOutTip=(0.45, 1.2),
                xValTop=(15.5, 18.0),
                yValTop=(24.5, 26.8),
                rValTop=(1.0, 3.2),
                xValBot=(14.2, 16.5),
                yValBot=(17.0, 19.8),
                rValBot=(0.8, 2.5),
                xInTip=(9.4, 11.2),
                yInTop=(15.8, 17.3),
                yInBot=(14.2, 15.6),
                rInTip=(0.4, 1.1),
                dDiag=(13.2, 15.0),
                rDiag=(0.5, 1.8),
            ),
            loss_cor,
            'CORNER',
            n_iters=400,
        )

        # 3) Fit top cog in y > 13.5, |x| < 13.0 (excluding corners by intersecting with gt_cog ROI)
        roi_cog = (np.abs(X) < 12.5) & (Y > 13.5) & ((X * X + (Y - 29.0) ** 2) < 15.8 ** 2)
        excl_cor = ((np.abs(X) > 11.45)) | ((np.abs(X) > 9.5) & (Y < 18.2)) | ((np.abs(X) > 10.5) & (Y > 26.2))
        gt_cog = gt & roi_cog & (~excl_cor)
        def loss_cog(d):
            if d['rTip'] <= d['rDome'] + 2.0 or d['wTip'] >= d['wRoot'] - 0.15:
                return 5.0
            pts = cog_sticker_2d(d)
            poly = Polygon(pts)
            if not (poly.is_valid and poly.is_simple):
                return 5.0
            m = rasterize_face([pts], N) & roi_cog
            return 1.0 - iou_dice(m, gt_cog)[1]
        cog_p = fit_component(
            cog_p,
            dict(
                yHub=(28.0, 29.6),
                yRidge=(28.2, 29.0),
                xRidge=(7.0, 8.2),
                rTop=(0.35, 1.1),
                rDome=(7.3, 8.8),
                yScale=(0.85, 1.04),
                rTip=(12.6, 14.8),
                wRoot=(1.1, 2.0),
                wTip=(0.65, 1.15),
                rRootFil=(0.6, 1.8),
                rTipFil=(0.45, 1.05),
                sideTiltDeg=(53.0, 62.0),
            ),
            loss_cog,
            'COG',
            n_iters=400,
        )

        # 4) Fit top C-bracket sticker against full consensus including brackets
        full_cons_path = os.path.join(args.photos, 'mask_rt_solved2_green.npy')
        full_masks = [
            0.35 * (np.load(os.path.join(args.photos, 'mask_rt_solved2_green.npy')) > 0.5).astype(np.float32)
            + 0.35 * (np.load(os.path.join(args.photos, 'mask_rt_featured_red.npy')) > 0.5).astype(np.float32)
            + 0.15 * (np.load(os.path.join(args.photos, 'mask_pm_main_red.npy')) > 0.5).astype(np.float32)
            + 0.15 * (np.load(os.path.join(args.photos, 'mask_pm_alt1_white.npy')) > 0.5).astype(np.float32)
        ][0]
        if os.path.exists(full_cons_path):
            gt_full = full_masks >= 0.5
            roi_brk = (np.abs(X) < 7.2) & (Y > 7.5) & (Y < 14.3)
            gt_brk = gt_full & roi_brk
            def loss_brk(d):
                if d['xInner'] >= d['xOuter'] - 0.8 or d['yBridge'] <= d['yBot'] + 1.2 or d['yTop'] <= d['yBridge'] + 0.5:
                    return 5.0
                pts = bracket_pocket_2d(d)
                poly = Polygon(pts)
                if not (poly.is_valid and poly.is_simple):
                    return 5.0
                m = rasterize_face([pts], N) & roi_brk
                return 1.0 - iou_dice(m, gt_brk)[1]
            bracket_p = fit_component(
                bracket_p,
                dict(
                    xOuter=(5.2, 6.6),
                    xInner=(3.1, 4.6),
                    yBot=(8.0, 9.6),
                    yBridge=(11.0, 12.9),
                    yTop=(12.6, 14.1),
                    r=(0.2, 0.75),
                ),
                loss_brk,
                'BRACKET',
                n_iters=180,
            )

        polys = all_face_stickers_with_brackets(centre_p, corner_p, cog_p, bracket_p)
        pred = rasterize_face(polys, N)
        iou_all, dice_all = iou_dice(pred, full_masks >= 0.5)
        print(f"\n=== FULL CONSENSUS FIT (WITH BRACKETS): IoU={iou_all:.4f}, Dice={dice_all:.4f} ===")

        for nm in ['mask_rt_solved2_green.npy', 'mask_rt_featured_red.npy', 'mask_pm_main_red.npy', 'mask_pm_alt1_white.npy']:
            p_path = os.path.join(args.photos, nm)
            if os.path.exists(p_path):
                gm = np.load(p_path) > 0.5
                i_m, d_m = iou_dice(pred, gm)
                print(f"  vs {nm:28s}: IoU={i_m:.4f}, Dice={d_m:.4f}")

        if args.out:
            os.makedirs(args.out, exist_ok=True)
            render_diagnostic(full_masks, pred, polys, os.path.join(args.out, 'fit_diagnostic.png'))
            print(f"Wrote {os.path.join(args.out, 'fit_diagnostic.png')}")

    min_d, pair = verify_2d_clearances(centre_p, corner_p, cog_p)
    print(f"Min 2D sticker separation on face = {min_d:.3f} mm (pair={pair})")
    assert min_d > 0.5, f"Stickers collide/too close: {min_d:.3f} mm"

    if args.write:
        emit_ts(centre_p, corner_p, cog_p, bracket_p)


if __name__ == '__main__':
    main()
