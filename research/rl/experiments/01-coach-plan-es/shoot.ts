// A separate candidate, not part of the registered plan search: a plan-level
// preference for shooting, the counterpart of `direct` for passes.
//
// The cause trace found that a shot is only chosen inside about 16 m, for
// both sides, because its base value falls by 0.6 per metre and the lane to
// goal always holds the keeper. No plan number reaches that. This module adds
// one number to the value of a shot and leaves every other option, the
// sensor, the motor and the contact untouched. `bonus: 0` is the game's own choice.
import type { ModuleFactory } from '../../core/spec.ts'

export const create: ModuleFactory = (params: { bonus: number }, ctx) => {
  if (!Number.isFinite(params?.bonus)) throw new RangeError('shoot.ts needs a finite bonus')
  return {
    value(belief, option, facts) {
      const base = ctx.base.options.value?.(belief, option, facts) ?? facts.base
      return option.action === 'shoot' ? base + params.bonus : base
    },
  }
}
