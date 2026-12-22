"""Merge the per-seed outputs of trace.ts into one log, the shape of logs/trace.json.

trace.ts with several seeds gives the same totals in one process. Running one process
per opening traces two at once. Counts add up, utilities are averaged over the choices
they were measured on.

  python merge_trace.py logs/trace-final.json trace-100000000.json trace-100000001.json trace-100000002.json
"""
import json
import sys
out_path, paths = sys.argv[1], sys.argv[2:]
docs = [json.load(open(p)) for p in paths]
merged = {k: v for k, v in docs[0].items() if k not in ("seeds", "teams")}
merged["seeds"] = sorted(s for d in docs for s in d["seeds"])
merged["home"], merged["away"] = docs[0]["teams"][0]["team"], docs[0]["teams"][1]["team"]
teams = []
for t in range(len(docs[0]["teams"])):
    parts = [d["teams"][t] for d in docs]
    m = {"team": parts[0]["team"]}
    for k, v in parts[0].items():
        if k in ("team", "byRange", "ends", "replayAgreement"):
            continue
        if isinstance(v, (int, float)):
            m[k] = sum(p[k] for p in parts)
    m["ends"] = {k: sum(p["ends"][k] for p in parts) for k in parts[0]["ends"]}
    n = sum(p["choicesWithin35m"] for p in parts)
    m["replayAgreement"] = round(sum(p["replayAgreement"] * p["choicesWithin35m"] for p in parts) / n, 3) if n else 0
    rows = []
    for i, r0 in enumerate(parts[0]["byRange"]):
        rs = [p["byRange"][i] for p in parts]
        row = {"range": r0["range"], "choices": sum(r["choices"] for r in rs), "shotConsidered": sum(r["shotConsidered"] for r in rs),
               "chose": {k: sum(r["chose"][k] for r in rs) for k in r0["chose"]}}
        if "shotWithin1" in r0:
            row["shotWithin1"] = sum(r["shotWithin1"] for r in rs)
        for k in ("shotBenefit", "shotPrep", "shotRisk", "shotUtility"):
            w = sum(r["shotConsidered"] for r in rs)
            row[k] = round(sum(r[k] * r["shotConsidered"] for r in rs) / w, 2) if w else 0.0
        w = sum(r["choices"] for r in rs)
        row["chosenUtility"] = round(sum(r["chosenUtility"] * r["choices"] for r in rs) / w, 2) if w else 0.0
        rows.append(row)
    m["byRange"] = rows
    teams.append(m)
merged["teams"] = teams
open(out_path, "w").write(json.dumps(merged, indent=1) + "\n")
for t in teams:
    print(t["team"], {k: t[k] for k in ("shots", "goals", "spells", "reachedFinalThird", "reachedWithin25m", "reachedWithin16m", "choicesWithin35m")}, t["ends"])
