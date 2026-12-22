set -euC
B="$(dirname "$X")/reconstructed/research/phase1/validation/acceptance"
O="$A/rebuilt"
mkdir "$O"
for spec in "r1 ground" "r2 forecast" "r3 shape"; do
  set -- $spec
  node "$B/$2.mjs" > "$O/$1.json"
  cmp "$O/$1.json" "$A/$1.json"
done
node "$B/follow.mjs" "$A/r4.json" > "$O/r5.json"
cmp "$O/r5.json" "$A/r5.json"
node "$B/challenge.mjs" "$A/r8.jsonl" > "$O/r9.json"
cmp "$O/r9.json" "$A/r9.json"
python3 "$B/crosscheck.py" "$A/r8.jsonl" > "$O/r9-cross.json"
cmp "$O/r9-cross.json" "$A/r9-cross.json"
node "$B/design.mjs"
echo "All six JSON probes identical from re-extracted validation files."
echo "No held panel observation was run."
