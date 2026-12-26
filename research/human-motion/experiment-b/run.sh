#!/usr/bin/env bash
set -eu
D=research/human-motion/experiment-b
A=artifacts/b
P=$A/env/bin/python
node "$D/control.mjs"
for take in cmu0 cmu65; do
  "$P" "$D/extract.py" "$A/$take" "$A/$take.json" 4 6
done
for width in .23 .29 .37; do
  "$P" "$D/extract.py" "${MATCH:-$A/match}" "$A/match$width.json" 9.916666 11.5 \
    --roi .52 .52 "$width" --radius 21 --name '3.49.06 PM.mov'
done
"$P" "$D/extract.py" "${DRILL:-$A/drill}" "$A/drill.json" 7 9 --name '3.48.03 PM.mov'
"$P" "$D/reconstruct.py" "$A" "$D"
