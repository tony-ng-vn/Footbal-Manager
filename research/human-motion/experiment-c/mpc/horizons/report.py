"""Read the paired cloud results with Python alone. Pass another metrics.json to compare a rerun."""
import json
from pathlib import Path
from statistics import mean, median, quantiles
import sys


def summary(rows, base):
    pairs = [(r, base[r["id"]]) for r in rows]
    shared = [(r, b) for r, b in pairs if r["state"] == b["state"] == "stable"]
    plans = [ms for r in rows for ms in r["plan_ms"]]
    gains = sum(r["completed"] and not b["completed"] for r, b in pairs)
    losses = sum(b["completed"] and not r["completed"] for r, b in pairs)
    return dict(
        n=len(rows),
        falls=sum(r["state"] == "fell" for r in rows),
        stable=sum(r["state"] == "stable" for r in rows),
        rescued=sum(r["state"] == "stable" and b["state"] == "fell" for r, b in pairs),
        new_falls=sum(r["state"] == "fell" and b["state"] == "stable" for r, b in pairs),
        completed=sum(r["completed"] for r in rows),
        gains=gains, losses=losses,
        ankle_cm=100*mean(r["ankle_rmse_m"] for r in rows),
        peak_deg=mean(r["peak_deg"] for r in rows),
        common=len(shared),
        settle_delta_ms=1000*mean(r["settled_after_event_s"]-b["settled_after_event_s"]
                                  for r, b in shared) if shared else None,
        p50_ms=median(plans), p95_ms=quantiles(plans, n=100)[94],
        late=sum(t > 20 for t in plans), plans=len(plans))


def report(data):
    rows = data["rows"]
    base = {r["id"]: r for r in rows if r["horizon_ms"] == 120}
    horizons = sorted({r["horizon_ms"] for r in rows})
    assert horizons == [120, 200, 320, 480]
    assert len(base) == 52 and len(rows) == len(base)*len(horizons)
    assert len(data["replay_equal"]) == 2*len(horizons)
    print(len(rows), "trials,", len(data["replay_equal"]), "exact repeats,",
          round(data["elapsed_s"], 1), "s wall time")
    for ms in horizons:
        group = [r for r in rows if r["horizon_ms"] == ms]
        assert {r["id"] for r in group} == base.keys()
        for r in group:
            assert len(r["plan_ms"]) == 25
            assert all(r[k] == base[r["id"]][k] for k in
                       ("lead", "group", "grip", "push_Ns", "delay_s", "mode"))
    for label in ("familiar", "fresh", "pushed", "clean"):
        print(label)
        for ms in horizons:
            group = [r for r in rows if r["horizon_ms"] == ms and
                     (r["group"] == label or (label == "pushed" and r["push_Ns"]))]
            stats = summary(group, base)
            if ms == 120:
                print("ms", *stats)
            print(ms, *(round(v, 3) if isinstance(v, float) else v for v in stats.values()))


if __name__ == "__main__":
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("metrics.json")
    report(json.loads(path.read_text()))
