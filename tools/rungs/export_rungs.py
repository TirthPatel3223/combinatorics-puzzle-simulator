"""Writes public/rungs/<puzzle>.json: what every rung of a puzzle's solver ladder does, for the rung viewer (src/rungs).

The ladders are the solving pipeline's shared ladders (Cube_Solving_Pipeline, data/auto/<puzzle>/shared_r7), and for the cubes
and the minxes its series ladders (data/series), the same few rungs at every size. Nothing about a rung is written by hand here. For every puzzle this works out, from the ladder and the puzzle's own move tables:

* which pieces every rung puts right, and which later pieces its moves disturb on the way;
* one scramble that the ladder really undoes. It is made backwards: from solved, random actions of the last rung, then of the
  one before, and so on. Undoing them in turn is a solution, so what the viewer shows before and after a rung are two
  positions of one real solve;
* one of the rung's own moves, played on the solved puzzle.

A position is one rigid motion per piece, so gears and pieces that turn in place come out right. Checked for every puzzle, and an
error if it fails: the ladder is for this version of the puzzle, the kinds of piece are the ones it was designed with, every rung
keeps the earlier ones solved, and every piece moves rigidly onto a place of the puzzle.

    npx vitest run --config tools/rungs/vitest.config.ts          # once: the sticker frames of the Copters and the 8x8 Kilominx
    python tools/rungs/export_rungs.py [puzzle ...] [--jobs 5]

PIPELINE_CODE is a checkout that has deeprubik/ladder/shared.py, PIPELINE_DATA the one that has data/auto. Both are only read.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import sys
import time
import traceback
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
PROJECTS = next(p for p in HERE.parents if (p / "Cube_Solving_Pipeline").exists())
PIPELINE_DATA = Path(os.environ.get("PIPELINE_DATA", PROJECTS / "Cube_Solving_Pipeline"))
PIPELINE_CODE = Path(os.environ.get("PIPELINE_CODE", PIPELINE_DATA / ".claude/worktrees/shared-ladders"))
EXPORTS = PROJECTS / "Cube_Modeling/tools/export/out"
os.environ.setdefault("DEEPRUBIK_ROOT", str(PIPELINE_DATA))
sys.path.insert(0, str(PIPELINE_CODE))

import numpy as np  # noqa: E402

OUT = HERE.parents[1] / "public/rungs"
TOL = 0.02                                          # the Bubbloid's stickers are measured to about 0.006
SKIP = {"megaminx"}                                 # with the wide turns the app no longer has; megaminx-faces is the puzzle


def frames_of(name: str, shape) -> np.ndarray:
    """(D, 9) centre, normal and tangent (0 where it does not matter) of every sticker position."""
    d = shape.puzzle.dim
    out = np.zeros((d, 9))
    if shape.frames is not None:
        out[:, :6] = shape.frames
        header = EXPORTS / "engine" / name / "header.json"
        if shape.route == "group" and header.exists():
            full = np.asarray(json.loads(header.read_text(encoding="utf-8"))["positions"], dtype=float)
            if len(full) == d and np.abs(full[:, :6] - shape.frames).max() < 1e-6:
                out = full
        return out
    if name == "curvy_copter_home":                 # its positions are numbered as in the export
        header = json.loads((EXPORTS / "partial/curvy-copter/header.json").read_text(encoding="utf-8"))
        out[:, :6] = [[*p["centre"], *p["normal"]] for p in header["positions"][:d]]
        return out
    out[:, :6] = json.loads((HERE / "out/copter-frames.json").read_text())[name]
    return out


def kabsch(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    u, _, vt = np.linalg.svd(a.T @ b)
    s = np.diag([1, 1, np.sign(np.linalg.det(vt.T @ u.T))])
    return vt.T @ s @ u.T


def quaternion(r: np.ndarray) -> list[float]:
    k = np.array([[r[0, 0] - r[1, 1] - r[2, 2], 0, 0, 0],
                  [r[0, 1] + r[1, 0], r[1, 1] - r[0, 0] - r[2, 2], 0, 0],
                  [r[0, 2] + r[2, 0], r[1, 2] + r[2, 1], r[2, 2] - r[0, 0] - r[1, 1], 0],
                  [r[2, 1] - r[1, 2], r[0, 2] - r[2, 0], r[1, 0] - r[0, 1], np.trace(r)]]) / 3
    w, v = np.linalg.eigh(k)
    q = v[:, w.argmax()]
    return (q if q[3] > 1e-9 or (abs(q[3]) <= 1e-9 and q[np.abs(q).argmax()] > 0) else -q).tolist()


def symmetries(frames: np.ndarray) -> list[np.ndarray]:
    """The rotations that carry the solved puzzle's stickers onto each other."""
    c, n = frames[:, :3], frames[:, 3:6]
    keys = {tuple(x) for x in np.round(np.c_[c, n], 2) + 0.0}
    a = c[np.linalg.norm(np.cross(c, n), axis=1).argmax()]
    i = int(np.abs(c - a).max(axis=1).argmin())
    out = []
    for j in range(len(c)):
        if abs(np.linalg.norm(c[j]) - np.linalg.norm(c[i])) > 1e-3 or abs(c[j] @ n[j] - c[i] @ n[i]) > 1e-3:
            continue
        r = kabsch(np.stack([c[i], n[i]]), np.stack([c[j], n[j]]))
        moved = np.round(np.c_[c @ r.T, n @ r.T], 2) + 0.0
        if all(tuple(x) in keys for x in moved):
            out.append(r)
    return out or [np.eye(3)]


