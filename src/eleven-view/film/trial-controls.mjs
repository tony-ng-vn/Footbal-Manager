import { trial, probes, run } from './motion.mjs'

export function comparison({ $, open, close, seek, stop }) {
  let round,
    playing = false,
    freeze
  function update() {
    const voted = round.choice,
      revealed = round.revealed
    $('vote').hidden = revealed
    $('probes').hidden = !revealed
    $('revealMotion').disabled = playing || !voted
    for (const side of ['A', 'B']) {
      const b = $('watch' + side)
      b.setAttribute('aria-pressed', String(round.active === side))
      b.dataset.complete = String(round.seen(side))
      b.textContent = (freeze ? 'Show ' : 'Watch ') + side
    }
    for (const side of ['A', 'Tie', 'B']) {
      const b = $('vote' + side)
      b.disabled = playing || !round.both
      b.setAttribute('aria-pressed', String(voted === (side === 'Tie' ? 'tie' : side)))
    }
    $('prompt').textContent = revealed
      ? round.revealText
      : playing
        ? 'Watch City 8 move at normal speed. Both versions use the same camera.'
        : round.both
          ? 'Pick the movement you prefer, or a tie. Your choice stays in this review.'
          : 'Watch both runs to the end at 1x. Watch City 8 change direction and regain his stride.'
    for (const b of $('probes').children) b.setAttribute('aria-pressed', String(Number(b.dataset.at) === freeze))
  }
  function start(next) {
    round = next
    freeze = null
    playing = false
    $('motion').hidden = false
    $('match').classList.add('inTrial')
    watch('A')
  }
  function watch(side) {
    round.play(side)
    playing = !freeze
    seek(freeze ?? run.start, playing ? run.end : null)
    update()
  }
  function exit() {
    if (!round) return
    round = null
    playing = false
    $('motion').hidden = true
    $('match').classList.remove('inTrial')
    close()
    $('compareMotion').focus({ preventScroll: true })
  }
  $('compareMotion').hidden = false
  $('compareMotion').onclick = () => {
    open()
    start(trial(crypto.getRandomValues(new Uint8Array(1))[0] < 128))
    $('watchA').focus({ preventScroll: true })
  }
  for (const side of ['A', 'B']) $('watch' + side).onclick = () => watch(side)
  for (const side of ['A', 'Tie', 'B'])
    $('vote' + side).onclick = () => {
      if (!playing) round.vote(side === 'Tie' ? 'tie' : side)
      update()
    }
  $('revealMotion').onclick = () => {
    if (!playing) round.reveal()
    update()
  }
  $('swapOrder').onclick = () => start(round.reverse())
  $('closeMotion').onclick = exit
  for (const [t, title, sample] of [...probes, [0, 'Run at 1x', 0]]) {
    const b = document.createElement('button')
    b.dataset.at = t
    b.id = 'check' + sample
    b.textContent = title
    b.onclick = () => {
      if (!round?.revealed) return
      freeze = t || null
      watch(round.active)
    }
    $('probes').append(b)
  }
  return {
    get active() {
      return !!round
    },
    get original() {
      return !!round && !round.updated
    },
    finish(at) {
      if (!round || !playing) return
      round.finish(at)
      playing = false
      update()
    },
    interrupt() {
      if (!round || !playing) return
      stop()
      playing = false
      update()
    },
    exit,
  }
}
