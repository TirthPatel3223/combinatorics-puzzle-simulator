#!/bin/sh
# gen.sh <tool> <ids>
ONLY=$2 timeout 110 npx vitest run --config tools/icosa/vitest.config.ts tools/icosa/$1.gen.ts --disable-console-intercept 2>&1 | grep -v "^$\|RUN\|Test Files\|Tests \|Start at\|Duration"