class Motions:
    """The rigid motions that carry pieces from home to where they are, each one kept once."""

    def __init__(self, frames: np.ndarray) -> None:
        self.frames, self.index, self.rows = frames, {}, []
        self.memo: dict[tuple, int] = {}
        self._sym: list[np.ndarray] | None = None
        self.solved: np.ndarray | None = None
        self.add(np.eye(3), np.zeros(3))

    def add(self, r: np.ndarray, t: np.ndarray) -> int:
        row = tuple(round(x, 5) + 0.0 for x in (*quaternion(r), *t))
        key = tuple(round(x, 3) + 0.0 for x in row)
        if key not in self.index:
            self.index[key] = len(self.rows)
            self.rows.append(row)
        return self.index[key]

    def of(self, home: np.ndarray, now: np.ndarray) -> int:
        """The motion that takes the stickers with places ``home`` to the places ``now``."""
        if (home == now).all():
            return 0
        key = (tuple(home.tolist()), tuple(now.tolist()))
        if key not in self.memo:
            self.memo[key] = self.add(*self.fit(self.frames[home], self.frames[now]))
        return self.memo[key]

    def fit(self, a: np.ndarray, b: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """The rotation and shift that carry frames ``a`` onto ``b``. Tangents count only where centres and normals leave the
        turn open, or contradict it; some have no sign."""
        def error(r, t):
            return max(np.abs(a[:, :3] @ r.T + t - b[:, :3]).max(), np.abs(a[:, 3:6] @ r.T - b[:, 3:6]).max())

        def tangents(r):
            ta, tb = a[:, 6:] @ r.T, b[:, 6:]
            return np.minimum(np.abs(ta - tb).max(axis=1), np.abs(ta + tb).max(axis=1)).max() < TOL

        ma, mb = a[:, :3].mean(axis=0), b[:, :3].mean(axis=0)
        ca, cb = np.r_[a[:, :3], a[:, 3:6]], np.r_[b[:, :3], b[:, 3:6]]
        for use in (False, True):
            va, vb = (np.r_[ca, a[:, 6:]], np.r_[cb, b[:, 6:]]) if use else (ca, cb)
            if np.linalg.matrix_rank(va, tol=1e-2) < 2:
                continue
            r = kabsch(va, vb)                                          # about the puzzle's centre
            if error(r, 0) < TOL and tangents(r):
                return r, np.zeros(3)
            r = kabsch(np.r_[a[:, :3] - ma, va[len(a):]], np.r_[b[:, :3] - mb, vb[len(a):]])
            t = mb - r @ ma                                             # about an axis of its own
            if error(r, t) < TOL and tangents(r):
                return r, t
        if np.linalg.matrix_rank(ca, tol=1e-2) >= 2:
            raise ValueError("a piece does not move rigidly")
        if self._sym is None:                                           # one sticker straight above the centre: any turn
            self._sym = symmetries(self.frames[self.solved])            # about it looks the same, so take one that fits
        fits = [r for r in self._sym if error(r, 0) < TOL]
        if fits:
            return max(fits, key=np.trace), np.zeros(3)
        r = kabsch(ca, cb)
        if error(r, 0) >= TOL:
            raise ValueError("a centre does not reach its place")
        return r, np.zeros(3)


def bodies(kind, frames: np.ndarray, columns: list[int]) -> list[list[int]]:
    """The stickers of one of a kind's pieces as rigid bodies. It is one, unless the moves lock two pieces together so that the
    solver cannot tell them from one."""
    f = frames[kind.slots[:, kind.turns][:, :, columns]].reshape(-1, len(columns), 9)
    apart = np.linalg.norm(f[:, :, None, :3] - f[:, None, :, :3], axis=-1)
    facing = np.einsum("sac,sbc->sab", f[:, :, 3:6], f[:, :, 3:6])
    fits = (np.ptp(apart, axis=0) < 2 * TOL) & (np.ptp(facing, axis=0) < 2 * TOL)
    left, out = list(range(len(columns))), []
    while left:
        body: list[int] = []
        for x in sorted(left, key=lambda x: apart[0, left[0], x]):
            if all(fits[x, y] for y in body):
                body.append(x)
        out.append([columns[x] for x in body])
        left = [x for x in left if x not in body]
    return out


# Two entries of the solver for one physical part: the kind on the left is part of the one on the right. The gears of the Maltese
# Gear Cube have a colour and an angle; the cap and the teeth of an edge or centre of the Geared Mixup are one piece of plastic.
WELDED = {"maltese": (3, 2), "geared-mixup": (1, 2)}

GEARS = {"gear-ball", "gear-barrel", "gear-egg", "gear-mastermorphix", "gear-shift", "brams-gear-2x2", "brams-gear-2x2-plus"}
NAMES = {"maltese": {1: "edge or centre", 2: "gear"}, "geared-mixup": {2: "edge or centre"},
         "gear-mastermorphix": {0: "centre", 2: "edge"},
         "cuboid-1x3x3-super": {0: "corner", 1: "edge", 2: "edge", 3: "edge", 4: "edge"}}

# The places a part of the Super 1x3x3 can turn into are pieces to the solver, in a colour of their own.
EMPTY = {"cuboid-1x3x3-super": (0, 6)}


def noun(name: str, family: str, kind: int, faces: int, homes: np.ndarray, cube: bool) -> str:
    """What a person would call the pieces of a kind. The families of a ladder say how a piece behaves, and an edge that turns in
    place is a "spin" there, so on a cube this goes by where the piece sits. ``homes``: the middles of the pieces."""
    if kind in NAMES.get(name, {}):
        return NAMES[name][kind]
    size = re.match(r"cuboid-(\d+)x(\d+)x(\d+)", name)
    if size and family in ("spin", "block", "corner", "corner+", "edge+", "wing"):
        flat = size.groups().count("1")                                 # a piece of a flat puzzle shows on both of its sides
        if flat == 2:
            return "layer"
        if flat and family == "spin":
            return "edge"                                               # its outer sticker is on its axis, so it is not counted
        return {1: "centre piece", 2: "edge"}.get(faces - flat, "corner")
    if name in GEARS and faces >= 5:
        return "gear"
    if family in ("spin", "corner", "corner+", "edge+") and cube and len(homes):
        at = np.sort(np.abs(homes), axis=1)[:, ::-1]
        at = at / np.maximum(at[:, :1], 1e-9)
        if np.abs(homes).max() < 0.05:
            return "opposite pair"
        if (at[:, 2] > 0.6).all():
            return "corner"
        if ((at[:, 1] > 0.6) & (at[:, 2] < 0.5)).all():
            return "edge"
        if (at[:, 1] < 0.5).all():
            return "centre piece"
    return {"spin": "corner" if faces > 2 else "edge", "face": "centre", "block": "block", "edge+": "edge", "wing": "wing",
            "corner": "corner", "centre": "centre piece", "gear": "centre", "corner+": "corner"}[family]


def maltese_motions(shape, frames: np.ndarray):
    """Two motions of the Maltese Gear Cube that its stickers alone do not give: of a gear, whose angle is a counter, and of a
    ring piece, because a centre and an edge can change places and their stickers are cut differently."""
    from deeprubik.puzzles.maltese_gear.geometry import RZ, slots
    sl = slots()
    at = [int(np.argmax(sl.gear_dir @ (c / np.linalg.norm(c)))) for c in frames[96:120, :3]]
    goal = shape.puzzle.goal[120:]

    def motion(home: int, now: int, value: int) -> np.ndarray:
        k = (int(goal[now]) - value) % 4
        return sl.gear_frame[at[now]] @ RZ[k] @ sl.gear_frame[at[home]].T

    def ring(home: np.ndarray, now: np.ndarray) -> np.ndarray:
        """Four cells around the axis of a slot: the quarter turn that takes each one to the side it is on now."""
        def local(cells):
            mid = frames[cells, :3].mean(axis=0)
            f = sl.radial_frame[int(np.argmax(sl.radial_dir @ (mid / np.linalg.norm(mid))))]
            v = (frames[cells, :3] @ f)[:, :2]
            return f, v / np.linalg.norm(v, axis=1, keepdims=True)
        (fa, a), (fb, b) = local(home), local(now)
        fit = [float((a @ RZ[k][:2, :2].T * b).sum(axis=1).min()) for k in range(4)]
        if max(fit) < 0.7 or sorted(fit)[-2] > 0.3:
            raise ValueError(f"no quarter turn fits a ring piece {fit}")
        return fb @ RZ[int(np.argmax(fit))] @ fa.T
    return motion, ring


def export(name: str) -> dict:
    from deeprubik.algebra.kinds import find_kinds
    from deeprubik.algebra.perm_model import build_point_model
    from deeprubik.puzzles.solved_shape import SolvedShape
    from deeprubik.utils.fingerprint import puzzle_fingerprint

    folder = PIPELINE_DATA / "data/auto" / name / "shared_r7"
    ladder = json.loads((folder / "ladder.json").read_text(encoding="utf-8"))
    report = json.loads((folder / "shared.json").read_text(encoding="utf-8"))
    shape = SolvedShape.load(PIPELINE_DATA / "data/collection" / f"{name}.npz")
    puzzle = shape.puzzle
    if puzzle_fingerprint(puzzle) != ladder["puzzle_fingerprint"]:
        raise ValueError("the ladder is for another version of the puzzle")
    model = build_point_model(puzzle)
    frames = frames_of(name, shape)
    look = np.asarray(model.visible, dtype=np.int64)
    images = np.argsort(model.gens, axis=1).astype(np.int32)
    normals = None if shape.frames is None else shape.frames[model.coord][:, 3:]
    kinds = find_kinds(images, look, normals)
    if [k.describe() for k in kinds] != report["kinds"]:
        raise ValueError(f"other kinds of piece than the ladder's: {[k.describe() for k in kinds]} {report['kinds']}")

    # -- pieces: the real stickers of every kind's every place. Positions that are empty when solved carry none.
    counter = model.count[model.coord] > 1
    empty = int(puzzle.goal.max()) if shape.report.get("stickers", puzzle.dim) < puzzle.dim else -1
    real = (puzzle.goal[model.coord] != empty) & ~counter
    pieces: list[np.ndarray] = []                                       # points of the stickers
    kind_of: list[int] = []
    in_slot: dict[tuple[int, int], list[int]] = {}
    point_piece = np.full(model.n, -1)
    for k in kinds:
        split: dict[tuple[int, ...], list[list[int]]] = {}
        for s, row in enumerate(k.slots):
            columns = tuple(np.flatnonzero(real[row]).tolist()) or tuple(range(k.s))
            if columns not in split:
                split[columns] = [list(columns)] if name == "maltese" else bodies(k, frames[model.coord], list(columns))
            in_slot[k.index, s] = list(range(len(pieces), len(pieces) + len(split[columns])))
            point_piece[row] = len(pieces)
            for body in split[columns]:
                point_piece[row[body]] = len(pieces)
                pieces.append(row[body])
                kind_of.append(k.index)
    n_p = len(pieces)

    motions = Motions(frames)
    motions.solved = np.flatnonzero(puzzle.goal != empty)
    gears, ring = maltese_motions(shape, frames) if name == "maltese" else (None, None)

    def position(lab: np.ndarray) -> list[int]:
        """The motion of every piece in the labelled state ``lab`` (the home point of what is at every point)."""
        where = np.argsort(lab)
        state = model.labels_to_state(lab)
        out = []
        for p in range(n_p):
            q = pieces[p]
            if gears is not None and kind_of[p] >= 2:                   # a gear: its colour's place, and that place's count
                home = int(model.coord[q[0]]) - (96 if kind_of[p] == 2 else 120)
                now = int(model.coord[where[q[0]]]) - (96 if kind_of[p] == 2 else 120)
                r = gears(home, now, int(state[120 + now]))
                out.append(motions.add(r, np.zeros(3)))
            elif gears is not None and kind_of[p] == 1:
                out.append(motions.add(ring(model.coord[q], model.coord[where[q]]), np.zeros(3)))
            else:
                out.append(motions.of(model.coord[q], model.coord[where[q]]))
        return out

    # -- rungs: the places every rung puts right
    done: dict[int, set[int]] = {k.index: set() for k in kinds}
    rungs, tables, counts = [], [], []
    for spec, row in zip(ladder["specs"], report["rungs"], strict=True):
        solves, parts = [], {}
        for k in row["kinds"]:
            kind = kinds[k]
            if spec["classes"] is None:
                homes = set(range(kind.n))
            else:
                cls = np.asarray(spec["classes"])
                homes = {s for s in range(kind.n) if (cls[kind.slots[s]] >= 0).all()}
            solves += [p for s in sorted(homes - done[k]) for p in in_slot[k, s]]
            parts[k] = len(homes - done[k])
            done[k] |= homes
        rungs.append(sorted(solves))
        counts.append([[k, c] for k, c in parts.items() if c])
        tables.append(np.stack([model.compile(w) for w in spec["action_words"]]))
    # A kind that no rung solves must be one that cannot look wrong: its pieces are all alike.
    left = [k for k, s in done.items() if len(s) < kinds[k].n and kinds[k].log2_states > 1e-6]
    if left:
        raise ValueError(f"no rung solves the pieces of kinds {left}")
    order = np.full(n_p, -1)
    for i, solves in enumerate(rungs):
        if not solves:
            raise ValueError(f"rung {i} solves nothing")
        order[solves] = i

    def wrong(lab: np.ndarray) -> np.ndarray:
        """Which places look wrong."""
        out = np.zeros(n_p, dtype=bool)
        bad = np.flatnonzero(look[lab] != look)
        out[point_piece[bad][point_piece[bad] >= 0]] = True
        return out

    # -- one real solve, from its end
    rng = np.random.default_rng(int.from_bytes(hashlib.sha256(name.encode()).digest()[:4], "little"))
    n_r = len(rungs)
    states = [np.arange(model.n)] * (n_r + 1)
    for i in reversed(range(n_r)):
        length = max(24, 2 * (report["rungs"][i]["mixing"] or 0))
        best, score = None, -1
        for _ in range(6):                                              # a rung of few pieces can come out nearly solved
            lab = states[i + 1]
            for a in rng.integers(len(tables[i]), size=length):
                lab = lab[tables[i][a]]
            got = int(wrong(lab)[rungs[i]].sum())
            if got > score:
                best, score = lab, got
        if score == 0:
            raise ValueError(f"rung {i} has nothing to do")
        states[i] = best
        if wrong(best)[(order < i)].any():
            raise ValueError(f"the moves of rung {i} disturb an earlier rung")

    # -- one of the rung's own moves on the solved puzzle, and what its moves disturb
    out_rungs = []
    certificate = folder / "certificate.json"
    proof = json.loads(certificate.read_text(encoding="utf-8")) if certificate.exists() else None
    if proof and proof["design"] != hashlib.sha256((folder / "ladder.json").read_bytes()).hexdigest():
        proof = None
    cost = np.asarray(model.move_cost)
    home = np.arange(model.n)
    for i, (spec, row) in enumerate(zip(ladder["specs"], report["rungs"], strict=True)):
        touched, choice = np.zeros(n_p, dtype=bool), None
        for a, table in enumerate(tables[i]):
            moved = np.zeros(n_p, dtype=bool)
            hit = point_piece[np.flatnonzero(table != home)]
            moved[hit[hit >= 0]] = True
            touched |= moved
            if wrong(home[table])[rungs[i]].any():
                turns = int(cost[spec["action_words"][a]].sum())
                shown = int(moved.sum())
                key = (turns, shown) if i == 0 else (shown, turns)
                if choice is None or key < choice[0]:
                    choice = (key, a, turns, moved)
        assert choice is not None
        _, a, turns, moved = choice
        out_rungs.append({
            "parts": [[k, sum(1 for p in rungs[i] if kind_of[p] == k)] for k, _ in counts[i]], "pieces": rungs[i],
            "touched": np.flatnonzero(touched & ((order > i) | (order < 0))).tolist(), "method": row["mode"],
            "log10": round(proof["rungs"][i]["reached_log10"] if proof else row["bits"] * math.log10(2), 1),
            "moves": round(row["moves"]), "actions": row["actions"],
            "before": position(states[i]),
            "example": {"turns": turns, "moved": int(moved.sum()), "at": position(home[tables[i][a]])},
        })

    data = describe(name, shape, report, proof, kinds, pieces, in_slot, kind_of, fixed_of(point_piece, real), counter, frames, model,
                    motions, out_rungs)
    if name in EMPTY:
        kind, colour = EMPTY[name]
        data = drop(data, {p for p, s in enumerate(data["stickers"]) if s and all(x[6] == colour for x in s)}, kind)
    return weld(data, *WELDED[name]) if name in WELDED else data


def drop(data: dict, gone: set[int], kind: int) -> dict:
    """Leaves out pieces of a kind that are not there."""
    keep = [p for p in range(len(data["kindOf"])) if p not in gone]
    new = {p: i for i, p in enumerate(keep)}
    if any(data["kindOf"][p] != kind for p in gone):
        raise ValueError("a piece of another kind would go missing")
    data["kinds"][kind]["n"] -= len(gone)
    for key in ("stickers", "kindOf"):
        data[key] = [data[key][p] for p in keep]
    for r in data["rungs"]:
        there = [p for p in r["pieces"] if p in gone]
        r["parts"] = [[k, c - len(there) if k == kind else c] for k, c in r["parts"]]
        r["pieces"] = [new[p] for p in r["pieces"] if p in new]
        r["touched"] = [new[p] for p in r["touched"] if p in new]
        r["before"] = [r["before"][p] for p in keep]
        r["example"]["at"] = [r["example"]["at"][p] for p in keep]
        r["example"]["moved"] = sum(1 for m in r["example"]["at"] if m)
    return data


def fixed_of(point_piece: np.ndarray, real: np.ndarray) -> np.ndarray:
    return np.flatnonzero((point_piece < 0) & real)


def weld(data: dict, part: int, whole: int) -> dict:
    """Joins the pieces of kind ``part`` to those of kind ``whole`` that they are fixed to."""
    kind_of, stickers = data["kindOf"], data["stickers"]
    a = [p for p, k in enumerate(kind_of) if k == part]
    b = [p for p, k in enumerate(kind_of) if k == whole]
    way = lambda p: (lambda c: c / np.linalg.norm(c))(np.mean([s[:3] for s in stickers[p]], axis=0))  # noqa: E731
    if stickers[a[0]]:
        partner = {p: max(b, key=lambda q: float(way(p) @ way(q))) for p in a}
    else:
        partner = dict(zip(a, b, strict=True))                          # nothing to see on it: both are in the order of the places
    if sorted(partner.values()) != b:
        raise ValueError(f"the pieces of kinds {part} and {whole} do not pair up")

    def shift(motion: int, x: np.ndarray) -> np.ndarray:
        x_, y, z, w, *t = data["motions"][motion]
        q = np.array([x_, y, z])
        return x + 2 * np.cross(q, np.cross(q, x) + w * x) + np.array(t)

    for r in data["rungs"]:
        for at in (r["before"], r["example"]["at"]):
            for p, q in partner.items():
                c = way(q)
                if np.linalg.norm(shift(at[p], c) - shift(at[q], c)) > 0.05:
                    raise ValueError(f"the pieces of kinds {part} and {whole} come apart")
    for p, q in partner.items():
        stickers[q].extend(stickers[p])
    keep = [p for p in range(len(kind_of)) if p not in partner]
    new = {p: i for i, p in enumerate(keep)}
    kind = {k: i for i, k in enumerate(k for k in range(len(data["kinds"])) if k != part)}
    data["stickers"] = [stickers[p] for p in keep]
    data["kindOf"] = [kind[kind_of[p]] for p in keep]
    data["kinds"][whole]["turns"] = max(data["kinds"][whole]["turns"], data["kinds"][part]["turns"])
    del data["kinds"][part]
    for r in data["rungs"]:
        r["pieces"] = [new[p] for p in r["pieces"] if p in new]
        r["touched"] = sorted({new[partner.get(p, p)] for p in r["touched"]})
        r["parts"] = [[kind[k], c] for k, c in r["parts"] if k != part]
        r["before"] = [r["before"][p] for p in keep]
        moved = sum(1 for p, m in enumerate(r["example"]["at"]) if p in partner and (m or r["example"]["at"][partner[p]]))
        r["example"]["moved"] = sum(1 for p in keep if r["example"]["at"][p] and p not in partner.values()) + moved
        r["example"]["at"] = [r["example"]["at"][p] for p in keep]
    return data


def describe(name, shape, report, proof, kinds, pieces, in_slot, kind_of, fixed, counter, frames, model, motions, out_rungs) -> dict:
    """The file, from what ``export`` found."""
    puzzle = shape.puzzle
    names = report["families"]
    faces = [k.faces or len({tuple(np.round(frames[model.coord[q], 3:6], 2) + 0.0) for q in pieces[in_slot[k.index, 0][0]]})
             for k in kinds]
    normals = {tuple(np.round(f, 2) + 0.0) for f in frames[:, 3:6]}
    cube = {tuple(s * x) for s in (1.0, -1.0) for x in np.eye(3)} <= normals
    middles = np.array([frames[model.coord[q], :3].mean(axis=0) for q in pieces])
    names_of = [noun(name, names[k.index], k.index, faces[k.index], middles[np.asarray(kind_of) == k.index], cube) for k in kinds]
    return {
        "format": "rungs/1", "puzzle": name, "title": report["title"], "order": report["order"], "moves": round(report["moves"]),
        "changesShape": shape.route in ("graph", "ball", "loops") or name.endswith("_home"),
        "complete": report["complete"], "certified": bool(proof and proof["verdict"] == "COMPLETE"),
        "log10": proof["visible_states_log10"] if proof else round(sum(r["log10"] for r in out_rungs), 1),
        "kinds": [{"name": names_of[k.index], "n": kind_of.count(k.index), "turns": k.t} for k in kinds],
        # every sticker of every piece: centre, normal, colour
        "stickers": [[[*(round(float(x), 4) + 0.0 for x in frames[model.coord[q], :6]), int(puzzle.goal[model.coord[q]])]
                      for q in piece if not counter[q]] for piece in pieces],
        "fixed": [[*(round(float(x), 4) + 0.0 for x in frames[model.coord[q], :6]), int(puzzle.goal[model.coord[q]])] for q in fixed],
        "kindOf": kind_of, "motions": motions.rows, "rungs": out_rungs,
    }


# Cubes and minxes: their ladders are made of the same few rungs at every order (deeprubik/ladder/series.py, data/series), one
# network for each. Ladder file -> (shape, order).
SERIES = {**{f"cuboid-{n}x{n}x{n}": ("cube", n) for n in range(2, 22)}, "kilominx": ("minx", 2), "megaminx-faces": ("minx", 3),
          "master-kilominx": ("minx", 4), "gigaminx": ("minx", 5), "elite-kilominx": ("minx", 6),
          "teraminx": ("minx", 7), "kilominx-8x8": ("minx", 8), "petaminx": ("minx", 9)}
OWN = {"kilominx-8x8"}                              # not in the collection: written by the app itself, tools/rungs/kilominx8-frames.gen.ts
CAPPED = {"kilominx-8x8"}                           # of even order, but with a sticker in the middle of every face, which never moves
SERIES_KINDS = {"corner": "corner", "edge": "edge", "wing": "wing", "x": "x-centre", "t": "t-centre", "oblique": "oblique centre"}


def series_positions(shape: str, n: int) -> float:
    """log10 of the number of positions, seen from outside. A puzzle of even order can be held any way round."""
    fact = lambda k: math.lgamma(k + 1) / math.log(10)  # noqa: E731
    inner, sides, turns = n // 2 - 1, 4 if shape == "cube" else 5, 24 if shape == "cube" else 60
    corners = turns // 3
    out = fact(corners) + (corners - 1) * math.log10(3)
    if n % 2:                                                           # corners and edges are odd together or not at all
        out += fact(turns // 2) + (turns // 2 - 1) * math.log10(2) - math.log10(2 if shape == "cube" else 4)
    else:
        out -= math.log10(24) if shape == "cube" else math.log10(2 * 60)
    out += inner * (fact(turns) - (0 if shape == "cube" else math.log10(2)))                        # a minx has only even turns
    centres = inner * inner + (inner if n % 2 else 0)
    return out + centres * (fact(turns) - turns / sides * fact(sides))


class OwnExport:
    """What ``series_frames`` needs of a SolvedShape, from the app's own export."""

    def __init__(self, name: str) -> None:
        data = json.loads((HERE / "out" / f"{name}.json").read_text(encoding="utf-8"))
        self.frames, self.words, self.puzzle = np.asarray(data["frames"]), None, self
        self.dim, self.move_names = len(self.frames), list(data["moves"])
        self.idx = [np.argsort(image) for image in data["moves"].values()]                                     # the file has where each goes


def series_frames(name: str, s) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Where the app's puzzle has the stickers of the series puzzle ``s``: (centre, normal) of each one, the rotation from the
    axes of ``s`` to the app's, and (centre, normal) of the middles of the faces, which never move."""
    if s.shape == "cube":
        middles = np.c_[s.faces, s.faces] if s.n % 2 else np.zeros((0, 6))
        return np.c_[s.points, s.faces[s.face]], np.eye(3), middles
    from deeprubik.puzzles.solved_shape import SolvedShape

    app = OwnExport(name) if name in OWN else SolvedShape.load(PIPELINE_DATA / "data/collection" / f"{name}.npz")
    puzzle, frames = app.puzzle, np.asarray(app.frames)[:, :6]
    faces = np.unique(np.round(frames[:, 3:], 3), axis=0)
    faces /= np.linalg.norm(faces, axis=1, keepdims=True)
    if len(faces) != len(s.faces):
        raise ValueError(f"{len(faces)} faces")
    near = lambda f: np.flatnonzero(np.abs(f @ f[0] - np.sort(f @ f[0])[-2]) < 1e-2)[0]  # noqa: E731
    pair = lambda f: np.stack([f[0], f[near(f)], np.cross(f[0], f[near(f)])]).T  # noqa: E731
    turn = pair(faces) @ np.linalg.inv(pair(s.faces))
    apart = np.abs((s.faces @ turn.T)[:, None] - faces[None]).max(axis=2)
    if apart.min(axis=1).max() > 1e-2:
        raise ValueError("the faces do not fit")
    turn = kabsch(s.faces, faces[apart.argmin(axis=1)])                 # the app's are rounded
    face = np.argmax(frames[:, 3:] @ turn @ s.faces.T, axis=1)
    # a sticker is known by its face and the layers it lies in
    where = np.arange(puzzle.dim)
    layers: dict[tuple[int, int], np.ndarray] = {}
    images = []
    for i, word in enumerate(app.words or [(m,) for m in puzzle.move_names]):
        # "@" is a turn of the whole puzzle: a corner of an even one is held still in the app's tables
        found = re.fullmatch(r"(\d?)([A-Za-z]+)('?)", word[0]) if all(w[0] == "@" for w in word[1:]) else None
        moved = np.asarray(puzzle.idx[i]) != where
        if not found or not moved.any() or int(found[1] or 1) > s.inner:
            continue                                                    # the band round the middle is no layer of the ladder's
        rest = moved.sum() > puzzle.dim / 2                             # the faces of that corner turn all the rest instead
        layer = ~moved if rest else moved
        depth = int(found[1] or 1)
        axis = int(np.argmax(frames[layer, :3].mean(axis=0) @ turn @ s.faces.T))
        layers.setdefault((axis, depth), layer)
        if not rest:
            images.append((axis, depth, np.argsort(puzzle.idx[i])))
    if set(layers) != {(f, d) for f in range(len(s.faces)) for d in range(1, s.inner + 1)}:
        raise ValueError(f"not the layers of a minx of order {s.n}")
    names = {}
    for i in where:
        outer = face[i]
        names.setdefault((int(outer), frozenset(k for k, m in layers.items() if m[i]) | {(int(outer), 1)}), []).append(i)
    own = series_names(s)
    if any(len(names.get(k, ())) != 1 for k in own):
        raise ValueError("a sticker of the ladder is not on the app's puzzle")
    at = np.array([names[k][0] for k in own])
    for axis, depth, image in images:                                   # every single turn, sticker by sticker
        if not any((at[s.turn(axis, depth, k)] == image[at]).all() for k in range(1, s.sides)):
            raise ValueError(f"layer {depth} of a face turns in another way")
    rest = np.setdiff1d(where, at)
    if any(np.linalg.norm(np.cross(frames[i, :3], frames[i, 3:])) > TOL for i in rest) or len(rest) != (12 if s.n % 2 or name in CAPPED else 0):
        raise ValueError(f"{len(rest)} stickers of the app's puzzle are not in the ladder")
    return frames[at], turn, frames[rest]


def series_names(s) -> list[tuple[int, frozenset]]:
    """(face, the layers it lies in) of every sticker."""
    inside = {(f, d): s.layer(f, d) for f in range(len(s.faces)) for d in range(1, s.inner + 1)}
    return [(int(s.face[i]), frozenset(k for k, m in inside.items() if m[i])) for i in range(s.size)]


def export_series(name: str) -> dict:
    """As ``export``, for the ladders of the cubes and the minxes. Every place has the name of a rotation there, so motions are
    exact and nothing has to be fitted."""
    from deeprubik.ladder.series import load, series_ladder, unlike
    from deeprubik.puzzles.series import Series, rotations

    shape, n = SERIES[name]
    s = Series(shape, n)
    kinds_of_rung = load(shape)
    if not all(r.complete for r in kinds_of_rung) or unlike(s):
        raise ValueError("the ladder is not proven for this order")
    ladder = series_ladder(s, kinds_of_rung)
    frames, turn, middles = series_frames(name, s)

    turns = rotations(shape)
    solid = np.array([turn @ np.linalg.lstsq(s.faces, s.faces[g], rcond=None)[0].T @ turn.T for g in turns])
    index = {tuple(np.round(m, 3).ravel() + 0.0): i for i, m in enumerate(solid)}
    between = np.array([[index[tuple(np.round(b @ a.T, 3).ravel() + 0.0)] for b in solid] for a in solid])      # from a to b
    label, orbit = np.zeros(s.size, dtype=int), np.zeros(s.size, dtype=int)
    for i, o in enumerate(s.orbits):
        label[o.at[::-1]], orbit[o.at] = np.arange(len(o.at))[::-1], i

    # -- pieces: the stickers that lie in the same layers. Kinds: the orbits; a wing has a sticker of two.
    groups: dict[frozenset, list[int]] = {}
    for i, (_, inside) in enumerate(series_names(s)):
        groups.setdefault(inside, []).append(i)
    pieces = sorted((sorted(p, key=lambda i: (orbit[i], i)) for p in groups.values()), key=lambda p: (orbit[p[0]], p[0]))
    heads = sorted({int(orbit[p[0]]) for p in pieces})
    kind_of = [heads.index(int(orbit[p[0]])) for p in pieces]
    kinds = [{"name": SERIES_KINDS[s.orbits[h].type], "n": kind_of.count(i), "turns": {"corner": 3, "edge": 2}.get(s.orbits[h].type, 1)}
             for i, h in enumerate(heads)]
    n_p = len(pieces)
    piece = np.zeros(s.size, dtype=int)
    for p, stickers in enumerate(pieces):
        piece[stickers] = p
    first = np.array([p[0] for p in pieces])

    def position(at: np.ndarray) -> list[int]:
        """The motion of every piece when sticker i is at the place at[i]."""
        out = between[label, label[at]]
        out[at == np.arange(s.size)] = 0
        if any(len(set(out[p].tolist())) > 1 for p in pieces):
            raise ValueError("a piece does not move rigidly")
        return out[first].tolist()

    def wrong(at: np.ndarray) -> np.ndarray:
        """Which places look wrong."""
        out = np.zeros(n_p, dtype=bool)
        out[piece[at[s.face[at] != s.face]]] = True
        return out

    home = np.arange(s.size)
    rungs, tables = [], []
    solved = np.zeros(s.size, dtype=bool)
    for r in ladder:
        now = np.zeros(s.size, dtype=bool)
        for x, classes in r.type.classes.items():
            now[r.orbits[x].at[np.asarray(classes) >= 0]] = True
        both = [p for p, stickers in enumerate(pieces) if now[stickers].all() and not solved[stickers].all()]
        if any(now[p].any() and not now[p].all() for p in pieces):
            raise ValueError(f"{r.name} solves a part of a piece")
        solved |= now
        rungs.append(both)
        acts = []
        for word in r.type.words:
            at = home
            for f, role, sign in word:
                at = s.turn(f, r.depths[role], sign)[at]
            acts.append(at)
        tables.append(np.stack(acts))
    if not solved.all():
        raise ValueError("no rung solves some of the pieces")
    order = np.full(n_p, -1)
    for i, solves in enumerate(rungs):
        order[solves] = i

    rng = np.random.default_rng(int.from_bytes(hashlib.sha256(name.encode()).digest()[:4], "little"))
    states = [home] * (len(rungs) + 1)
    for i in reversed(range(len(rungs))):
        best, score = None, 0
        for _ in range(6):
            at = states[i + 1]
            for a in rng.integers(len(tables[i]), size=max(24, 2 * (ladder[i].type.mixing or 0))):
                at = tables[i][a][at]
            got = int(wrong(at)[rungs[i]].sum())
            if got > score:
                best, score = at, got
        if best is None:
            raise ValueError(f"rung {i} has nothing to do")
        states[i] = best
        if wrong(best)[order < i].any():
            raise ValueError(f"the moves of rung {i} disturb an earlier rung")

    out = []
    for i, r in enumerate(ladder):
        touched, choice = np.zeros(n_p, dtype=bool), None
        for a, table in enumerate(tables[i]):
            moved = np.zeros(n_p, dtype=bool)
            moved[piece[table != home]] = True
            touched |= moved
            look = wrong(table)
            if look[order < i].any():
                raise ValueError(f"a move of rung {i} disturbs an earlier rung")
            if look[rungs[i]].any():
                size = len(r.type.words[a]), int(moved.sum())
                key = size if i == 0 else size[::-1]
                if choice is None or key < choice[0]:
                    choice = (key, a, size)
        _, a, (length, shown) = choice
        out.append({
            "type": r.type.name, "layers": list(r.depths[1:]),
            "parts": [[k, sum(1 for p in rungs[i] if kind_of[p] == k)] for k in sorted({kind_of[p] for p in rungs[i]})],
            "pieces": rungs[i], "touched": np.flatnonzero(touched & (order > i)).tolist(), "method": r.type.mode,
            "log10": round(r.type.bits * math.log10(2), 1), "moves": round(r.type.moves), "actions": len(r.type.words),
            "before": position(states[i]), "example": {"turns": length, "moved": shown, "at": position(tables[i][a])},
        })

    colour = {tuple(np.round(f, 2) + 0.0): i for i, f in enumerate(s.faces @ turn.T)}
    sticker = lambda f, c: [*(round(float(x), 4) + 0.0 for x in f), c]  # noqa: E731
    return {
        "format": "rungs/1", "puzzle": name, "title": f"{shape} of order {n}", "order": n,
        "moves": round(sum(r.type.moves for r in ladder)), "changesShape": False, "complete": True, "certified": True,
        "log10": round(series_positions(shape, n), 1), "series": {"shape": shape, "order": n, "rungs": len(kinds_of_rung)},
        "kinds": kinds, "stickers": [[sticker(frames[i], int(s.face[i])) for i in p] for p in pieces],
        "fixed": [sticker(f, colour[min(colour, key=lambda c: np.abs(np.array(c) - f[3:]).max())]) for f in middles],
        "kindOf": kind_of, "motions": [[round(x, 5) + 0.0 for x in (*quaternion(m), 0, 0, 0)] for m in solid], "rungs": out,
    }


def run(name: str) -> tuple[str, str]:
    began = time.time()
    try:
        data = export_series(name) if name in SERIES else export(name)
        (OUT / f"{name}.json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
        size = (OUT / f"{name}.json").stat().st_size
        return name, f"ok {len(data['rungs'])} rungs {len(data['kindOf'])} pieces {len(data['motions'])} motions " \
                     f"{size // 1024} KB {time.time() - began:.1f} s"
    except Exception as err:                                            # one puzzle that fails must not stop the others
        where = traceback.extract_tb(err.__traceback__)[-1]
        return name, f"FAILED {type(err).__name__}: {str(err)[:300]} ({where.name}:{where.lineno})"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="*")
    ap.add_argument("--jobs", type=int, default=5)
    args = ap.parse_args()
    every = sorted(p.parent.parent.name for p in (PIPELINE_DATA / "data/auto").glob("*/shared_r7/shared.json"))
    names = args.names or sorted({n for n in every if not n.startswith("pg_") and n not in SKIP} | set(SERIES))
    OUT.mkdir(parents=True, exist_ok=True)
    size = lambda n: SERIES[n][1] * 1e6 if n in SERIES else (PIPELINE_DATA / "data/collection" / f"{n}.npz").stat().st_size  # noqa: E731
    names.sort(key=size, reverse=True)                                  # the long ones first
    bad = 0
    with ProcessPoolExecutor(args.jobs) as pool:
        for done in as_completed([pool.submit(run, n) for n in names]):
            name, text = done.result()
            bad += text.startswith("FAILED")
            print(f"{name}: {text}", flush=True)
    print(f"{len(names) - bad} of {len(names)} written")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
