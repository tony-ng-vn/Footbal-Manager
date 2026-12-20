"""Synthetic episodes keep paired decisions, controls and switches aligned."""
import json
import unittest

from scores import check_gate, summarize

MISS = [0, False, False, False]
HIT = [1, True, False, True]


def episode(flip=4):
    def row():
        return dict(probeTicks=14, observed=False, received=True, ticks=2, pMotion=.75, pOutcomes=.25,
                    motion=MISS, outcomes=HIT, neutral=MISS, immediate=MISS, forecast=MISS, wait=HIT)

    def panel():
        return {k: [row() for _ in range(8)] for k in ("persistent", "switching", "independent")}

    return dict(flip=flip, intermediate=panel(), odd=panel())


class ScoresTest(unittest.TestCase):
    def test_intervals_use_paired_episodes_and_next_play_probabilities(self):
        a, b = episode(), episode()
        for setting in ("persistent", "independent"):
            for r in a["intermediate"][setting]:
                r.update(motion=HIT, observed=None)
            for r in b["intermediate"][setting]:
                r.update(neutral=HIT)
        result = summarize(iter([a, b]))
        json.dumps(result, allow_nan=False)
        check_gate(result)  # Eight rescues and eight losses cancel in the mean.
        stable = result["groups"]["intermediate"]["persistent"]
        self.assertEqual((stable["n"], stable["available"], stable["probeReceived"]), (16, 8, 16))
        self.assertEqual(stable["scores"]["motion"],
                         dict(received=8, clean=0, quick=8, delayed=8, overall=24))
        self.assertEqual(stable["mse"], dict(motion=.0625, outcomes=.5625, neutral=.25))
        self.assertEqual(stable["versus"]["neutral"],
                         dict(won=8, lost=8, changed=16, delta=0, ci95=[-1.96, 1.96]))
        contrasts = result["contrasts"]["intermediate"]
        self.assertEqual(contrasts["interaction"]["ci95"], [0, 0])
        self.assertEqual(contrasts["prediction"]["delta"], .1875)

    def test_switch_round_is_one_based_and_unequal_phase_lengths_keep_equal_episode_weight(self):
        a, b = episode(4), episode(6)
        for e in (a, b):
            e["intermediate"]["switching"][e["flip"] - 1].update(neutral=HIT)
        for r in a["intermediate"]["switching"][4:]:
            r.update(motion=HIT)
        phases = summarize([a, b])["groups"]["intermediate"]["switching"]["phases"]
        self.assertEqual([phases[k]["n"] for k in ("before", "on", "after")], [8, 2, 6])
        self.assertEqual(phases["on"]["lost"], 2)
        self.assertEqual(phases["on"]["cost"]["delta"], 1)
        self.assertEqual(phases["after"]["delta"], .5)

    def test_validation_needs_a_changed_reception_and_confirmation_needs_all_six_bounds(self):
        e = episode()
        e["intermediate"]["persistent"][0].update(motion=[2, False, False, False])
        with self.assertRaises(ValueError):
            check_gate(summarize([e, e]))
        for group in ("intermediate", "odd"):
            for r in e[group]["persistent"]:
                r.update(motion=HIT)
        self.assertIn("both", summarize([e, e])["decision"])
        for r in e["odd"]["persistent"]:
            r.update(pMotion=.5)
        result = summarize([e, e])
        self.assertFalse(result["gates"]["odd"]["prediction"])
        self.assertIn("second", result["decision"])

    def test_bad_probabilities_slots_and_missing_rounds_stop_the_run(self):
        for bad in (dict(pMotion=float("nan")), dict(pOutcomes=-.1), dict(motion=[11, False, False, False])):
            e = episode()
            e["odd"]["independent"][-1].update(bad)
            with self.assertRaises(ValueError):
                summarize([e])
        e = episode()
        e["odd"]["persistent"].pop()
        with self.assertRaises(ValueError):
            summarize([e, e])


if __name__ == "__main__":
    unittest.main()
