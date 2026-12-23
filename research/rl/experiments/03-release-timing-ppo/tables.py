"""Print the report's tables from results.json, so no number is copied by hand.

  python research/rl/experiments/03-release-timing-ppo/tables.py
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
r = json.loads((HERE / "results.json").read_text())
final = json.loads((HERE / "evidence/final.json").read_text())


def ci(v):
    return f"{v[0]:+.3f} to {v[1]:+.3f}"


def per_game(total, games):
    return f"{total / games:+.3f}" if total < 0 else f"{total / games:.3f}"


print("| Panel | Games | Baseline | Learned | Paired difference | 95% interval | Gained / equal / lost |")
print("| --- | ---: | ---: | ---: | ---: | --- | --- |")
for p in final["panels"]:
    d, half = p["diff"]["gd"], p["games"] / 2
    print(f"| {p['opponent']} | {p['games']} | {p['baseline']['gd'] / half:+.3f} | {p['candidate']['gd'] / half:+.3f} | {d['mean']:+.3f} | "
          f"{ci(d['ci95'])} | {d['gained']} / {d['equal']} / {d['lost']} |")
h = r["headline"]
print(f"| **Pooled held-out** | {sum(p['games'] for p in final['panels'])} | {h['baseline']:+.3f} | {h['learned']:+.3f} | **{h['delta']:+.3f}** | "
      f"{ci(h['ci95'])} (bootstrap {ci(h['boot95'])}) | {h['sign']['gained']} / {h['sign']['equal']} / {h['sign']['lost']} |")
hh = r["headToHead"]
print(f"| Head to head against the baseline | {hh['games']} | 0 | {hh['gd']:+.3f} | {hh['gd']:+.3f} | {ci(hh['ci95'])} | "
      f"{hh['gained']} / {hh['equal']} / {hh['lost']} (games won {hh['wins']}, drawn {hh['draws']}, lost {hh['losses']}) |")
if r.get("transfer"):
    t = r["transfer"]["gd"]
    print(f"| Transfer: 11v11 five-minute openings against the low block | {r['transfer']['games']} | {t['baseline']:+.3f} | {t['learned']:+.3f} | "
          f"{t['delta']:+.3f} | {ci(t['ci95'])} | {t['gained']} / {t['equal']} / {t['lost']} |")

print("\n| Measure per team-minute, pooled held-out | Baseline | Learned | Paired difference | 95% interval | Gained / equal / lost |")
print("| --- | ---: | ---: | ---: | --- | --- |")
for key, name in (("direct", "Direct receptions"), ("turnovers", "Turnovers"), ("shots", "Shots"), ("passes", "Passes"),
                  ("goals", "Goals"), ("conceded", "Goals conceded"), ("possession", "Possession share")):
    m = r["secondary"][key]
    print(f"| {name} | {m['baseline']:.3f} | {m['learned']:.3f} | {m['delta']:+.3f} | {ci(m['ci95'])} | {m['gained']} / {m['equal']} / {m['lost']} |")

print("\n| Arm | Contact bursts | Repeat strikes | Concentrated contacts | Furthest outside (m) |")
print("| --- | ---: | ---: | ---: | ---: |")
for arm, name in (("baseline", "Baseline"), ("candidate", "Learned")):
    f = r["flags"][arm]
    print(f"| {name} | {f['contactBursts']} | {f['repeatStrikes']} | {f['concentrated']} | {f['outside']} |")

print("\n| Candidate on selection openings | Goal difference | 95% interval | Gained / equal / lost | Direct | Turnovers | Ever defers |")
print("| --- | ---: | --- | --- | ---: | ---: | --- |")
for name, c in r["selection"]["candidates"].items():
    mark = " (frozen)" if name == r["selection"]["chosen"] else ""
    print(f"| {name}{mark} | {c['gd']:+.3f} | {ci(c['ci95'])} | {c['gained']} / {c['equal']} / {c['lost']} | {c['direct']:+.3f} | {c['turnovers']:+.3f} | "
          f"{'yes' if c['everDefers'] else 'no'} |")

print("\n| Stage | Games | Simulated minutes | Decisions |")
print("| --- | ---: | ---: | ---: |")
for row in r["simulations"]["byStage"]:
    print(f"| {row['stage']} | {row['games']:,} | {row['simulatedMinutes']:,} | {row['decisions']:,} |")
s = r["simulations"]
print(f"| **Total** | **{s['games']:,}** | **{s['simulatedMinutes']:,}** | **{s['decisions']:,}** |")
print("\nvalidation:", json.dumps({k: {"gd": v["gd"], "direct": v["direct"], "verdict": v["verdict"]} for k, v in r["validation"].items()}))
print("waits:", json.dumps(r["waits"]))
print("ladder:", json.dumps([(e["id"], e["step"], e["elo"], e["lo"], e["hi"], e["games"]) for e in json.loads((HERE / "ladder.json").read_text())["entries"]]))
print("reference:", json.dumps(json.loads((HERE / "ladder.json").read_text()).get("reference")))
for key in ("ceiling", "ceiling3s"):
    c = r.get(key)
    if c:
        moved = sum(v for k, v in c["choices"].items() if not k.endswith(":go"))
        print(f"{key}: gd {c['gd']['mean']:+.3f} ({c['gd']['ci95'][0]:+.3f} to {c['gd']['ci95'][1]:+.3f}), "
              f"{c['gd']['gained']} / {c['gd']['equal']} / {c['gd']['lost']}, turnovers {c['turnovers']['baseline']} to {c['turnovers']['oracle']}, "
              f"direct {c['direct']['baseline']} to {c['direct']['oracle']}, left go at {moved} of {sum(c['choices'].values())}, "
              f"longest wait {c['longestWaitLooks']} looks")
