import random
import unittest

from analysis import OpeningDraws, check_gate, contrast, summarize


def opening(seed, n=1):
    row = dict(player="p", tick=7, rivals=7, paired=2, long=True, early="go", late="delay", still="go",
               combined="go", changed=True, added=True, stopped=True,
               gap=dict(early=5., late=2., actual=1., still=6., combined=1.))
    games = []
    for press in (.64, .86):
        for team in (0, 1):
            rows = [dict(row, tick=i + 1, gap=row["gap"].copy()) for i in range(n)] if team == 0 else []
            games.append(dict(team=team, press=press, kickoff=seed % 2, rows=rows))
    return dict(seed=seed, games=games)


class OpeningTests(unittest.TestCase):
    def test_draws_preserve_order_and_reuse_across_the_byte_boundary(self):
        for n in (64, 257):
            draws = OpeningDraws(n)
            rng = random.Random(59172000)
            # Check both ends without storing a second table.
            for i, row in enumerate(draws):
                expected = rng.choices(range(n), k=n)
                if i in (0, 3999):
                    self.assertEqual(list(row), expected)
            self.assertEqual(i, 3999)
            self.assertEqual(list(next(iter(draws))), random.Random(59172000).choices(range(n), k=n))

    def test_roundoff_cannot_make_constant_cluster_errors_look_decisive(self):
        sizes = [1, 2] * 32
        for rate in (-.1, .1):
            result = contrast(sizes, [rate * n for n in sizes], [range(64)] * 4000)
            self.assertEqual(result["verdict"], "unresolved")
            self.assertIsNone(result["interval"])

    def test_a_gain_needs_both_opponents_and_nonzero_variation(self):
        games = [opening(i) for i in range(64)]
        for i, item in enumerate(games):
            for g in item["games"]:
                if not g["rows"]:
                    continue
                gap = g["rows"][0]["gap"]
                gap["combined"] = 1 + i / 128
                if g["press"] == .86:
                    gap["early"] = 1 + i / 128
                else:
                    gap["early"] = 5 + i / 128
        result = summarize(games)
        self.assertEqual(result["verdict"], dict(early="unresolved", combined="better"))
        short = result["press"]["0.64"]["contrasts"]
        self.assertEqual(short["early"]["verdict"], "worse")
        self.assertLess(short["combined"]["bootstrap"][1], 0)
        self.assertEqual(short["combined"], result["press"]["0.86"]["contrasts"]["combined"])

    def test_measure_requests_but_resample_whole_openings(self):
        games = [opening(0), opening(1, 3), opening(2, 0)]
        games[0]["games"][0]["rows"][0]["gap"]["early"] = 2.
        result = summarize(games)
        p = result["press"]["0.64"]
        self.assertEqual((result["openings"], p["supported"]), (3, 2))
        self.assertEqual(p["requests"], 4)
        self.assertEqual(p["changedStarts"]["early"], 4)
        self.assertEqual(p["changedOpenings"]["early"], 2)
        self.assertEqual(p["errors"]["all"]["early"], 3.25)
        self.assertEqual(p["errors"]["capped"]["early"], 2.5)
        self.assertEqual(p["contrasts"]["early"]["mean"], 2.25)
        self.assertEqual(p["contrasts"]["early"]["verdict"], "unresolved")
        self.assertIsNone(p["errors"]["near"])
        self.assertEqual(result["verdict"]["combined"], "unresolved")

    def test_missing_and_interrupted_views_remain_in_the_timing_counts(self):
        games = [opening(1, 3), opening(2)]
        a, b, c = games[0]["games"][0]["rows"]
        a.update(paired=0, gap=None, early="delay", combined="delay", still="delay",
                 changed=False, added=False, stopped=False)
        b.update(gap=None)
        c["gap"]["still"] = 4.
        p = summarize(games)["press"]["0.64"]
        self.assertEqual((p["requests"], p["paired"], p["interrupted"], p["scored"]), (4, 3, 1, 2))
        self.assertEqual(p["near"], 1)
        self.assertEqual(p["changedStarts"]["early"], 3)
        a["early"] = "go"
        with self.assertRaises(ValueError):
            summarize(games)

    def test_require_complete_fixtures_and_coverage_without_a_favourable_result(self):
        games = [opening(i, int(i < 48)) for i in range(64)]
        valid = summarize(games)
        check_gate(valid)
        games[47] = opening(47, 0)
        with self.assertRaises(ValueError):
            check_gate(summarize(games))
        games[0]["games"].pop()
        with self.assertRaises(ValueError):
            summarize(games)
