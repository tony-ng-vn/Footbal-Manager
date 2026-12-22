set -euo pipefail
python3 -B "$O/append.py" round19.json
shasum -a 256 -c "$O/frozen.sha256" >/dev/null
python3 -B "$O/package.py"
node --single-threaded "$M/generate.mjs" "$O"
node --single-threaded "$O/self-check.mjs" "$O" > "$O/self-check.json"
for name in 'One instruction.html' evidence.json self-check.json; do
  cmp "$O/candidate/$name" "$O/$name"
done
echo "Deliverables match the pre-challenge freeze."
