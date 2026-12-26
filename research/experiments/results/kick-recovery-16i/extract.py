"""Extract Phase 16I evidence from paired native replays. Requires NumPy."""

import csv
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
START = 1.36


def runs(mask, length):
    edges = np.flatnonzero(np.diff(np.r_[False, mask, False])).reshape(-1, 2)
    return [(a, b) for a, b in edges if b - a >= length]


def landing(kin, load):
    # Phase 16G advancing left swing test on the original 500 Hz grid.
    t, x, _, z = kin[:, :4].T
    for a, b in runs((z > 0) & (load == 0), 20):
        if a == 0 or b == len(t) or t[b] < START or max(z[a:b]) < 0.01:
            continue
        if x[b] - x[a - 1] >= 0.15 and runs(load[b : b + 80] >= 100, 30):
            return round((t[b] - START) * 1000)


def measure(data, hz, row):
    f, k, obs = (data[name] for name in ("force", "kin", "obs"))
    if not np.array_equal(k[:, 0], obs[:, 0]):
        raise ValueError("mismatched geometry and COM clocks")
    start = round((START - f[0, 0]) * hz)
    full = start + round(0.16 * hz)
    left, right = (f[:, 1:3] >= 100).T
    prior = slice(start - round(0.04 * hz), start)
    steady = (right[prior] & ~left[prior]).all()
    if not right[start - 1] or left[start - 1] or steady != bool(int(row["steady"])):
        raise ValueError("entry disagrees with H")
    result = {}
    if len(f) > full:
        result["live160"] = ("none", "R", "L", "both")[
            2 * int(left[full - 1]) + int(right[full - 1])
        ]
    off = round(0.03 * hz)
    for a, _ in runs(~right, off):
        if a >= start:
            result["off_ms"] = (a - start) * 1000 / hz
            break
    # Secondary checks allow transient contacts before the first firm plant.
    for side, label in ((left, "settled"), (right, "return")):
        first_off = next((a for a, b in runs(~side, off) if b >= start), None)
        if first_off is None:
            continue
        for a, _ in runs(side, round(0.05 * hz)):
            if a >= max(start, first_off + off):
                result[label + "_ms"] = (a - start) * 1000 / hz
                if label == "settled":
                    j = np.argmin(abs(k[:, 0] - f[a, 0]))
                    result["settled_lead_m"] = round(k[j, 1] - obs[j, 1], 5)
                    result["settled_lateral_m"] = round(k[j, 2] - obs[j, 2], 5)
                break
    for a, _ in runs(left, round(0.05 * hz)):
        if a < start or left[a - off : a].any():
            continue
        result["on_ms"] = (a - start) * 1000 / hz
        j = np.argmin(abs(k[:, 0] - f[a, 0]))
        first = np.argmin(abs(k[:, 0] - START))
        result.update(
            lead_m=round(k[j, 1] - obs[j, 1], 5),
            lateral_m=round(k[j, 2] - obs[j, 2], 5),
            advance_m=round(k[j, 1] - k[first, 1], 5),
            peak_m=round(max(k[first : j + 1, 3]), 5),
        )
        break
    indices = np.rint((k[:, 0] - f[0, 0]) * hz).astype(int)
    result["landing_ms"] = landing(k, f[indices, 1])
    return result


def extract(folder, row):
    panel, i, hz = row["panel"], row["i"], int(row["h"])
    before = {}
    for arm in ("E", "H1"):
        with np.load(folder / f"{panel}-{i}-{hz}-{arm}.npz") as data:
            for key in ("force", "kin", "obs"):
                a = data[key]
                prefix = a[a[:, 0] < START]
                if not np.array_equal(before.setdefault(key, prefix), prefix):
                    raise ValueError(f"pre-switch divergence in {panel} {i} {hz} {key}")
            yield dict(panel=panel, i=i, h=hz, arm=arm, **measure(data, hz, row))


if __name__ == "__main__":
    fields = "panel i h arm live160 off_ms on_ms lead_m lateral_m advance_m peak_m landing_ms return_ms settled_ms settled_lead_m settled_lateral_m"
    writer = csv.DictWriter(sys.stdout, fields.split(), lineterminator="\n")
    writer.writeheader()
    with (ROOT.parent / "kick-recovery-16h/cases.csv").open() as stream:
        for row in csv.DictReader(stream):
            if row["arm"] == "H1" and row["changed"] == "1":
                writer.writerows(extract(Path(sys.argv[1]), row))
