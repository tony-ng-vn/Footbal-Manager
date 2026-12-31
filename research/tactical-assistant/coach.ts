// Only the isolated research import of match.ts sees this module.
import { makeCoach as original, type Plan } from '../../src/eleven/coaching.ts'
export * from '../../src/eleven/coaching.ts'

type Coach = ReturnType<typeof original>
export const wrappers = new WeakMap<Plan, (coach: Coach) => Coach>()

export function makeCoach(plan: Plan) {
  const coach = original(plan)
  return wrappers.get(plan)?.(coach) ?? coach
}
