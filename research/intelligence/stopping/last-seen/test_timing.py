import unittest
from copy import deepcopy

import timing


class StrikeTests(unittest.TestCase):
    def test_compare_first_qualified_passes_before_rounding(self):
        case = dict(row=dict(remember="go", current="delay", go="direct", delay="unresolved"), sample=False)
        groups = {screen: [] for screen in timing.SCREENS}
        results = []
        for go, delay in (("direct", "unresolved"), ("lost", "retained"), ("other", "chase")):
            row = deepcopy(case)
            row["row"].update(go=go, delay=delay)
            groups["higher"].append(row)
            # In the last two cases a later strike must not replace the lost chance.
            results.append(dict(screen="higher", different=True, play={"current": {}, "remember": {}},
                                remember=dict(time=.48001, speed=6), current=dict(time=.48002, speed=7)))
        stats, clips = timing.compare(groups, iter(results))
        self.assertEqual(len(clips), 3)
        self.assertTrue(all(clip["extra"] for clip in clips))
        self.assertIsNone(clips[1]["remember"]["pass"])
        self.assertEqual(stats["higher"], dict(earlier=1, later=0, same=0, onlyCurrent=1, onlyRemember=0,
                                               neither=1, speedChanged=1, ballChanged=3))
        results[0]["remember"] = None
        with self.assertRaisesRegex(ValueError, "Missing first pass"):
            timing.compare(groups, iter(results))

    def test_duplicate_or_omitted_examples_cannot_count_as_complete(self):
        a = dict(seed=1, team=0, tick=22, player="p", stale=1, pressure=False, changed=True, go="direct",
                 delay="lost", remember="go", current="delay")
        b = dict(a, tick=38)
        scores = {key: dict(different=2, examples={"rescue": a}) for key in timing.SCREENS}
        summary = dict(first=1, openings=1, groups=scores)
        inputs = {key: [a, b] for key in timing.SCREENS}
        self.assertEqual([req["sample"] for req in timing.requests(summary, inputs)["higher"]], [True, False])
        for wrong in ([a, a], [b], [b, dict(b, tick=39)]):
            with self.assertRaisesRegex(ValueError, "Incomplete"):
                timing.requests(summary, dict(inputs, higher=wrong))
