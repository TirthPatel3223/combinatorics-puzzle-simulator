#!/usr/bin/env bash
# tools/dodeca/vary.sh <id> '<json of variants>' [photo key ...]: Dice of variants of one puzzle on its photos.
id=$1; names=$(node -p 'Object.keys(JSON.parse(process.argv[1])).join(",")' "$2")
VARY="$2" npx vite-node tools/dodeca/export.gen.ts $id > /dev/null && python tools/dodeca/layover.py "${@:3}" $([ $# -lt 3 ] && echo $id) --vary $names
rm -f $(for n in ${names//,/ }; do echo fit-out/dodeca/mesh/$id.$n; done)
