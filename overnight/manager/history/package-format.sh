set -euo pipefail
python3 -B "$O/append.py" round20.json
python3 -B "$O/format-check.py"
python3 -B "$O/package.py"
node --single-threaded "$M/generate.mjs" "$O"
node --single-threaded "$O/self-check.mjs" "$O" > "$O/self-check.json"
for name in 'One instruction.html' evidence.json self-check.json; do
  cmp "$O/candidate/$name" "$O/$name"
done
echo "All three outputs match the frozen candidate byte for byte."
