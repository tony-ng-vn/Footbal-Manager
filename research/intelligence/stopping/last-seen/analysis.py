"""Estimate a change per decision, paired by opening, including both team assignments."""
from math import sqrt
from random import Random
from statistics import quantiles

SCREENS = ("higher", "deeper")
ACTIONS = ("go", "delay")
PASSES = {"direct", "recovery", "intercepted", "retained", "unresolved"}
OTHER_STRIKES = {"scan", "chase", "receive", "carry", "shoot", "support", "cover", "press", "hold"}
NO_STRIKE = {"lost", "other", "noKick"}
OUTCOMES = PASSES | OTHER_STRIKES | NO_STRIKE


def check(row):
    if row["remember"] not in ACTIONS or row["current"] not in ACTIONS:
        raise ValueError("Illegal release choice")
    if row["go"] not in OUTCOMES or row["delay"] not in OUTCOMES:
        raise ValueError("Unexpected physical outcome")
    if type(row["stale"]) is not int or not 0 <= row["stale"] <= 3 or not 0 <= row["tick"] <= 1140:
        raise ValueError("Invalid observation")
    if type(row["changed"]) is not bool or type(row["pressure"]) is not bool:
        raise ValueError("Expected boolean feature and pressure checks")
    if (not row["stale"] and row["changed"]) or (not row["changed"] and row["remember"] != row["current"]):
        raise ValueError("Timing changed without a difference in sight")


def direct(row, name):
    # Each physical action is evaluated once. Equal choices share the exact outcome.
    return row[name if name in ACTIONS else row[name]] == "direct"


def counts(rows):
    scores = {}
    for name in ("remember", "current", *ACTIONS):
        picks = [name if name in ACTIONS else row[name] for row in rows]
        outcomes = [row[pick] for row, pick in zip(rows, picks)]
        scores[name] = dict(direct=outcomes.count("direct"), waits=picks.count("delay"),
                            noStrike=sum(v in NO_STRIKE for v in outcomes),
                            otherStrike=sum(v in OTHER_STRIKES for v in outcomes),
                            rescued=sum(v == "direct" and row["go"] != "direct" for row, v in zip(rows, outcomes)),
                            lost=sum(v != "direct" and row["go"] == "direct" for row, v in zip(rows, outcomes)))
    return dict(n=len(rows), scores=scores, possible=sum(direct(r, "go") != direct(r, "delay") for r in rows),
                different=sum(r["remember"] != r["current"] for r in rows),
                won=sum(direct(r, "remember") and not direct(r, "current") for r in rows),
                lost=sum(direct(r, "current") and not direct(r, "remember") for r in rows))


def group(openings, screen):
    rows, clusters, examples = [], [], {}
    changed = 0
    for opening in openings:
        games = opening[screen]
        if len(games) != 2:
            raise ValueError("Missing side assignment")
        plays = [(team, row) for team, game in enumerate(games) for row in game]
        wins = losses = 0
        for team, row in sorted(plays, key=lambda item: item[1]["tick"]):
            check(row)
            rows.append(row)
            diff = direct(row, "remember") - direct(row, "current")
            if diff:
                wins += diff > 0
                losses += diff < 0
                examples.setdefault("rescue" if diff > 0 else "loss", dict(seed=opening["seed"], team=team, **row))
        changed += bool(wins or losses)
        clusters.append((wins - losses, len(plays)))
    total = counts(rows)
    n, g = len(rows), len(clusters)
    if not n or g < 2:
        raise ValueError("Insufficient coverage")
    rate = (total["won"] - total["lost"]) / n
    se = sqrt(g / (g - 1) * sum((d - rate * k) ** 2 for d, k in clusters)) / n
    result = dict(**total, rate=rate, ci95=[rate - 1.96 * se, rate + 1.96 * se],
                  openingsChanged=changed, examples=examples, features=sum(r["changed"] for r in rows),
                  tracks=sum(r["stale"] for r in rows), old=counts([r for r in rows if r["stale"]]),
                  pressure=counts([r for r in rows if r["pressure"]]))
    return result, clusters


def summarize(openings):
    groups, clusters = {}, {}
    for screen in SCREENS:
        groups[screen], clusters[screen] = group(openings, screen)
    rng, n = Random(59171000), len(openings)
    rates = {key: [] for key in SCREENS}
    for _ in range(2000):
        # Draw the same whole openings for the two opponents.
        indices = [rng.randrange(n) for _ in range(n)]
        for screen, pairs in clusters.items():
            d = k = 0
            for i in indices:
                gain, decisions = pairs[i]
                d += gain
                k += decisions
            if k:
                rates[screen].append(d / k)
    for key, values in rates.items():
        percentiles = quantiles(values, n=40, method="inclusive")
        groups[key].update(bootstrap95=[percentiles[0], percentiles[-1]], draws=len(values))
    passed = all(s["ci95"][0] > 0 and s["bootstrap95"][0] > 0 for s in groups.values())
    return dict(openings=n, groups=groups, passed=passed)


def check_gate(result):
    for name in SCREENS:
        row = result["groups"][name]
        if not row["old"]["n"] or not row["different"]:
            raise ValueError(f"Insufficient timing coverage for {name}")
