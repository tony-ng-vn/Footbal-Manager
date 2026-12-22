#!/bin/bash
# Read-only checks on this specific prepared lab and its surrounding evidence.
set -eu
python3 -B "$S/freeze.py" --check
python3 -B "$S/starts.py"
python3 -B "$S/audit.py"
python3 -B "$S/package.py"
for folder in "$L" "$H" "$P/duel"
do
    (cd "$folder" && shasum -a 256 --quiet --check SHA256SUMS)
    printf 'Checked %s files from the archived manifest in %s\n' "$(wc -l < "$folder/SHA256SUMS")" "$folder"
done
python3 -B "$P/duel/processes.py"
git status --short -- . ':(exclude)node_modules'
printf 'All input, trace, patch and archive checks passed.\n'
