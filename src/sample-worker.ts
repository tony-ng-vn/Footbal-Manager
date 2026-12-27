import { packRange } from './browser-fit.ts'
import { encodeLabels } from './browser-samples.ts'

// Check the server stamp after all the simulation modules have loaded.
// An edit during startup can put this worker on a different revision.
fetch('/watch-revision', { cache: 'no-store' })
  .then(response => response.ok ? response.text() : null)
  .then(revision => self.postMessage(revision))
  .catch(() => self.close())

self.onmessage = ({ data }) => self.postMessage(encodeLabels(packRange(data)))
