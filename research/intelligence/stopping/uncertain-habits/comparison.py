"""Compare the same starts in complete, independent episodes."""
import sys
from array import array
from pathlib import Path
from statistics import fmean

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "opponent-history"))
from scores import PANELS, SETTINGS, Comparison, interval
sys.path.pop(0)

MEMORY = ("before", "half", "mixed")
CONTROLS = ("neutral", "immediate", "wait", "forecast")
REFERENCES = {"mixed": ("before", "half", *CONTROLS), "half": ("neutral", "immediate"),
              "before": ("neutral", "immediate"), "forecast": ("immediate",), "wait": ("immediate",)}
DURATIONS = {"intermediate": (2, 6, 10, 14), "odd": tuple(range(1, 16, 2))}


class Paired:
    def __init__(self, phases=False):
        self.n = 0
        pairs = {"mixed": ("before", "half", "neutral")} if phases else REFERENCES
        self.versus = {name: {ref: Comparison() for ref in refs} for name, refs in pairs.items()}

    def add(self, rows):
        self.n += len(rows)
        for name, comparisons in self.versus.items():
            # The original counter names the policy being compared "motion".
            played = [dict(row, motion=row[name]) for row in rows]
            for ref, pair in comparisons.items():
                pair.add(played, ref)

    def result(self):
        return dict(n=self.n, versus={k: {ref: pair.result() for ref, pair in group.items()}
                                      for k, group in self.versus.items()})


class Group(Paired):
    def __init__(self):
        super().__init__()
        self.scores = {k: dict(received=0, clean=0, quick=0, delayed=0) for k in (*CONTROLS, *MEMORY)}
        self.available = dict.fromkeys(MEMORY, 0)
        self.updated = dict.fromkeys(MEMORY, 0)
        self.errors = {k: array("d") for k in MEMORY}

    def add(self, rows, panel):
        if len(rows) != 16:
            raise ValueError("Expected sixteen attempts")
        errors = dict.fromkeys(MEMORY, 0.)
        for i, row in enumerate(rows):
            if row["ticks"] not in DURATIONS[panel]:
                raise ValueError("Unexpected defender timing")
            same_start = {}
            for key, totals in self.scores.items():
                slot, got, clean, quick = row[key]
                if type(slot) is not int or not 0 <= slot <= 10:
                    raise ValueError("Illegal start")
                if any(type(x) is not bool for x in (got, clean, quick)) or ((clean or quick) and not got):
                    raise ValueError("Invalid pass result")
                if same_start.setdefault(slot, row[key]) != row[key]:
                    raise ValueError("Identical choices produced different outcomes")
                totals["received"] += got
                totals["clean"] += clean
                totals["quick"] += quick
                totals["delayed"] += slot > 0
            same_cue = {}
            for key in MEMORY:
                p = row["pBefore"] if key == "before" else row["probability"][key]
                cue = row["observedBefore"] if key == "before" else row["cue"][key]
                if not 0 <= p <= 1 or (cue is not None and type(cue) is not bool):
                    raise ValueError("Invalid probability or observation")
                if i == 0 and (p != .5 or row[key] != row["neutral"]):
                    raise ValueError("Non-neutral first decision")
                if same_cue.setdefault(row[key][0], cue) != cue:
                    raise ValueError("Identical choices produced different observations")
                self.available[key] += cue is not None
                self.updated[key] += p != .5
                errors[key] += (p - (row["ticks"] < 8)) ** 2
        for key, error in errors.items():
            self.errors[key].append(error / len(rows))
        super().add(rows)

    def result(self):
        error = self.errors
        improvement = {r: interval([a - b for a, b in zip(error[r], error["mixed"], strict=True)])
                       for r in ("before", "half")}
        return dict(**super().result(), scores=self.scores, available=self.available, updated=self.updated,
                    mse=dict(neutral=.25, **{k: fmean(v) for k, v in error.items()}),
                    mixedErrorReduction=improvement)


def summarize(episodes):
    data = {p: {s: Group() for s in SETTINGS} for p in PANELS}
    phases = {p: {"on": Paired(True), "after": Paired(True)} for p in PANELS}
    n = 0
    for episode in episodes:
        n += 1
        flip = episode["flip"]
        if flip not in (8, 10, 12):
            raise ValueError("Unexpected switch attempt")
        for p in PANELS:
            for s in SETTINGS:
                data[p][s].add(episode[p][s], p)
            rows = episode[p]["switching"]
            phases[p]["on"].add(rows[flip - 1:flip])
            phases[p]["after"].add(rows[flip:flip + 4])
    if not n:
        raise ValueError("Expected at least one paired episode")
    groups = {p: {s: data[p][s].result() for s in SETTINGS} for p in PANELS}
    checks = {}
    for p, panel in groups.items():
        panel["switching"]["phases"] = {k: phase.result() for k, phase in phases[p].items()}
        checks[p] = {}
        for s, ref in (("independent", "before"), ("persistent", "neutral")):
            ci = panel[s]["versus"]["mixed"][ref]["ci95"]
            checks[p][s] = ci is not None and ci[0] > 0
    return dict(episodes=n, groups=groups, checks=checks, passed=all(all(v.values()) for v in checks.values()))


def check_gate(summary):
    for panel in summary["groups"].values():
        group = panel["independent"]
        if not group["versus"]["mixed"]["before"]["changed"]:
            raise ValueError("Validation produced no change in start")
        if not 0 < group["available"]["mixed"] < group["n"] or not group["updated"]["mixed"]:
            raise ValueError("Expected both missing observations and belief updates")
