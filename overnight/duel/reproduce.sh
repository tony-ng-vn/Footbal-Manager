#!/bin/bash
# Invoke via run.sh from the assigned project root. No browser or simulation.
set -euo pipefail
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
tmp=$(mktemp -d "$D/reproduce.XXXXXXXX")
clean_duel_results() {
  rm -f "$tmp/bounds.json.gz" "$tmp/surface.json" "$tmp/near.json" "$tmp/boot-contact.json" "$tmp/First touch.html"
  rmdir "$tmp"
}
trap clean_duel_results EXIT
echo "Source and environment"
git branch --show-current
git diff --exit-code HEAD -- src public
node --version
python3 --version
cmp "$E/deadline.json" "$E/deadline-verified.json"
echo "Checking the exact three extracted source files and both patches"
python3 "$D/patches.py"
echo "Testing the source whose bytes matched the patch tree"
node --single-threaded --test --test-concurrency=1 --test-isolation=none "$L/replay.test.mjs" "$L/skin.test.mjs"
echo "Testing body clearance, surface and framing"
node --single-threaded "$L/clearance.mjs" "$tmp/bounds.json.gz" "$tmp/surface.json"
cmp "$D/evidence/surface.json" "$tmp/surface.json"
node --single-threaded "$L/framing.mjs" "$tmp/bounds.json.gz"
node --single-threaded "$D/near.mjs" > "$tmp/near.json"
cmp "$D/evidence/near.json" "$tmp/near.json"
node --single-threaded "$D/boot-contact.mjs" > "$tmp/boot-contact.json"
cmp "$D/evidence/boot-contact.json" "$tmp/boot-contact.json"
echo "Rebuilding the complete offline replay"
node "$L/pack.mjs" "$E" "$tmp/First touch.html"
cmp "$D/First touch.html" "$tmp/First touch.html"
node --single-threaded "$L/bundle.mjs" "$tmp/First touch.html"
echo "Checking embedded records and browser receipts independently"
python3 "$D/check.py"
echo "Checking original frame times, with no browser"
node --single-threaded "$D/film-plan.mjs"
git diff --exit-code HEAD -- src public
echo "Passed. Patches match the tested sources, all measured tables match and the rebuilt HTML is byte identical."
