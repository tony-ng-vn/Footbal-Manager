"""Freeze the best row of a selection file as a named TeamSpec.

Also writes two ablations of it: only the shot weights, and only the pass
and carry weights. They show how much of the result is "shoot more" and
how much is "choose a different pass".

  python pick.py --selection logs/selection-round1.json --name round1
"""
from __future__ import annotations

import argparse
import json

from common import HERE, NAMES, linear

parser = argparse.ArgumentParser()
parser.add_argument("--selection", required=True)
parser.add_argument("--name", required=True)
parser.add_argument("--id", default="", help="row id to freeze; default is the best by mean goal difference")
parser.add_argument("--label", default="")
args = parser.parse_args()

data = json.loads((HERE / args.selection).read_text())
row = next(r for r in data["rows"] if r["id"] == (args.id or data["best"]))
w = row["w"]
label = args.label or args.name
(HERE / "specs" / f"{args.name}.json").write_text(json.dumps(linear(w, label), indent=1) + "\n")
(HERE / "logs" / f"{args.name}.pick.json").write_text(  # the record of what was frozen. Never a held-out score
    json.dumps({"from": row["id"], "selection": args.selection, "gd": row["gd"], "se": row["se"], "w": w}) + "\n")
for part, kinds in (("shots-only", ("shoot",)), ("pass-carry-only", ("pass", "carry"))):
    masked = [v if n.split(":")[0] in kinds else 0. for n, v in zip(NAMES, w)]
    (HERE / "specs" / f"{args.name}-{part}.json").write_text(json.dumps(linear(masked, f"{label} {part.replace('-', ' ')}"), indent=1) + "\n")
print(f"froze {row['id']} as specs/{args.name}.json ({row['gd']:+.3f} ± {row['se']:.3f} on selection seeds)")
