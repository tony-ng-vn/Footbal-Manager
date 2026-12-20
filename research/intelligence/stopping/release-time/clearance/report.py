"""Build a self-contained explorer from the verified pass and strike records."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[3]))
from experiments.report import document, table


def overview(result):
    rows = []
    for press in result["pressures"]:
        for key, label in [("estimated", "Estimated preparation"), ("fixed", "250 ms"), ("hindsight", "Known strike time")]:
            group = press["all"]
            e = group[key]
            rows.append((f"{press['press']} / {label}", group["scored"],
                         *(f"{e[k]:.2f}" for k in ("recent", "combined", "older", "still")),
                         f"{e['smaller']} / {e['tied']} / {e['larger']}"))
    return table("Mean absolute error in cm at the recorded strike",
                 ["Press and clock", "Strikes", "Recent", "Both", "Older", "Still", "Better / tied / worse"], rows)


def splits(result):
    rows = []
    openings = []
    for p in result["pressures"]:
        for group, name in [("pressured", "Pressure"), ("shortPressured", "Short under pressure"),
                            ("near", "Within 4 m"), ("uninterrupted", "Uninterrupted from choice")]:
            g = p[group]
            a = g["estimated"]
            rows.append((f"{p['press']} / {name}", g["scored"], g["seeds"], f"{a['recent']:.2f}",
                         f"{a['combined']:.2f}", f"{a['smaller']} / {a['tied']} / {a['larger']}"))
    for pair in zip(*(p["openings"] for p in result["pressures"]), strict=True):
        openings.append((pair[0]["seed"], *(f"{g['estimated']['change']:+.2f} ({g['scored']})" for g in pair)))
    return (table("Estimated preparation time, absolute error in cm",
                  ["Press and group", "Strikes", "Openings", "Recent", "Both", "Better / tied / worse"], rows)
            + table("Change in error by opening, with strike counts in parentheses",
                    ["Opening", "0.64 press", "0.86 press"], openings))


def verified(folder):
    result = json.loads((HERE / "results.json").read_bytes())
    data = (folder / "lanes.json").read_bytes()
    if result != json.loads((folder / "clearance.json").read_bytes()):
        raise ValueError("The summary differs from the published replay")
    if hashlib.sha256(data).hexdigest() != result["digest"]:
        raise ValueError("The requests differ from the published replay")
    return result, json.loads(data)


def render(folder):
    result, rows = verified(folder)
    total = result["all"]
    main = total["estimated"]
    body = f"""
<div class="intro">
  <div>
    <h1>How open was the pass at contact?</h1>
    <p>The passer saw a defender move over 50 ms.
    Would another look 200 ms before the request help predict the gap when the ball left the boot?</p>
  </div>
  <div class="decision">
    <strong>{main['recent']:.2f} cm with the recent look, {main['combined']:.2f} cm with both.</strong>
    <p>These are average errors on {total['scored']} strikes using the player's estimated preparation time.
    Adding the older observation helped on {main["smaller"]} plays and hurt on {main["larger"]}.</p>
    <small>11 v 11 / One unfamiliar squad / Eight development openings</small>
  </div>
</div>
<section>
  <h2>Compare the clocks</h2>
  <p>We froze the line from the ball to the aim when the player asked to pass.
  We predicted the smallest gap to that line among opponents seen at all three times.</p>
  {overview(result)}
  <p>Better means that adding the older observation reduced the error.
  Older uses only the 200 ms average and Still assumes no movement.
  The 250 ms prediction is still scored at impact.
  Known strike time uses hindsight to isolate movement error.
  None of these calculations affected the player.</p>
  <details>
    <summary>Did every opening improve?</summary>
    <p>Negative changes mean less error with both looks.
    The average fell in seven of eight openings at each press.
    For short passes under pressure it fell in just three at 0.64 and six at 0.86.
    Leaving out opening 78600002 erases the average gain for short passes under pressure at 0.64.</p>
    {splits(result)}
    <p>A short pass aims at most 13 m away.
    Pressure counts a nearby, recently seen rival.
    Within 4 m refers to the nearest tracked opponent's distance to the lane at the request.
    The groups overlap.</p>
  </details>
  <details>
    <summary>Which requests counted?</summary>
    <p>Of {len(rows)} requests, {total['noStrike']} had no qualifying strike within a second.
    Another {total['excludedStrike']} had a strike outside the uninterrupted first requests.
    We excluded {total['noPair']} more because the passer lacked comparable sightings.
    We assigned no error to any excluded request.</p>
    <p>We kept the same opponents through contact, even if the passer lost sight of them.
    Another opponent outside this set may have been closer.
    These errors cannot tell us if a pass arrived or whether it should have started sooner.</p>
  </details>
</section>
"""
    menu = """<label>Project for<select id="clock"><option value="estimate">Estimated preparation</option>
    <option value="fixed">250 ms</option><option value="hindsight">Time to strike (hindsight)</option></select></label>"""
    return explorer("At the strike", body, rows, result["seeds"], "ccdc482", menu, "clock")


def explorer(title, body, rows, seeds, observer, menu, dimension, extra=""):
    body += f"""<noscript>Turn on JavaScript to inspect individual passes in this offline report.</noscript>
<section>
  <div class="filters">
    <h2>Follow the nearest defender</h2>
    <label>Initial press<select id="press"><option>0.64</option><option>0.86</option></select></label>
    {menu}
  </div>
  <div class="panel">
    <div class="filters">
      <label>Requests<select id="subset"><option value="scored">All scored strikes</option>{extra}
        <option value="better">Both closer</option><option value="worse">Recent closer</option>
        <option value="excluded">Excluded requests</option><option value="all">All requests</option>
      </select></label>
      <div class="steps">
        <button id="back" type="button">Previous</button>
        <output id="position"></output>
        <button id="next" type="button">Next</button>
      </div>
    </div>
    <div class="examples">
      <button type="button" id="gain">Largest gain</button>
      <button type="button" id="loss">Largest setback</button>
      <small>Jump to an extreme for this press and {dimension}.</small>
    </div>
    <input id="seek" type="range" aria-label="Request number" min="1" value="1">
    <div aria-live="polite">
      <h3 id="request"></h3>
      <p id="when"></p>
      <p id="excluded"></p>
      <div id="detail">
        <figure>
          <svg viewBox="0 0 560 308" id="pitch" role="img" aria-labelledby="description"></svg>
          <figcaption id="description"></figcaption>
        </figure>
        <div>
          <h3>Distance to the intended pass</h3>
          <div id="gaps"></div>
          <p id="effect"></p>
          <p id="rivals"></p>
        </div>
      </div>
    </div>
  </div>
  <p>The white line runs from the ball to the aim.
  Each mark shows the nearest opponent for one estimate, or at the strike.
  The closest point can lie at either end of the pass.
  The diagram keeps the same scale in both directions.</p>
</section>
<footer>Engine 356cf8e / Observer {observer} / Seeds {seeds[0]} to {seeds[-1]} /
32 one-minute fixtures / One low-priority CPU worker</footer>"""
    compact = json.dumps(rows, allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    script = f"const rows = {compact};\n" + (HERE / "view.js").read_text(encoding="utf-8")
    css = "\n".join((root / "view.css").read_text(encoding="utf-8") for root in (HERE.parent, HERE))
    page = document(title, body, css, script)
    return page.replace("<span>Experiment 002</span>", "<span>Pass timing</span>", 1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    folder = parser.parse_args().folder
    (folder / "report.html").write_text(render(folder), encoding="utf-8")
