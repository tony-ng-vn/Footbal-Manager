type Feed = { epoch: number, total: number, time: number }

export const staleAfter = 15000

export function feedDelayed(feed: Feed) {
  return Date.now() - feed.time > staleAfter
}

export function pollTraining(
  interval: number, poll: () => Promise<(Feed & { retry?: boolean }) | void>,
  page: Pick<Document, 'hidden' | 'addEventListener'> = document,
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let refresh = false

  async function run() {
    timer = undefined
    refresh = false
    const feed = await poll()
    const finished = feed && feed.epoch === feed.total
    // Keep collecting live history at the normal rate, even while away.
    const idle = page.hidden && feed && !feed.retry && (finished || feedDelayed(feed))
    const delay = idle ? staleAfter : finished ? 2500 : interval
    timer = setTimeout(run, refresh && !page.hidden ? 0 : delay)
  }

  page.addEventListener('visibilitychange', () => {
    if (page.hidden) return
    // A response in flight can predate the return. Recheck once without racing it.
    if (timer === undefined) refresh = true
    else {
      clearTimeout(timer)
      void run()
    }
  })
  void run()
}
