import type { branch } from './replay.ts'

export type Window = NonNullable<ReturnType<typeof branch>>['windows'][number]
export const net = (pair: number[]) => pair[0] - pair[1]
export const score = (w: Window) => w.territory + (net(w.shots) + .5 * net(w.entries)) * 60 / w.seconds
export const best = (values: number[]) => values.indexOf(Math.max(...values))
