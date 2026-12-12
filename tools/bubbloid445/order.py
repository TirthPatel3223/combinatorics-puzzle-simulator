"""Number of reachable positions, from the move tables (edges) plus corner twists."""
import math
import numpy as np
from sympy.combinatorics import Permutation, PermutationGroup

P = np.load("perms.npy")                      # moves x slots
edges = [i for i in range(P.shape[1]) if not (P[:, i] == i).all()]
at = {s: k for k, s in enumerate(edges)}
gens = []
for move in range(16):
    corner, d = divmod(move, 2)
    img = [at[int(P[move, s])] for s in edges]
    for c in range(8):                        # three states per corner
        for o in range(3):
            turn = ((1 if d == 0 else 2) if c == corner else 0)
            img.append(len(edges) + 3 * c + (o + turn) % 3)
    gens.append(Permutation(img))
order = PermutationGroup(gens).order()
full = 3**8 * (math.factorial(8) // 2) ** 2 * (math.factorial(14) // 2) ** 2
print("edge slots", len(edges), "order", order, f"= {order:.4e}")
print("equals 3^8 x (8!/2)^2 x (14!/2)^2 ?", order == full)
