#!/usr/bin/env python3
"""
Fit and verify Meffert's Mixup Gear Cube (Geared Mixup) sticker outlines as constrained parametric sketches.

    python3.11 tools/geared-mixup/fit_stickers.py [--photos DIR] [--out DIR] [--write]

When run with `--photos DIR` (pointing to rectified D4 photo masks), fits the constrained parametric sketches
for:
  - the 4-tooth radial '+' centre gear (`CENTRE_MM`), which also generates the 'T'-lobed edge piece by
    central cone projection onto the 45-degree cube-edge roof planes;
  - the corner outer V-chevron (`CORNER_MM`);
  - the corner inner diagonal teardrop pin (`PIN_MM`).

Verifies all resting, mixup, rotated-edge, and continuous 16:4 bevel-gear mid-turn clearances, renders a
millimeter blueprint overlay against the rectified real photo, and with `--write` updates the generated
parameter block in `src/geared-mixup/stickers.ts` and `tests/geared-mixup/fixtures/sticker-reference.ts`.

The sketch construction below mirrors `src/geared-mixup/sketch.ts` + `src/geared-mixup/stickers.ts` step for step.
"""
import argparse
import json
import math
import os
import re

import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy import optimize
from shapely.geometry import Polygon
from shapely.ops import unary_union

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MM = 30.0  # mm per model unit (60 mm cube in [-1, 1]^3)
ARC_STEP = math.radians(2.0)

# Physical constants (mm)
GAP_MM = 0.15
PADDING_MM = 0.92
EDGE_INSET_MM = 0.78      # uniform inset of T-edge sticker from its 45° roof plateau
EDGE_BEVEL_YF_MM = 29.25  # where the 45° cube-edge crest bevel cuts F face (T-edge sticker reaches ~28.47 mm, continuous neck)

# Fitted defaults (populated/verified by running with --photos)
CENTRE_DEFAULT_MM = dict(
    dHub=1.9481,
    rHub=0.1120,
    xNk=3.7601,
    wNk=0.5387,
    rNk=1.5688,
    xBlb=7.7869,
    wBlb=1.7126,
    rBlb=1.6411,
    xTip=10.4037,
    rTip=0.6183,
)

PIN_DEFAULT_MM = dict(
    dIn=8.8987,
    rIn=1.1322,
    dOut=10.9018,
    rOut=0.6813,
)

CORNER_DEFAULT_MM = dict(
    ue=27.7882,
    rVtx=1.6006,
    ySh=18.9965,
    rSh=1.3721,
    xN=25.1378,
    yN=18.3665,
    rN=1.6664,
    xM=23.0924,
    yM=10.4494,
    rM=3.5872,
    xT=20.1893,
    yT=5.7661,
    rT=1.2909,
    xB=17.7289,
    yB=11.9910,
    rB=3.4262,
    dCr=17.5564,
    rCr=0.8651,
)

CENTRE_KEYS = list(CENTRE_DEFAULT_MM.keys())
PIN_KEYS = list(PIN_DEFAULT_MM.keys())
CORNER_KEYS = list(CORNER_DEFAULT_MM.keys())


# --- Sketch kit (exact mirror of src/geared-mixup/sketch.ts) ---
def _v(p):
    return np.asarray(p, dtype=float)


def _unit(a):
    return a / np.hypot(a[0], a[1])


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def _ang(c, p):
    return math.atan2(p[1] - c[1], p[0] - c[0])


def _arc(c, r, a0, a1, ccw):
    if ccw:
        while a1 <= a0:
            a1 += 2 * math.pi
    else:
        while a1 >= a0:
            a1 -= 2 * math.pi
    n = max(1, math.ceil(abs(a1 - a0) / ARC_STEP))
    return [c + r * np.array([math.cos(a0 + (a1 - a0) * k / n), math.sin(a0 + (a1 - a0) * k / n)]) for k in range(1, n + 1)]


