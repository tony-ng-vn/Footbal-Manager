"""Fit candidates in one CPU process. Only the development dataset is available here."""
import json
import sys
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from types import SimpleNamespace

from protocol import choose

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from intelligence.stopping.train import SLOTS, fit


def sweep(folder, plan, resume, live):
    data = folder / "data.json"
    # The original 002 trainer calls its checkpoint selection set "validation".
    selection = json.loads(data.read_bytes())["validation"]
    now = [r["y"][0] for r in selection]
    fits = []
    for candidate in plan["candidates"]:
        name = candidate["name"]
        out = folder / "fits" / name
        continuing = resume and (out / "state.pt").is_file()
        settings = SimpleNamespace(**candidate, batch=plan["batch"], epochs=plan["epochs"],
                                   data=data, out=out, resume=continuing, live=False, interval=0)

        def notify(s):
            print(f"{name} epoch {s['epoch']}/{plan['epochs']}  "
                  f"selection {s['hits'].count('1')}/{len(now)}  loss {s['bce']:.4f}  "
                  f"gradient {s.get('gradient', 0):.4f}", file=sys.stderr, flush=True)

        with redirect_stdout(StringIO()):
            fit(settings, notify if live else None)
        metrics = json.loads((out / "metrics.json").read_bytes())
        steps = json.loads((out / "steps.json").read_bytes())["snapshots"]
        best = steps[metrics["best"]["epoch"]]
        received = best["hits"].count("1")
        lost = sum(a and b == "0" for a, b in zip(now, best["hits"], strict=True))
        won = received - sum(now) + lost
        delayed = sum(0 < slot < SLOTS for slot in best["stops"])
        history = [dict(epoch=s["epoch"], received=s["hits"].count("1"), bce=s["bce"],
                        gradient=s.get("gradient")) for s in steps]
        fits.append(dict(**candidate, batch=plan["batch"], epoch=best["epoch"], received=received,
                         won=won, lost=lost, delayed=delayed, expiry=best["stops"].count(SLOTS),
                         history=history, seconds=metrics["seconds"]))
        print(f"{name}  {received}/{len(now)} at epoch {best['epoch']}", file=sys.stderr, flush=True)

    winner = choose(fits)
    return dict(candidates=fits, selected=winner["name"])


if __name__ == "__main__":
    request = json.load(sys.stdin)
    result = sweep(Path(sys.argv[1]), request["plan"], request["resume"], request["live"])
    print(json.dumps(result, allow_nan=False))
