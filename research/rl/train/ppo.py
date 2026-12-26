"""Clipped PPO with GAE on trajectories returned by the match workers.

The workers sample actions and record their log-probabilities. This file
recomputes those log-probabilities under the same weights and reports the
largest disagreement as `logp_error`, a direct check that the TypeScript
policy and the torch policy are the same function. One actor is shared by
every player. A critic may read `state`, a training-only input that never
reaches a player.
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np
import torch
from torch import nn

torch.set_num_threads(1)


def mlp(sizes: list[int], activation: str = "tanh", last_scale: float = 1.) -> nn.Sequential:
    act = nn.Tanh if activation == "tanh" else nn.ReLU
    layers: list[nn.Module] = []
    for i in range(len(sizes) - 1):
        layers.append(nn.Linear(sizes[i], sizes[i + 1]))
        if i < len(sizes) - 2:
            layers.append(act())
    with torch.no_grad():
        layers[-1].weight.mul_(last_scale)
        layers[-1].bias.zero_()
    return nn.Sequential(*layers)


def to_json(net: nn.Sequential) -> dict:
    """Weights in the layout core/mlp.ts reads."""
    linear = [m for m in net if isinstance(m, nn.Linear)]
    activation = "relu" if any(isinstance(m, nn.ReLU) for m in net) else "tanh"
    return {"activation": activation, "layers": [{"w": m.weight.detach().double().tolist(), "b": m.bias.detach().double().tolist()}
                                                  for m in linear]}


def from_json(spec: dict) -> nn.Sequential:
    sizes = [len(spec["layers"][0]["w"][0])] + [len(layer["b"]) for layer in spec["layers"]]
    net = mlp(sizes, spec.get("activation", "tanh"))
    with torch.no_grad():
        for m, layer in zip([m for m in net if isinstance(m, nn.Linear)], spec["layers"]):
            m.weight.copy_(torch.tensor(layer["w"]))
            m.bias.copy_(torch.tensor(layer["b"]))
    return net


@dataclass
class Batch:
    obs: torch.Tensor
    act: torch.Tensor
    logp: torch.Tensor
    rew: torch.Tensor
    done: torch.Tensor
    tick: torch.Tensor
    episode: torch.Tensor  # consecutive steps of one agent in one match share an id
    state: torch.Tensor | None = None
    mask: torch.Tensor | None = None

    def __len__(self):
        return len(self.rew)


def collect(results: list[dict], tag: str | None = None) -> Batch:
    """Gather the steps of every match, grouped by agent in time order."""
    cols: dict[str, list] = {k: [] for k in ("obs", "act", "logp", "rew", "done", "tick", "episode", "state", "mask")}
    episode = 0
    for result in results:
        steps = result.get("steps")
        if not steps or not steps["agent"]:
            continue
        groups: dict[tuple, list[int]] = {}
        for i, key in enumerate(zip(steps["agent"], steps["tag"])):
            if tag is None or key[1] == tag:
                groups.setdefault(key, []).append(i)
        for rows in groups.values():
            for i in rows:
                cols["obs"].append(steps["obs"][i])
                cols["act"].append(steps["act"][i])
                cols["logp"].append(steps["logp"][i])
                cols["rew"].append(steps["rew"][i])
                cols["done"].append(steps["done"][i])
                cols["tick"].append(steps["tick"][i])
                cols["episode"].append(episode)
                if "state" in steps:
                    cols["state"].append(steps["state"][i])
                if "mask" in steps:
                    if steps["mask"][i] is None:
                        raise ValueError("Every step of a masked policy needs its mask")
                    cols["mask"].append(steps["mask"][i])
            episode += 1
    if not cols["rew"]:
        raise ValueError("No steps were recorded. Is the learning team collecting?")
    f32 = lambda rows: torch.from_numpy(np.asarray(rows, dtype=np.float32))  # noqa: E731
    return Batch(f32(cols["obs"]), f32(cols["act"]), f32(cols["logp"]), f32(cols["rew"]), f32(cols["done"]),
                 f32(cols["tick"]), torch.tensor(cols["episode"]), f32(cols["state"]) if cols["state"] else None,
                 f32(cols["mask"]) if cols["mask"] else None)


class PPO:
    """head "gaussian": the actor outputs means and `std` is fixed per update
    (send the same std to the TypeScript module). head "categorical": the
    actor outputs logits and act[:, 0] is the chosen index."""

    def __init__(self, actor: nn.Module, critic: nn.Module, *, head: str = "gaussian", lr: float = 3e-4,
                 critic_lr: float = 1e-3, clip: float = .2, gamma: float = .99, lam: float = .95, epochs: int = 4,
                 minibatch: int = 2048, entropy: float = 0., value_coef: float = .5, max_grad: float = 1.,
                 hz: float | None = None, central: bool = False, seed: int = 0):
        if head not in ("gaussian", "categorical"):
            raise ValueError("head must be gaussian or categorical")
        self.actor, self.critic, self.head = actor, critic, head
        self.clip, self.gamma, self.lam, self.epochs, self.minibatch = clip, gamma, lam, epochs, minibatch
        self.entropy, self.value_coef, self.max_grad = entropy, value_coef, max_grad
        self.hz, self.central = hz, central  # with hz, gamma is per second of match time
        self.opt = torch.optim.Adam([{"params": actor.parameters(), "lr": lr}, {"params": critic.parameters(), "lr": critic_lr}])
        self.generator = torch.Generator().manual_seed(seed)

    def log_prob(self, obs, act, std=None, mask=None, *, need_entropy=True):
        out = self.actor(obs)
        if self.head == "gaussian":
            s = torch.as_tensor(std, dtype=torch.float32).expand_as(out)
            log_std = s.log()
            logp = (-.5 * ((act - out) / s) ** 2 - log_std - .5 * math.log(2 * math.pi)).sum(1)
            return logp, (.5 + .5 * math.log(2 * math.pi) + log_std).sum(1) if need_entropy else None
        if mask is not None:
            out = out.masked_fill(mask == 0, -1e9)
        logs = torch.log_softmax(out, 1)
        return logs.gather(1, act[:, :1].long()).squeeze(1), -(logs.exp() * logs).sum(1) if need_entropy else None

    def advantages(self, batch: Batch):
        with torch.no_grad():
            values = self.critic(batch.state if self.central else batch.obs).flatten()
        value, rew, done = values.double().numpy(), batch.rew.double().numpy(), batch.done.numpy()
        episode = batch.episode.numpy()
        # Only consecutive decisions in one episode can carry value forward.
        live = (episode[1:] == episode[:-1]) & (done[:-1] <= 0)
        discount = np.zeros(len(batch))
        if self.hz:
            # Compute each distinct interval with the original scalar power.
            gaps, inverse = np.unique(np.diff(batch.tick.double().numpy())[live], return_inverse=True)
            discount[:-1][live] = np.asarray([self.gamma ** (dt / self.hz) for dt in gaps])[inverse]
        else:
            discount[:-1][live] = self.gamma
        delta = rew.copy()
        delta[:-1][live] += discount[:-1][live] * value[1:][live]
        delta -= value
        discount *= self.lam
        # The recurrence is sequential. Keep its accumulator in double precision.
        running = 0.
        adv = np.empty(len(batch), dtype=np.float32)
        for i in range(len(batch) - 1, -1, -1):
            running = delta[i] + discount[i] * running if discount[i] else delta[i]
            adv[i] = running
        adv = torch.from_numpy(adv)
        return adv, adv + values

    def update(self, batch: Batch, std=None) -> dict:
        if self.central and batch.state is None:
            raise ValueError("A central critic needs `state` from the reward module")
        adv, returns = self.advantages(batch)
        norm = (adv - adv.mean()) / (adv.std() + 1e-8)
        with torch.no_grad():
            first, _ = self.log_prob(batch.obs, batch.act, std, batch.mask, need_entropy=False)
            logp_error = float((first - batch.logp).abs().max())
        episodes = int(batch.episode.max()) + 1
        stats = {"steps": len(batch), "episodes": episodes, "reward": float(batch.rew.sum() / episodes),
                 "logp_error": logp_error}
        critic_in = batch.state if self.central else batch.obs
        for _ in range(self.epochs):
            order = torch.randperm(len(batch), generator=self.generator)
            for at in range(0, len(batch), self.minibatch):
                idx = order[at:at + self.minibatch]
                obs, advantage = batch.obs[idx], norm[idx]
                mask = None if batch.mask is None else batch.mask[idx]
                logp, ent = self.log_prob(obs, batch.act[idx], std, mask, need_entropy=bool(self.entropy))
                ratio = (logp - batch.logp[idx]).clamp(-20, 20).exp()
                gain = torch.minimum(ratio * advantage, ratio.clamp(1 - self.clip, 1 + self.clip) * advantage).mean()
                value_loss = (self.critic(critic_in[idx] if self.central else obs).flatten() - returns[idx]).square().mean()
                loss = -gain + self.value_coef * value_loss
                if ent is not None:
                    loss = loss - self.entropy * ent.mean()
                if not torch.isfinite(loss):
                    raise ArithmeticError("Non-finite PPO loss")
                self.opt.zero_grad()
                loss.backward()
                nn.utils.clip_grad_norm_(list(self.actor.parameters()) + list(self.critic.parameters()), self.max_grad)
                self.opt.step()
        with torch.no_grad():
            after, _ = self.log_prob(batch.obs, batch.act, std, batch.mask, need_entropy=False)
            stats.update(loss=float(loss), value_loss=float(value_loss), kl=float((batch.logp - after).mean()),
                         explained=float(1 - (returns - self.critic(critic_in).flatten()).var() / (returns.var() + 1e-8)))
        return stats