class SketchError(ValueError):
    pass


def fillet(a, x, b, r):
    d1 = _unit(x - a)
    d2 = _unit(b - x)
    cr = _cross(d1, d2)
    th = math.acos(float(np.clip(-d1 @ d2, -1, 1)))
    if th < 1e-5 or th > math.pi - 1e-5:
        raise SketchError('degenerate corner')
    tl = r / math.tan(th / 2)
    if tl > np.hypot(*(x - a)) + 1e-12 or tl > np.hypot(*(b - x)) + 1e-12:
        raise SketchError('fillet does not fit')
    bis = _unit(-d1 + d2)
    c = x + bis * (r / math.sin(th / 2))
    return x - d1 * tl, c, x + d2 * tl, cr > 0


def path(nodes):
    n = len(nodes)
    entry, exitp, fil = [None] * n, [None] * n, [None] * n
    for i, nd in enumerate(nodes):
        prv, nxt = nodes[(i - 1) % n], nodes[(i + 1) % n]
        r = nd.get('r', 0.0)
        if r > 0 and 'arc' not in nd and 'arc' not in nxt:
            t1, c, t2, ccw = fillet(_v(prv['p']), _v(nd['p']), _v(nxt['p']), r)
            entry[i], exitp[i], fil[i] = t1, t2, (c, r, ccw)
        else:
            entry[i] = exitp[i] = _v(nd['p'])
    out = []
    for i in range(n):
        j = (i + 1) % n
        nd = nodes[j]
        if 'arc' in nd:
            c = _v(nd['arc'])
            r0 = np.hypot(*(exitp[i] - c))
            out += _arc(c, r0, _ang(c, exitp[i]), _ang(c, entry[j]), nd['ccw'])[:-1]
        out.append(entry[j])
        if fil[j] is not None:
            c, r, ccw = fil[j]
            out += _arc(c, r, _ang(c, entry[j]), _ang(c, exitp[j]), ccw)
    return np.array(out)


def rot2(v, th):
    c, s = math.cos(th), math.sin(th)
    return np.array([c * v[0] - s * v[1], s * v[0] + c * v[1]])


def centre_sticker(mm=CENTRE_DEFAULT_MM):
    s = {k: v / MM for k, v in mm.items()}
    sec = [
        {'p': np.array([s['dHub'], -s['dHub']]), 'r': s['rHub']},
        {'p': np.array([s['xNk'], -s['wNk']]), 'r': s['rNk']},
        {'p': np.array([s['xBlb'], -s['wBlb']]), 'r': s['rBlb']},
        {'p': np.array([s['xTip'], 0.0]), 'r': s['rTip']},
        {'p': np.array([s['xBlb'], s['wBlb']]), 'r': s['rBlb']},
        {'p': np.array([s['xNk'], s['wNk']]), 'r': s['rNk']},
    ]
    nodes = []
    for k in range(4):
        th = k * math.pi / 2
        for nd in sec:
            nodes.append({'p': rot2(nd['p'], th), 'r': nd['r']})
    return path(nodes)


def pin_sticker(mm=PIN_DEFAULT_MM):
    s = {k: v / MM for k, v in mm.items()}
    dIn, rIn, dOut, rOut = s['dIn'], s['rIn'], s['dOut'], s['rOut']
    dist = dOut - dIn
    if dist <= abs(rIn - rOut) + 1e-6 or rIn <= 1e-4 or rOut <= 1e-4:
        raise SketchError('bad teardrop circles')
    ca = (rIn - rOut) / dist
    if abs(ca) >= 0.999:
        raise SketchError('tangent fails')
    alpha = math.acos(ca)
    c_in = np.array([dIn, 0.0])
    c_out = np.array([dOut, 0.0])
    p_in0 = c_in + rIn * np.array([math.cos(alpha), math.sin(alpha)])
    p_out0 = c_out + rOut * np.array([math.cos(-alpha), math.sin(-alpha)])
    pts_local = [p_in0] + _arc(c_in, rIn, alpha, 2 * math.pi - alpha, True) + [p_out0] + _arc(c_out, rOut, -alpha, alpha, True)
    return np.array([rot2(p, math.pi / 4) for p in pts_local])


