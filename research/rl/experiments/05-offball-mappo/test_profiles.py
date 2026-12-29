import os
import unittest
from tempfile import TemporaryDirectory
from unittest.mock import patch

from common import spec
from profiles import Bridge, GRID_SEEDS, profile, score


class ProfileTests(unittest.TestCase):
    def test_only_builtin_profiles_reuse_matches(self):
        with TemporaryDirectory() as folder, patch.dict(os.environ, FM_RL_CACHE_DIR=folder), Bridge(1) as bridge:
            def play(team):
                return score(bridge, [team], GRID_SEEDS[:2])

            team = profile(5., .25)
            first = play(team)
            cpu = bridge.cpu_seconds
            self.assertGreater(cpu, 0)
            self.assertEqual(play(team), first)
            self.assertEqual(bridge.games, 8)
            self.assertEqual(bridge.cpu_seconds, cpu)

            team["profile"]["depth"] = .42
            play(team)
            self.assertGreater(bridge.cpu_seconds, cpu)

            module = spec("off-ball", None)
            play(module)
            cpu = bridge.cpu_seconds
            play(module)
            self.assertGreater(bridge.cpu_seconds, cpu)
