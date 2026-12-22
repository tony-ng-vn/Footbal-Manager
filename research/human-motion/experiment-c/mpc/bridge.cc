// Synchronous, single-client adapter for MJPC's sampling planner.
#include <algorithm>
#include <cmath>
#include <memory>
#include "mjpc/planners/sampling/planner.h"

namespace {
constexpr int interval = 10;

struct Step : mjpc::Task {
  int foot, chest, pelvis, left, right, lead, trail;
  const double *goals, *targets;
  int ground, soles[2], terminal_tick, active;
  double balance_gain;

  // Lateral capture point relative to the span of active ground contacts.
  // mj_subtreeVel has already run in the prediction control callback.
  double support_error(const mjModel* m, const mjData* d) const {
    double low = mjMAXVAL, high = -mjMAXVAL;
    for (int i=0; i<d->ncon; ++i) {
      const auto& c = d->contact[i];
      if (c.efc_address < 0) continue;
      int a = c.geom[0], b = c.geom[1];
      if (a == ground) std::swap(a, b);
      if (b != ground || (a != soles[0] && a != soles[1])) continue;
      low = std::min(low, c.pos[1]);
      high = std::max(high, c.pos[1]);
    }
    if (low > high) return .25;  // no support, avoid rewarding flight
    const double* com = d->subtree_com + 3*pelvis;
    const double tau = std::sqrt(std::max(0., com[2]) / -m->opt.gravity[2]);
    const double capture = com[1] + tau*d->subtree_linvel[3*pelvis+1];
    return capture - std::clamp(capture, low, high);
  }

  struct Cost : mjpc::BaseResidualFn {
    explicit Cost(const Step* task) : BaseResidualFn(task) {}
    void Residual(const mjModel* m, const mjData* d, double* r) const override {
      const auto& s = *static_cast<const Step*>(task_);
      const int tick = std::lround(d->time/m->opt.timestep);
      const double* goal = s.goals + 3*tick;
      if (s.balance_gain > 0) {
        r[9] = tick == s.terminal_tick ? s.balance_gain*s.support_error(m,d) : 0.;
      }
      const double* ankle = d->xpos + 3*s.foot;
      for (int j=0; j<3; ++j) r[j] = (ankle[j]-goal[j]) / .08;
      const double* up = d->xmat + 9*s.chest;
      r[3] = up[2] / .20;
      r[4] = up[5] / .20;
      r[5] = std::min(0., d->qpos[2]-.94) / .05;
      for (int j=0; j<3; ++j) r[6+j] = d->qvel[j] / 1.5;
    }
  } cost{this};
  Cost* InternalResidual() override { return &cost; }
  std::unique_ptr<mjpc::ResidualFn> ResidualLocked() const override {
    return std::make_unique<Cost>(this);
  }
  std::string Name() const override { return "Step"; }
  std::string XmlPath() const override { return "player.xml"; }

  // Forecast Recovery.control using its sampled hinge requests and live
  // ankle levelling and balance feedback. The real trial still uses Python.
  void control(const mjModel* m, mjData* d) const {
    const int k = std::lround(d->time/m->opt.timestep);
    mj_subtreeVel(m, d);
    const double error = d->subtree_com[3*pelvis] -
        .5*(d->xpos[3*left]+d->xpos[3*right]) - .012;
    const double balance = std::clamp(250*error+120*d->subtree_linvel[3*pelvis], -25., 40.);
    for (int i=0; i<m->nu; ++i) {
      const double target = i == lead+3 ? -(2*d->qpos[4]+d->qpos[7+lead])
                                         : targets[k*m->nu+i];
      const double* gains = m->actuator_user + 2*i;
      double torque = gains[0]*(target-d->qpos[7+i])-gains[1]*d->qvel[6+i];
      if (i==lead+4 || i==trail+4) torque += balance;
      const double* range = m->actuator_ctrlrange+2*i;
      d->ctrl[i] = std::clamp(std::clamp(torque, range[0], range[1]) +
                              (k<active ? d->ctrl[i] : 0.), range[0], range[1]);
    }
  }
};

struct Session {
  int horizon;
  Step step;
  mjpc::SamplingPlanner planner;
  mjpc::State state;
  mjpc::ThreadPool pool{3};
};
std::unique_ptr<Session> session;
}

extern "C" int begin_window(mjModel* m, int lead, int trail, int foot,
                           double* goals, double* targets, double scale, int horizon, int samples,
                           double balance_weight, int active) {
  if (!std::isfinite(balance_weight) || balance_weight < 0 ||
      m->nsensordata != (balance_weight > 0 ? 10 : 9)) return -1;
  if (horizon < 2 || horizon > mjpc::kMaxTrajectoryHorizon ||
      active < 1 || active > samples - horizon) return -1;
  session = std::make_unique<Session>();
  auto& s = *session;
  s.horizon = horizon;
  s.step.active = active;
  s.step.ground = mj_name2id(m, mjOBJ_GEOM, "ground");
  s.step.soles[0] = mj_name2id(m, mjOBJ_GEOM, "left_sole");
  s.step.soles[1] = mj_name2id(m, mjOBJ_GEOM, "right_sole");
  // MJPC averages quadratic costs over all samples, including the endpoint.
  s.step.balance_gain = std::sqrt(horizon*balance_weight)/.08;
  s.step.lead = lead;
  s.step.trail = trail;
  s.step.foot = foot;
  s.step.goals = goals;
  s.step.targets = targets;
  s.step.chest = mj_name2id(m, mjOBJ_BODY, "chest");
  s.step.pelvis = mj_name2id(m, mjOBJ_BODY, "pelvis");
  s.step.left = mj_name2id(m, mjOBJ_BODY, "left_foot");
  s.step.right = mj_name2id(m, mjOBJ_BODY, "right_foot");
  s.step.Reset(m);
  s.state.Allocate(m);
  s.planner.Initialize(m, s.step);
  s.planner.noise_exploration[0] = scale;
  s.planner.Allocate();
  s.planner.Reset(horizon);
  return 0;
}

extern "C" void end_step() { session.reset(); }

extern "C" int adjust(const mjData* d, int k, double* correction) {
  auto& s = *session;
  auto& p = s.planner;
  const auto* m = p.model;
  if (k >= s.step.active) return 0;
  if (k % interval == 0) {
    if (mjcb_control || mjcb_sensor) return -1;
    s.state.Set(m, d);
    p.SetState(s.state);
    p.time = k*m->opt.timestep;
    s.step.terminal_tick = k+s.horizon-1;
    // These callbacks run only on the planner's private simulation copies.
    mjcb_control = [](const mjModel* m, mjData* d) { session->step.control(m,d); };
    mjcb_sensor = [](const mjModel* m, mjData* d, int stage) {
      if (stage == mjSTAGE_ACC) session->step.cost.Residual(m,d,d->sensordata);
    };
    p.OptimizePolicy(s.horizon, s.pool);
    mjcb_control = nullptr;
    mjcb_sensor = nullptr;
  }
  p.ActionFromPolicy(correction, nullptr, k*m->opt.timestep);
  return 1;
}
