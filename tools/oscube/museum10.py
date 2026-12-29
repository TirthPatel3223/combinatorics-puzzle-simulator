"""Which magnet layout does the six-colour OS Cube in museum photo 07945-10 have?

The colours in the photo say where every corner is, so each layout that is flat when the colours are solved
predicts which of the 12 pairs of tiles stand out in the photo. Prints the layouts that predict it right.
"""
from itertools import combinations, product
from classes import P, PAIRS, order, pol
HOME = {(1,1):'O',(1,-1):'R',(2,1):'B',(2,-1):'G',(0,1):'Y',(0,-1):'W'}      # photo 09: up orange, front blue, right yellow
col = lambda p, a: HOME[a, p[a]]
corner = {frozenset(col(p,a) for a in range(3)): p for p in P}
# photo 10, colours clockwise from the up/down face; ? = not in the picture
SEEN = {(-1,1,1):{1:'Y',2:'O'}, (1,1,1):{1:'Y',2:'O',0:'B'}, (1,1,-1):{1:'G',0:'Y'}, (-1,1,-1):{1:'O'},
        (-1,-1,1):{2:'B'}, (1,-1,1):{2:'B',0:'R'}, (1,-1,-1):{0:'Y'}, (-1,-1,-1):{}}
OUT = {(1,(-1,1,1)):1,(1,(1,1,1)):1,(1,(-1,1,-1)):0,(1,(1,1,-1)):0, (2,(-1,1,1)):1,(2,(1,1,1)):0,(2,(-1,-1,1)):0,(2,(1,-1,1)):1,
       (0,(1,1,1)):0,(0,(1,1,-1)):1,(0,(1,-1,1)):0,(0,(1,-1,-1)):1}
def cyc(p): return [col(p,a) for a in order(p)]
def place(home, at, k):      # the corner from `home` put at `at`, turned k steps: axis at `at` -> axis at home
    return {a: order(home)[(i+k)%3] for i,a in enumerate(order(at))}
def placements(i, used):
    if i == 8: yield []; return
    at = P[i]
    for h in P:
        if h in used: continue
        for k in range(3):
            m = place(h, at, k)
            if all(col(h, m[a]) == c for a,c in SEEN[at].items()):
                for rest in placements(i+1, used|{h}): yield [(h,k,m)]+rest
S = [s for s in placements(0, frozenset()) if sum(k for _,k,_ in s)%3 == 0]
print('positions that fit the colours:', len(S))
for s in S: print({P[i]: (h,k) for i,(h,k,_) in enumerate(s)})
hits, tried = [], {0:0,1:0,2:0}
for As in combinations(range(8),4):
    for tw in product(range(3), repeat=8):
        m = [pol(P[i], i in As, tw[i]) for i in range(8)]
        if any(m[i][a]==m[j][a] for i,j,a in PAIRS): continue
        c = sum(tw)%3; tried[c]+=1
        for s in S:
            q = [tuple(m[P.index(h)][mm[a]] for a in range(3)) for h,_,mm in s]
            if all((q[i][a]==q[j][a]) == bool(OUT[a,P[i]]) for i,j,a in PAIRS): hits.append((c, m))
print('flat layouts tried per class', tried, ' fitting the photo:', len(hits), 'classes', [c for c,_ in hits])
for c,m in hits: print(c, {P[i]: ''.join('+' if v>0 else '-' for v in m[i]) for i in range(8)})
