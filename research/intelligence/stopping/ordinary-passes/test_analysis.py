"""Check paired ordinary-pass comparisons with synthetic episodes only."""
import json
import unittest

from analysis import check_gate, summarize

MISS = [0, False, False, False]
HIT = [1, True, False, True]


def episode(flip=8):
    def attempt():
        return dict(ticks=2, pBefore=.5, pThrough=.5, observedBefore=None, observedThrough=False,
                    postContact=True, before=MISS, through=MISS, neutral=MISS, immediate=MISS,
                    wait=HIT, forecast=MISS)

    def panel():
        return {name: [attempt() for _ in range(16)] for name in ("persistent", "switching", "independent")}

    return dict(flip=flip, intermediate=panel(), odd=panel())


class AnalysisTest(unittest.TestCase):
    def test_include_missing_signals_and_pair_whole_episodes_across_settings(self):
        a, b = episode(), episode()
        for setting in ("persistent", "independent"):
            for row in a["intermediate"][setting][1:]:
                row.update(before=HIT, through=HIT, observedBefore=False, postContact=False, pBefore=.75)
            for row in b["intermediate"][setting][1:]:
                row.update(neutral=HIT, pBefore=.75)
        result = summarize(iter((a, b)))
        json.dumps(result, allow_nan=False)
        check_gate(result)  # The net change is zero despite 30 reversals.
        group = result["groups"]["intermediate"]["persistent"]
        self.assertEqual(group["n"], 32)
        self.assertEqual(group["available"], dict(before=15, through=32, postContact=17))
        self.assertEqual(group["scores"]["before"], dict(received=15, clean=0, quick=15, delayed=15))
        pair = group["versus"]["before"]["neutral"]
        self.assertEqual((pair["won"], pair["lost"], pair["changed"]), (15, 15, 30))
        self.assertAlmostEqual(pair["ci95"][0], -1.96 * 15/16)
        contrasts = result["contrasts"]["before"]["intermediate"]
        self.assertEqual(contrasts["interaction"]["ci95"], [0, 0])
        self.assertEqual(contrasts["prediction"]["delta"], .1875 * 15/16)

    def test_switch_is_one_based_and_following_window_is_exactly_four_attempts(self):
        episodes = [episode(8), episode(12)]
        for e in episodes:
            rows, flip = e["odd"]["switching"], e["flip"]
            rows[flip - 1].update(before=HIT)
            for row in rows[flip:flip+4]:
                row.update(through=HIT)
        phases = summarize(episodes)["groups"]["odd"]["switching"]["phases"]
        self.assertEqual((phases["on"]["n"], phases["after"]["n"]), (2, 8))
        self.assertEqual(phases["on"]["versus"]["before"]["neutral"]["won"], 2)
        self.assertEqual(phases["on"]["versus"]["through"]["before"]["lost"], 2)
        self.assertEqual(phases["after"]["versus"]["through"]["before"]["delta"], 1)

    def test_only_test_post_contact_after_all_six_before_bounds_pass(self):
        e = episode()
        for p in ("intermediate", "odd"):
            for i, row in enumerate(e[p]["persistent"][1:]):
                row.update(before=HIT if i < 8 else MISS, through=HIT, pBefore=.625, pThrough=.75)
        result = summarize([e, e])
        self.assertTrue(all(result["gates"]["through"]["odd"].values()))
        self.assertEqual(result["contrasts"]["through"]["odd"]["prediction"]["delta"], .078125 * 15/16)
        for row in e["odd"]["persistent"]:
            row["pBefore"] = .5
        result = summarize([e, e])
        self.assertFalse(result["gates"]["before"]["odd"]["prediction"])
        self.assertIsNone(result["gates"]["through"])
        self.assertIn("not tested", result["decision"])

    def test_validation_requires_both_a_reception_change_and_post_contact_evidence(self):
        e = episode()
        rows = e["intermediate"]["persistent"]
        rows[1].update(before=[2, False, False, False])
        with self.assertRaises(ValueError):
            check_gate(summarize([e, e]))
        rows[1].update(before=HIT)
        for panel in (e["intermediate"], e["odd"]):
            for attempts in panel.values():
                for row in attempts:
                    row["postContact"] = False
        with self.assertRaises(ValueError):
            check_gate(summarize([e, e]))
        e["odd"]["switching"][1].update(postContact=True)
        check_gate(summarize([e, e]))
        rows[0].update(through=HIT)
        with self.assertRaises(ValueError):
            summarize([e, e])


if __name__ == "__main__":
    unittest.main()
