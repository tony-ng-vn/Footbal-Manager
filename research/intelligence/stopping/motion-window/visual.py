"""Render after scoring. Example positions come exclusively from development."""
import argparse
import json
import shutil
import subprocess
import sys
from html import escape
from pathlib import Path
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
from experiments.report import document, table

METHODS = dict(late="50 ms", early="200 ms", combined="Both", still="Still")


def examples():
    from study import OUTPUT, archive
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT) as temp:
        target = archive(temp).with_name("examples.ts")
        shutil.copyfile(HERE / "examples.ts", target)
        data = subprocess.check_output(["node", "--single-threaded", target], timeout=450)
        if not json.loads(data):
            raise ValueError("No development example")
        (OUTPUT / "examples.json").write_bytes(data)


def cm(x, sign=False):
    return "Unavailable" if x is None else (f"{100*x:+.2f}" if sign else f"{100*x:.2f}")


def bounds(values):
    return "Unresolved" if not values else f"{cm(values[0], True)} to {cm(values[1], True)}"


def errors(label, data):
    return table(label, ["Estimate", "All", "Capped at 4 m", "Within 4 m now"],
                 [[title, *(cm(values[method]) if values else "Unavailable"
                            for values in (data["errors"][s] for s in ("all", "capped", "near")))]
                  for method, title in METHODS.items()])


def panel(level, data):
    contrasts = []
    for key in ("early", "combined"):
        x = data["contrasts"][key]
        contrasts.append([METHODS[key], cm(x["mean"], True), bounds(x["interval"]), bounds(x["bootstrap"])])
    return f"""<details>
      <summary><strong>Press {level}</strong>
        <span>{data['scored']:,} scored forecasts from {data['supported']:,} openings</span></summary>
      <div class="more">
        {errors("Mean absolute error in centimetres", data)}
        <p>The cap limits both gaps to 4 m.
        The last column covers {data['near']:,} lanes with a paired rival within 4 m at the request.</p>
        {table("Change in error against 50 ms, in centimetres",
               ["Estimate", "Change", "98.75% interval", "98.75% bootstrap"], contrasts)}
        <p>Negative means a closer forecast.
        Both intervals must favour the same estimate against both instructions to call an improvement.</p>
        {table("What would the small-sided scorer do?",
               ["Estimate", "Waits", "Different starts", "Openings changed"],
               [[title, f"{data['delays'][k]:,}", f"{data['changedStarts'].get(k, 0):,}",
                 f"{data['changedOpenings'].get(k, 0):,}"] for k, title in METHODS.items()])}
        <p>Start changes compare each estimate with 50 ms, across all {data['requests']:,} requests.
        {data['overThree']:,} requests had more than three rival tracks and {data['long']:,} aimed beyond 13 m.</p>
        <p>{data['requests'] - data['paired']:,} requests lacked a matched rival and {data['interrupted']:,}
        forecasts were interrupted before measurement.
        These still count towards timing.</p>
      </div>
    </details>"""


def bars(press):
    values = [v for p in press.values() for v in (p["errors"]["all"] or {}).values()]
    ceiling = max(values, default=0) or 1
    panels = []
    for level, data in press.items():
        if data["errors"]["all"] is None:
            panels.append(f'<div><strong>Press {level}</strong><p>No uninterrupted forecasts.</p></div>')
            continue
        items = []
        for name, label in METHODS.items():
            value = data["errors"]["all"][name]
            items.append(f'<div class="bar {name}"><span>{label}</span><span aria-hidden="true">'
                         f'<i style="width:{100*value/ceiling:.4f}%"></i></span><b>{cm(value)}</b></div>')
        panels.append(f'<div><strong>Press {level}</strong>{"".join(items)}</div>')
    return '<div class="panel bars">' + "".join(panels) + "</div>"


