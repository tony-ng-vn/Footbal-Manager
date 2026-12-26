"""Rebuild Phase 16I comparisons from the event records and saved E/H decisions."""

import csv
import sys
from collections import Counter
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent
RATES = (4000, 8000)
GROUPS = {
    "main": ("prior", "new", "fresh"),
    "previous": ("confirm",),
    "hold": ("hold",),
}


def read(file):
    with file.open() as stream:
        return list(csv.DictReader(stream))


def key(r):
    return (r["panel"], int(r["i"])), int(r["h"]), r["arm"]


def index(rows, expected):
    data = {key(r): r for r in rows}
    if len(data) != len(rows) or set(data) != expected:
        raise ValueError("duplicate, missing or unexpected cases")
    return data


def evidence():
    rows = [
        r
        for phase in ("16g", "16h")
        for r in read(ROOT.parent / f"kick-recovery-{phase}/cases.csv")
        if r["clip"] == "11_01" and r["arm"] in ("E", "H1")
    ]
    starts = {
        (p, i)
        for p, n in dict(prior=64, new=32, fresh=24, confirm=24, hold=24).items()
        for i in range(n)
    }
    base = index(rows, {(s, h, a) for s in starts for h in RATES for a in ("E", "H1")})
    changed = {(s, h) for (s, h, a), r in base.items() if r.get("changed") == "1"}
    events = index(
        read(ROOT / "events.csv"), {(s, h, a) for s, h in changed for a in ("E", "H1")}
    )
    for (s, h, a), r in events.items():
        d = base[s, h, "H1"]
        if (d["live"], d["phase"]) != ("R", "3") or d["base"] not in ("0", "14"):
            raise ValueError(("unexpected frame", s, h))
        limit = 1000 * (float(base[s, h, a]["end3"]) - 1.36)
        if (r["live160"] in ("none", "R", "L", "both")) != (limit > 160):
            raise ValueError(("full blend", s, h, a))
        for field, duration in (
            ("off_ms", 30),
            ("on_ms", 50),
            ("settled_ms", 50),
            ("return_ms", 50),
            ("landing_ms", 0),
        ):
            if r[field] and not 0 <= float(r[field]) <= limit - duration + 1e-6:
                raise ValueError(("incomplete event", s, h, a, field))
        if r["on_ms"] and float(r["settled_ms"]) > float(r["on_ms"]):
            raise ValueError(("load order", s, h, a))
    return starts, base, events


def gates(base, flips):
    records = index(
        read(ROOT / "flips.csv"), {(s, h, a) for s, h in flips for a in ("E", "H1")}
    )
    for k, r in records.items():
        b = base[k]
        ok = (
            b["clean"] == b["upright"] == "1"
            and int(b["steps"]) >= 2
            and float(r["pelvis_m"]) > 0.80
            and float(r["up"]) > 0.8
            and float(r["maxlat"]) < 1.2
            and float(r["maxspeed"]) < 3.5
            and float(r["yaw"]) < 1.05
            and float(r["minvx"]) > 0.5
        )
        if ok != (b["moving"] == "1"):
            raise ValueError(("moving", k))


def by(r, field, deadline=440):
    return bool(r[field]) and float(r[field]) <= deadline


def stats(trials, common):
    def both(test):
        return sum(all(test(r) for r in pair) for pair in trials)

    def typical(field, test):
        # Equal weight per placement. Count only complete measurements.
        values = [
            sum(float(r[field]) for r in pair) / len(pair)
            for pair in trials
            if all(test(r) for r in pair)
        ]
        return round(median(values), 5) if values else ""

    return dict(
        n=len(trials),
        offObserved=both(lambda r: bool(r["off_ms"])),
        off160=both(lambda r: by(r, "off_ms", 160)),
        offMedian=typical("off_ms", lambda r: bool(r["off_ms"])),
        reached160=both(lambda r: bool(r["live160"])),
        right160=both(lambda r: r["live160"] in ("R", "both")),
        rightAgain160=both(
            lambda r: r["live160"] in ("R", "both") and by(r, "off_ms", 130)
        ),
        return440=both(lambda r: by(r, "return_ms")),
        on160=both(lambda r: by(r, "on_ms", 160)),
        on440=both(lambda r: by(r, "on_ms")),
        offBeforeOn=both(
            lambda r: (
                by(r, "on_ms")
                and by(r, "off_ms")
                and float(r["off_ms"]) < float(r["on_ms"])
            )
        ),
        onMedian=typical("on_ms", lambda r: by(r, "on_ms")),
        lead=typical("lead_m", lambda r: by(r, "on_ms")),
        lateral=typical("lateral_m", lambda r: by(r, "on_ms")),
        advance=typical("advance_m", lambda r: by(r, "on_ms")),
        peak=typical("peak_m", lambda r: by(r, "on_ms")),
        settled440=both(lambda r: by(r, "settled_ms")),
        sharedPlants=len(common),
        sharedTime=typical("settled_ms", lambda r: key(r)[0] in common),
        sharedLead=typical("settled_lead_m", lambda r: key(r)[0] in common),
        sharedLateral=typical("settled_lateral_m", lambda r: key(r)[0] in common),
        returnFirst=both(
            lambda r: (
                by(r, "return_ms")
                and (
                    not by(r, "settled_ms")
                    or float(r["return_ms"]) < float(r["settled_ms"])
                )
            )
        ),
        land440=both(lambda r: by(r, "landing_ms")),
    )


def summarize():
    starts, base, events = evidence()
    flips = set()
    for group, panels in GROUPS.items():
        keys = sorted(s for s in starts if s[0] in panels)
        for mode, flag in (("H1", "changed"), ("H2", "steady")):
            groups = {1: [], 2: []}
            counts = Counter()
            for s in keys:
                rates = [h for h in RATES if base[s, h, "H1"][flag] == "1"]
                if rates:
                    groups[len(rates)].append((s, rates))
                e = all(base[s, h, "E"]["moving"] == "1" for h in RATES)
                m = all(
                    base[s, h, "H1" if h in rates else "E"]["moving"] == "1"
                    for h in RATES
                )
                counts["E"] += e
                counts[mode] += m
                if e != m:
                    flips.update(
                        (s, h)
                        for h in rates
                        if base[s, h, "E"]["moving"] != base[s, h, "H1"]["moving"]
                    )
            print(group, dict(counts))
            for n, subset in groups.items():
                common = {
                    s
                    for s, rates in subset
                    if all(
                        by(events[s, h, arm], "settled_ms")
                        for arm in ("E", "H1")
                        for h in rates
                    )
                }
                for arm in ("E", "H1"):
                    pairs = [[events[s, h, arm] for h in rates] for s, rates in subset]
                    yield dict(
                        group=group,
                        selector=mode,
                        changedRates=n,
                        arm="E" if arm == "E" else mode,
                        moving=sum(
                            all(base[s, h, arm]["moving"] == "1" for h in RATES)
                            for s, _ in subset
                        )
                        if n == 2
                        else "",
                        **stats(pairs, common),
                    )
    gates(base, flips)


if __name__ == "__main__":
    rows = list(summarize())
    if sys.argv[1:] == ["--write"]:
        with (ROOT / "summary.csv").open("w") as stream:
            writer = csv.DictWriter(stream, list(rows[0]), lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
    elif read(ROOT / "summary.csv") != [
        {k: str(v) for k, v in row.items()} for row in rows
    ]:
        raise ValueError("summary differs")
