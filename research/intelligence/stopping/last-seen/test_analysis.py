import unittest
from math import sqrt

from analysis import check_gate, summarize


def play(tick, outcome, *, remember="delay", current="go"):
    return dict(tick=tick, player="A", stale=1, pressure=False, changed=True,
                remember=remember, current=current, go=outcome[0], delay=outcome[1])


def opening(seed, left, right):
    return dict(seed=seed, higher=[left, right], deeper=[right, left])


class ScoreTests(unittest.TestCase):
    def test_net_per_decision_keeps_both_sides_and_empty_openings_together(self):
        win = play(5, ["lost", "direct"])
        loss = play(4, ["direct", "intercepted"])
        same = play(6, ["chase", "unresolved"], remember="go")
        unchanged = play(9, ["direct", "retained"], remember="go")
        sample = [opening(1, [win, same], [win, unchanged]), opening(2, [], [loss]), opening(3, [], [])]
        result = summarize(sample)
        check_gate(result)
        high, deep = (result["groups"][k] for k in ("higher", "deeper"))
        self.assertEqual((high["n"], high["different"], high["possible"]), (5, 3, 4))
        self.assertEqual((high["won"], high["lost"], high["openingsChanged"]), (2, 1, 2))
        self.assertEqual(high["rate"], 1 / 5)
        se = sqrt(1.5 * ((2 - .2 * 4) ** 2 + (-1 - .2) ** 2)) / 5
        self.assertAlmostEqual(high["ci95"][0], .2 - 1.96 * se)
        self.assertEqual(high["bootstrap95"], deep["bootstrap95"])
        self.assertFalse(result["passed"])
        self.assertEqual(high["scores"]["remember"]["direct"], 3)
        self.assertEqual(high["scores"]["current"]["noStrike"], 2)
        self.assertEqual(high["scores"]["go"]["otherStrike"], 1)
        self.assertEqual(high["examples"]["loss"]["seed"], 2)

    def test_an_uninformative_outcome_can_pass_coverage_but_cannot_show_a_gain(self):
        row = play(5, ["noKick", "lost"])
        result = summarize([opening(i, [row], []) for i in range(2)])
        check_gate(result)
        self.assertFalse(result["passed"])
        row["remember"] = "go"
        with self.assertRaisesRegex(ValueError, "coverage"):
            check_gate(summarize([opening(i, [row], []) for i in range(2)]))

    def test_inconsistent_rows_cannot_enter_the_report(self):
        for patch in ({"current": "reconsider"}, {"changed": False}, {"stale": 0}, {"delay": "unknown"}):
            row = dict(play(1, ["direct", "lost"]), **patch)
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                summarize([opening(i, [row], []) for i in range(2)])
