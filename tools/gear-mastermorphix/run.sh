#!/bin/sh
# Everything after the fit: free the gear train, write the numbers into the app's source, export its meshes, lay them over the photos.
set -e
[ "$1" = "--keep" ] || python tools/gear-mastermorphix/tune.py sketch.json
python tools/gear-mastermorphix/apply.py
npx vitest run --config tools/gear-mastermorphix/vitest.config.ts tools/gear-mastermorphix/export_mesh.gen.ts | grep -E "passed|failed|Error"
python tools/gear-mastermorphix/layover.py
