L=$1; [ -z "$L" ] && L=$(grep -o "{ id: '[^']*'" src/bandaged/ids.ts | cut -d"'" -f2 | paste -sd,)
for k in 0 1 2 3; do g=$(echo $L | tr , '\n' | awk "NR%4==$k" | paste -sd,); [ -z "$g" ] && continue
  (PART=$k ONLY=$g npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/mix.gen.ts > "$CLAUDE_JOB_DIR/tmp/m$k.log" 2>&1; grep -E "Error|FAIL" "$CLAUDE_JOB_DIR/tmp/m$k.log" | head -6; cat fit-out/bandaged/mix-$k.txt) & done; wait
