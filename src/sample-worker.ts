import { packRange } from './browser-fit.ts'
import { encodeLabels, fetchRevision } from './browser-samples.ts'

// Check the server stamp after all the simulation modules have loaded.
// An edit during startup can put this worker on a different revision.
fetchRevision()
  .then(revision => self.postMessage(revision))
  .catch(() => self.close())

self.onmessage = ({ data }) => self.postMessage(encodeLabels(packRange(data)))
