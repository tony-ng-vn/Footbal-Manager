"""Score ordinary passes in one pass, keeping all sixteen attempts paired by episode."""
import sys
from array import array
from pathlib import Path
from statistics import fmean

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "opponent-history"))
from scores import PANELS, SETTINGS, Comparison, interval
sys.path.pop(0)

CONTROLS = ("neutral", "immediate", "wait", "forecast")
REFERENCE = {"before": "neutral", "through": "before"}


class Pairs:
    def __init__(self, phases=False):
        self.n = 0
        self.versus = {}
        for name, ref in REFERENCE.items():
            controls = CONTROLS if name == "before" else (*CONTROLS, "before")
            if phases:
                controls = (ref,)
            self.versus[name] = {k: Comparison() for k in controls}

    def add(self, rows):
        self.n += len(rows)
        for name, pairs in self.versus.items():
            # The original paired counter calls the observer "motion".
            trials = [dict(r, motion=r[name]) for r in rows]
            for ref, pair in pairs.items():
                pair.add(trials, ref)

    def result(self):
        return dict(n=self.n, versus={name: {k: pair.result() for k, pair in pairs.items()}
                                     for name, pairs in self.versus.items()})


class Setting(Pairs):
    def __init__(self):
        super().__init__()
        self.available = dict(before=0, through=0, postContact=0)
        self.errors = {k: array("d") for k in REFERENCE}
        self.scores = {k: dict(received=0, clean=0, quick=0, delayed=0) for k in (*REFERENCE, *CONTROLS)}

    def add(self, rows):
        if len(rows) != 16:
            raise ValueError("Expected sixteen attempts per episode")
        opening = rows[0]
        if (opening["pBefore"] != .5 or opening["pThrough"] != .5 or
                any(opening[k][0] != opening["neutral"][0] for k in REFERENCE)):
            raise ValueError("The first attempt must start from the same neutral belief and choice")
        for row in rows:
            if not (0 <= row["pBefore"] <= 1 and 0 <= row["pThrough"] <= 1):
                raise ValueError("Invalid reaction probability")
            if row["postContact"] and row["observedThrough"] is None:
                raise ValueError("Post-contact evidence requires a recorded Through observation")
            self.available["before"] += row["observedBefore"] is not None
            self.available["through"] += row["observedThrough"] is not None
            self.available["postContact"] += row["postContact"]
            for k, totals in self.scores.items():
                slot, received, clean, quick = row[k]
                if type(slot) is not int or not 0 <= slot <= 10:
                    raise ValueError("Illegal approach slot")
                totals["received"] += received
                totals["clean"] += clean
                totals["quick"] += quick
                totals["delayed"] += slot > 0
        for k, series in self.errors.items():
            field = "p" + k.capitalize()
            series.append(fmean((r[field] - (r["ticks"] < 8))**2 for r in rows))
        super().add(rows)

    def result(self):
        return dict(**super().result(), scores=self.scores, available=self.available,
                    mse=dict(neutral=.25, **{k: fmean(e) for k, e in self.errors.items()}))


def contrast(settings, name, ref):
    persistent = settings["persistent"]
    gain = persistent.versus[name][ref].effects
    independent = settings["independent"].versus[name][ref].effects
    errors = persistent.errors
    baseline = errors[ref] if ref in errors else [.25] * len(gain)
    return dict(reception=interval(gain),
                interaction=interval([a - b for a, b in zip(gain, independent)]),
                prediction=interval([a - b for a, b in zip(baseline, errors[name])]))


def summarize(episodes):
    data = {p: {s: Setting() for s in SETTINGS} for p in PANELS}
    phases = {p: {k: Pairs(phases=True) for k in ("on", "after")} for p in PANELS}
    count = 0
    for episode in episodes:
        count += 1
        flip = episode["flip"]
        if flip not in (8, 10, 12):
            raise ValueError("Invalid switch attempt")
        for p in PANELS:
            for s in SETTINGS:
                data[p][s].add(episode[p][s])
            rows = episode[p]["switching"]
            phases[p]["on"].add(rows[flip-1:flip])
            phases[p]["after"].add(rows[flip:flip+4])
    if not count:
        raise ValueError("Expected complete episodes")

    groups = {p: {s: data[p][s].result() for s in SETTINGS} for p in PANELS}
    for p in PANELS:
        groups[p]["switching"]["phases"] = {k: v.result() for k, v in phases[p].items()}
    contrasts = {k: {p: contrast(data[p], k, ref) for p in PANELS} for k, ref in REFERENCE.items()}
    gates = dict(before=None, through=None)
    for name in REFERENCE:
        bounds = {p: {k: v["ci95"] is not None and v["ci95"][0] > 0 for k, v in metrics.items()}
                  for p, metrics in contrasts[name].items()}
        gates[name] = bounds
        if not all(all(group.values()) for group in bounds.values()):
            break
    if gates["through"] is None:
        decision = "Before did not clear all six checks against Neutral. The extra benefit of Through was not tested."
    elif all(all(group.values()) for group in gates["through"].values()):
        decision = "Before improved on Neutral and Through improved on Before in both unfamiliar groups."
    else:
        decision = "Before improved on Neutral in both groups. Through did not establish an additional benefit."
    return dict(episodes=count, groups=groups, contrasts=contrasts, gates=gates, decision=decision)


def check_gate(summary):
    primary = summary["groups"]["intermediate"]["persistent"]
    pair = primary["versus"]["before"]["neutral"]
    if pair["won"] + pair["lost"] == 0:
        raise ValueError("Before and Neutral changed no primary persistent reception")
    if not any(s["available"]["postContact"] for panel in summary["groups"].values() for s in panel.values()):
        raise ValueError("Through recorded no post-contact sighting during validation")
