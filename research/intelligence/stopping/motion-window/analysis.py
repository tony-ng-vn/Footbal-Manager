"""Measure forecast errors on opening clusters, keeping each team swap paired."""
import math
import random

METHODS = ("late", "early", "combined", "still")
CANDIDATES = ("early", "combined")
LEVELS = (.64, .86)


def check(games):
    if [(g["press"], g["team"]) for g in games] != [(p, t) for p in LEVELS for t in (0, 1)]:
        raise ValueError("Missing or reordered side assignment")
    if len({g["kickoff"] for g in games}) != 1:
        raise ValueError("Opening side changed across fixtures")
    for game in games:
        seen = set()
        for row in game["rows"]:
            key = row["tick"], row["player"]
            if key in seen or not 0 <= row["paired"] <= row["rivals"] <= 11:
                raise ValueError("Duplicate request or impossible track count")
            seen.add(key)
            if any(row[k] not in ("go", "delay") for k in METHODS):
                raise ValueError("Invalid choice")
            for name, flag in (("early", "changed"), ("combined", "added"), ("still", "stopped")):
                if (row[flag] and not row["paired"]) or (not row[flag] and row[name] != row["late"]):
                    raise ValueError("Different timing without different information")
            if (gap := row["gap"]) is not None:
                if not row["paired"] or any(not math.isfinite(gap[k]) or gap[k] < 0 for k in (*METHODS, "actual")):
                    raise ValueError("Invalid gap or unpaired prediction")


def errors(gaps, cap=math.inf):
    if not gaps:
        return None
    return {k: math.fsum(abs(min(cap, g[k]) - min(cap, g["actual"])) for g in gaps) / len(gaps)
            for k in METHODS}


class OpeningDraws:
    """Share draws across all contrasts. Constant errors never need them."""

    def __init__(self, n):
        self.n = n
        self.rows = None

    def __iter__(self):
        if self.rows is None:
            rng = random.Random(59172000)
            # The registered 64 openings fit in one byte per sampled index.
            pack = bytes if self.n <= 256 else tuple
            self.rows = [pack(rng.choices(range(self.n), k=self.n)) for _ in range(4000)]
        return iter(self.rows)


def contrast(sizes, differences, draws):
    # Divide by requests, including when an opening is drawn multiple times.
    n, groups = sum(sizes), len(sizes)
    unresolved = dict(mean=None, interval=None, bootstrap=None, verdict="unresolved")
    if not n:
        return unresolved
    mean = math.fsum(differences) / n
    # A weighted mean can round differently from the individual ratios.
    # Four floating point steps allow for both divisions and the sum.
    rates = [d / m for d, m in zip(differences, sizes) if m]
    if all(abs(r - mean) <= 4 * max(math.ulp(r), math.ulp(mean)) for r in rates):
        return dict(unresolved, mean=mean)
    residual = math.fsum((d - mean * m) ** 2 for d, m in zip(differences, sizes))
    if groups < 2 or not residual:
        return dict(unresolved, mean=mean)
    radius = 2.498 * math.sqrt(groups / (groups - 1) * residual) / n
    interval = [mean - radius, mean + radius]
    ratios = []
    for indices in draws:
        count = sum(map(sizes.__getitem__, indices))
        if not count:
            return dict(unresolved, mean=mean, interval=interval)
        ratios.append(math.fsum(map(differences.__getitem__, indices)) / count)
    ratios.sort()
    boot = [ratios[24], ratios[3975]]
    verdict = "unresolved"
    if max(interval[1], boot[1]) < 0:
        verdict = "better"
    if min(interval[0], boot[0]) > 0:
        verdict = "worse"
    return dict(mean=mean, interval=interval, bootstrap=boot, verdict=verdict)


def describe(blocks, draws):
    rows = [r for block in blocks for r in block]
    scored = [[r["gap"] for r in block if r["gap"] is not None] for block in blocks]
    sizes = list(map(len, scored))
    gaps = [g for block in scored for g in block]
    near = [g for g in gaps if g["still"] <= 4]
    paired = sum(r["paired"] > 0 for r in rows)
    contrasts = {}
    for name in CANDIDATES:
        diffs = [math.fsum(abs(g[name] - g["actual"]) - abs(g["late"] - g["actual"]) for g in block)
                 for block in scored]
        contrasts[name] = contrast(sizes, diffs, draws)
    return dict(
        requests=len(rows), paired=paired, scored=len(gaps), interrupted=paired - len(gaps),
        supported=sum(m > 0 for m in sizes), near=len(near), overThree=sum(r["rivals"] > 3 for r in rows),
        long=sum(r["long"] for r in rows), delays={k: sum(r[k] == "delay" for r in rows) for k in METHODS},
        changedStarts={k: sum(r[k] != r["late"] for r in rows) for k in METHODS[1:]},
        changedOpenings={k: sum(any(r[k] != r["late"] for r in block) for block in blocks) for k in METHODS[1:]},
        changedGaps={k: sum(g[k] != g["late"] for g in gaps) for k in METHODS[1:]},
        errors=dict(all=errors(gaps), capped=errors(gaps, 4), near=errors(near)), contrasts=contrasts)


def summarize(openings):
    n = len(openings)
    seeds = [s["seed"] for s in openings]
    if not n or seeds != sorted(set(seeds)):
        raise ValueError("Expected distinct openings in ascending order")
    for opening in openings:
        check(opening["games"])
    draws = OpeningDraws(n)
    press = {}
    for level in LEVELS:
        blocks = [[r for g in s["games"] if g["press"] == level for r in g["rows"]] for s in openings]
        press[str(level)] = describe(blocks, draws)
    verdict = {}
    for name in CANDIDATES:
        results = {p["contrasts"][name]["verdict"] for p in press.values()}
        verdict[name] = results.pop() if len(results) == 1 else "unresolved"
    return dict(openings=n, press=press, verdict=verdict)


def check_gate(result):
    if result["openings"] != 64 or set(result["press"]) != set(map(str, LEVELS)):
        raise ValueError("Missing validation openings or opponent")
    for level, p in result["press"].items():
        if p["supported"] < 48 or any(not p["changedGaps"][k] for k in CANDIDATES):
            raise ValueError(f"Insufficient forecast coverage against press {level}")
