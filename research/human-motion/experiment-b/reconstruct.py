"""Convert native landmarks to hip-relative rig targets and score paired camera views."""

import gzip
import json
import sys
from pathlib import Path

import numpy as np

SIDES = ["Left", "Right"]
NAMES = [
    side + part
    for part in ["Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase"]
    for side in SIDES
]
INDEX = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32]
EDGES = [(i, i + 2) for i in [0, 1, 2, 3, 6, 7, 8, 9]]


def mean(values):
    return float(np.mean(values)) if len(values) else None


def lengths(p):
    return np.stack(
        [np.linalg.norm(p[:, a] - p[:, b], axis=1) for a, b in EDGES], axis=1
    )


def events(t, contacts):
    return [
        (t[i], side, c)
        for i in range(1, len(t))
        for side, c in enumerate(contacts[i])
        if c is not None
        and contacts[i - 1][side] is not None
        and c != contacts[i - 1][side]
    ]


def score(rows, truth):
    errors, ankle, slide = [], [], []
    prev = {}
    contacts = []
    expected = []
    t = []
    for row, ref in zip(rows, truth, strict=True):
        assert abs(row["t"] - ref["t"]) < 1e-6
        t.append(row["t"])
        contacts.append(row["contact"])
        expected.append(ref["contact"])
        if row["joints"] is None:
            continue
        for j, name in enumerate(NAMES[:12]):
            delta = (
                np.subtract(ref["joints"][name], ref["joints"]["Hips"])
                - row["joints"][j]
            )
            errors.append(np.linalg.norm(delta))
            if j >= 10:
                ankle.append(errors[-1])
                # Supply the known root only for this diagnostic of ankle drift.
                pos = np.add(ref["joints"]["Hips"], row["joints"][j])[[0, 2]]
                if ref["contact"][j - 10] and j in prev and prev[j][0] == len(t) - 1:
                    slide.append(np.linalg.norm(pos - prev[j][1]))
                if ref["contact"][j - 10]:
                    prev[j] = len(t), pos
    found = events(t, contacts)
    actual = events(t, expected)
    differences = []
    for time, side, value in actual:
        options = [
            e for e in found if e[1:] == (side, value) and abs(e[0] - time) <= 0.25
        ]
        if options:
            nearest = min(options, key=lambda e: abs(e[0] - time))
            found.remove(nearest)
            differences.append(abs(nearest[0] - time))
    return {
        "knownRootSupportStepM": mean(slide),
        "mpjpeM": mean(errors),
        "ankleM": mean(ankle),
        "contactMAEs": mean(differences),
        "matched": len(differences),
        "missed": len(actual) - len(differences),
        "extra": len(found),
    }


