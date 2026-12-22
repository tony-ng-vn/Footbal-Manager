#!/bin/bash
set -eu
echo "Historical reservations and actual configured work"
rg --threads 1 -l '(^|[^0-9])9[_, ]?894[_, ]?[0-9]{3}([^0-9]|$)' --max-filesize 900K -g '*.md' -g '*.py' -g '*.mjs' -g '*.ts' -g '*.sh' -g 'plan*.json' -g 'freeze*.json' -g 'protocol*.json' research src tests simulation-engine docs "$E" | grep -vE '/transfer/later/|^research/phase1/later/' || true
echo "Current tracked changes"
git diff --name-only HEAD
