"""Choose clips on demo openings and write media.json.

Demo openings may be inspected freely. Nothing here is a statistic.

1. The climb: generation 0, a middle generation and the final team against
   the hand-written team on the same opening, where the three visibly differ.
2. The coach: the adaptive team against an opponent that changes style at
   sixty seconds, on an opening where the coach changes style afterwards.
3. A loss: an opening where the final team is beaten.

  python research/rl/experiments/08-selfplay-league/media.py                # final from ladder.json, the rest chosen from the ladder
  python research/rl/experiments/08-selfplay-league/media.py --middle main-g008 --final main-g012 --loser-against exploiter-g016
"""
from __future__ import annotations

import argparse

from adapt import HELD_PAIRS, PICKER, held_out
from common import *  # noqa: F403


def goal_times(result, side):
    return [e["time"] for e in result["events"] if e["kind"] == "goal" and e["team"] == side]


def shots(result, side, until):
    return sum(1 for e in result["events"] if e["kind"] == "strike" and e.get("action") == "shoot" and e["team"] == side and e["time"] <= until)


def scorer(result, side, time):
    last = None
    for e in result["events"]:
        if e["time"] > time:
            break
        if e["kind"] == "strike" and e["team"] == side and e.get("player"):
            last = e["player"]
    return last


def plain(style):
    """A style id as words for a caption."""
    for entry in read_json(HERE / "styles.json")["heldOut"]:
        if entry["id"] == style:
            return entry["label"].removeprefix("Held out: ")
    return style.replace("-", " ")


def relabel(name, label, spec):
    """A copy of a spec under specs/media with a short scoreboard name. Play is unchanged."""
    write_json(SPECS / "media" / f"{name}.json", {**spec, "label": label})
    return f"specs/media/{name}.json"


def choose_climb(bridge, arms, demo):
    """Run each comparison only for openings still eligible for the clip."""
    zero_spec, middle_spec, final_spec = [spec for _, spec, _ in arms]
    # Keep every champion strike for scorer(), including passes. Other arms
    # need only goal times and shot counts for the caption.
    finals = bridge.run([job("3v3", final_spec, BASELINE, seed, seconds=60, events=True) for seed in demo])
    eligible = []
    for seed, fin in zip(demo, finals, strict=True):
        times = goal_times(fin, 0)
        if times and 6 <= times[0] <= 24:
            eligible.append((seed, times[0], fin))

    zeros = bridge.run([job("3v3", zero_spec, BASELINE, seed, seconds=60, shotsOnly=True) for seed, _, _ in eligible])
    contenders = []
    for (seed, t, fin), zero in zip(eligible, zeros, strict=True):
        if fin["score"][0] > zero["score"][0] and not any(x <= t + 3 for x in goal_times(zero, 0)):
            contenders.append((seed, t, zero, fin))

    mids = bridge.run([job("3v3", middle_spec, BASELINE, seed, seconds=60, shotsOnly=True) for seed, *_ in contenders])
    best = None
    for (seed, t, zero, fin), mid in zip(contenders, mids, strict=True):
        between = zero["score"][0] <= mid["score"][0] <= fin["score"][0] and gd(mid, 0) >= gd(zero, 0)
        rank = (between, t <= 16, gd(fin, 0) - gd(zero, 0), -t)
        if best is None or rank > best[0]:
            best = (rank, seed, t, zero, mid, fin)
    return best


