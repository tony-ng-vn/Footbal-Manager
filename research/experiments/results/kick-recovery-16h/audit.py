"""Check the saved H comparisons and reconstruct the single-decision H2 arm."""

import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RATES = (4000, 8000)
SIZES = dict(prior=64, new=32, fresh=24, confirm=24, hold=24, other=32, alternate=24)
GROUPS = dict(
    main=("prior", "new", "fresh"),
    previous=("confirm",),
    new=("hold",),
    alternate=("other", "alternate"),
)
IMPACT = "clip x y launch foot time release clean".split()
OUTCOMES = "end3 upright moving steps verified left50 leftLand up25 up3 control25 control30".split()
LABELS = "FF?RRR?RRR????FFF?LLLL"


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def read(path):
    with path.open() as stream:
        return list(csv.DictReader(stream))


def verify():
    rows = {}
    spot = {}
    for r in read(ROOT.parent / "kick-recovery-16g/cases.csv") + read(
        ROOT / "cases.csv"
    ):
        index = (r["arm"], (r["panel"], int(r["i"])), int(r["h"]))
        target = spot if r["arm"] == "H2" else rows
        check(index not in target, ("duplicate", index))
        target[index] = r
    keys = {(p, i) for p, n in SIZES.items() for i in range(n)}
    check(
        set(rows) == {(a, k, h) for a in ("E", "S", "H1") for k in keys for h in RATES},
        "incomplete panels",
    )
    xy = {}
    for key in keys:
        for hz in RATES:
            e, s, r = [rows[a, key, hz] for a in ("E", "S", "H1")]
            loc = (float(e["x"]), float(e["y"]))
            check(xy.setdefault(key, loc) == loc, key)
            check(
                e["clip"] == ("10_01" if key[0] in GROUPS["alternate"] else "11_01"),
                key,
            )
            check(all(e[f] == s[f] == r[f] for f in IMPACT), ("impact", key, hz))
            for case in [e, s, r]:
                for flag, t in [("upright", 1.8), ("up25", 2.5), ("up3", 3)]:
                    check(
                        int(case[flag]) == (float(case["end3"]) >= t), (flag, key, hz)
                    )
            if r["entry"]:
                check(float(r["entry"]) == 1.36 and float(e["end3"]) >= 1.36, key)
                left, right = [float(r[f]) >= 100 for f in ("leftN", "rightN")]
                side = (
                    ("D" if left else "R") if right else ("L" if left else "unloaded")
                )
                eligible = side in ("L", "R")
                i, j = int(r["base"]), int(r["phase"])
                check(
                    0 <= i < 22
                    and 0 <= j < 22
                    and LABELS[i] == r["sourceE"]
                    and LABELS[j] == r["source"],
                    key,
                )
                check(side == r["live"] and r["steady"] in ("0", "1"), key)
                check(r["reason"] == ("matched" if eligible else "no-single"), key)
                check(
                    (LABELS[j] == side if eligible else j == i and r["steady"] == "0"),
                    key,
                )
                check(
                    (i != j) == bool(int(r["changed"]))
                    and float(r["pose"]) >= float(r["poseE"]),
                    key,
                )
            else:
                check(
                    float(e["end3"]) < 1.36 and not r["changed"],
                    ("missing decision", key),
                )
            if r["changed"] != "1":
                check(all(r[f] == e[f] for f in OUTCOMES), ("fallback", key, hz))
            rows["H2", key, hz] = r if r["steady"] == "1" else e
    check(len(set(xy.values())) == 168, "reused placements")
    for key, trial in spot.items():
        expected = rows[key]
        check(all(expected[f] == trial[f] for f in IMPACT + OUTCOMES), ("replay", key))
    for hz in RATES:
        for state in ("0", "1"):
            n = sum(
                rows["H1", k, hz]["steady"] == state
                and rows["H1", k, hz]["changed"] == "1"
                for k in keys
            )
            check(
                sum(r["steady"] == state and int(r["h"]) == hz for r in spot.values())
                == min(n, 2),
                ("replay coverage", state, hz),
            )
    return rows


def summarize(rows):
    for group, panels in GROUPS.items():
        keys = [(p, i) for p in panels for i in range(SIZES[p])]
        for arm in ("E", "S", "H1", "H2"):

            def passes(metric):
                return {
                    key
                    for key in keys
                    if all(int(rows[arm, key, h][metric]) for h in RATES)
                }

            moving = passes("moving")
            if arm == "E":
                base = moving
            result = dict(
                group=group,
                arm=arm,
                n=len(keys),
                early=sum(
                    all(float(rows[arm, k, h]["end3"]) < 1.36 for h in RATES)
                    for k in keys
                ),
            )
            for metric in "clean upright moving verified left50 leftLand up25 control25 up3 control30".split():
                result[metric] = len(passes(metric))
            result.update(
                movingThird=len(moving & passes("verified")),
                gainedE=len(moving - base),
                lostE=len(base - moving),
            )
            for hz in RATES:
                result[f"moving{hz}"] = sum(
                    int(rows[arm, k, hz]["moving"]) for k in keys
                )
            yield result


if __name__ == "__main__":
    data = verify()
    summary = list(summarize(data))
    check(
        [dict(zip(row, map(str, row.values()))) for row in summary]
        == read(ROOT / "summary.csv"),
        "summary drift",
    )
    for r in summary:
        print(
            r["group"],
            r["arm"],
            r["moving"],
            "of",
            r["n"],
            "moving,",
            r["control25"],
            "controlled at 2.5 s",
        )
