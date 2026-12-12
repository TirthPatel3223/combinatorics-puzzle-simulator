"""Writes src/bubbloid4x4x5/pieceData.ts: every piece of Carl's Bubbloid 4x4x5 as box-cut-by-balls.

The pieces are the classes of points that no turn sequence can pull apart (model.py, found exactly by
following each point through every placement the turns can give it). Each class is described by the
fewest cut spheres that reproduce it (minimal.py), and classes that the box's 8 rotations map onto each
other share one shape. Run:  python pieces3d.py (check)  python minimal.py  python gen_pieces.py
"""
import pickle, itertools
import numpy as np
from pieces3d import classify
from model import Model, S_CARL

m, X, sig, count, ng = classify(ppu=12)
half, res = pickle.load(open('minimal.pkl', 'rb'))
u, inv = np.unique(sig.ravel(), return_inverse=True)
inv = inv.reshape(sig.shape)
shape = np.array(sig.shape)
n_class = len(u)

def cls_at(p):
    i = np.floor((p + half) / (2 * half) * shape).astype(int)
    if (i < 0).any() or (i >= shape).any(): return -1
    return int(inv[tuple(i)])

# --- box rotations (columns x, y, z), same set as BOX_ROTATIONS in pieces.ts
units = [np.array(v) for v in ([1,0,0],[-1,0,0],[0,0,1],[0,0,-1])]
ROT = []
for y in ([0,1,0],[0,-1,0]):
    for x in units:
        y_ = np.array(y); z = np.cross(x, y_)
        ROT.append(np.stack([x, y_, z], 1))

# sample points of each class
idx = [np.nonzero(inv.ravel() == k)[0] for k in range(n_class)]
rng = np.random.default_rng(3)
pts = [X[i[rng.choice(len(i), size=min(60, len(i)), replace=False)]] for i in idx]

# representative point: the sample farthest from every cut sphere
def rep_of(k):
    P = X[idx[k]]
    best, bm = None, -1
    for c, ins in ((c, s) for c, s in res[k]['balls']):
        pass
    d = np.sqrt(((P[:, None] - m.ball[None]) ** 2).sum(-1))
    margin = np.minimum(np.abs(d - m.R).min(1), (half - np.abs(P)).min(1))
    # also stay away from the class's own cut spheres
    for c, s in res[k]['balls']:
        margin = np.minimum(margin, np.abs(np.sqrt(((P - c) ** 2).sum(1)) - m.R))
    return P[margin.argmax()], margin.max()

def maps(a, b):
    """Rotation taking class a onto class b (or None)."""
    for R in ROT:
        if np.mean([cls_at(R @ p) == b for p in pts[a]]) >= 0.85: return R
    return None

# sticker faces of every class: the faces where it has real area
FACE = {'U': (1, 1), 'D': (1, -1), 'R': (0, 1), 'L': (0, -1), 'F': (2, 1), 'B': (2, -1)}
faces = [dict() for _ in range(n_class)]
for f, (ax, sgn) in FACE.items():
    sl = [slice(None)] * 3; sl[ax] = -1 if sgn > 0 else 0
    ids, c = np.unique(inv[tuple(sl)], return_counts=True)
    for k, cc in zip(ids, c): faces[int(k)][f] = int(cc)
AREA_MIN = 12   # samples (at 12 per unit: 1/12 unit2 each)  ->  ~0.08 units2
sticker_faces = [[f for f in 'UDFBRL' if faces[k].get(f, 0) >= AREA_MIN] for k in range(n_class)]

# congruence classes of pieces: placements are the moves' own (rotation + translation) and the box rotations
gens = [(M.astype(float), np.round(T, 6)) for M, T in m.elements] + [(R.astype(float), np.zeros(3)) for R in ROT]
def compose(g, a): return (g[0] @ a[0], g[0] @ a[1] + g[1])
def apply(t, P): return P @ t[0].T + t[1]

def deep_points(k, n=400):
    P = X[idx[k]]
    d = np.full(len(P), 9.0)
    for c, _ in res[k]['balls']: d = np.minimum(d, np.abs(np.sqrt(((P - c) ** 2).sum(1)) - m.R))
    d = np.minimum(d, (half - np.abs(P)).min(1))
    P = P[d > 0.12]
    return P[rng.choice(len(P), size=min(n, len(P)), replace=False)] if len(P) else P

shape_of = [-1] * n_class; tf = [None] * n_class; bases = []
for k in range(n_class):
    if shape_of[k] >= 0: continue
    s_ = len(bases); bases.append(k)
    base_pts = deep_points(k)
    shape_of[k] = s_; tf[k] = (np.eye(3), np.zeros(3)); queue = [k]
    while queue:
        a_ = queue.pop(0)
        for g in gens:
            t2 = compose(g, tf[a_])
            cl = [cls_at(p) for p in apply(t2, base_pts)]
            b_ = max(set(cl), key=cl.count)
            if b_ < 0 or shape_of[b_] >= 0 or cl.count(b_) < len(cl): continue
            if abs(res[b_]['size'] - res[k]['size']) > 0.02 * res[k]['size']: continue
            shape_of[b_] = s_; tf[b_] = t2; queue.append(b_)
