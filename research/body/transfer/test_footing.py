"""Measurement checks use only the old drill and synthetic velocities."""
import unittest

import mujoco as mj
import numpy as np

import footing
from footing import body, evaluate, Recovery


class FootingChecks(unittest.TestCase):
    def test_effective_friction_changes_without_changing_the_body(self):
        default, reduced = body.make_model(), footing.surface(.30)
        np.testing.assert_array_equal(default.actuator_ctrlrange, reduced.actuator_ctrlrange)
        np.testing.assert_array_equal(default.body_mass, reduced.body_mass)
        data = body.reset(reduced)
        self.assertGreater(data.ncon, 0)
        for contact in data.contact:
            np.testing.assert_allclose(contact.friction[:2], [.30, .30])

    def test_slide_omits_normal_velocity_and_airborne_motion(self):
        model = footing.surface(.30)
        data = body.reset(model)
        data.qvel[:3] = [.3, .4, .7]
        mj.mj_step1(model, data)
        np.testing.assert_allclose(footing.speeds(model, data), [.5, .5])
        data.qpos[2] += .03
        mj.mj_step1(model, data)
        self.assertEqual(footing.speeds(model, data), [None, None])

    def test_instrumentation_preserves_the_reference_rollout(self):
        original = body.make_model()
        case = evaluate.CASES[5]
        expected = evaluate.trial(original, Recovery(original).control, *case)
        model = footing.surface(float(original.geom("ground").friction[0]))
        result, slide, air = footing.measure(model, Recovery(model).control, *case)
        self.assertEqual(result, expected)
        self.assertGreaterEqual(slide, 0)
        self.assertTrue(0 <= air <= 500)


if __name__ == "__main__":
    unittest.main()
