import hashlib
import json
import unittest

from release_view import requests


class RequestReport(unittest.TestCase):
    def test_same_strike_in_two_windows_counts_once_in_each_fixture(self):
        row = {"player": "home-7", "contact": {"time": 3.2}}
        game = {"press": 0.64, "team": 0, "rows": [row, row, {"contact": None}]}
        data = json.dumps({"seed": 1, "games": [game, {**game, "press": 0.86}]}).encode()
        digest = hashlib.sha256(data).hexdigest()
        rows, strikes = requests(data, digest)
        self.assertEqual((len(rows), strikes), (6, 2))
        with self.assertRaisesRegex(ValueError, "trace"):
            requests(data + b"\n", digest)


if __name__ == "__main__":
    unittest.main()