def main():
    guard()
    p = argparse.ArgumentParser()
    p.add_argument("--middle", default=None, help="league id of the middle generation. Default: the main checkpoint nearest half the final's generation")
    p.add_argument("--final", default=None, help="league id of the final team. Default: the one ladder.json marks")
    p.add_argument("--loser-against", action="append", default=[], help="league ids to search for a defeat of the final team. "
                   "Default: the three members that took most points from it on the ladder")
    p.add_argument("--scan", type=int, default=40)
    a = p.parse_args()
    league = {m["id"]: m for m in read_json(HERE / "league.json")["members"]}
    ladder = read_json(HERE / "ladder.json")
    a.final = a.final or ladder["final"]["id"]
    if not a.middle:
        mains = [m for m in league.values() if m["role"] == "main" and m["step"] < league[a.final]["step"]]
        a.middle = min(mains, key=lambda m: abs(m["step"] - league[a.final]["step"] / 2))["id"]
    if not a.loser_against:
        share = read_json(HERE / "crosstable.json")["share"]
        a.loser_against = sorted((i for i in share[a.final] if i in league), key=lambda i: share[a.final][i])[:3]
    print("final", a.final, "middle", a.middle, "rivals", a.loser_against, flush=True)
    spec_of = lambda i: read_json(HERE / league[i]["spec"])  # noqa: E731
    final, middle = spec_of(a.final), spec_of(a.middle)
    demo = seeds(EXPERIMENT, "demo", a.scan)
    clips, notes = [], {}

    with Bridge() as bridge, Meter(bridge, "media-scan"):
        # 1. The climb. Home is the team under study, away the hand-written team.
        hand = relabel("hand-written", "Hand-written", BASELINE)
        arms = [("Generation 0", BASELINE, hand),
                (league[a.middle]["label"], middle, relabel("middle", league[a.middle]["label"], middle)),
                ("League champion", final, relabel("champion", "League champion", final))]
        best = choose_climb(bridge, arms, demo)
        if best:
            _, seed, t, zero, mid, fin = best
            start, end = 0, int(t + 4)
            who = scorer(fin, 0, t)
            notes["climb"] = {"seed": seed, "finalGoalAt": round(t, 2), "scores": {"generation0": zero["score"], "middle": mid["score"], "final": fin["score"]},
                              "shotsBy": {"generation0": shots(zero, 0, end), "middle": shots(mid, 0, end), "final": shots(fin, 0, end)}}
            pairs = [("climb-ends", 0, 2, "Same opening, same opponent. Generation 0 looks for a pass. The league champion shoots on sight."),
                     ("climb-early", 0, 1, "Same opening. Generation 0 against a middle generation of the league."),
                     ("climb-late", 1, 2, "Same opening. A middle generation against the league champion.")]
            for clip_id, left, right, caption in pairs:
                clips.append({"id": clip_id, "kind": "compare", "env": "3v3", "seed": seed, "from": start, "to": end,
                              "left": {"label": arms[left][0], "home": arms[left][2], "away": hand, "role": "reference"},
                              "right": {"label": arms[right][0], "home": arms[right][2], "away": hand, "role": "learned"},
                              "caption": caption, **({"focus": [who]} if who else {})})

        # 2. The coach changing style after the opponent switches.
        if PICKER.exists():
            pk = read_json(PICKER)
            names, dnas = pk["names"], [s["dna"] for s in pk["styles"]]
            coach = coached("Adaptive coach", dnas, names, pk["weights"])
            fixed = team("Fixed style", dnas[0])
            write_json(SPECS / "adaptive.json", coach)
            write_json(SPECS / "adaptive-fixed.json", fixed)
            held, found, loose, still, settled, timelines = held_out(), None, None, None, [], []
            for first, second in HELD_PAIRS:
                opponent = switching("Switching side", held[first], held[second], 60)
                batch = bridge.run([job("3v3", coach, opponent, seed, seconds=120, intentTagSide=0) for seed in demo[:8]])
                for seed, r in zip(demo[:8], batch):
                    line = [[round(tick / 20, 2), tag] for tick, tag in r["intentTags"]]
                    timelines.append({"pair": f"{first} then {second}", "seed": seed, "styles": line, "score": r["score"]})
                    after = [c for c in line if 60 < c[0] <= 80]
                    early = [c for c in line if c[0] <= 60]
                    # One style, the fixed arm's, up to the switch: then both recordings are the same match until the coach acts.
                    if after and len(early) == 1 and early[0][1] == names[0] and found is None:
                        found = (first, second, opponent, seed, after[0], line, r["score"])
                    if after and not [c for c in early if c[0] >= 40] and loose is None:
                        loose = (first, second, opponent, seed, after[0], line, r["score"])
                    if len(line) <= 1 and still is None:
                        still = (first, second, opponent, seed, r["score"])
                    if len(line) > 1 and line[-1][0] <= 30:
                        settled.append((first, second, opponent, seed, r["score"], line[-1]))
                if found:
                    break
            found = found or loose
            notes["coach"] = {"scanned": len(timelines), "changedStyleAtAll": sum(len(t["styles"]) > 1 for t in timelines),
                              "changedAfterTheSwitch": sum(any(c[0] > 60 for c in t["styles"]) for t in timelines),
                              "lastChangeAt": max((t["styles"][-1][0] for t in timelines if len(t["styles"]) > 1), default=None),
                              "timelines": timelines}
            if found:
                first, second, opponent, seed, change, line, score_ = found
                name = f"switch-{first}-{second}"
                write_json(SPECS / f"{name}.json", opponent)
                notes["coach"]["clip"] = {"seed": seed, "pair": [first, second], "changeAt": change, "styles": line, "score": score_}
                clips.append({"id": "adaptive-switch", "kind": "compare", "env": "3v3", "seed": seed, "from": 56, "to": int(min(119, change[0] + 12)),
                              "left": {"label": "Fixed style", "home": "specs/adaptive-fixed.json", "away": f"specs/{name}.json", "role": "reference"},
                              "right": {"label": "Adaptive coach", "home": "specs/adaptive.json", "away": f"specs/{name}.json", "role": "learned"},
                              "caption": f"The opponent changes from {plain(first)} to {plain(second)} at 60 s. The coach, reading only possession, "
                                         f"territory and pressure counts, changes to the style of {league[change[1]]['label'].lower()} at {change[0]:.0f} s."})
            elif still:
                # The coach never changed style after a switch on any scanned opening. Show that, not a staged change.
                first, second, opponent, seed, score_ = still
                name = f"switch-{first}-{second}"
                write_json(SPECS / f"{name}.json", opponent)
                notes["coach"]["clip"] = {"seed": seed, "pair": [first, second], "changeAt": None, "score": score_}
                clips.append({"id": "adaptive-switch", "kind": "single", "env": "3v3", "seed": seed, "from": 54, "to": 72,
                              "left": {"label": "Adaptive coach", "home": "specs/adaptive.json", "away": f"specs/{name}.json", "role": "learned"},
                              "caption": f"The opponent changes from {plain(first)} to {plain(second)} at 60 s. The coach reads possession, territory "
                                         "and pressure counts and keeps its style: one style was best against both."})
            elif settled:
                # The coach chose a style in the opening seconds and kept it through the opponent's change. Show that, not a staged change.
                both = [c for c in settled if c[0].startswith("held-") and c[1].startswith("held-")]
                first, second, opponent, seed, score_, last = (both or settled)[0]
                name = f"switch-{first}-{second}"
                write_json(SPECS / f"{name}.json", opponent)
                notes["coach"]["clip"] = {"seed": seed, "pair": [first, second], "changeAt": None, "settledAt": last, "score": score_}
                clips.append({"id": "adaptive-switch", "kind": "single", "env": "3v3", "seed": seed, "from": 54, "to": 72,
                              "left": {"label": "Adaptive coach", "home": "specs/adaptive.json", "away": f"specs/{name}.json", "role": "learned"},
                              "caption": f"The opponent changes from {plain(first)} to {plain(second)} at 60 s. The coach, reading possession, territory "
                                         f"and pressure counts, settled on one style {'in the first second' if last[0] <= 1 else f'in the first {round(last[0])} seconds'} and keeps it: "
                                         "this league holds no style worth changing to."})

        # 3. A defeat of the final team.
        worst = None
        for rival in a.loser_against:
            opponent = spec_of(rival)
            batch = bridge.run([job("3v3", final, opponent, seed, seconds=60, shotsOnly=True) for seed in demo])
            for seed, r in zip(demo, batch):
                margin = r["score"][1] - r["score"][0]
                times = goal_times(r, 1)
                if margin > 0 and times and (worst is None or margin > worst[0]):
                    worst = (margin, rival, seed, times, r["score"])
        if worst:
            margin, rival, seed, times, score_ = worst
            t = times[-1] if times[-1] < 57 else times[0]
            notes["loss"] = {"seed": seed, "against": rival, "score": score_, "goalsAgainstAt": [round(x, 2) for x in times]}
            rival_path = relabel("rival", "Exploiter" if league[rival]["role"] == "exploiter" else league[rival]["label"], spec_of(rival))
            clips.append({"id": "final-loses", "kind": "single", "env": "3v3", "seed": seed, "from": max(0, int(t - 11)), "to": int(min(60, t + 4)),
                          "left": {"label": "League champion, beaten", "home": "specs/media/champion.json", "away": rival_path, "role": "learned"},
                          "caption": f"The league champion is not unbeatable. {league[rival]['label']} wins this opening {score_[1]}-{score_[0]}."})

    write_json(HERE / "media.json", {"experiment": EXPERIMENT, "ladder": "ladder.json", "clips": clips, "notes": notes})
    for clip in clips:
        print(clip["id"], clip["seed"], clip["from"], clip["to"], clip["caption"])
    print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk != "timelines"} for k, v in notes.items()}, indent=1))


if __name__ == "__main__":
    main()
