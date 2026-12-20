"""Compare the six paired settings in one pass over complete episodes."""
from array import array
from math import fsum, sqrt
from statistics import fmean

PANELS = ("intermediate", "odd")
SETTINGS = ("persistent", "switching", "independent")
POLICIES = ("motion", "outcomes", "neutral", "immediate", "forecast", "wait")


def interval(values):
    """Each input is one episode's paired mean, including unchanged decisions."""
    n = len(values)
    delta = fmean(values)
    if n == 1:
        return dict(delta=delta, ci95=None)
    radius = 1.96 * sqrt(fsum((v - delta)**2 for v in values) / (n * (n - 1)))
    return dict(delta=delta, ci95=[delta - radius, delta + radius])


class Comparison:
    def __init__(self):
        self.n = self.won = self.lost = self.changed = 0
        self.effects = array("d")

    def add(self, rows, reference="neutral"):
        gain = 0
        for row in rows:
            a, b = row["motion"], row[reference]
            self.changed += a[0] != b[0]
            self.won += a[1] > b[1]
            self.lost += a[1] < b[1]
            gain += a[1] - b[1]
        self.n += len(rows)
        self.effects.append(gain / len(rows))

    def result(self):
        return dict(won=self.won, lost=self.lost, changed=self.changed, **interval(self.effects))


class Setting:
    def __init__(self):
        self.n = self.available = self.probes = 0
        self.scores = {k: dict(received=0, clean=0, quick=0, delayed=0) for k in POLICIES}
        self.versus = {k: Comparison() for k in POLICIES if k != "motion"}
        self.errors = {k: array("d") for k in ("motion", "outcomes")}

    def add(self, rows):
        if len(rows) != 8:
            raise ValueError("Expected all eight rounds of the episode")
        self.n += len(rows)
        for row in rows:
            if not (0 <= row["pMotion"] <= 1 and 0 <= row["pOutcomes"] <= 1):
                raise ValueError("Expected valid response probabilities")
            self.available += row["observed"] is not None
            self.probes += row["received"]
            for key, totals in self.scores.items():
                slot, received, clean, quick = row[key]
                if type(slot) is not int or not 0 <= slot <= 10:
                    raise ValueError("Illegal approach slot")
                totals["received"] += received
                totals["clean"] += clean
                totals["quick"] += quick
                totals["delayed"] += slot > 0
        for key, pair in self.versus.items():
            pair.add(rows, key)
        for key, errors in self.errors.items():
            field = "p" + key.capitalize()
            # Score the second play's reaction, never the probe that supplied the signal.
            errors.append(fmean((r[field] - (r["ticks"] < 8))**2 for r in rows))

    def result(self):
        return dict(n=self.n, available=self.available, probeReceived=self.probes,
                    scores={k: dict(s, overall=self.probes + s["received"]) for k, s in self.scores.items()},
                    versus={k: pair.result() for k, pair in self.versus.items()},
                    mse=dict(neutral=.25, **{k: fmean(e) for k, e in self.errors.items()}))


def summarize(episodes):
    data = {p: {s: Setting() for s in SETTINGS} for p in PANELS}
    phases = {p: {k: Comparison() for k in ("before", "on", "after")} for p in PANELS}
    costs = {p: {k: array("d") for k in phases[p]} for p in PANELS}
    count = 0
    for episode in episodes:
        count += 1
        flip = episode["flip"]
        if flip not in (4, 5, 6):
            raise ValueError("Expected a switch in round four, five or six")
        spans = dict(before=slice(flip - 1), on=slice(flip - 1, flip), after=slice(flip, 8))
        for p, settings in data.items():
            panel = episode[p]
            for s, setting in settings.items():
                setting.add(panel[s])
            for key, span in spans.items():
                pair = phases[p][key]
                pair.add(panel["switching"][span])
                # Positive cost means the advantage over Neutral fell after a switch.
                stable = fmean(r["motion"][1] - r["neutral"][1] for r in panel["persistent"][span])
                costs[p][key].append(stable - pair.effects[-1])
    if not count:
        raise ValueError("Expected complete episodes")

    groups, contrasts, gates = {}, {}, {}
    for p, settings in data.items():
        groups[p] = {s: setting.result() for s, setting in settings.items()}
        groups[p]["switching"]["phases"] = {
            k: dict(n=pair.n, cost=interval(costs[p][k]), **pair.result()) for k, pair in phases[p].items()}
        stable = settings["persistent"].versus["neutral"].effects
        independent = settings["independent"].versus["neutral"].effects
        contrasts[p] = dict(reception=interval(stable),
                            interaction=interval([a - b for a, b in zip(stable, independent)]),
                            prediction=interval([.25 - e for e in settings["persistent"].errors["motion"]]))
        gates[p] = {k: v["ci95"] is not None and v["ci95"][0] > 0 for k, v in contrasts[p].items()}

    if not all(gates["intermediate"].values()):
        decision = "The primary group did not establish a benefit from observing the opponent's tendency."
    elif not all(gates["odd"].values()):
        decision = "The primary benefit did not repeat in the second unfamiliar group."
    else:
        decision = "Observing the opponent's tendency improved reception and prediction in both unfamiliar groups."
    return dict(episodes=count, groups=groups, contrasts=contrasts, gates=gates, decision=decision)


def check_gate(summary):
    pair = summary["groups"]["intermediate"]["persistent"]["versus"]["neutral"]
    if not (pair["won"] + pair["lost"]):
        raise ValueError("Motion and Neutral changed no primary persistent reception")
