// ffmpeg plumbing. Frames arrive as PNG buffers on stdin so a render is a
// pure function of its inputs: no screen recording, no wall-clock timing.
import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { once } from 'node:events'

export const ffmpeg = process.env.FFMPEG ?? (existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg')
const ffprobe = process.env.FFPROBE ?? ffmpeg.replace(/ffmpeg$/, 'ffprobe')
// Every segment uses the same encoder settings so a reel can be joined
// without another generation of loss.
const h264 = (fps, crf) => ['-c:v', 'libx264', '-preset', 'fast', '-crf', String(crf), '-pix_fmt', 'yuv420p',
  '-profile:v', 'high', '-level', '4.2', '-r', String(fps), '-g', String(fps * 2), '-bf', '2',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
  '-video_track_timescale', '15360', '-movflags', '+faststart', '-an']

function run(args, input) {
  try {
    return execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 })
  } catch (error) {
    throw new Error('ffmpeg failed: ' + (error.stderr?.toString().trim().split('\n').slice(-4).join(' | ') || error.message))
  }
}

// Write to a partial file and rename, so an interrupted render never looks done.
export function encoder(out, { fps = 30, crf = 17, input = 'mjpeg' } = {}) {
  mkdirSync(dirname(out), { recursive: true })
  const partial = out.replace(/\.mp4$/, '.partial.mp4')
  // JPEG frames are full-range BT.601; PNG frames are RGB. Both leave as
  // limited-range BT.709, which is what players assume for HD H.264.
  const convert = input === 'mjpeg' ? 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p'
    : 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p'
  const child = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps),
    '-c:v', input, '-i', '-', '-vf', convert,
    ...h264(fps, crf), partial], { stdio: ['pipe', 'ignore', 'pipe'] })
  let stderr = ''
  child.stderr.on('data', d => { stderr += d })
  const closed = once(child, 'close')
  child.stdin.on('error', () => {})
  return {
    async write(png) {
      if (!child.stdin.write(png)) await once(child.stdin, 'drain')
    },
    async finish() {
      child.stdin.end()
      const [code] = await closed
      if (code) throw new Error('ffmpeg failed: ' + stderr.trim().split('\n').slice(-4).join(' | '))
      renameSync(partial, out)
    },
    async abort() {
      child.kill('SIGKILL')
      await closed.catch(() => {})
      rmSync(partial, { force: true })
    },
  }
}

export function probe(file) {
  const raw = execFileSync(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries',
    'stream=codec_name,width,height,r_frame_rate,pix_fmt,nb_frames:format=duration,size', '-of', 'json', file], { encoding: 'utf8' })
  const { streams: [s] = [{}], format: f = {} } = JSON.parse(raw)
  const [n, d] = String(s.r_frame_rate ?? '0/1').split('/').map(Number)
  return { codec: s.codec_name, width: s.width, height: s.height, fps: d ? n / d : 0, pixFmt: s.pix_fmt,
    frames: Number(s.nb_frames ?? 0), duration: Number(f.duration ?? 0), bytes: Number(f.size ?? statSync(file).size) }
}

// Stream copy when every part shares size and rate, otherwise one re-encode.
export function concat(files, out, { fps = 30, crf = 17, silentAudio = false } = {}) {
  mkdirSync(dirname(out), { recursive: true })
  const infos = files.map(probe)
  const same = infos.every(i => i.width === infos[0].width && i.height === infos[0].height &&
    Math.abs(i.fps - infos[0].fps) < .01 && i.codec === 'h264')
  const list = out + '.txt'
  writeFileSync(list, files.map(f => `file '${resolve(f).replace(/'/g, "'\\''")}'`).join('\n') + '\n')
  const partial = out.replace(/\.mp4$/, '.partial.mp4')
  const audio = silentAudio ? ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100'] : []
  const audioOut = silentAudio ? ['-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '96k', '-shortest'] : ['-an']
  try {
    if (same) run(['-f', 'concat', '-safe', '0', '-i', list, ...audio, '-c:v', 'copy', ...audioOut, '-movflags', '+faststart', partial])
    else {
      const { width, height } = infos[0]
      run(['-f', 'concat', '-safe', '0', '-i', list, ...audio, '-vf',
        `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=0x0d1b26,fps=${fps}`,
        ...h264(fps, crf).filter(a => a !== '-an'), ...audioOut, partial])
    }
    renameSync(partial, out)
  } finally {
    rmSync(list, { force: true })
    rmSync(partial, { force: true })
  }
  return probe(out)
}

// A part of a video, re-encoded with the shared settings so it joins a reel.
export function trim(video, out, { from = 0, to, fps = 30, crf = 17 } = {}) {
  mkdirSync(dirname(out), { recursive: true })
  const partial = out.replace(/\.mp4$/, '.partial.mp4')
  try {
    run(['-ss', String(from), ...(to === undefined ? [] : ['-to', String(to)]), '-i', video, ...h264(fps, crf), partial])
    renameSync(partial, out)
  } finally {
    rmSync(partial, { force: true })
  }
  return probe(out)
}

export function still(video, seconds, out) {
  mkdirSync(dirname(out), { recursive: true })
  run(['-ss', String(Math.max(0, seconds)), '-i', video, '-frames:v', '1', '-update', '1', out])
  return out
}

// A small silent loop for docs. Step the size and rate down until the file
// fits the budget, and report what was needed instead of exceeding it quietly.
export function loop(video, out, { from = 0, seconds = 6, maxBytes = 1_400_000, width = 480 } = {}) {
  mkdirSync(dirname(out), { recursive: true })
  const webp = out.endsWith('.webp')
  const tries = webp
    ? [[width, 15, 62], [width, 12, 52], [Math.round(width * .8), 12, 46], [Math.round(width * .66), 10, 40], [Math.round(width * .55), 8, 34]]
    : [[width, 12, 96], [Math.round(width * .85), 10, 72], [Math.round(width * .7), 10, 56], [Math.round(width * .6), 8, 40], [Math.round(width * .5), 8, 28]]
  for (const [w, fps, q] of tries) {
    const base = ['-ss', String(from), '-t', String(seconds), '-i', video]
    if (webp) run([...base, '-vf', `fps=${fps},scale=${w}:-2:flags=lanczos`, '-c:v', 'libwebp', '-lossless', '0',
      '-q:v', String(q), '-compression_level', '6', '-loop', '0', '-an', out])
    else run([...base, '-filter_complex',
      `fps=${fps},scale=${w}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=${q}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
      '-loop', '0', out])
    const bytes = statSync(out).size
    if (bytes <= maxBytes) return { out, bytes, width: w, fps, seconds }
  }
  return { out, bytes: statSync(out).size, width: tries.at(-1)[0], fps: tries.at(-1)[1], seconds, overBudget: true }
}

export function shrinkPng(png, out, maxBytes = 1_400_000) {
  // Posters are flat graphics: a palette PNG is visually identical and far smaller.
  return import('sharp').then(async ({ default: sharp }) => {
    mkdirSync(dirname(out), { recursive: true })
    let width = (await sharp(png).metadata()).width
    for (let i = 0; i < 5; i++) {
      await sharp(png).resize({ width }).png({ palette: true, quality: 90, effort: 8 }).toFile(out)
      if (statSync(out).size <= maxBytes) break
      width = Math.round(width * .8)
    }
    return { out, bytes: statSync(out).size, width }
  })
}
