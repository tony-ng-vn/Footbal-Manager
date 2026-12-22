#!/bin/bash
set -euo pipefail
rev=$(git ls-remote --exit-code origin refs/heads/coordination | cut -f1)
test -n "$rev"
echo "$(date -u '+%Y-%m-%d %T') $rev"
git cat-file -e "$rev^{commit}"
python3 -B - "$rev" <<'PY'
import json,sys,subprocess as s
rev=sys.argv[1]
def git(*a):return s.check_output(["git",*a],text=True).strip()
for row in git("ls-tree","-r","--name-only",rev,"orders").splitlines():
    obj=json.loads(git("show",rev+":"+row))
    for recipient in set(obj["to"]).intersection(["candidate","playback","ui"]):
        folder="reports/"+row.split("/")[1].split(".")[0]+"/"+recipient
        latest=git("ls-tree","-r","--name-only",rev,folder).splitlines()
        report=json.loads(git("show",rev+":"+latest[-1])) if latest else {}
        print(row,recipient,report.get("status"),obj["review"],obj["text"][:145])
PY
