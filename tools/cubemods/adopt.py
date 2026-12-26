"""Takes the hand-marked cameras as they are, for bare puzzles where place.py has no stickers to look for: adopt.py id..."""
import json, sys
J = json.load(open('fit-out/cubemods/marked.json'))
for n in sys.argv[1:]: json.dump(dict(cams=J[n]), open(f'fit-out/cubemods/place-{n}.json', 'w'))
