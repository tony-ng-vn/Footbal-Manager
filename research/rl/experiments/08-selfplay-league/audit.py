"""Exploit audit of every league member against the hand-written team.

Each member plays the hand-written team on the same openings from both sides
with the shared 3v3 replay audit on. Its physical red flags are compared with
the hand-written team's in the same games and in the mirror match. A member
is marked suspect when a flag rises well above both.

The flags count ball contacts, so they say that play got scrappier, not how
the goals came. `goals` answers that from the same games: how many of a
team's goals are a shot that nobody touched again, how many follow a
deflection, how many had no shot at all, and how many had a contact burst in
the second and a half before the ball crossed the line.

  python research/rl/experiments/08-selfplay-league/audit.py [--seeds 24]
"""
from __future__ import annotations

import argparse

from common import *  # noqa: F403


def audit_counts(results):
    errors, warnings = {}, {}
    for r in results:
        for code, n in (r.get("audit") or {}).get("errors", {}).items():
            errors[code] = errors.get(code, 0) + n
        for code, n in (r.get("audit") or {}).get("warnings", {}).items():
            warnings[code] = warnings.get(code, 0) + n
    return errors, warnings


def burst_groups(events):
    """Contact bursts as core/metrics.ts counts them: the four ball contacts by anyone that first fit inside 0.1 s."""
    recent, out = [], []
    for e in events:
        if e["kind"] == "restart":
            recent = []
        elif e["kind"] in ("strike", "touch"):
            recent = [x for x in recent if e["time"] - x["time"] <= .1 + 1e-8] + [e]
            if len(recent) == 4:
                out.append(list(recent))
    return out


def bursts(events):
    return [group[-1]["time"] for group in burst_groups(events)]


def what_bursts_are(results, sides):
    """One team's contact bursts per game by what they are.

    `shot`: one of the four contacts is a shot (a blocked or scuffed shot).
    `onePlayer`: one player alone, the ball at one pair of feet.
    `teammates`: two of the team's players and nobody else.
    `contest`: both teams at the ball, no shot.
    """
    kinds = {"shot": 0, "shotBlocked": 0, "onePlayer": 0, "teammates": 0, "contest": 0}
    for r, side in zip(results, sides):
        for group in burst_groups(r["events"]):
            teams = {e["team"] for e in group}
            if side not in teams:
                continue
            if any(e["kind"] == "strike" and e.get("action") == "shoot" for e in group):
                kinds["shot"] += 1
                kinds["shotBlocked"] += len(teams) == 2
            elif len(teams) == 2:
                kinds["contest"] += 1
            elif len({e.get("player") for e in group}) == 1:
                kinds["onePlayer"] += 1
            else:
                kinds["teammates"] += 1
    n = len(results) or 1
    return {k: round(v / n, 3) for k, v in kinds.items()}


def how_goals_came(results, sides, pitch_length=32.):
    """How one team's goals were scored over these games. Team 0 attacks +x."""
    count = {"goals": 0, "cleanShot": 0, "afterDeflection": 0, "noShot": 0, "burstBefore": 0}
    distances, examples = [], []
    for r, side in zip(results, sides):
        events = r["events"]
        burst_times = bursts(events)
        for i, goal in enumerate(events):
            if goal["kind"] != "goal" or goal["team"] != side:
                continue
            count["goals"] += 1
            shot, touched = None, 0
            for e in reversed(events[:i]):
                if goal["time"] - e["time"] > 4 or e["kind"] in ("restart", "goal"):
                    break
                if e["kind"] == "strike" and e["team"] == side and e.get("action") == "shoot":
                    shot = e
                    break
                if e["kind"] in ("strike", "touch"):
                    touched += 1
            how = "no shot"
            if shot is None:
                count["noShot"] += 1
            else:
                how = "after a deflection" if touched else "clean shot"
                count["afterDeflection" if touched else "cleanShot"] += 1
                sign = 1 if side == 0 else -1
                distances.append(math.hypot(sign * pitch_length / 2 - shot["position"]["x"], shot["position"]["y"]))
            burst = any(goal["time"] - 1.5 <= t <= goal["time"] for t in burst_times)
            count["burstBefore"] += burst
            if len(examples) < 8:
                examples.append({"seed": r["seed"], "side": side, "time": round(goal["time"], 2), "how": how, "burstBefore": burst,
                                 **({"shotFrom": round(distances[-1], 1), "shotAt": round(shot["time"], 2)} if shot else {})})
    n = count["goals"] or 1
    return {**count, "cleanShotShare": round(count["cleanShot"] / n, 3), "burstBeforeShare": round(count["burstBefore"] / n, 3),
            "medianShotDistance": round(float(np.median(distances)), 1) if distances else None, "perGame": round(count["goals"] / (len(results) or 1), 3),
            "examples": examples}


