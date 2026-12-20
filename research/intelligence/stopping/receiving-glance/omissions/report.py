"""Display the two verified live paths for a selected observation loss."""
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[3]))
from experiments.report import document, table

groups = {"earlier": "Seen sooner", "exclusive": "Early only", "both": "Both groups"}


def results(data):
    comparisons, openings = [], []
    for level in data["press"]:
        press = level["pressure"]
        for key, label in groups.items():
            count = level[key]
            relevant = count["relevant"]
            request, strike = relevant["request"], relevant["strike"]
            comparisons.append([press, label, relevant["opportunities"], count["withheld"],
                                count["differentKick"], request["both"], strike["both"],
                                relevant["changedTarget"], relevant["direct"]["both"]])
            for opening in level["openings"]:
                group = opening[key]
                timing = group["relevant"]
                openings.append([opening["seed"], press, label, timing["opportunities"],
                                 group["differentMovement"], timing["requestEarlier"], timing["requestLater"],
                                 timing["strike"]["gained"], timing["strike"]["lost"]])
    return table("Approaches containing the selected rivals", [
        "Press", "Rivals", "Approaches", "Withheld updates", "Changed first kick", "Both requested",
        "Both struck", "Different target", "Both received"
    ], comparisons) + """
    <p>Count each approach once within a row.
    The groups can overlap.
    A first kick choice can differ in time, action, teammate, aim or requested swing.
    Both received counts direct receptions within two seconds of a pass strike.</p>
    <details><summary>Compare all eight openings</summary>""" + table("With all observations available", [
        "Seed", "Press", "Rivals", "Approaches", "Movement changed", "Earlier request", "Later request",
        "Extra strike", "Lost strike"
    ], openings) + "</details>"


def report(folder):
    raw = (folder / "removals.json").read_bytes()
    saved = json.loads(HERE.joinpath("results.json").read_bytes())
    if json.loads((folder / "omissions.json").read_bytes()) != saved:
        raise ValueError("The summary differs from the published comparison")
    if hashlib.sha256(raw).hexdigest() != saved["digest"]:
        raise ValueError("The removed observations differ from the published comparison")
    rows = json.loads(raw)
    for case in rows:
        for arm in [case["control"], *case["trials"].values()]:
            arm["observed"].pop("evidence")
    sooner = saved["earlier"]
    timings = sooner["relevant"]
    body = f"""
    <section class="intro">
      <div>
        <h1>Did seeing a rival sooner help?</h1>
        <p>In {timings["opportunities"]} approaches the receiver saw the same rival sooner.
        Withholding those {sooner["withheld"]} early updates left all {timings["request"]["both"]} pass requests and {timings["strike"]["both"]} strikes at the same times.</p>
      </div>
      <div class="decision">
        <strong>One rival changed the pass</strong>
        <p>Seeing Home 10 during the glance led Away 6 to pass to Away 10.
        Without those sightings he carried first and passed to Away 11.</p>
        <small>Neither pass led to a direct reception.
        Only one of {saved["cases"]} approaches did.</small>
      </div>
    </section>
    <p class="key"><b>Seen sooner</b> means both paths saw a hidden rival and the early glance saw them first.
    <b>Early only</b> means only the early glance revealed that rival in the comparison window.
    Both replays below keep the early glance.</p>"""
    body += HERE.joinpath("panel.html").read_text(encoding="utf-8")
    body += '<section id="groups" class="panel">' + results(saved) + "</section>"
    body += """
    <footer>One unfamiliar squad / Eight development openings / Press 0.64 and 0.86 / Both sides</footer>"""
    payload = json.dumps(rows, allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    paths = HERE.joinpath("paths.js").read_text(encoding="utf-8")
    script = "const cases = " + payload + "\n" + paths + "\n" + HERE.joinpath("view.js").read_text(encoding="utf-8")
    css = (HERE.parent / "view.css").read_text(encoding="utf-8") + HERE.joinpath("view.css").read_text(encoding="utf-8")
    page = document("Withholding observations", body, css, script)
    return page.replace("<span>Experiment 002</span>", "<span>Pass timing</span>", 1)


if __name__ == "__main__":
    output = Path(sys.argv[1])
    page = report(output)
    with (output / "report.html").open("x", encoding="utf-8") as dest:
        dest.write(page)