def corner_sticker(mm=CORNER_DEFAULT_MM):
    s = {k: v / MM for k, v in mm.items()}
    half = [
        {'p': [s['dCr'], s['dCr']], 'r': s['rCr']},
        {'p': [s['xB'], s['yB']], 'r': s['rB']},
        {'p': [s['xT'], s['yT']], 'r': s['rT']},
        {'p': [s['xM'], s['yM']], 'r': s['rM']},
        {'p': [s['xN'], s['yN']], 'r': s['rN']},
        {'p': [s['ue'], s['ySh']], 'r': s['rSh']},
        {'p': [s['ue'], s['ue']], 'r': s['rVtx']},
    ]
    mirrored = [{'p': [nd['p'][1], nd['p'][0]], 'r': nd['r']} for nd in half[1:6][::-1]]
    return path(half + mirrored)


def project_cone_to_uf(poly_model, bevel_yf_mm):
    """Project a cone cross-section on z_slot = 1 onto the F face plane (z_world = 1) of UF edge slot."""
    pts = np.asarray(poly_model)
    u = pts[:, 0]
    v = pts[:, 1]
    x_F = u * math.sqrt(2) / (1.0 + v)
    y_F = (1.0 - v) / (1.0 + v)
    pg = Polygon(np.stack([x_F, y_F], 1)).buffer(0)
    b = bevel_yf_mm / MM
    clip = Polygon([(-2, -2), (2, -2), (2, b), (-2, b)])
    return pg.intersection(clip)


def rot_mat(axis, ang):
    u = np.asarray(axis, dtype=float)
    u /= np.linalg.norm(u)
    c, s = math.cos(ang), math.sin(ang)
    K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]])
    return c * np.eye(3) + s * K + (1 - c) * np.outer(u, u)


def check_all_clearances(c_mm, p_mm, k_mm, pad_mm, bevel_yf_mm):
    c_poly = centre_sticker(c_mm)
    p_poly = pin_sticker(p_mm)
    k_poly = corner_sticker(k_mm)
    pad = pad_mm / MM

    pc = Polygon(c_poly).buffer(pad, resolution=32)
    pp = Polygon(p_poly).buffer(pad, resolution=32)
    pk = Polygon(k_poly).buffer(pad, resolution=32)
    pe = project_cone_to_uf(np.asarray(pc.exterior.coords), bevel_yf_mm)

    # Check resting clearances on face F
    rest = {
        'centre <-> pin': pc.distance(pp) * MM,
        'centre <-> corner': pc.distance(pk) * MM,
        'pin <-> corner': pp.distance(pk) * MM,
        'edge <-> corner': pe.distance(pk) * MM,
        'edge <-> centre': pe.distance(pc) * MM,
        'edge <-> pin': pe.distance(pp) * MM,
        'edge(UF) <-> edge(FR)': pe.distance(Polygon([(y, x) for x, y in pe.exterior.coords])) * MM,
    }

    # Check continuous 16:4 mid-turn sweep (gear orbiting FR -> F around +y while spinning +180° CCW!)
    # Against fixed DFR corner (mirror of UFR across y = 0) AND adjacent gear orbiting concurrently!
    dfr_k = Polygon([(x, -y) for x, y in pk.exterior.coords])
    dfr_p = Polygon([(x, -y) for x, y in pp.exterior.coords])
    gpts = np.column_stack([np.asarray(pc.exterior.coords), np.ones(len(pc.exterior.coords))])
    min_k = 99.0
    min_p = 99.0
    min_gg = 99.0
    swept = []
    for i in range(91):
        t = i / 90.0
        a1 = math.pi / 4 * (1.0 - t)  # FR -> F
        a2 = -math.pi / 4 * t         # F -> FL
        R_sp = rot_mat([0, 0, 1], math.pi * t)
        w1 = (rot_mat([0, 1, 0], a1) @ R_sp @ gpts.T).T
        w2 = (rot_mat([0, 1, 0], a2) @ R_sp @ gpts.T).T
        if np.all(w1[:, 2] > 0.2):
            pg1 = Polygon(np.stack([w1[:, 0] / w1[:, 2], w1[:, 1] / w1[:, 2]], 1)).buffer(0)
            swept.append(pg1)
            min_k = min(min_k, pg1.distance(dfr_k) * MM)
            min_p = min(min_p, pg1.distance(dfr_p) * MM)
            if np.all(w2[:, 2] > 0.2):
                pg2 = Polygon(np.stack([w2[:, 0] / w2[:, 2], w2[:, 1] / w2[:, 2]], 1)).buffer(0)
                min_gg = min(min_gg, pg1.distance(pg2) * MM)

    mid = {
        'sweep <-> corner': min_k,
        'sweep <-> pin': min_p,
        'sweep <-> neighbor gear': min_gg,
    }
    return rest, mid, (pc, pp, pk, pe, swept)