def convert(data):
    raw = data["frames"]
    n = len(raw)
    t = np.array([x["t"] for x in raw])
    assert np.all(np.diff(t) > 0)
    valid = np.array([x["accepted"] for x in raw])
    if not valid.any():
        raise ValueError("No usable pose. Check subject crop and visibility.")
    p = np.full((n, len(INDEX), 3), np.nan)
    confidence = np.zeros((n, len(INDEX)))
    for i, x in enumerate(raw):
        if valid[i]:
            native = np.array(x["relative"])[INDEX]
            p[i] = (native[:, :3] - native[6:8, :3].mean(axis=0)) * [1, -1, -1]
            confidence[i] = native[:, 3]
    scale = 0.83 / np.nanmedian(lengths(p)[:, 4:6] + lengths(p)[:, 6:8])
    p *= scale
    q = p.copy()
    # Symmetric filter, never span a missing pose or a long timestamp gap.
    ok = valid[1:] & valid[:-1] & (np.diff(t) < 0.15)
    for i in np.where(ok[:-1] & ok[1:])[0] + 1:
        q[i] = (p[i - 1] + 2 * p[i] + p[i + 1]) / 4
    rows, slip = [], []
    previous = None
    for i, x in enumerate(raw):
        ball = x["ball"]
        if (
            ball
            and previous
            and t[i] - previous[0] < 0.3
            and abs(ball[1] - previous[1]) > 0.14
        ):
            ball = None
        if ball:
            previous = t[i], ball[1]
        row = {
            "t": x["t"],
            "root": None,
            "hipUV": None,
            "yaw": None,
            "joints": None,
            "visibility": None,
            "contact": [None, None],
            "ballUVR": ball,
            "ballWorld": None,
        }
        if valid[i]:
            a = q[i]
            l, r = x["crop"]
            u, v = np.mean(np.array(x["image"])[23:25, :2], axis=0)
            left = a[6] - a[7]
            row.update(
                joints=a.round(5).tolist(),
                visibility=confidence[i].round(3).tolist(),
                hipUV=[(l + u * (r - l)) / x["size"][0], v],
                yaw=np.arctan2(-left[2], left[0]),
            )
            low = a[10:12, 1].min()
            for s in range(2):
                j = 10 + s
                if min(confidence[i, 10:12]) >= 0.5:
                    row["contact"][s] = bool(a[j, 1] - low < 0.055 and a[j, 1] < -0.55)
                    if row["contact"][s] and i and ok[i - 1] and rows[-1]["contact"][s]:
                        slip.append(np.linalg.norm((a[j] - q[i - 1, j])[[0, 2]]))
        rows.append(row)

    def jitter(a):
        d = np.diff(a, n=2, axis=0)[ok[:-1] & ok[1:]]
        return mean(np.linalg.norm(d, axis=2).flatten())

    bone = lengths(q[valid])
    stats = {
        "frames": n,
        "accepted": int(valid.sum()),
        "rejected": sum("image" in x and not x["accepted"] for x in raw),
        "coverage": float((confidence >= 0.5).mean()),
        "ballCandidates": sum(bool(r["ballUVR"]) for r in rows),
        "rawSecondDiffM": jitter(p),
        "filteredSecondDiffM": jitter(q),
        "meanBoneCV": mean(bone.std(axis=0) / bone.mean(axis=0)),
        "relativeSupportStepM": mean(slip),
        "seconds": data["seconds"],
        "peakKiB": data["peakKiB"],
        "secondsPerVideoSecond": data["seconds"]
        / np.diff(data["source"]["interval"])[0],
    }
    return {
        "source": data["source"],
        "model": "MediaPipe Solutions Pose full 0.10.21",
        "space": "inferred hip-relative metres, camera right/up/toward viewer",
        "legScale": scale,
        "names": NAMES,
        "frames": rows,
    }, stats


def save(path, value):
    path.write_text(json.dumps(value, allow_nan=False, indent=2) + "\n")


if __name__ == "__main__":
    inputs, outputs = map(Path, sys.argv[1:])
    outputs.mkdir(parents=True, exist_ok=True)
    if inputs.suffix == ".json":
        motion, stats = convert(json.loads(inputs.read_text()))
        save(outputs / "motion.json", motion)
        save(outputs / "metrics.json", stats)
        sys.exit()
    takes = ["cmu0", "cmu65", "match.23", "match.29", "match.37", "drill"]
    if inputs.is_file():
        runs = json.loads(gzip.decompress(inputs.read_bytes()))
    else:
        runs = {}
        for name in takes:
            runs[name] = json.loads((inputs / (name + ".json")).read_text())
            if name.startswith("cmu"):
                runs[name]["truth"] = json.loads(
                    (inputs / name / "truth.json").read_text()
                )
        (outputs / "detections.json.gz").write_bytes(
            gzip.compress(json.dumps(runs).encode(), mtime=0)
        )
    metrics = {}
    for name in takes:
        motion, stats = convert(runs[name])
        if name.startswith("cmu"):
            stats.update(score(motion["frames"], runs[name]["truth"]))
        elif name in ("match.23", "drill"):
            save(
                outputs / ("motion.json" if name == "match.23" else "drill.json"),
                motion,
            )
        metrics[name] = stats
    save(outputs / "metrics.json", metrics)
