"""Join the verified paths to the pilot's fixed-movement snapshots."""
import hashlib
import json
from pathlib import Path

from experiments.report import table


def attach(folder, rows, pilot, next_control):
    reference = json.loads(Path(__file__).with_name("results.json").read_bytes())
    data = (folder / "approaches.json").read_bytes()
    if json.loads((folder / "delay.json").read_bytes()) != reference or reference["trace"] != pilot["trace"]:
        raise ValueError("The timing summary does not match the archived study")
    if hashlib.sha256(data).hexdigest() != reference["digest"]:
        raise ValueError("The comparison paths changed")

    def result(item, key):
        observed = item[key]["observed"]
        observed["control"] = next_control(item, observed)
        observed.pop("evidence")
        return observed

    for row, item in zip(rows, json.loads(data), strict=True):
        if item["team"] != row["self"]["team"] or any(item[k] != row[k] for k in ("seed", "press", "player", "tick")):
            raise ValueError("The waiting receiver does not match the pilot")
        if row["parent"] != result(item, "parent") or row["glance"] != result(item, "full"):
            raise ValueError("An original outcome changed")
        row["usual"] = row["parent"]
        row["parent"] = result(item, "restricted")
        row["access"] = {}
        for side, key in (("parent", "restricted"), ("glance", "full")):
            path = item[key]
            row["access"][side] = {k: path[k] for k in ("offers", "look", "split", "arm")}

    looks, passes = [], []
    later = at_boundary = 0
    for group in reference["press"]:
        level = group["pressure"]
        original = pilot["press"][str(level)]
        # Waiting keeps the ordinary view through observation five. Retain
        # the fixed-path snapshots, but use the new pair for live outcomes.
        timed = group["againstRestricted"]
        original["all"] = timed
        original["support"]["paired"] = group["pairedOpenings"]
        later += group["restricted"]["asked"]
        at_boundary += group["restricted"]["eligibleAt250"]
        for key, label in (("restricted", "Wait"), ("full", "Early")):
            counts = group[key]
            looks.append([level, label, group["cases"], counts["asked"], counts["turn"],
                          counts["rivals"], counts["mates"], counts["rivalsByChoice"]])
        same = timed["sameTarget"]
        passes.append([level, timed["strike"]["both"], same["cases"], timed["changedTarget"],
                       timed["unknownTarget"], same["requestEarlier"], same["requestLater"]])

    totals = table("From requesting a glance to seeing different players", [
        "Press", "Access", "Cases", "Asked", "Gaze changed", "Rivals", "Teammates", "Rivals by choice"
    ], looks) + """
    <p>Each cell counts situations.
    Gaze and fresh sightings are compared with the usual player until the first different movement command.
    Rivals by choice means a different set of fresh rivals by the first new kick choice.
    A request can arrive too late to affect what the player sees.</p>""" + table(
        "Passes struck on both paths", [
            "Press", "Pairs", "Same target", "Changed target", "Unknown", "Earlier request", "Later request"
        ], passes) + """
    <p>Targets are the intended teammates at contact.
    The last two columns compare the first pass request in pairs with the same target.
    Neither a swing request nor an intended target establishes a reception.</p>"""
    same = [g["againstRestricted"]["sameTarget"] for g in reference["press"]]
    total = sum(g["cases"] for g in same)
    tied = sum(g["cases"] - g["requestEarlier"] - g["requestLater"] for g in same)
    headline = f"With the same target, the first pass request came at the same time in {tied} of {total} pairs"
    summary = f"After waiting, {at_boundary} receivers asked to look at 250 ms and {len(rows) - later} made no later request."
    return totals, headline, summary
