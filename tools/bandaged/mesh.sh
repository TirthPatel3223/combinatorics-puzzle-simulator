# bash tools/bandaged/mesh.sh ids... : meshes for layover.py
ONLY=$(echo "$@" | tr ' ' ,) npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/layover.gen.ts 2>&1 | grep -E "Error|FAIL|passed"