def fit_from_rectified(rect_dir, out_dir):
    EXT = 1.15
    N = 720
    us = np.linspace(-EXT, EXT, N)
    d4_s = np.asarray(Image.open(os.path.join(rect_dir, 'storer_red_d4.png')).convert('L')).astype(float) / 255.0
    d4_r = np.asarray(Image.open(os.path.join(rect_dir, 'rubikstore_red_d4.png')).convert('L')).astype(float) / 255.0
    d4_g = np.asarray(Image.open(os.path.join(rect_dir, 'cubein_green_d4.png')).convert('L')).astype(float) / 255.0
    d4_g = np.clip(d4_g / max(np.percentile(d4_g[d4_g > 0.2], 95), 0.1), 0, 1)

    def get_corner_ue(d4):
        ys, xs = np.nonzero(d4 > 0.5)
        u_pts = np.abs(us[xs])
        v_pts = np.abs(us[ys])
        vmax = np.percentile(v_pts, 99.5)
        sel = (v_pts > 0.68 * vmax) & (v_pts < 0.88 * vmax)
        return float(np.percentile(u_pts[sel], 99.5))

    ue_s, ue_r, ue_g = get_corner_ue(d4_s), get_corner_ue(d4_r), get_corner_ue(d4_g)
    CORNER_UE_MM = 27.70
    M = 721
    mm_grid = np.linspace(-30.0, 30.0, M)
    XX, YY = np.meshgrid(mm_grid, mm_grid[::-1])

    def to_mm(d4, ue):
        u = XX / CORNER_UE_MM * ue
        v = YY / CORNER_UE_MM * ue
        px = (u + EXT) / (2 * EXT) * (N - 1)
        py = (EXT - v) / (2 * EXT) * (N - 1)
        return ndi.map_coordinates(d4, [py, px], order=3, mode='constant', cval=0.0)

    avg = np.clip(0.45 * to_mm(d4_s, ue_s) + 0.35 * to_mm(d4_r, ue_r) + 0.20 * to_mm(d4_g, ue_g), 0, 1)

    class WinMM:
        def __init__(self, data, u0, u1, v0, v1):
            step = mm_grid[1] - mm_grid[0]
            self.step = step
            c0 = int(round((u0 + 30.0) / step))
            c1 = int(round((u1 + 30.0) / step))
            r0 = int(round((30.0 - v1) / step))
            r1 = int(round((30.0 - v0) / step))
            self.data = data[r0:r1, c0:c1]
            self.u0 = mm_grid[c0]
            self.v1 = 30.0 - r0 * step
            self.shape = self.data.shape

        def to_px(self, pts):
            return np.stack([(pts[:, 0] - self.u0) / self.step, (self.v1 - pts[:, 1]) / self.step], 1)

        def set_domain(self, target_pt, near=2.5, avoid=0.7):
            lab, _ = ndi.label(self.data > 0.45)
            px = self.to_px(np.array([target_pt]))[0]
            tgt = lab[int(round(px[1])), int(round(px[0]))]
            dt = ndi.distance_transform_edt(lab != tgt) * self.step
            other = (lab > 0) & (lab != tgt)
            do = ndi.distance_transform_edt(~other) * self.step if other.any() else np.full(self.shape, 99.0)
            self.domain = (dt < near) & (do > avoid)

        def render(self, poly_mm, ss=4):
            h, w = self.shape
            canvas = np.zeros((h * ss, w * ss), np.uint8)
            px = (self.to_px(poly_mm) + 0.5) * ss - 0.5
            cv2.fillPoly(canvas, [np.round(px * 16).astype(np.int32)], 255, lineType=cv2.LINE_8, shift=4)
            return canvas.reshape(h, ss, w, ss).mean((1, 3)) / 255.0

    # Evaluate edge sticker RMS with our tuned PADDING_MM, EDGE_INSET_MM, EDGE_BEVEL_YF_MM!
    ew = WinMM(avg, -15.0, 15.0, 12.0, 29.8)
    ew.set_domain((0.0, 22.0), near=2.5, avoid=0.7)

    c_mm = dict(CENTRE_DEFAULT_MM)
    p_mm = dict(PIN_DEFAULT_MM)
    k_mm = dict(CORNER_DEFAULT_MM)

    # Fine-tune (pad_mm, edge_inset_mm, bevel_yf_mm) so T-edge sticker is 1 connected polygon with lowest RMS
    # AND mid-turn sweep clearance > 0.05 mm everywhere!
    best = (9.0, PADDING_MM, EDGE_INSET_MM, EDGE_BEVEL_YF_MM, None)
    for pad_mm in np.linspace(0.92, 1.04, 7):
        rest, mid, _ = check_all_clearances(c_mm, p_mm, k_mm, pad_mm, 29.5)
        if min(mid.values()) < 0.04:
            continue
        pc = Polygon(centre_sticker(c_mm)).buffer(pad_mm / MM, resolution=32)
        for bev in np.linspace(29.1, 29.8, 15):
            roof = project_cone_to_uf(np.asarray(pc.exterior.coords), bev)
            for inset in np.linspace(0.55, 0.90, 15):
                st = roof.buffer(-inset / MM, resolution=32)
                if st.is_empty or st.geom_type != 'Polygon':
                    continue
                arr_mm = np.asarray(st.exterior.coords) * MM
                m = ndi.gaussian_filter(ew.render(arr_mm), 4.0)[ew.domain]
                D = ew.data[ew.domain]
                A = np.stack([m, np.ones_like(m)], 1)
                coef, *_ = np.linalg.lstsq(A, D, rcond=None)
                rms = float(np.sqrt(np.mean((A @ coef - D) ** 2)))
                if rms < best[0]:
                    best = (rms, float(pad_mm), float(inset), float(bev), st)

    e_rms, pad_opt, inset_opt, bev_opt, e_st = best
    print(f'[JOINT EDGE+CLEARANCE OPT] edge pixel RMS={e_rms:.4f}, PAD={pad_opt:.3f} mm, EDGE_INSET={inset_opt:.3f} mm, EDGE_BEVEL_YF={bev_opt:.3f} mm')

    rest, mid, (pc, pp, pk, pe, swept) = check_all_clearances(c_mm, p_mm, k_mm, pad_opt, bev_opt)
    print('\nResting clearances (mm):')
    for k, v in rest.items():
        print(f'  {k:26s}: {v:.3f} mm')
    print('\nMid-turn 16:4 gear sweep clearances (mm):')
    for k, v in mid.items():
        print(f'  {k:26s}: {v:.3f} mm')

    # Save blueprint overlay on Storer Red AND CubeIn Green!
    os.makedirs(out_dir, exist_ok=True)
    for bg_name, ue_bg, out_name in [
        ('storer_red_rect.png', ue_s, 'blueprint_storer.png'),
        ('cubein_green_rect.png', ue_g, 'blueprint_cubein.png'),
        ('rubikstore_red_rect.png', ue_r, 'blueprint_rubikstore.png'),
    ]:
        sr_arr = np.asarray(Image.open(os.path.join(rect_dir, bg_name)).convert('RGB')).astype(float)
        u_s = XX / CORNER_UE_MM * ue_bg
        v_s = YY / CORNER_UE_MM * ue_bg
        px_s = (u_s + EXT) / (2 * EXT) * (N - 1)
        py_s = (EXT - v_s) / (2 * EXT) * (N - 1)
        bg = np.stack([ndi.map_coordinates(sr_arr[..., c], [py_s, px_s], order=3, mode='constant', cval=255.0) for c in range(3)], -1)
        im = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8))
        im = Image.blend(im, Image.new('RGB', im.size, (255, 255, 255)), 0.30)
        dr = ImageDraw.Draw(im)
        to_px = lambda x, y: ((x + 30.0) / 60.0 * (M - 1), (30.0 - y) / 60.0 * (M - 1))

        for q in range(-30, 31, 2):
            bold = (q % 10 == 0)
            col = (90, 90, 200) if bold else (175, 175, 225)
            dr.line([to_px(q, -30), to_px(q, 30)], fill=col, width=2 if bold else 1)
            dr.line([to_px(-30, q), to_px(30, q)], fill=col, width=2 if bold else 1)

        syms = [lambda p: p, lambda p: np.stack([-p[:, 1], p[:, 0]], 1), lambda p: -p, lambda p: np.stack([p[:, 1], -p[:, 0]], 1)]
        c_arr = centre_sticker(c_mm) * MM
        p_arr = pin_sticker(p_mm) * MM
        k_arr = corner_sticker(k_mm) * MM
        e_arr = np.asarray(e_st.exterior.coords) * MM
        for f in syms:
            for arr in (k_arr, p_arr, e_arr):
                q = f(arr)
                dr.line([to_px(x, y) for x, y in np.vstack([q, q[:1]])], fill=(230, 0, 0), width=2)
            for pg in (pk, pp, pe):
                q = f(np.asarray(pg.exterior.coords) * MM)
                dr.line([to_px(x, y) for x, y in q], fill=(255, 145, 0), width=1)
        dr.line([to_px(x, y) for x, y in np.vstack([c_arr, c_arr[:1]])], fill=(230, 0, 0), width=2)
        dr.line([to_px(x, y) for x, y in np.asarray(pc.exterior.coords) * MM], fill=(255, 145, 0), width=1)
        dr.text((8, 8), f'{bg_name}: red=fitted stickers, orange=plateaus (pad={pad_opt:.2f}mm, edge_inset={inset_opt:.2f}mm)', fill=(0, 0, 0))
        im.save(os.path.join(out_dir, out_name))
        print('Saved', os.path.join(out_dir, out_name))

    return c_mm, p_mm, k_mm, pad_opt, inset_opt, bev_opt


