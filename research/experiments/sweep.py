"""Fit candidates in one CPU process. Only the development dataset is available here."""
import hashlib
import json
import sys
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from types import SimpleNamespace

from protocol import choose

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from intelligence.stopping.train import SLOTS, fit


def recoverable(row):
    return not row["y"][0] and any(row["y"][1:])


def decision_counts(rows, stops):
    """Inspect the chosen times against the recorded trials after fitting."""
    counts = dict(received=0, won=0, lost=0, delayed=0, expiry=0, tried=0)
    for row, slot in zip(rows, stops, strict=True):
        y = row["y"]
        hit = y[slot] if slot < SLOTS else 0
        counts["received"] += hit
        counts["won"] += hit > y[0]
        counts["lost"] += hit < y[0]
        counts["delayed"] += 0 < slot < SLOTS
        counts["expiry"] += slot == SLOTS
        counts["tried"] += 0 < slot < SLOTS and recoverable(row)
        if "teacher" in row:
            counts["agreed"] = counts.get("agreed", 0) + (slot == row["teacher"])
    return counts


def sweep(folder, plan, resume, live):
    data = folder / "data.json"
    # The original 002 trainer calls its checkpoint selection set "validation".
    selection = json.loads(data.read_bytes())["validation"]
    possible = [r for r in selection if recoverable(r)]
    opportunities = dict(misses=sum(not r["y"][0] for r in selection), recoverable=len(possible),
                         multiple=sum(not r["y"][1] for r in possible))
    if "teacher" in selection[0]:
        opportunities["teacher"] = decision_counts(selection, [r["teacher"] for r in selection])
    fits = []
    for candidate in plan["candidates"]:
        name = candidate["name"]
        out = folder / "fits" / name
        continuing = resume and (out / "state.pt").is_file()
        settings = SimpleNamespace(**candidate, batch=plan["batch"], epochs=plan["epochs"],
                                   data=data, out=out, resume=continuing, live=False, interval=0)

        def notify(s):
            print(f"{name} epoch {s['epoch']}/{plan['epochs']}  "
                  f"selection {s['hits'].count('1')}/{len(selection)}  loss {s['bce']:.4f}  "
                  f"gradient {s.get('gradient', 0):.4f}", file=sys.stderr, flush=True)

        with redirect_stdout(StringIO()):
            fit(settings, notify if live else None)
        metrics = json.loads((out / "metrics.json").read_bytes())
        steps = json.loads((out / "steps.json").read_bytes())["snapshots"]
        best = steps[metrics["best"]["epoch"]]
        counts = decision_counts(selection, best["stops"])
        if counts["received"] != best["hits"].count("1"):
            raise ValueError(f"Selected times disagree with the saved reception count for {name}")
        history = [dict(epoch=s["epoch"], received=s["hits"].count("1"), bce=s["bce"],
                        gradient=s.get("gradient")) for s in steps]
        fits.append(dict(**candidate, batch=plan["batch"], epoch=best["epoch"], **counts,
                         weightsSHA256=hashlib.sha256((out / "best.json").read_bytes()).hexdigest(),
                         history=history, seconds=metrics["seconds"]))
        print(f"{name}  {counts['received']}/{len(selection)} at epoch {best['epoch']}", file=sys.stderr, flush=True)

    winner = choose(fits)
    return dict(candidates=fits, selected=winner["name"], opportunities=opportunities)


if __name__ == "__main__":
    request = json.load(sys.stdin)
    result = sweep(Path(sys.argv[1]), request["plan"], request["resume"], request["live"])
    print(json.dumps(result, allow_nan=False))
