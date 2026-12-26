#!/bin/sh
# Short form of layover.py's scores.
timeout 100 python tools/cubemods/layover.py "$@" 2>/dev/null | grep -oE '^[a-z0-9-]+|"photo.*"right_[sf][a-z]*": [0-9.]+|"right_lines": [0-9.]+|"wrong_[sf][^,]*|"wrong_l[^,}]*' | paste - - - - - | sed 's/"//g; s/right_/r_/g; s/wrong_/w_/g; s/photo: //' | cut -c1-260
