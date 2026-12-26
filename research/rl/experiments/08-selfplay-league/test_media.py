import unittest

from media import choose_climb, scorer


class Scan:
    def __init__(self):
        self.batches = []

    def run(self, jobs):
        self.batches.append([job["seed"] for job in jobs])
        return [self.result(job) for job in jobs]

    def result(self, job):
        seed, arm = job["seed"], job["home"]["label"]
        if arm == "final":
            assert job["events"]
            t = {1: 5, 2: 25, 3: 24, 4: 6}.get(seed, 12)
            return {"score": [2, 0], "events": [
                {"kind": "strike", "team": 0, "action": "pass", "time": t - 1, "player": "A"},
                {"kind": "goal", "team": 0, "time": t},
            ]}
        assert job["shotsOnly"]
        if arm == "zero":
            return {"score": [2 if seed == 5 else 1, 0],
                    "events": [{"kind": "goal", "team": 0, "time": 27 if seed == 3 else 40}]}
        return {"score": [1, int(seed == 4)], "events": []}


class ClimbTest(unittest.TestCase):
    arms = [("", {"label": label}, "") for label in ("zero", "mid", "final")]

    def test_filters_before_playing_and_breaks_ties_in_demo_order(self):
        scan = Scan()
        demo = [1, 2, 3, 4, 5, 7, 6]
        _, seed, t, _, _, fin = choose_climb(scan, self.arms, demo)
        self.assertEqual(scan.batches, [demo, [3, 4, 5, 7, 6], [4, 7, 6]])
        self.assertEqual(seed, 7)
        self.assertEqual(scorer(fin, 0, t), "A")

    def test_no_eligible_goals(self):
        self.assertIsNone(choose_climb(Scan(), self.arms, [1, 2]))
