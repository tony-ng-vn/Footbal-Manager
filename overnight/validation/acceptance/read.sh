set -euC
node "$K/reports.mjs" "$A" > "$A/panel.json"
python3 "$K/crosscheck.py" "$A"/data/measure-*.json.gz > "$A/fractions.json"
head -9 "$A/fractions.json"
