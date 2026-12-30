"""How many arrangements the turns reach: python tools/masterball/group.py. Jaap's page says all 16! x 16! of them."""
import math
from sympy.combinatorics import Permutation, PermutationGroup

def slot(l, s): return 8 * l + s % 8
layers = [Permutation([slot(l, s - 1) if l == k else slot(l, s) for l in range(4) for s in range(8)]) for k in range(4)]
halves = [Permutation([slot(3 - l, 2 * j + 3 - s) if (s - j) % 8 < 4 else slot(l, s) for l in range(4) for s in range(8)]) for j in range(8)]
order = PermutationGroup(layers + halves).order()
print(order, order == math.factorial(16) ** 2)
