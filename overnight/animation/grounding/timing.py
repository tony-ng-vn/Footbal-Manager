"""Make a compact time and clearance ledger from the frozen reports."""
import csv, json, os
from pathlib import Path
G = Path(os.environ["G"])
def load(name):
    return json.loads((G / (name + ".json")).read_text())
def f(v):
    return format(v, ".9f")
def mm(v):
    return format(v, ".6f")
def observed(row):
    return [(g,h) for g,h in zip(row["surfaces"], row["low"], strict=True)]
def time_rows():
    for opening in load("instants"):
        seen = set()
        for row in opening["rows"]:
            # Near-identical tick and event time must not double count an impulse.
            key = f(row["seconds"])
            if key in seen:
                continue
            seen.add(key)
            (a,h), (b,k) = observed(row)
            assert max(abs(x-y) for x,y in zip(a+h,b+k,strict=True)) < .00001
            assert row["kick"][0] == row["kick"][1]
            yield [opening["seed"],opening["id"],key,f(row["tick"]),",".join(row["event"]) or "-",
                int(row["impulse"]),*map(f,row["ball"].values()),*map(mm,a+b+h+k),f(row["kick"][1])]
def table(name,header,rows):
    with (G / name).open("w", newline="") as file:
        writer = csv.writer(file,lineterminator="\n")
        writer.writerow(header.split())
        for row in rows:
            assert len(header.split()) == len(row)
            writer.writerow(row)
rows=list(time_rows())
assert [r[4] for r in rows if r[5]] == ["touch","strike","touch"]
table("timing.csv","seed actor seconds tick event impulse ball_x_m ball_y_m ball_z_m stock_left_gap_mm stock_right_gap_mm candidate_left_gap_mm candidate_right_gap_mm stock_left_height_mm stock_right_height_mm candidate_left_height_mm candidate_right_height_mm kick_weight",rows)
screen=load("r3-screen")
hits=[]
for r in screen:
    before = r['tail'][:-1]
    assert all(row['kick']==0 and min(row['gap'])>1 for row in before)
    for h in r["allImpacts"]:
        assert h["side"] in (0,1)
        hits.append([r["report"]["seed"],h["id"],f(h["time"]),h["decision"],h["kind"],["L","R"][h["side"]],
            *map(mm,h["gap"]+h["otherMm"]),f(h["extra"])])
assert len(hits)==68
table("impacts.csv","seed actor seconds decision kind display_foot stock_gap_mm candidate_gap_mm stock_other_mm candidate_other_mm change_in_absolute_error_mm",hits)
print("Worst absolute candidate gap in mm",max(hits,key=lambda h:abs(float(h[7]))))
print("Other boot within 1 mm at the same instant",sum(float(h[9])<=1 for h in hits))
for entry in load("r4-dev")+load("r4-holdout"):
    report=entry["report"]
    assert report["digests"][0]==report["digests"][1]
    assert report["stanceChecks"]==report["ticks"]*22
    windows=entry["results"]
    print(report["seed"],report["direction"],report["teams"],report["events"],len(windows),
          "minimum shoe Y in mm", [min(w["minHeightMm"][i] for w in windows) for i in [0,1]])
print("Max drift in mm over stock-low runs in 11 development windows", [max(r["ground"][i]["fixedRunMm"][1] for d in load("r4-dev") for r in d["results"]) for i in range(3)])
