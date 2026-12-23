// Read the presentation clock, including reordered frames, without decoding or
// buffering the full movie. Unsupported edit lists use the lab's fixed step.
export async function timestamps(file: File): Promise<number[]> {
  if (!/\.(mov|mp4|m4v)$/i.test(file.name)) return []
  try {
    const {createFile} = await import('mp4box')
    const movie = createFile(false)
    let result: number[] | undefined
    movie.onError = () => { result = [] }
    movie.onReady = info => {
      result = []
      if (info.isFragmented || info.videoTracks.length !== 1) return
      const track = info.videoTracks[0]
      const edits = track.edits ?? []
      const edit = edits[0]
      if (edits.length > 1 || (edit && (edit.media_time < 0 ||
          edit.media_rate_integer !== 1 || edit.media_rate_fraction !== 0))) return
      const start = edit?.media_time ?? 0
      const end = edit ? edit.segment_duration / info.timescale : Infinity
      result = movie.getTrackSamplesInfo(track.id)
        .map(s => (s.cts - start) / track.timescale)
        .filter(t => t >= 0 && t < end)
        .sort((a,b) => a - b)
    }
    // The parser skips the media payload when the index is at the end.
    let offset = 0
    for (let i = 0; i < 32 && offset < file.size && !result; i++) {
      const buffer = await file.slice(offset, offset + 512 * 1024).arrayBuffer()
      const next = movie.appendBuffer(Object.assign(buffer, {fileStart:offset}))
      if (!(next > offset)) break
      offset = next
    }
    return result ?? []
  } catch {
    return []
  }
}
