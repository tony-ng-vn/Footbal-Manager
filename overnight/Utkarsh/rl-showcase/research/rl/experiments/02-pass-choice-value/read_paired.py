"""Print one paired evaluation: pooled result, each opponent, the exploit flags arm against arm, head to head.

  python read_paired.py logs/validation.json
"""
import json
import sys

d = json.load(open(sys.argv[1]))
print("env", d["env"], "seconds", d["seconds"], "seeds", d["seeds"], "games", d["games"], "verdict field", d["verdict"],
      "| candidate", repr(d["candidate"]), "baseline", repr(d["baseline"]))


def line(name, s):
    return (f"{name:13s} {s['mean']:+.3f}  normal [{s['ci95'][0]:+.3f}, {s['ci95'][1]:+.3f}]  boot [{s['boot95'][0]:+.3f}, {s['boot95'][1]:+.3f}]"
            f"  gained {s['gained']} equal {s['equal']} lost {s['lost']}  n {s['n']}")


if d.get("pooled"):
    print("POOLED, learned minus baseline against the same opponent on the same opening, both sides")
    for m in ("gd", "points", "goals", "conceded", "shots", "shotsAgainst", "passes", "direct", "turnovers", "possession", "territory"):
        print("  " + line(m, d["pooled"][m]))
total = {arm: {"contactBursts": 0, "repeatStrikes": 0, "concentrated": 0, "outside": 0.} for arm in ("candidate", "baseline")}
for p in d["panels"]:
    g = p["games"] / 2
    print(f"  {p['opponent']:13s} games {p['games']}  baseline {p['baseline']['gd'] / g:+.3f}  learned {p['candidate']['gd'] / g:+.3f}  | " + line("diff", p["diff"]["gd"]))
for p in d["panels"]:
    f = p["flags"]
    print(f"  flags {p['opponent']:13s} learned {f['candidate']}  baseline {f['baseline']}")
    for arm in total:
        for k in ("contactBursts", "repeatStrikes", "concentrated"):
            total[arm][k] += f[arm][k]
        total[arm]["outside"] = round(max(total[arm]["outside"], f[arm]["outside"]), 3)
if d["panels"]:
    print("  FLAGS TOTAL  learned", total["candidate"], " baseline", total["baseline"])
h = d.get("headToHead")
if h:
    print("HEAD TO HEAD: games", h["games"], "W-D-L", h["wins"], h["draws"], h["losses"], "goals", h["candidate"]["goals"], "to", h["candidate"]["conceded"],
          "shots", h["candidate"]["shots"], "to", h["candidate"]["shotsAgainst"])
    print("  " + line("gd", h["gd"]))
    print("  flags learned", h["flags"]["candidate"], "baseline", h["flags"]["baseline"])
