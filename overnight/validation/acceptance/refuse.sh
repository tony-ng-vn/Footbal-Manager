set -euC
node "$K/design.mjs"
node --check "$K/reports.mjs"
for k in 6 9841012; do
  if node "$K/panel.mjs" measure "$k" >"$A/invalid-$k.log" 2>&1; then exit 4; fi
  grep -F 'Unknown batch' "$A/invalid-$k.log" | head -1
done
if env -u LOCK_HASH node "$K/panel.mjs" measure 0 >"$A/invalid-unlocked.log" 2>&1; then exit 5; fi
grep -F 'A dated panel lock is required' "$A/invalid-unlocked.log" | head -1
test ! -e "$A/opened.jsonl"
test ! -e "$A/failures.jsonl"
bash "$A/preflight.sh" >"$A/pre-lock.log"
echo "No reserve opened."
tail -1 "$A/pre-lock.log"
