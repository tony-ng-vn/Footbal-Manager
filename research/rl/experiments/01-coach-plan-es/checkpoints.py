"""Turn the centres of the evolution runs into TeamSpec files and a ladder config.

  python checkpoints.py r1:0,2,4,6 r2:2,4,6 [--count 8]

Each argument is a run and the generations to keep. Generation g of a run is
the centre that generation g was sampled around, so generation 0 is the
run's start. Steps on the ladder count generations across the runs in order.
"""
from __future__ import annotations

import json
import sys

from lab import EXPERIMENT, HERE
from train import to_spec

args = [a for a in sys.argv[1:] if ":" in a]
count = int(sys.argv[sys.argv.index("--count") + 1]) if "--count" in sys.argv else 8
entries = [
    {"id": "reference", "label": "Reference possession plan", "kind": "baseline", "step": 0, "spec": "specs/baseline.json"},
    {"id": "pressing", "label": "Frozen pressing side", "kind": "opponent", "step": 0, "spec": "specs/intensity.json"},
]
step0 = 0
seen: set[str] = set()
for arg in args:
    run, picks = arg.split(":")
    data = json.loads((HERE / "runs" / run / "centres.json").read_text())
    names, last = data["names"], len(data["centres"]) - 1
    for g in [int(t) for t in picks.split(",")]:
        centre = data["centres"][g]
        name = f"{run}-gen-{g:02d}"
        spec = to_spec(data["space"], [centre[n] for n in names], f"Evolved {run} gen {g}", data.get("extra"))  # the label is the scoreboard name
        (HERE / "specs" / f"{name}.json").write_text(json.dumps(spec, indent=1) + "\n")
        if g == 0 and step0 == 0 and run == args[0].split(":")[0]:
            continue  # the first run starts at the reference plan, which is already the anchor
        content = json.dumps({k: v for k, v in spec.items() if k != "label"}, sort_keys=True)
        if content in seen:
            continue  # the same plan is already on the ladder (a round that starts where the last one ended)
        seen.add(content)
        entries.append({"id": name, "label": f"Round {run[1:]}, generation {g}", "kind": "checkpoint", "step": step0 + g,
                        "spec": f"specs/{name}.json"})
    step0 += last
config = {"experiment": EXPERIMENT, "title": "Possession plan by evolution: generations on one Elo scale", "env": "11v11",
          "xLabel": "Generation", "mode": "anchored", "seconds": 900,
          "seeds": {"experiment": EXPERIMENT, "split": "selection", "count": count}, "entries": entries}
(HERE / "ladder.config.json").write_text(json.dumps(config, indent=1) + "\n")
print(json.dumps([e["id"] for e in entries]))
