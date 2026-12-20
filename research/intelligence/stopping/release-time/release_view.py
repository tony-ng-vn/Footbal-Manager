"""Build the offline timing explorer from the verified development trace."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
from experiments.report import document


def requests(data, digest):
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("The trace differs from the published pilot")
    rows = []
    strikes = 0
    for line in data.splitlines():
        opening = json.loads(line)
        for game in opening["games"]:
            # Several requests can point to the same strike. Equal times
            # in two different fixtures still belong to separate games.
            contacts = set()
            for row in game["rows"]:
                if hit := row["contact"]:
                    contacts.add((row["player"], hit["time"]))
                rows.append(dict(seed=opening["seed"], press=game["press"], **row))
            strikes += len(contacts)
    return rows, strikes


def render(folder):
    result = json.loads((HERE / "results/pilot.json").read_bytes())
    rows, strikes = requests((folder / "openings.jsonl").read_bytes(), result["trace"])
    hits = sum(bool(r["contact"]) for r in rows)
    misses = len(rows) - hits
    planted = sum(not r["contact"] and r["plant"] is not None for r in rows)
    body = f"""
<div class="intro">
  <div>
    <h1>When does the ball leave?</h1>
    <p>Across {len(rows)} swing requests, <strong>{hits} had a pass strike within a second.</strong>
    Overlapping requests shared some strikes, leaving {strikes} distinct strikes.</p>
  </div>
  <div class="decision">
    <strong>The starting point matters.</strong>
    <p>At the choice, the player's estimate beat a fixed 250 ms even though it usually fell short.
    At the swing request, 250 ms was closer on average under both pressing instructions.</p>
    <small>11 v 11 / Development only / One unfamiliar squad</small>
  </div>
</div>
<noscript>Enable JavaScript to inspect the requests in this offline report.</noscript>
<section aria-labelledby="comparison">
  <div class="filters">
    <h2 id="comparison">Compare two starting points</h2>
    <label>Initial press<select id="press"><option>0.64</option><option>0.86</option></select></label>
    <label>Group<select id="group">
      <option value="shortPressured">Short under pressure</option>
      <option value="longPressured">Long under pressure</option>
      <option value="short">All short</option>
      <option value="pressured">All under pressure</option>
      <option value="all">All distances and pressures</option>
    </select></label>
  </div>
  <p>Short means at most 13 m to the aim.
  A recent sighting of a nearby rival counts as pressure.</p>
  <div class="panel" aria-live="polite">
    <div id="coverage"></div>
    <div id="clocks"></div>
    <p>Each bar shows mean absolute error in milliseconds.
    Shorter is better.
    Each comparison uses the same strikes for both predictions.</p>
  </div>
  <p>Distance and pressure can change after the choice.
  We count choices using what the player saw then.
  For both timing comparisons we group strikes by what the player saw at the request.</p>
  <details>
    <summary>How much time passed before the swing?</summary>
    <div id="stages"></div>
    <p>These means include repeat requests.
    We time the approach from choice to request, then measure the wait for a plant or strike from the request.
    Only observed plants contribute to the plant delay.</p>
    <h3>Which strikes count toward the prediction errors?</h3>
    <p>Only an uninterrupted first request with an identifiable swing enters the error comparison.
    A preceding touch, simultaneous impulse, frame impact or whistle at contact can exclude a strike.
    The choice comparison also excludes interruptions on the way to the ball.</p>
    <p>The controller estimated preparation when choosing.
    We recalculated at the request for comparison only.
    Neither estimate changed the play.</p>
  </details>
</section>
<section aria-labelledby="inspect">
  <h2 id="inspect">Follow one request</h2>
  <p>Across all groups, {planted} of {misses} requests without a pass still reached an aligned plant.
  A plant marks the first motor step with support and alignment during the held request.
  The foot can lose that support later.</p>
  <div class="panel">
    <div class="filters">
      <label>Outcome<select id="outcome">
        <option value="any">Every request</option>
        <option value="late">Clean strike later than predicted</option>
        <option value="early">Clean strike earlier than predicted</option>
        <option value="held">No pass after a plant</option>
        <option value="none">No plant and no pass</option>
      </select></label>
      <div class="steps">
        <button id="back" type="button">Previous</button>
        <output id="position"></output>
        <button id="next" type="button">Next</button>
      </div>
    </div>
    <input id="seek" type="range" aria-label="Request number" min="1" value="1">
    <div aria-live="polite">
      <h3 id="example"></h3>
      <p id="context"></p>
      <div id="timeline"></div>
      <p id="outcomeText"></p>
      <p id="power"></p>
    </div>
  </div>
  <p>Each bar in this example starts at the choice.
  The early and late filters use the original choice estimate.
  The second prediction adds the time already spent approaching.
  A missing event has no measured delay.
  A pass strike alone tells us nothing about who received it.</p>
</section>
<footer>Engine 356cf8e / Observer 4eeb573 / Seeds {result['seeds'][0]} to {result['seeds'][-1]} /
{result['games']} fixtures across eight openings / One low-priority CPU worker</footer>"""
    payload = json.dumps([result["press"], rows], allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    script = f"const [presses, rows] = {payload};\n" + (HERE / "view.js").read_text(encoding="utf-8")
    page = document("Release time", body, (HERE / "view.css").read_text(encoding="utf-8"), script)
    return page.replace("<span>Experiment 002</span>", "<span>Pass timing</span>", 1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    folder = parser.parse_args().folder
    (folder / "report.html").write_text(render(folder), encoding="utf-8")
