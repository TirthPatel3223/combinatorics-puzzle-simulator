#!/bin/sh
# Fits one photo after another; a photo that fails does not stop the rest.   sh tools/icosa/queue.sh <log> <photo> ...
log=$1; shift
for k in "$@"; do python -u tools/icosa/fit.py "$k" 2>&1 | tail -1; done >> "fit-out/icosa/log/$log.txt"
