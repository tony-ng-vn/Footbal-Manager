"""Check the saved 16F3 comparison and replay measurements with Python 3.10+."""

import csv
from pathlib import Path
from hashlib import sha256
from collections import Counter

root = Path(__file__).resolve().parent


def table(name):
    with (root / name).open() as stream:
        return list(csv.DictReader(stream))


def check(test, reason):
    if not test:
        raise ValueError(reason)


manifest = {r["file"].split("/")[-1]: r["sha256"] for r in table("sources.csv")}
for name in ("cases.csv", "late_checks.csv"):
    check(
        sha256((root / name).read_bytes().replace(b"\r\n", b"\n")).hexdigest()
        == manifest[name],
        name + " changed",
    )
sizes = {"prior": 64, "new": 32, "fresh": 24, "other": 32, "alternate": 24}
keys = {(p, i) for p, n in sizes.items() for i in range(n)}
main = {k for k in keys if k[0] in ("prior", "new", "fresh")}
arms = "EFABC"
rates = (4000, 8000)
rows = {}
for r in table("cases.csv"):
    index = (r["arm"], (r["panel"], int(r["i"])), int(r["h"]))
    check(index not in rows, ("duplicate", index))
    rows[index] = r
check(
    set(rows) == {(a, k, h) for a in arms for k in keys for h in rates},
    "panel mismatch",
)
offsets = {}
for (a, k, h), r in rows.items():
    ref = rows["E", k, h]
    check(
        all(r[f] == ref[f] for f in "clip x y launch foot time release clean".split()),
        ("unmatched", a, k, h),
    )
    check(r["clip"] == ("11_01" if k in main else "10_01"), "wrong clip")
    xy = (float(r["x"]), float(r["y"]))
    check(xy == offsets.setdefault(k, xy), "placement changed")
    if k not in main:
        check(r["end3"] == ref["end3"] and not r["entry"], "alternate motion")
    for name, threshold in [("upright", 1.8), ("up25", 2.5), ("up3", 3.0)]:
        check(int(r[name]) == (float(r["end3"]) >= threshold), name)
check(
    len(set(offsets.values())) == len({offsets[k] for k in main}) == 120, "offset reuse"
)


def result(a, key):
    def hits(h):
        def flag(r):
            return float(r["end3"]) < 1.36 if key == "early" else int(r[key])

        return {k for k in main if flag(rows[a, k, h])}

    x, y = map(hits, rates)
    return x & y, x - y, y - x


for col in ("early", "upright", "moving", "verified", "left50", "up25", "up3"):
    baseline = result("E", col)[0]
    print(col, "both only4 only8 gains losses")
    for arm in arms:
        yes, x, y = result(arm, col)
        print(arm, len(yes), len(x), len(y), len(yes - baseline), len(baseline - yes))
check(result("E", "verified")[0] == result("A", "verified")[0], "third step cohorts")
for a in arms:
    print(
        a,
        "moving with verified third",
        len(result(a, "moving")[0] & result(a, "verified")[0]),
    )
for arm in "ABC":
    events = [r for (a, k, h), r in rows.items() if a == arm and r["entry"]]
    print(
        arm,
        "entries",
        len(events),
        "uncertain source side",
        sum(r["lower"] == "-1" for r in events),
        "outside E window",
        sum(float(r["phase"]) > 21 for r in events),
    )
for t in (0.74, 0.76, 0.78, 0.8, 0.82):
    group = {
        k
        for k in main
        if all(round(float(rows["C", k, h]["entry"]), 2) == t for h in rates)
    }
    print(
        t,
        "both entered",
        len(group),
        "early",
        len(group & result("C", "early")[0]),
        "survived 2.5",
        len(group & result("C", "up25")[0]),
    )


def diff(k, h):
    return float(rows["C", k, h]["end3"]) - float(rows["E", k, h]["end3"])


print(
    "C vs E survival",
    Counter(
        tuple((diff(k, h) > 0) - (diff(k, h) < 0) for h in rates) for k in sorted(main)
    ),
)
expected = {
    (k, h, t)
    for k in result("C", "up25")[0]
    for h in rates
    for t in [2.5, 3.0]
    if float(rows["C", k, h]["end3"]) >= t
}
late = {}
for r in table("late_checks.csv"):
    k = (r["panel"], int(r["i"]))
    h, t = int(r["hz"]), float(r["deadline"])
    check((k, h, t) not in late, "duplicate replay")
    case = rows["C", k, h]
    check(
        all(
            float(r[f]) == float(case[g])
            for f, g in [
                ("stepsAt18", "steps"),
                ("thirdAt18", "verified"),
                ("end", "end3"),
                ("clean", "clean"),
            ]
        ),
        "replay identity",
    )
    x = {key: float(v) for key, v in r.items() if key != "panel"}
    control = bool(
        x["clean"]
        and x["stepsAt18"] >= 2
        and x["minChest"] > 0.8
        and x["minCOM"] > 0.8
        and x["maxLateral"] < 1.2
        and x["maxSpeed"] < 3.5
        and x["maxYaw"] < 1.05
        and x["support"] >= 0.5
    )
    flags = (
        control,
        control and x["minForward"] > 0.5,
        control and x["maxSpeed"] < 0.5 and x["maxVertical"] < 0.5,
    )
    check(flags == tuple(x[k] for k in ("control", "move", "stop")), "late score")
    late[k, h, t] = flags
check(set(late) == expected, "late panel")
for t in (2.5, 3.0):
    for idx, name in enumerate(["control", "move", "stop"]):
        print(
            t,
            name,
            sorted(
                k
                for k in main
                if all(late.get((k, h, t), (False,) * 3)[idx] for h in rates)
            ),
        )
b = [r for r in rows.values() if r["arm"] == "B" and r["entry"]]
gaps = [abs(float(r["source"]) * float(r["rate"]) - float(r["vx"])) for r in b]
print(
    "B entries, matched, capped, largest gap",
    len(b),
    sum(x < 1e-10 for x in gaps),
    sum(float(r["rate"]) == 1.5 for r in b),
    max(gaps),
)
check(
    all((g < 1e-10) == (float(r["rate"]) != 1.5) for g, r in zip(gaps, b)),
    "playback cap",
)
print("C vs E on fresh at both rates")
for a in ("C", "E"):
    print(
        a,
        *[
            len({k for k in result(a, f)[0] if k[0] == "fresh"})
            for f in ("upright", "moving")
        ],
    )
