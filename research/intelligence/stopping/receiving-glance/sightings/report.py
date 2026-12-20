"""Join private sighting records to the verified delay comparison."""
import hashlib
import json
from pathlib import Path

from experiments.report import table


def attach_sightings(folder, rows, pilot):
    reference = json.loads(Path(__file__).with_name("results.json").read_bytes())
    data = (folder / "sightings.json").read_bytes()
    if json.loads((folder / "identities.json").read_bytes()) != reference or pilot["trace"] != reference["trace"]:
        raise ValueError("The sighting summary does not match the archived study")
    if hashlib.sha256((folder / "approaches.json").read_bytes()).hexdigest() != reference["approaches"]:
        raise ValueError("The original receiving paths changed")
    if hashlib.sha256(data).hexdigest() != reference["digest"]:
        raise ValueError("The private sighting records changed")
    for row, item in zip(rows, json.loads(data), strict=True):
        if item["team"] != row["self"]["team"] or any(item[k] != row[k] for k in ("seed", "press", "player", "tick")):
            raise ValueError("The observer does not match this situation")
        for key, side in (("parent", "restricted"), ("glance", "full")):
            if any(row[key][name] != item[side][name] for name in ("request", "strike", "direct")):
                raise ValueError("The pass outcome does not match the observation")
        row["sightings"] = {k: item[k] for k in ("window", "tracks", "choices")}

    times, effects, groups = [], [], []
    earlier = affected = later = unchanged = 0
    for sample in reference["press"]:
        level = sample["pressure"]
        count = sample["rivals"]
        track = count["tracks"]
        earlier += track["earlier"]
        later += track["later"]
        affected += count["cases"]["earlier"]
        unchanged += sample["retained"]["same"]
        for key, label in (("rivals", "Rivals"), ("mates", "Teammates"), ("repeat", "Rivals in sight"),
                           ("repeatMates", "Teammates in sight")):
            stats = sample[key]["tracks"]
            times.append([level, label, stats["earlier"], stats["later"], stats["tie"],
                          stats["fullOnly"], stats["restrictedOnly"], stats["neither"]])
        retained, choices = sample["retained"], sample["choices"]
        effects.append([level, count["cases"]["earlier"], retained["same"], retained["sight"], retained["motion"],
                        choices["total"], choices["withEarlier"], choices["selected"]["kick"]])
        for opening in sample["openings"]:
            people = opening["rivals"]["tracks"]
            groups.append([opening["seed"], level, opening["cases"], opening["rivals"]["cases"]["earlier"],
                           people["earlier"], people["later"], people["fullOnly"], people["restrictedOnly"]])

    totals = table("First fresh update for each player", [
        "Press", "Players", "Earlier", "Later", "Tie", "Early only", "Wait only", "Neither"
    ], times) + """
    <p>Rivals and teammates start out of view unless marked in sight.
    Earlier and later compare the same player seen on both paths.
    Each player counts once per approach.
    Seeing someone on just one path does not establish an earlier time.</p>""" + table(
        "What survived to the last shared observation?", [
            "Press", "Cases with earlier rivals", "Matched", "Age or presence", "Motion only",
            "Choices", "With earlier rivals", "Kicks changed by this group"
        ], effects) + """
    <p>The three columns after cases count earlier rivals, including more than one per approach.
    Choices require a fresh ball and a new kick decision at the same time on both paths.
    The last column counts changes after swapping just the records of rivals seen earlier.
    It compares the action, aim and requested swing.</p>
    <details><summary>See the eight openings</summary>""" + table(
        "Rivals initially out of view", [
            "Opening", "Press", "Cases", "Cases with earlier rivals", "Earlier", "Later", "Early only", "Wait only"
        ], groups) + "</details>"
    headline = f"A rival came into view earlier in {affected} of {len(rows)} approaches"
    summary = (f"Of {earlier} earlier sightings, {unchanged} left matching records by the last shared observation. "
               f"On {later} occasions a rival appeared later.")
    return totals, headline, summary
