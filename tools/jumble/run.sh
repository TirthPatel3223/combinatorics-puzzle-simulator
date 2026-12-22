#!/usr/bin/env bash
# Measure in parallel groups:  N=12 bash tools/jumble/run.sh [names...]   (each argument is one process)
cd "$(dirname "$0")/../.."
[ $# -gt 0 ] || set -- skewbycopter,twinsskewb,skewbmixup,polaris,dreidel,sunflower skewbyextreme,curvy,deceth,insanity,hexastar,puppet \
  andromeda,ajmorphix,biyiniao,butterflower,masterclover flowercopter,shuangfeiyan,bagua,sun-,quantum,mixup:
for g in "$@"; do ONLY=$g timeout ${LIMIT:-75} npx vitest run -c tools/jumble/vitest.config.ts measure --silent=false 2>&1 | grep --line-buffered -E "^ *[a-z0-9:-]+ +(off%|ERROR)" & done; wait