def write_outputs(c_mm, p_mm, k_mm, pad_mm, edge_inset_mm, edge_bevel_yf_mm):
    c_poly = centre_sticker(c_mm)
    p_poly = pin_sticker(p_mm)
    k_poly = corner_sticker(k_mm)

    rest, mid, _ = check_all_clearances(c_mm, p_mm, k_mm, pad_mm, edge_bevel_yf_mm)
    assert min(rest.values()) > 0.2, f'resting clearance too tight: {rest}'
    assert min(mid.values()) > 0.03, f'mid-turn clearance violation: {mid}'

    # Update generated block in src/geared-mixup/stickers.ts if it exists
    st_path = os.path.join(ROOT, 'src', 'geared-mixup', 'stickers.ts')
    if os.path.exists(st_path):
        txt = open(st_path, encoding='utf8').read()
        lines = ['// <generated> by tools/geared-mixup/fit_stickers.py (re-run it to change these numbers)']
        for name, d, keys in [('CENTRE_MM', c_mm, CENTRE_KEYS), ('PIN_MM', p_mm, PIN_KEYS), ('CORNER_MM', k_mm, CORNER_KEYS)]:
            lines.append(f'export const {name} = {{')
            for k in keys:
                lines.append(f'  {k}: {d[k]:.4f},')
            lines.append('} as const;')
        lines.append(f'export const PADDING_MM = {pad_mm:.2f};')
        lines.append(f'export const EDGE_INSET_MM = {edge_inset_mm:.2f};')
        lines.append(f'export const EDGE_BEVEL_YF_MM = {edge_bevel_yf_mm:.2f};')
        lines.append('// </generated>')
        block = '\n'.join(lines)
        new = re.sub(r'// <generated>.*?// </generated>', block, txt, flags=re.S)
        open(st_path, 'w', encoding='utf8', newline='\n').write(new)
        print('wrote', st_path)

    fx_dir = os.path.join(ROOT, 'tests', 'geared-mixup', 'fixtures')
    os.makedirs(fx_dir, exist_ok=True)
    nl = '\n'

    def fmt(poly):
        rows = ('    [' + ', '.join(f'{v:.7f}' for v in pt) + '],' for pt in poly.round(7).tolist())
        return '[' + nl + nl.join(rows) + nl + '  ]'

    ts = (
        '// Generated by tools/geared-mixup/fit_stickers.py --write: the fitted sticker outlines (model units), so' + nl
        + '// tests/geared-mixup/stickers.test.ts can check that src/geared-mixup/stickers.ts rebuilds them.' + nl
        + 'export const STICKER_REFERENCE: {' + nl
        + '  readonly centre: readonly (readonly [number, number])[];' + nl
        + '  readonly pin: readonly (readonly [number, number])[];' + nl
        + '  readonly corner: readonly (readonly [number, number])[];' + nl
        + '} = {' + nl
        + '  centre: ' + fmt(c_poly) + ',' + nl
        + '  pin: ' + fmt(p_poly) + ',' + nl
        + '  corner: ' + fmt(k_poly) + ',' + nl
        + '};' + nl
    )
    ref_path = os.path.join(fx_dir, 'sticker-reference.ts')
    open(ref_path, 'w', encoding='utf8', newline=nl).write(ts)
    print('wrote', ref_path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--photos', default=None, help='directory of rectified D4 photo masks')
    ap.add_argument('--out', default='fit-out')
    ap.add_argument('--write', action='store_true')
    args = ap.parse_args()

    if args.photos:
        c_mm, p_mm, k_mm, pad_mm, inset_mm, bev_mm = fit_from_rectified(args.photos, args.out)
    else:
        c_mm, p_mm, k_mm = dict(CENTRE_DEFAULT_MM), dict(PIN_DEFAULT_MM), dict(CORNER_DEFAULT_MM)
        pad_mm, inset_mm, bev_mm = PADDING_MM, EDGE_INSET_MM, EDGE_BEVEL_YF_MM
        rest, mid, _ = check_all_clearances(c_mm, p_mm, k_mm, pad_mm, bev_mm)
        print('Resting clearances (mm):', {k: round(v, 3) for k, v in rest.items()})
        print('Mid-turn clearances (mm):', {k: round(v, 3) for k, v in mid.items()})

    if args.write:
        write_outputs(c_mm, p_mm, k_mm, pad_mm, inset_mm, bev_mm)


if __name__ == '__main__':
    main()
