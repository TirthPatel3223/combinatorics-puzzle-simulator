"""Shortest algorithm for every set of piece kinds, over the search's output files."""
import re, sys, glob
best={}
for f in glob.glob('fit-out/cloveroct/algorithms*.txt'):
    for l in open(f):
        m=re.match(r'(\d+) turns  \[(.*?) \|',l); k=tuple(sorted(re.sub(r' \d+$','',x) for x in m[2].split(', ')))
        n=sum(int(re.search(r'\d+$',x)[0]) for x in m[2].split(', '))
        if k not in best or (int(m[1]),n)<best[k][0]: best[k]=((int(m[1]),n),l.strip().split('|')[0]+'] '+l.strip().split(']')[1])
print(len(best)); [print(v[1][:300]) for v in sorted(best.values(),key=lambda v:v[0])[:int(sys.argv[1]) if len(sys.argv)>1 else 40]]
