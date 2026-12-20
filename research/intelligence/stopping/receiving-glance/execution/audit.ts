import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { TICK_HZ } from '../../../../../src/types.ts'
import type { Intent } from '../../../../../src/small-match/model.ts'
import { fixtures } from '../../release-time/fixtures.ts'
import type { Ranked } from '../choice/score.ts'
import { play } from '../match.ts'
import { stamp, verify, type Decision } from '../pair.ts'
import type { opening } from '../replay.ts'
import { span, trace } from './trace.ts'

type Opening = ReturnType<typeof opening>
type Match = { shadow: Decision, intents: Intent[] }
export type Comparison = Omit<Ranked, 'tables'>
export type Row = ReturnType<typeof audit>[number]

export function audit({ seed, games }: Opening, choices: Comparison[]) {
  return fixtures(seed).flatMap(({ press, team, fixture }, index) => {
    const game = games[index]
    assert(game.press === press && game.team === team)
    const history: ReturnType<typeof stamp>[] = []
    const tracks = game.rows.map(row => {
      const { player, tick } = row
      const [saved, ...duplicates] = choices.filter(c => c.seed === seed && c.press === press &&
        c.team === team && c.player === player && c.tick === tick)
      assert(saved && !duplicates.length)
      const { first } = saved
      const through = tick + (first?.agreedBefore ? first.ms * TICK_HZ / 1000 : 1)
      assert(Number.isInteger(through) && through > tick)
      return { row, saved, through, common: new Map<number, Match>(), reader: trace(fixture, team, row, 'parent') }
    })
    for (const frame of play(fixture, team, 60 * TICK_HZ, { shadow: true })) {
      const { sample, inputs, actual, shadows } = frame
      const { tick, intents } = sample.frame
      history.push(stamp(sample, inputs, actual))
      for (const track of tracks) {
        track.reader.watch(frame)
        if (tick <= track.row.tick || tick > track.through) continue
        const shadow = shadows.get(track.row.player)!
        track.common.set(tick, structuredClone({ shadow, intents }))
      }
    }
    assert.equal(history.length, game.frames)
    assert.equal(createHash('sha256').update(JSON.stringify(history)).digest('hex'), game.digest)

    return tracks.map(({ row, saved, through, common, reader }) => {
      const { player, tick } = row
      const parent = reader.read(row.parent)
      const first = parent.choices[0]
      if (first) {
        const { tick: selected, ...pick } = first
        assert.equal((selected - tick) * 1000 / TICK_HZ, saved.first?.ms)
        assert.equal(JSON.stringify(pick), JSON.stringify(saved.first?.before))
      } else assert.equal(saved.first, null)

      // The shadow and real player receive identical physical inputs up
      // to the matched choice. Compare decisions only on the shared path.
      const other = trace(fixture, team, row, 'glance')
      for (const frame of play(fixture, team, tick + span, { replace: player })) {
        const { sample, inputs, actual } = frame
        const i = sample.frame.tick
        if (i <= through) {
          verify(history[i], stamp(sample, inputs, actual), i > tick)
          if (i > tick) {
            const original = common.get(i)!
            assert.deepEqual(actual.find(d => d.view.self.id === player), original.shadow)
            if (i < through) assert.deepEqual(sample.frame.intents, original.intents)
          }
        }
        other.watch(frame)
      }
      return { ...saved, parent, glance: other.read(row.glance) }
    })
  })
}
