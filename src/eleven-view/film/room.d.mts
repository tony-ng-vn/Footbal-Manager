import type { Fixture } from '../../eleven/match.ts'
import type { Archive } from '../../eleven/recording.ts'
import type { MatchEvent } from '../../small-match/model.ts'
import type { View } from '../camera.ts'
import type { presentation } from '../presentation.ts'

export function openFilm(options: {
  dialog: HTMLDialogElement
  canvas: HTMLCanvasElement
  live: ReturnType<typeof presentation>
  archive: Archive
  config: Fixture
  signal: AbortSignal
  at: number
  end: number
  view: View
  speed: string
  player?: string
  goal?: MatchEvent
}): Promise<void>
