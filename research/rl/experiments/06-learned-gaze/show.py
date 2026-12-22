"""Print the rows of a `cli.ts paired` output that this experiment reads."""
import json
import sys

KEYS = ("gd", "points", "goals", "conceded", "shots", "shotsAgainst", "passes", "direct", "completed", "turnovers", "recoveries",
        "possession", "territory")


def line(name, s):
    return (f"  {name:13s} {s['mean']:+.4f} [{s['ci95'][0]:+.4f}, {s['ci95'][1]:+.4f}] boot [{s['boot95'][0]:+.4f}, {s['boot95'][1]:+.4f}] "
            f"+{s['gained']}/={s['equal']}/-{s['lost']} p={s['signP']:.3f}")


def show(path, keys=KEYS):
    d = json.load(open(path))
    print(f"{path}: {d['candidate']} vs {d['baseline']} | {d['env']} {d['seconds']} s | seeds {d['seeds']} | games {d['games']} | verdict {d['verdict']}")
    for p in d["panels"]:
        g = p["games"] / 2
        print(f" vs {p['opponent']}: gd/game cand {p['candidate']['gd']/g:+.3f} base {p['baseline']['gd']/g:+.3f} "
              f"diff {p['diff']['gd']['mean']:+.3f} [{p['diff']['gd']['ci95'][0]:+.3f}, {p['diff']['gd']['ci95'][1]:+.3f}] "
              f"direct {p['candidate']['direct']/g:.3f} vs {p['baseline']['direct']/g:.3f} flags {p['flags']}")
    if d.get("pooled"):
        print(" pooled (candidate - baseline, per game):")
        for k in keys:
            print(line(k, d["pooled"][k]))
    h = d.get("headToHead")
    if h:
        print(f" head to head: {h['wins']}W {h['draws']}D {h['losses']}L, gd {line('', h['gd']).strip()}")


if __name__ == "__main__":
    for path in sys.argv[1:]:
        show(path)
