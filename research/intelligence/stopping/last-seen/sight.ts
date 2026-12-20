import type { Belief, Intent } from '../../../../src/small-match/model.ts'
import { actions, features, scores } from '../../../small-match/release/policy.ts'
import selection from '../../../small-match/release/selection.json' with { type: 'json' }

const net = selection.best.linear.net
if (selection.selected !== 'linear' || actions[0] !== 'go' || actions[1] !== 'delay') {
  throw Error('Unexpected release policy or score order')
}

export function atRelease(view: Belief, plan: Intent) {
  const remember = features(view, plan)
  const others = view.others.filter(p => p.team === view.self.team || p.age === 0)
  const current = features({ ...view, others }, plan)
  // Only position and motion are withheld. Preserve the shared rival count.
  current.context[1] = remember.context[1]
  return { remember, current, stale: view.others.length - others.length }
}

export function start({ body, context }: ReturnType<typeof features>) {
  if (body.length + context.length !== net.size) throw Error('Unexpected feature count')
  const [now, wait] = scores(net, [...body, ...context])
  if (!Number.isFinite(now) || !Number.isFinite(wait)) throw Error('Missing or nonfinite timing score')
  return wait > now ? 'delay' : 'go'
}
