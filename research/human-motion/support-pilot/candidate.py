"""Additional rearward balance feedback, using only current body state."""
import recovery


class Balance(recovery.Recovery):
    def control(self, m, d):
        super().control(m, d)
        if self.start is None:
            return
        i = self.root
        x, _, z = d.subtree_com[i]
        v = d.subtree_linvel[i, 0]
        h = d.subtree_angmom[i, 1] / (m.body_subtreemass[i] * z)
        # Respond to rearward rotation when combined speed exceeds deadband.
        extra = 200 * min(0., max(h, v + h + .06))
        if extra == 0:
            return
        left, right = self.feet
        e = x - (d.xpos[left, 0] + d.xpos[right, 0]) / 2 - .012
        correction = max(-25, min(40, 250*e + 120*v + extra))
        for hip in self.hips:
            j = hip + 4
            kp, kd = m.actuator_user[j]
            pd = kp*(self.target[j]-d.qpos[7+j]) - kd*d.qvel[6+j]
            lo, hi = m.actuator_ctrlrange[j]
            d.ctrl[j] = max(lo, min(hi, pd + correction))