def inspect(plays):
    options = []
    for index, item in enumerate(plays):
        label = f"Play {index+1} / Press {item['press']} / {item['at']:.2f} s"
        options.append(f'<option value="{index}">{escape(label)}</option>')
    buttons = "".join(f'<button type="button" data-key="{key}" aria-pressed="false">{name}</button>'
                      for key, name in METHODS.items())
    return f"""<section class="examples">
      <h2>Where will the defender be?</h2>
      <p>Choose a development play, then change the estimate.
      The same request and the same measured positions are used throughout.</p>
      <div class="panel inspect">
        <div class="controls"><label for="play">Example</label><select id="play">{"".join(options)}</select>
        <span id="situation"></span></div>
        <div class="plot">
          <figure>
            <svg id="diagram" role="img" viewBox="0 0 600 354" aria-labelledby="description"></svg>
            <figcaption id="description"></figcaption>
          </figure>
          <div class="choices">
            <strong>Motion estimate</strong>
            <div class="buttons">{buttons}</div>
            <p id="basis"></p>
            <div class="numbers" aria-live="polite">
              <div>Predicted gap<b id="predicted"></b></div>
              <div>Measured gap<b id="measured"></b></div>
              <div>Absolute error<b id="error"></b></div>
              <div>Proposed start<b id="action"></b></div>
            </div>
            <label><input type="checkbox" id="truth" checked> Show the measured position</label>
          </div>
        </div>
        <p id="context"></p>
        <p>Each example began with a paired rival within 4 m of the lane.
        The zoom follows the closest rival and the arrow points towards the original aim.</p>
      </div>
    </section>"""


def render(data, plays, label):
    p = data["press"]
    n = sum(q["requests"] for q in p.values())
    scored = sum(q["scored"] for q in p.values())
    different = sum(q["changedStarts"]["combined"] for q in p.values())
    word = {"better": "reduced the error", "worse": "increased the error",
            "unresolved": "gave no clear change across the two instructions"}
    explanation = f"""<section class="intro">
      <div>
        <h1>Reading the passing lane</h1>
        <p>Can a passer use an earlier sighting to predict the space a defender will leave?
        We checked <strong>{scored:,} forecasts</strong> against the positions measured 250 ms later in the simulation.</p>
      </div>
      <div class="decision">
        <p>Using <strong>both earlier sightings</strong> {word[data['verdict']['combined']]}.
        Replacing the recent sighting with a 200 ms average {word[data['verdict']['early']]}.</p>
        <p>Using both changed <strong>{different:,} of {n:,}</strong> proposed starts.
        The teams played on with their original decisions.
        This test cannot tell us whether a different start would complete a pass.</p>
      </div>
    </section>
    <section>
      <h2>Average gap error in centimetres</h2>
      <p>Shorter bars mean a more accurate gap.
      Each represents the average absolute difference between the forecast and the measured distance to the lane.</p>
      {bars(p)}
      <p>50 ms and 200 ms use the latest position and one earlier point.
      Combining the sightings uses all three points to estimate acceleration.
      Still keeps each paired rival in place.</p>
    </section>
    {inspect(plays)}
    <section>
      <h2>What varied between matches?</h2>
      <p>The opposing squad started with two different pressing instructions.
      Each of {data['openings']:,} openings included both settings and both side assignments.
      The same players, coaches and physical constraints applied to each forecast within a match.</p>
      <div class="panel counts">{''.join(panel(k, v) for k, v in p.items())}</div>
      <p>Each rival had to be visible to the passer at all three times.
      We measured the nearest of those same rivals 250 ms later, including anyone then out of sight.
      The original segment stays fixed even if the ball goes elsewhere.</p>
      <p>The two uncertainty calculations group the four matches by seed.
      The second resamples whole openings 4,000 times.
      Four comparisons share a 5% error allowance.</p>
      <p>The examples are selected for illustration.
      For each press setting they include the first decrease and first increase in error
      from combining both earlier sightings compared with using 50 ms alone.</p>
    </section>
    <footer>11v11 research / Source 8667a19 / Seeds {data['first']}-{data['first']+data['openings']-1}
    / Examples use separate development openings</footer>"""
    payload = json.dumps(plays, separators=(",", ":"), allow_nan=False).replace("<", "\\u003c")
    script = "const plays = " + payload + "\n" + (HERE / "view.js").read_text()
    return document(label, explanation, (HERE / "view.css").read_text(), script).replace(
        "<span>Experiment 002</span>", "<span>Pass timing</span>", 1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--summary", type=Path, default=HERE / "results/summary.json")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--label", default="11v11 / Motion at release")
    parser.add_argument("--examples", type=Path)
    args = parser.parse_args()
    path = args.examples
    if path is None:
        examples()
        from study import OUTPUT
        path = OUTPUT / "examples.json"
    args.out.write_text(render(json.loads(args.summary.read_bytes()), json.loads(path.read_bytes()), args.label))
    print(args.out)
