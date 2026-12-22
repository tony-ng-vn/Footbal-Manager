set -euC
cp "$A/feedback.json" "$A/development-feedback.json"
python3 "$A/lock.py"
test ! -f "$A/opened.jsonl"
test ! -f "$A/failures.jsonl"
cat "$A/lock.digest"
