#!/usr/bin/env bash
# tools/dodeca/shots.sh <base url> <sheet.png> <id> <id> ...: one picture of each puzzle, set side by side.
# JS="..." runs before the picture (after the model is ready), SIZE="w h" sets the window.
base=$1; sheet=$2; shift 2
dir=fit-out/dodeca/shots; mkdir -p $dir
node -e '
const [w, h] = (process.env.SIZE ?? "760 760").split(" ").map(Number);
const ready = "new Promise(ok=>{const t=Date.now();const f=()=>window.dodeca||window.bigminx||Date.now()-t>25000?setTimeout(()=>ok(!!(window.dodeca||window.bigminx)),700):setTimeout(f,100);f();})";
const ids = process.argv.slice(1);
for (const k of [0, 1, 2]) require("fs").writeFileSync(`fit-out/dodeca/shots/job${k}.json`, JSON.stringify(ids.filter((_, i) => i % 3 === k).map((id) => ({ url: "?puzzle=" + id, w, h, load: 400, steps: [{ js: ready }, ...(process.env.JS ? [{ js: process.env.JS }, { wait: 700 }] : []), { shot: id + ".png" }] }))));
' "$@"
for k in 0 1 2; do timeout 85 node tools/dodeca/shot.mjs $base $dir $dir/job$k.json & done; wait
files=(); for i in "$@"; do files+=($dir/$i.png); done
python tools/dodeca/sheet.py $sheet ${COLS:-4} "${files[@]}"