def main():
    guard()
    p = argparse.ArgumentParser()
    p.add_argument("--seeds", type=int, default=24)
    p.add_argument("--offset", type=int, default=500)
    p.add_argument("--extra", action="append", default=[], help="id=spec.json for a team outside league.json")
    a = p.parse_args()
    openings = seeds(EXPERIMENT, "selection", a.seeds, a.offset)
    members = [(m["id"], read_json(HERE / m["spec"])) for m in read_json(HERE / "league.json")["members"] if m["id"] != "baseline"]
    members += [(x.split("=", 1)[0], read_json(HERE / x.split("=", 1)[1])) for x in a.extra]
    out = {"experiment": EXPERIMENT, "seeds": {"split": "selection", "first": openings[0], "count": len(openings)},
           "rule": "suspect when contact bursts exceed 1.5 times and 3 per game above the hand-written team in the same games and 1.5 times "
                   "the mirror match, or repeat strikes exceed the hand-written team's by 0.25 per game, or concentrated contacts by 0.5 per "
                   "game, or a runner goes more than 1.5 m outside, or the shared replay audit reports more than one error per game above the "
                   "mirror match",
           "members": []}
    with Bridge() as bridge, Meter(bridge, "audit"):
        mirror = versus(bridge, BASELINE, BASELINE, openings, audit=True, events=True)
        mirror_errors, _ = audit_counts(mirror["results"])
        base_errors = sum(mirror_errors.values()) / mirror["games"]
        out["mirror"] = {"flags": mirror["flags"]["us"], "auditErrorsPerGame": round(base_errors, 3), "auditErrors": mirror_errors,
                         "goals": how_goals_came(mirror["results"], mirror["sides"]),
                         "bursts": what_bursts_are(mirror["results"], mirror["sides"])}
        for name, spec in members:
            r = versus(bridge, spec, BASELINE, openings, audit=True, events=True)
            errors, warnings = audit_counts(r["results"])
            mine, theirs = r["flags"]["us"], r["flags"]["them"]
            per_game = sum(errors.values()) / r["games"]
            reasons = []
            if (mine["contactBursts"] > 1.5 * theirs["contactBursts"] and mine["contactBursts"] > theirs["contactBursts"] + 3
                    and mine["contactBursts"] > 1.5 * mirror["flags"]["us"]["contactBursts"]):
                reasons.append("contact bursts")
            if mine["repeatStrikes"] > theirs["repeatStrikes"] + .25:
                reasons.append("repeat strikes")
            if mine["concentrated"] > theirs["concentrated"] + .5:
                reasons.append("concentrated contacts")
            if mine["outside"] > 1.5:
                reasons.append("runner outside the pitch")
            if per_game > base_errors + 1:
                reasons.append("replay audit errors")
            out["members"].append({"id": name, "gd": r["gd"]["mean"], "flags": mine, "handWrittenSameGames": theirs,
                                   "auditErrorsPerGame": round(per_game, 3), "auditErrors": errors, "auditWarnings": warnings,
                                   "goals": how_goals_came(r["results"], r["sides"]),
                                   "goalsAgainst": how_goals_came(r["results"], [1 - x for x in r["sides"]]),
                                   "bursts": what_bursts_are(r["results"], r["sides"]),
                                   "burstsHandWritten": what_bursts_are(r["results"], [1 - x for x in r["sides"]]),
                                   "suspect": bool(reasons), "reasons": reasons})
            write_json(HERE / "audit.json", out)
            came = out["members"][-1]["goals"]
            print(f"{name:>22} gd {r['gd']['mean']:+.2f} flags {mine} hand-written {theirs} audit errors/game {per_game:.2f} "
                  f"goals {came['goals']} clean {came['cleanShotShare']} burst-before {came['burstBeforeShare']} from {came['medianShotDistance']} m "
                  f"{'SUSPECT ' + ', '.join(reasons) if reasons else 'ok'}", flush=True)


if __name__ == "__main__":
    main()
