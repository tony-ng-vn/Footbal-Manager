"""Inspect the pass lane with all eleven opponents available only to the scorer."""
import argparse
import hashlib
import json
from pathlib import Path

from report import HERE, explorer, table, verified

sources = {
    "paired": "The nearest opponent was seen at all three times.",
    "visible": "The nearest opponent was visible at the request but lacked an earlier observation.",
    "remembered": "The nearest opponent was out of sight but still in memory.",
    "missing": "The nearest opponent was missing from the passer's memory.",
    "tie": "More than one opponent was equally close.",
}
groups = {"memory": "Full memory", "visible": "Visible now", "paired": "Three sightings"}


def merge(rows, strikes):
    scored = [r for r in rows if r["score"]]
    for row, event in zip(scored, strikes, strict=True):
        if any(row[k] != event[k] for k in ("seed", "team", "press", "player", "tick", "revised", "metres")):
            raise ValueError("Strike does not match the original request")
        old = row["score"]["estimate"]["points"]
        row["score"] = {"actual": event["truth"], "source": event["source"]}
        status = sources[event["source"]]
        if event["source"] == "remembered":
            rival = next(p for p in event["extras"] if p["id"] == event["nearest"][0])
            status += f" The last sighting was {1000 * rival['age']:.0f} ms before the request."
        for group in groups:
            extras = [p for p in event["extras"] if group == "memory" or (group == "visible" and p["age"] == 0)]
            added = [dict(id=p["id"], **p["projected"]) for p in extras]
            points = {key: old[key] + added for key in ("late", "combined")}
            context = f"Projected {len(points['late'])} of 11 opponents. " + status
            row["score"][group] = dict(event[group], points=points, context=context)


def comparisons(result):
    rows, visibility, openings = [], [], []
    for p in result["pressures"]:
        counted = p["all"]["nearest"]
        visibility.append([p["press"], *(counted[key] for key in sources)])
        for group, name in groups.items():
            data = p["all"][group]
            rows.append([f"{p['press']} / {name}", p["all"]["strikes"], f"{data['recent']:.2f}",
                         f"{data['combined']:.2f}", f"{data['smaller']} / {data['tied']} / {data['larger']}"])
    for pair in zip(*(p["all"]["byOpening"] for p in result["pressures"]), strict=True):
        openings.append([pair[0]["seed"], *(f"{item['memory']['change']:+.2f} ({item['strikes']})" for item in pair),
                         *(f"{item['without']:+.2f}" for item in pair)])
    return (table("Mean absolute error at contact in cm",
                  ["Initial press and information", "Strikes", "Recent", "Both", "Better / tied / worse"], rows)
            + table("What did the passer know about the closest opponent?",
                    ["Initial press", "Three sightings", "Visible only", "Remembered only", "Missing", "Tied"], visibility)
            + "<details><summary>How much did each opening matter?</summary>"
            + table("Change in error using full memory, with strike counts in parentheses",
                    ["Opening", "0.64", "0.86", "0.64 without it", "0.86 without it"], openings)
            + "<p>Negative changes mean smaller errors with both readings."
              " The last columns exclude that opening and retain every other strike at that press.</p></details>")


def render(folder):
    original, rows = verified(folder)
    result = json.loads((HERE / "coverage.json").read_bytes())
    raw = (folder / "opponents.json").read_bytes()
    if result != json.loads((folder / "coverage.json").read_bytes()) or result["lanes"] != original["digest"]:
        raise ValueError("Coverage does not match the published study")
    if hashlib.sha256(raw).hexdigest() != result["opponents"]:
        raise ValueError("Opponent data differ from the published study")
    merge(rows, json.loads(raw))
    total = result["all"]
    main = total["memory"]
    body = f"""
<div class="intro">
  <div>
    <h1>Was a closer defender out of sight?</h1>
    <p>We scored the same {total['strikes']} strikes against all eleven opponents.
    On {total['nearest']['paired']} of those plays the passer saw the nearest opponent at all three times.</p>
  </div>
  <div class="decision">
    <strong>{main['recent']:.2f} cm with the recent look, {main['combined']:.2f} cm with both.</strong>
    <p>Using the passer's full memory, the earlier observation helped on {main['smaller']} plays,
    tied on {main['tied']} and hurt on {main['larger']}.
    Removing opening 78600002 reverses the average gain under both presses.</p>
    <small>11 v 11 / One unfamiliar squad / Eight development openings</small>
  </div>
</div>
<section>
  <h2>Which opponents could the passer track?</h2>
  <p>Three sightings means the passer saw the same opponent 200 ms before the request, 50 ms before it and at the request.
  Visible now adds any other opponents in sight.
  Full memory adds those still remembered.
  Only the players with three sightings get a second estimate of movement.
  Filter for missed sightings below to inspect those plays.</p>
  {comparisons(result)}
  <p>Each forecast uses the estimated preparation time.
  We scored the gap at the actual strike, keeping the original line from the ball to the aim.
  No forecast changed the pass or its timing.
  We excluded 176 requests without a qualifying strike and 18 that did not meet the uninterrupted first-request rule.</p>
</section>
"""
    menu = """<label>Include in forecast<select id="clock">
      <option value="memory">Full memory</option><option value="visible">Visible now</option>
      <option value="paired">Three sightings</option></select></label>"""
    extra = '<option value="unpaired">Closest had missed sightings</option>'
    return explorer("All opponents", body, rows, original["seeds"], "21151ff", menu, "view", extra)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    folder = parser.parse_args().folder
    (folder / "report.html").write_text(render(folder), encoding="utf-8")
