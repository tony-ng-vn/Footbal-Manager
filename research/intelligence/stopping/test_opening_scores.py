"""Count interventions once per opening, including failures shared by all methods."""
import unittest

import opening_scores as scores


def row(position, early):
    return dict(ticks=2, position=position, early=early, recent=position, velocity=early,
                forecast=early, immediate=position, wait=early)


class ScoresTest(unittest.TestCase):
    def test_same_measures_with_fifty_millisecond_ticks_and_a_masked_reference(self):
        miss, hit = [2, False, False, False], [3, True, True, True]
        play = dict(ticks=1, immediate=[0, False, False, False], wait=miss,
                    masked=miss, fine=hit, coarse=miss, forecast=miss)
        result = scores.summarize(10, [play, play], "fine", "masked", 50)
        self.assertEqual(result["examples"]["won"],
                         dict(seed=10, runMs=50, maskedMs=100, fineMs=150))
        self.assertEqual(result["versus"]["masked"]["won"], 2)
        self.assertEqual(result["clean"]["coarse"]["won"], 2)

    def test_scores_keep_all_rows_and_separate_clean_losses_from_missed_passes(self):
        miss = [0, False, False, False]
        hit = [0, True, True, True]
        saved = [1, True, False, False]
        late = [1, False, False, False]
        result = scores.summarize(42, [row(miss, saved), row(hit, late), row(hit, saved), row(miss, late)],
                                  "early", "position", 100)
        self.assertEqual(result["n"], 4)
        self.assertEqual(result["scores"]["early"],
                         dict(received=2, clean=0, quick=0, delayed=4, won=1, lost=1))
        pair = result["versus"]["position"]
        self.assertEqual((pair["changed"], pair["p"], pair["delta"]), (4, 1, 0))
        self.assertEqual(result["clean"]["position"]["lost"], 2)
        self.assertEqual(result["examples"]["won"]["seed"], 42)
        self.assertEqual(result["examples"]["lost"]["seed"], 43)
        self.assertEqual(result["runs"][0]["ms"], 100)

    def test_decision_requires_both_gains_in_order(self):
        def group(lo, p):
            return {"versus": {"position": {"ci95": [lo, .2], "p": p}}}
        yes, no = group(.01, .04), group(.01, .05)
        self.assertIn("primary", scores.decision(dict(intermediate=no, odd=yes), "position"))
        self.assertIn("second", scores.decision(dict(intermediate=yes, odd=group(0, .04)), "position"))
        self.assertIn("both", scores.decision(dict(intermediate=yes, odd=yes), "position"))
