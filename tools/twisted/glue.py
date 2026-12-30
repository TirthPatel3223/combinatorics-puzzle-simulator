"""Bricks from the six faces: letters on each face, rows from the top, as seen from outside. top: x right, -z up; front: x right, y up; right: -z right, y up;
back: -x right; left: z right; bottom: x right, z up. Cells are (x, y, z) counted from the low end."""
def cell(face, r, c, n):
    m = n - 1; return {'top': (c, m, r), 'front': (c, m - r, m), 'right': (m, m - r, m - c), 'back': (m - c, m - r, 0), 'left': (0, m - r, c), 'bottom': (c, 0, m - r)}[face]
def bricks(faces, n, whole=True):
    """Joins the cells that share a letter; every brick must come out as a box and every line between two letters must be a cut."""
    up = {}
    def root(a):
        while up.setdefault(a, a) != a: a = up[a]
        return a
    for f, s in faces.items():
        first = {}
        for r, row in enumerate(s.split()):
            for c, l in enumerate(row):
                a = cell(f, r, c, n)
                if l in first: up[root(a)] = root(first[l])
                else: first[l] = root(a)
    got = {}
    for a in list(up): got.setdefault(root(a), []).append(a)
    out = []
    for B in got.values():
        lo = tuple(min(b[k] for b in B) for k in range(3)); hi = tuple(max(b[k] for b in B) + 1 for k in range(3)); inner = sum(all(0 < v < n - 1 for v in (x, y, z)) for x in range(lo[0], hi[0]) for y in range(lo[1], hi[1]) for z in range(lo[2], hi[2]))
        if len(B) + inner != (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]): print('not a box', sorted(B))
        out.append((lo, hi))
    for f, s in faces.items():
        seen = {}
        for r, row in enumerate(s.split()):
            for c, l in enumerate(row):
                a = root(cell(f, r, c, n))
                if seen.setdefault(a, l) != l: print('joined by another face:', f, l, seen[a])
    return sorted(out)
BURR4 = {'top': 'abbc adec fdeg fhhg', 'front': 'abbc ddee fggh iijj', 'right': 'aabb cdde ffgg hiij', 'back': 'abbc ddee fggh iijj', 'left': 'aabb cdde ffgg hiij', 'bottom': 'aabb cdde cffe gghh'}
BURR5 = {'top': 'abbbc adefc gdefh idefj ikkkj', 'front': 'abbbc ddeff ghhhi jjkll mnnno', 'right': 'aabcc deeef gghii jkkkl mmnoo', 'back': 'abbbc ddeff ghhhi jjkll mnnno', 'left': 'aabcc deeef gghii jkkkl mmnoo', 'bottom': 'abbbc adefc gdefh idefj ikkkj'}
if __name__ == '__main__':
    B = bricks(BURR5, 5); print(len(B), B)
    B = bricks(BURR4, 4); print(len(B), B)
