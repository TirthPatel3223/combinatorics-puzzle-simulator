"""How many random turns until the position is as good as uniformly random?

Turns are drawn as the app draws them: any corner but the one just turned, either way. For k pieces of
one orbit the walk is small enough to evolve its distribution exactly (state: where the k pieces are,
and the last corner), so no sampling is involved. Printed: total variation distance from uniform.

    python mixing.py        (needs perms.npy from group.py)
"""
import itertools

import numpy as np

P = np.load("perms.npy")          # P[2 * corner + dir][slot] = slot it goes to
n = P.shape[1]


def orbits():
    seen, out = set(), []
    for i in range(n):
        if i in seen or (P[:, i] == i).all():
            continue
        orbit, queue = {i}, [i]
        while queue:
            a = queue.pop()
            for p in P:
                if p[a] not in orbit:
                    orbit.add(int(p[a]))
                    queue.append(int(p[a]))
        seen |= orbit
        out.append(sorted(orbit))
    return out


def evolve(tables, start, steps, report):
    """tables[move][state] = next state. Returns {step: TV distance} at the steps in `report`."""
    states = tables.shape[1]
    dist = np.zeros((8, states))
    out = {}
    for step in range(1, steps + 1):
        if step == 1:
            for c in range(8):
                for d in range(2):
                    dist[c][tables[2 * c + d][start]] += 1 / 16
        else:
            total = dist.sum(0)
            new = np.zeros_like(dist)
            for c in range(8):
                share = (total - dist[c]) / 14
                for d in range(2):
                    new[c][tables[2 * c + d]] += share
            dist = new
        if step in report:
            marginal = dist.sum(0)
            out[step] = 0.5 * np.abs(marginal - 1 / states).sum()
    return out


def piece_tables(orbit, k):
    """Move tables on ordered k-tuples of distinct slots of one orbit."""
    local = {s: i for i, s in enumerate(orbit)}
    small = np.array([[local[int(p[s])] for s in orbit] for p in P])
    tuples = np.array(list(itertools.permutations(range(len(orbit)), k)))
    code = {tuple(t): i for i, t in enumerate(tuples)}
    return np.array([[code[tuple(m[t])] for t in tuples] for m in small])


def twist_tables():
    states = list(itertools.product(range(3), repeat=8))
    code = {s: i for i, s in enumerate(states)}
    tables = np.zeros((16, len(states)), int)
    for c in range(8):
        for d in range(2):
            for i, s in enumerate(states):
                t = list(s)
                t[c] = (t[c] + 1 + d) % 3
                tables[2 * c + d][i] = code[tuple(t)]
    return tables


if __name__ == "__main__":
    report = [20, 40, 60, 80, 100, 120, 160, 200, 300]
    all_orbits = orbits()
    big = next(o for o in all_orbits if len(o) == 14)
    small = next(o for o in all_orbits if len(o) == 8)
    rows = [("8 corner twists", twist_tables())]
    rows += [(f"{k} of a 14-orbit", piece_tables(big, k)) for k in (1, 2, 3, 4)]
    rows += [(f"{k} of an 8-orbit", piece_tables(small, k)) for k in (1, 2, 3, 4)]
    print("turns".ljust(18), *[f"{s:>9d}" for s in report])
    for name, tables in rows:
        out = evolve(tables, 0, max(report), set(report))
        print(name.ljust(18), *[f"{out[s]:9.5f}" for s in report])
