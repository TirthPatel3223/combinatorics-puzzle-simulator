"""Writes public/rungs/elite-kilominx.json, the solver rungs of the Elite Kilominx (docs/solver-rungs.md).

The solving pipeline's series ladder covers a minx of any order, but its collection has no Elite Kilominx. This makes the
collection's file from the app's own puzzle (rungs.gen.ts) in fit-out/, and hands it to tools/rungs/export_rungs.py, which checks
every turn and the proof of the ladder against it. The pipeline's checkout is only read.

    npx vitest run -c tools/elitekilominx/vitest.config.ts rungs
    python -B tools/elitekilominx/rungs.py
"""
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / "fit-out/elite-kilominx"
PIPELINE = next(p for p in ROOT.parents if (p / "Cube_Solving_Pipeline").exists()) / "Cube_Solving_Pipeline"
NAME = "elite-kilominx"
os.environ.setdefault("DEEPRUBIK_ROOT", str(PIPELINE))              # the ladders
os.environ.setdefault("PIPELINE_CODE", str(PIPELINE / ".claude/worktrees/shared-ladders"))
os.environ["PIPELINE_DATA"] = str(WORK / "pipeline")                # the collection, with this puzzle only
sys.path.insert(0, str(ROOT / "tools/rungs"))

import export_rungs  # noqa: E402
import numpy as np  # noqa: E402


def main() -> int:
    app = json.loads((WORK / "puzzle.json").read_text(encoding="utf-8"))
    idx = np.array(app["turns"])
    meta = {"version": 1, "id": NAME, "title": "Elite Kilominx", "app": "elitekilominx", "route": "group", "name": NAME,
            "moves": app["moves"], "words": None, "report": {}}
    out = WORK / "pipeline/data/collection" / f"{NAME}.npz"
    out.parent.mkdir(parents=True, exist_ok=True)
    inverse = [app["moves"].index(m[:-1] if m.endswith("'") else m + "'") for m in app["moves"]]
    np.savez_compressed(out, idx=idx, add=np.zeros_like(idx), modulus=np.full(idx.shape[1], 12), goal=np.array(app["faces"]),
                        inverse=np.array(inverse), cost=np.ones(len(idx), dtype=np.int64), unit=np.array(True),
                        frames=np.array(app["frames"]), meta=np.array(json.dumps(meta)))
    name, text = export_rungs.run(NAME)
    print(f"{name}: {text}")
    return int(text.startswith("FAILED"))


if __name__ == "__main__":
    raise SystemExit(main())
