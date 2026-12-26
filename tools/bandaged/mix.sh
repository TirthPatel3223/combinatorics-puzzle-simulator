L=$1; [ -z "$L" ] && L=$(grep -o "{ id: '[^']*'" src/bandaged/ids.ts | cut -d"'" -f2 | paste -sd,)
P=${PARTS:-4}; for k in $(seq 0 $((P-1))); do g=$(echo $L | tr , '\n' | awk "NR%$P==$k" | paste -sd,); [ -z "$g" ] && continue
  (PART=$k ONLY=$g npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/mix.gen.ts > "$CLAUDE_JOB_DIR/tmp/m$k.log" 2>&1; grep -E "Error|FAIL" "$CLAUDE_JOB_DIR/tmp/m$k.log" | head -6; cat fit-out/bandaged/mix-$k.txt) & done; wait
