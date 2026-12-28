# Meshes, cameras and scores of the seven: ASSETS=<dev-assets> sh tools/rings/layover.sh
set -e
IDS="pocket-quatrium pocket-tritium bauhinium bauhinium-plus 9p-ring curvystar oskar-screw-enigma"
npx vitest run --config tools/rounds/vitest.config.ts tools/rounds/layover.gen.ts -t "pocket-quat|pocket-trit|9p|auhin|urvy|screw" 2>&1 | grep -E "Tests|FAIL|Error" 
python tools/rings/marks.py
python tools/rounds/lay.py ${@:-$IDS} | sed "s/'kinds'.*'lines'/'lines'/"
