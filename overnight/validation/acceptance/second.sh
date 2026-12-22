set -euC
node "$K/development.mjs" probe reversed "$V/development.json" > "$A/r7b.json"
node "$K/development.mjs" plain reversed "$V/development.json" "$A/r7b.json" > "$A/r7b-plain.json"
