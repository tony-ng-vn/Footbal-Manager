import unittest

from comparison import check_gate, summarize


def episode(wins=True):
    def play(j):
        reference = [0, not wins, False, False]
        start = reference if not j else [2, wins, wins, False]
        cue = True if j == 0 else None
        return dict(ticks=2, neutral=reference, immediate=reference, wait=[1, False, False, False],
                    forecast=reference, before=reference, half=reference, mixed=start,
                    observedBefore=cue, cue=dict(mixed=cue, half=cue), pBefore=.6 if j else .5,
                    probability=dict(mixed=.55 if j else .5, half=.55 if j else .5))
    def group(ticks):
        return {s: [dict(play(j), ticks=ticks) for j in range(16)]
                for s in ("persistent", "independent", "switching")}
    return dict(flip=8, intermediate=group(2), odd=group(1))


class ComparisonTest(unittest.TestCase):
    def test_intervals_use_complete_episodes_and_keep_rescues_and_losses(self):
        stats = summarize([episode(), episode(False)])
        group = stats["groups"]["intermediate"]["independent"]
        paired = group["versus"]["mixed"]["before"]
        self.assertEqual((paired["won"], paired["lost"], paired["changed"]), (15, 15, 30))
        self.assertEqual(paired["delta"], 0)
        self.assertAlmostEqual(paired["ci95"][1], 1.96 * 15 / 16)
        self.assertEqual(group["available"]["mixed"], 2)
        self.assertFalse(stats["passed"])
        check_gate(stats)  # A negative result is allowed.

    def test_all_four_bounds_must_be_positive(self):
        self.assertTrue(summarize([episode(), episode()])["passed"])
        flat = episode()
        for r in flat["odd"]["independent"]:
            r["mixed"] = r["before"]
        stats = summarize([flat, flat])
        self.assertFalse(stats["passed"])
        with self.assertRaisesRegex(ValueError, "start"):
            check_gate(stats)
        self.assertFalse(summarize([episode()])["passed"])

    def test_switch_uses_one_attempt_then_four_following_attempts(self):
        rows = episode()
        at = rows["intermediate"]["switching"][7]
        at["mixed"] = at["immediate"]
        parts = summarize([rows])["groups"]["intermediate"]["switching"]["phases"]
        self.assertEqual(parts["on"]["versus"]["mixed"]["before"]["won"], 0)
        self.assertEqual(parts["after"]["versus"]["mixed"]["before"]["won"], 4)

    def test_incomplete_episode_or_invalid_history_stops_scoring(self):
        for defect in ("missing", "slot", "probability", "cue", "first"):
            example = episode()
            rows = example["odd"]["independent"]
            if defect == "missing":
                rows.pop()
            elif defect == "slot":
                rows[4]["mixed"][0] = 11
            elif defect == "probability":
                rows[2]["probability"]["half"] = float("nan")
            elif defect == "cue":
                rows[2]["cue"]["mixed"] = "false"
            else:
                rows[0]["probability"]["mixed"] = .6
            with self.subTest(defect=defect), self.assertRaises(ValueError):
                summarize([example])