print('shapes', len(bases), [sum(1 for x in shape_of if x == s_) for s_ in range(len(bases))])
sticker_ok = True
for s_, k in enumerate(bases):
    print(s_, k, 'balls', len(res[k]['balls']), 'faces', sticker_faces[k], 'vol', res[k]['size'])

# ---------------------------------------------------------------- emit TypeScript
A_ = S_CARL / 2
ORDER = ['corner', 'wing', 'inner', 'core']
def kind_of_shape(s_):
    k = bases[s_]
    return {8: 'core', 3: 'wing'}.get(len(res[k]['balls'])) or ('corner' if res[k]['size'] > 8000 else 'inner')
NAMES = {s_: kind_of_shape(s_) for s_ in range(len(bases))}
assert sorted(NAMES.values()) == sorted(ORDER), NAMES
def coord(x):
    if abs(x) < 1e-6: return '0'
    sgn = '-' if x < 0 else ''
    off = round((abs(x) - A_) * 2) / 2
    assert abs(abs(x) - A_ - off) < 1e-4, x
    txt = {-0.5: 'H - 1', 0: 'A', 0.5: 'H', 1: 'A + 1', 1.5: 'H + 1'}[off]
    return f'{sgn}({txt})' if sgn and ' ' in txt else f'{sgn}{txt}'
def vec(c): return '[' + ', '.join(coord(v) for v in c) + ']'
FNORM = {'U': (0,1,0), 'D': (0,-1,0), 'F': (0,0,1), 'B': (0,0,-1), 'R': (1,0,0), 'L': (-1,0,0)}
def face_of(v):
    for f, n in FNORM.items():
        if np.allclose(v, n): return f
out = ["// Generated by tools/bubbloid445/gen_pieces.py. Do not edit.", "import type { Mat3, Vec3 } from '../puzzle/vec';",
       "import { A, H } from './config';", "import type { FaceId } from './config';", "",
       "export type PieceKind = " + ' | '.join(f"'{k}'" for k in ORDER) + ';',
       "export const PIECE_KINDS: readonly PieceKind[] = [" + ', '.join(f"'{k}'" for k in ORDER) + '];', "",
       "export interface ShapeData {", "  readonly balls: readonly { readonly centre: Vec3; readonly inside: boolean }[];",
       "  readonly faces: readonly FaceId[];", "}", "", "export const SHAPE_DATA: Readonly<Record<PieceKind, ShapeData>> = {"]
for s_, k in enumerate(bases):
    out.append(f"  {NAMES[s_]}: {{")
    out.append("    balls: [")
    for c, ins in res[k]['balls']: out.append(f"      {{ centre: {vec(c)}, inside: {'true' if ins else 'false'} }},")
    out.append("    ],")
    out.append("    faces: [" + ', '.join(f"'{f}'" for f in sticker_faces[k]) + '],')
    out.append("  },")
out.append("};"); out.append("")
out.append("/** Every piece: its shape, the placement x -> rot x + offset of that shape into the piece's slot, and a point well inside it. */")
out.append("export const PIECE_DATA: readonly { readonly kind: PieceKind; readonly rot: Mat3; readonly offset: Vec3; readonly rep: Vec3 }[] = [")
reps = [rep_of(k)[0] for k in range(n_class)]
rows = []
for j in range(n_class):
    s_ = shape_of[j]; M, T = tf[j]
    rotated = sorted(face_of(M @ np.array(FNORM[f])) for f in sticker_faces[bases[s_]])
    assert rotated == sorted(sticker_faces[j]), (j, rotated, sticker_faces[j])
    # the placed shape must reproduce the class: its representative is the image of the base's
    rows.append((ORDER.index(NAMES[s_]), j, s_, M, T))
rows.sort(key=lambda r: (r[0], -round(reps[r[1]][1], 2), round(reps[r[1]][0], 2), round(reps[r[1]][2], 2)))
fix = lambda v: (0 if abs(v) < 5e-5 else round(float(v), 4))
for _, j, s_, M, T in rows:
    r = M.round().astype(int).ravel().tolist(); p = [fix(v) for v in reps[j]]; t = [fix(v) for v in T]
    out.append(f"  {{ kind: '{NAMES[s_]}', rot: {r}, offset: {t}, rep: {p} }},")
out.append("];")
import os
dst = '../../src/bubbloid4x4x5/pieceData.ts'
os.makedirs(os.path.dirname(dst), exist_ok=True)
open(dst, 'w', newline='\n').write('\n'.join(out) + '\n')
print('wrote', dst, len(rows))
