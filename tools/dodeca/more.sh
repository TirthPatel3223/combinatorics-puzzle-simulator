# Second photos, one job at a time: cameras first, then the final meshes over them. bash tools/dodeca/more.sh > fit-out/dodeca/more.txt
python tools/dodeca/cutout.py dev-assets/dodeca27/photos/cubein/{andro-02,andro-06,plus-02,plus-06,star2-01,star2-04,skewby-02,skewby-03,petal-03,exa-04}.jpg
P=dev-assets/dodeca27/photos/cut
for f in "andro3-cone andro-02" "andro3-cone andro-06" "andro3-cone plus-02" "andro3-cone plus-06" "star2 star2-01" "star2 star2-04" "pent skewby-02" "pent skewby-03"; do set -- $f
  [ -f "fit-out/dodeca/$1-$2-s.json" ] || python tools/dodeca/fit.py $1 $P/$2.png 2>&1 | tail -1 | cut -c1-260; done
[ -f fit-out/dodeca/seams-petal-cone-cut-petal-03.json ] || python tools/dodeca/seams.py petal-cone photos/cut/petal-03.png 2>&1 | tail -1 | cut -c1-260
[ -f fit-out/dodeca/rows-exa-04.json ] || python tools/dodeca/rows.py exa-04 2>&1 | tail -1 | cut -c1-260
[ -f fit-out/dodeca/lines-exa-04-p0.6.json ] || { python tools/dodeca/lines.py exa-04; POW=0.6 python tools/dodeca/lines.py exa-04; } 2>&1 | tail -1 | cut -c1-260
python tools/dodeca/mklayover.py
for k in andro-c02 andro-c06 plus-c02 plus-c06 star2-c01 star2-c04 skewby-c02 skewby-c03 petal-c03 exa-04; do python tools/dodeca/layover.py $k 2>&1 | head -1 | cut -c1-200; done
python tools/dodeca/cutout.py dev-assets/dodeca27/photos/crop/{hanoi,void}-black.jpg   # cut from the store's two photos by hand
for k in hanoi void; do [ -f "fit-out/dodeca/hanoi-$k-black-s.json" ] || python tools/dodeca/fit.py hanoi $P/$k-black.png 2>&1 | tail -1 | cut -c1-260; done
python tools/dodeca/mklayover.py
for k in hanoi-s void-s petal-07 redi-04; do python tools/dodeca/layover.py $k 2>&1 | head -1 | cut -c1-200; done
