#!/bin/sh
# Runs one of the .gen.ts tools with its console output: tools/assorted/run.sh minx
npx vitest run --disableConsoleIntercept --config tools/assorted/vitest.config.ts "tools/assorted/$1.gen.ts" 2>&1 | grep -v '^ *$'
